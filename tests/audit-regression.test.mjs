import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LIVE_DB = path.join(ROOT, 'dev-api', 'ayuntra-dev.sqlite');
const TEST_PORT = 4199;
const API = `http://127.0.0.1:${TEST_PORT}/wp-json/ayuntra/v1`;
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ayuntra-audit-'));
const TEST_DB = path.join(TMP_DIR, 'test.sqlite');

fs.copyFileSync(LIVE_DB, TEST_DB);

async function waitForServer(timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${API}/bootstrap`);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Test API server did not start in time.');
}

async function req(route, opts = {}) {
  const res = await fetch(`${API}${route}`, opts);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, json };
}

function hmacHex(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

async function main() {
  const child = spawn(process.execPath, [path.join(ROOT, 'dev-api', 'server.mjs')], {
    env: {
      ...process.env,
      AYUNTRA_API_PORT: String(TEST_PORT),
      AYUNTRA_DB_PATH: TEST_DB,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderr = '';
  child.stderr.on('data', (d) => {
    stderr += d.toString();
  });

  const db = new DatabaseSync(TEST_DB);
  const passed = [];

  try {
    await waitForServer();

    // 1. Security Headers & CORS
    const boot = await req('/bootstrap', { headers: { Origin: 'http://127.0.0.1:5173' } });
    assert.equal(boot.status, 200);
    assert.equal(boot.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(boot.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(boot.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173');
    assert.equal(boot.headers.get('access-control-allow-credentials'), 'true');
    passed.push('Security headers & strict CORS allowlist');

    // Configure known test Razorpay secrets in isolated DB
    db.prepare("UPDATE settings SET value_json = ? WHERE key = 'razorpay_secrets'").run(
      JSON.stringify({ key_secret: 'test_rzp_secret_123', webhook_secret: 'test_wh_secret_456' }),
    );

    // 2. Seed two controlled test products (stock 5 and stock 1) + 1 single-use coupon
    const now = new Date().toISOString();
    const pA = Number(
      db
        .prepare(
          `INSERT INTO products (name, slug, sku, short_description, description, regular_price, sale_price, stock_quantity, featured, status, images_json, category_ids_json, variants_json, addons_json, tax_rate_percent, created_at, updated_at)
           VALUES (?, ?, ?, '', '', 1000, 800, 5, 0, 'publish', '[]', '[1]', '[]', '[]', 18, ?, ?)`,
        )
        .run('Audit Prod A', 'audit-prod-a', 'AUD-A', now, now).lastInsertRowid,
    );
    const pB = Number(
      db
        .prepare(
          `INSERT INTO products (name, slug, sku, short_description, description, regular_price, sale_price, stock_quantity, featured, status, images_json, category_ids_json, variants_json, addons_json, tax_rate_percent, created_at, updated_at)
           VALUES (?, ?, ?, '', '', 500, NULL, 1, 0, 'publish', '[]', '[1]', '[]', '[]', 18, ?, ?)`,
        )
        .run('Audit Prod B', 'audit-prod-b', 'AUD-B', now, now).lastInsertRowid,
    );
    db.prepare(
      `INSERT INTO coupons (code, discount_type, amount, minimum_amount, max_uses, used_count, is_active, created_at)
       VALUES ('ONEUSE10', 'percent', 10, 100, 1, 0, 1, ?)`,
    ).run(now);
    db.prepare(
      `INSERT INTO coupons (code, discount_type, amount, minimum_amount, max_uses, used_count, is_active, created_at)
       VALUES ('OVER200PCT', 'percent', 200, 0, 10, 0, 1, ?)`,
    ).run(now);

    // 3. Register Customer A & Customer B + verify HttpOnly cookie & token revocation on logout
    const regA = await req('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Alice QA', email: 'alice.audit@example.com', phone: '9876543210', password: 'Password@123' }),
    });
    assert.equal(regA.status, 201);
    const setCookie = regA.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('ayuntra_session=') && setCookie.includes('HttpOnly') && setCookie.includes('SameSite=Lax'), `Bad cookie: ${setCookie}`);
    const tokenA = regA.json.data.token;
    const cookieHeaderA = setCookie.split(';')[0];

    const meCookie = await req('/auth/me', { headers: { Cookie: cookieHeaderA } });
    assert.equal(meCookie.status, 200);
    assert.equal(meCookie.json.data.email, 'alice.audit@example.com');

    const regB = await req('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bob QA', email: 'bob.audit@example.com', phone: '9876543211', password: 'Password@123' }),
    });
    assert.equal(regB.status, 201);
    const tokenB = regB.json.data.token;

    // Customer cannot hit admin endpoints (RBAC)
    const adminDenied = await req('/admin/orders', { headers: { Authorization: `Bearer ${tokenA}` } });
    assert.equal(adminDenied.status, 403);
    passed.push('Auth HttpOnly cookie, registration, and RBAC enforcement');

    // 4. Cart & server-side pricing integrity (tampered price ignored, fractional qty floored, >100% coupon capped)
    const cartA = 'audit-cart-pricing';
    const addTampered = await req('/cart/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': cartA },
      body: JSON.stringify({ product_id: pA, quantity: 1.9, price: 1 }),
    });
    assert.equal(addTampered.status, 200);
    assert.equal(addTampered.json.data.items[0].price, 800, 'Client price tampering must be ignored');
    assert.equal(addTampered.json.data.items[0].quantity, 1, 'Fractional quantity must be floored');

    const overPct = await req('/cart/coupon', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': cartA },
      body: JSON.stringify({ code: 'OVER200PCT' }),
    });
    assert.equal(overPct.status, 200);
    assert.equal(overPct.json.data.discount_total, 800, 'Percent coupon > 100% must cap at subtotal');
    assert.ok(overPct.json.data.grand_total >= 0, 'Grand total must never be negative');
    await req('/cart/coupon', { method: 'DELETE', headers: { 'X-Ayuntra-Cart-Token': cartA } });
    passed.push('Server-side cart pricing integrity, qty flooring & discount cap');

    // 5. Atomic COD stock rollback (item A in stock, item B stock=1 then raced / exceeded)
    const cartRollback = 'audit-cart-rollback';
    await req('/cart/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': cartRollback },
      body: JSON.stringify({ product_id: pA, quantity: 2 }),
    });
    await req('/cart/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': cartRollback },
      body: JSON.stringify({ product_id: pB, quantity: 1 }),
    });
    // Force stock conflict on pB right before COD checkout
    db.prepare('UPDATE products SET stock_quantity = 0 WHERE id = ?').run(pB);
    const failedCod = await req('/checkout/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': cartRollback, Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        payment_method: 'cod',
        shipping_address: {
          first_name: 'Alice',
          email: 'alice.audit@example.com',
          phone: '9876543210',
          address_1: '12 Main Rd',
          city: 'Faridabad',
          state: 'Haryana',
          postcode: '121004',
        },
      }),
    });
    assert.equal(failedCod.status, 409);
    const stockAAfterFail = db.prepare('SELECT stock_quantity FROM products WHERE id = ?').get(pA).stock_quantity;
    assert.equal(stockAAfterFail, 5, 'Product A stock must stay 5 after atomic rollback');
    db.prepare('UPDATE products SET stock_quantity = 1 WHERE id = ?').run(pB);
    passed.push('Atomic COD transaction rollback prevents partial stock leak');

    // 6. Concurrent single-use coupon race (max_uses=1 -> exactly 1 order succeeds)
    const c1 = 'audit-race-1';
    const c2 = 'audit-race-2';
    for (const ct of [c1, c2]) {
      await req('/cart/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': ct },
        body: JSON.stringify({ product_id: pA, quantity: 1 }),
      });
      await req('/cart/coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': ct },
        body: JSON.stringify({ code: 'ONEUSE10' }),
      });
    }
    const addr = {
      first_name: 'Alice',
      email: 'alice.audit@example.com',
      phone: '9876543210',
      address_1: '12 Main Rd',
      city: 'Faridabad',
      state: 'Haryana',
      postcode: '121004',
    };
    const [r1, r2] = await Promise.all([
      req('/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': c1, Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ payment_method: 'cod', shipping_address: addr }),
      }),
      req('/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': c2, Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ payment_method: 'cod', shipping_address: addr }),
      }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 409], `Expected [201, 409] for single-use coupon race, got ${JSON.stringify(statuses)}`);
    const winnerOrderId = r1.status === 201 ? r1.json.data.order_id : r2.json.data.order_id;
    passed.push('Atomic single-use coupon race guard ([201, 409])');

    // 7. IDOR + Double-Cancel stock restore guard
    const idorCancel = await req(`/account/orders/${winnerOrderId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ reason: 'Malicious cancel' }),
    });
    assert.equal(idorCancel.status, 404, 'Customer B must not cancel Customer A order');

    const cancel1 = await req(`/account/orders/${winnerOrderId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ reason: 'First cancel' }),
    });
    assert.equal(cancel1.status, 200);
    const cancel2 = await req(`/account/orders/${winnerOrderId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ reason: 'Second cancel' }),
    });
    assert.equal(cancel2.status, 409);
    assert.equal(db.prepare('SELECT stock_quantity FROM products WHERE id = ?').get(pA).stock_quantity, 5, 'Stock must be restored exactly once');
    passed.push('IDOR protection & double-cancel stock restore guard');

    // 8. Razorpay signature + amount check + idempotency + webhook capture/replay/refund
    const cRzp = 'audit-rzp-cart';
    await req('/cart/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': cRzp },
      body: JSON.stringify({ product_id: pA, quantity: 1 }),
    });
    const rzpOrd = await req('/checkout/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': cRzp, Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ payment_method: 'razorpay', shipping_address: addr }),
    });
    assert.equal(rzpOrd.status, 201);
    const { order_id: rzpOrderDbId, razorpay_order_id: rzpOid, amount_paise: rzpPaise } = rzpOrd.json.data;
    const payId = 'pay_audit_001';
    const goodSig = hmacHex(`${rzpOid}|${payId}`, 'test_rzp_secret_123');

    const badSigRes = await req('/checkout/verify-razorpay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: rzpOrderDbId, razorpay_order_id: rzpOid, razorpay_payment_id: payId, razorpay_signature: 'forged' }),
    });
    assert.equal(badSigRes.status, 400);

    const wrongAmtRes = await req('/checkout/verify-razorpay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: rzpOrderDbId, razorpay_order_id: rzpOid, razorpay_payment_id: payId, razorpay_signature: goodSig, amount_paise: 100 }),
    });
    assert.equal(wrongAmtRes.status, 400);

    // Webhook invalid sig -> 401
    const whBody = JSON.stringify({
      event: 'payment.captured',
      event_id: 'evt_audit_cap_1',
      payload: { payment: { entity: { id: payId, order_id: rzpOid, amount: rzpPaise, currency: 'INR' } } },
    });
    const badWh = await req('/webhooks/razorpay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': 'bad' },
      body: whBody,
    });
    assert.equal(badWh.status, 401);

    // Webhook capture + replay idempotency
    const whSig = hmacHex(whBody, 'test_wh_secret_456');
    const wh1 = await req('/webhooks/razorpay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': whSig },
      body: whBody,
    });
    assert.equal(wh1.status, 200);
    assert.equal(db.prepare('SELECT stock_quantity FROM products WHERE id = ?').get(pA).stock_quantity, 4);

    const wh2 = await req('/webhooks/razorpay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': whSig },
      body: whBody,
    });
    assert.equal(wh2.status, 200);
    assert.equal(wh2.json.data.duplicate, true);
    assert.equal(db.prepare('SELECT stock_quantity FROM products WHERE id = ?').get(pA).stock_quantity, 4, 'Replay webhook must not double-deduct');

    // Webhook refund restores stock once
    const refBody = JSON.stringify({
      event: 'refund.processed',
      event_id: 'evt_audit_ref_1',
      payload: { refund: { entity: { id: 'rfnd_audit_1', order_id: rzpOid } } },
    });
    const refWh = await req('/webhooks/razorpay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': hmacHex(refBody, 'test_wh_secret_456') },
      body: refBody,
    });
    assert.equal(refWh.status, 200);
    assert.equal(db.prepare('SELECT stock_quantity FROM products WHERE id = ?').get(pA).stock_quantity, 5, 'Refund webhook must restore stock');
    passed.push('Razorpay sig, amount check, webhook capture/replay & refund stock restore');

    // 9. Admin live purchase notifications & mark-seen workflow
    const adminRow = db.prepare("SELECT email FROM users WHERE role = 'ayuntra_super_admin' LIMIT 1").get();
    if (adminRow) {
      db.prepare("UPDATE users SET password_hash = ? WHERE email = ?").run(
        (await import(pathToFileURL(path.join(ROOT, 'dev-api', 'security.mjs')).href)).hashPassword('AuditAdmin@123'),
        adminRow.email,
      );
      const admLoginRes = await req('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminRow.email, password: 'AuditAdmin@123' }),
      });
      assert.equal(admLoginRes.status, 200);
      const admToken = admLoginRes.json.data.token;

      // Mark existing orders seen first
      const seen0 = await req('/admin/order-notifications/mark-seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admToken}` },
        body: JSON.stringify({}),
      });
      assert.equal(seen0.status, 200);
      assert.equal(seen0.json.data.unseen_count, 0);

      // Customer places a fresh COD order
      const cNotif = 'audit-notif-cart';
      await req('/cart/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': cNotif },
        body: JSON.stringify({ product_id: pA, quantity: 1 }),
      });
      const newOrd = await req('/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Ayuntra-Cart-Token': cNotif, Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ payment_method: 'cod', shipping_address: addr }),
      });
      assert.equal(newOrd.status, 201);

      // Admin notification bell immediately detects the new purchase
      const notifRes = await req('/admin/order-notifications', {
        headers: { Authorization: `Bearer ${admToken}` },
      });
      assert.equal(notifRes.status, 200);
      assert.equal(notifRes.json.data.unseen_count, 1, 'Expected 1 unseen order after purchase');
      assert.equal(notifRes.json.data.recent_orders[0].order_number, newOrd.json.data.order_number);
      assert.equal(notifRes.json.data.recent_orders[0].is_new, true);
      assert.ok(notifRes.json.data.recent_orders[0].items_summary.includes('Audit Prod A'));

      // Analytics includes recent_orders & unseen_orders_count
      const analyticsRes = await req('/admin/analytics', {
        headers: { Authorization: `Bearer ${admToken}` },
      });
      assert.equal(analyticsRes.status, 200);
      assert.equal(analyticsRes.json.data.unseen_orders_count, 1);
      assert.ok(analyticsRes.json.data.recent_orders.length >= 1);

      // Admin marks order shipped with AWB + internal staff note, verify tracking visibility & phone security
      const trackWeakPhone = await req('/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_number: newOrd.json.data.order_number, contact: '543210' }),
      });
      assert.equal(trackWeakPhone.status, 403, '6-digit partial phone must be rejected');

      const updShip = await req(`/admin/orders/${newOrd.json.data.order_id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admToken}` },
        body: JSON.stringify({
          status: 'shipped',
          courier_name: 'BlueDart Express',
          tracking_number: 'BD123456789IN',
          note: 'INTERNAL SECRET STAFF NOTE',
          is_public: false,
        }),
      });
      assert.equal(updShip.status, 200);

      const trackOkPhone = await req('/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_number: newOrd.json.data.order_number, contact: '+91 98765 43210' }),
      });
      assert.equal(trackOkPhone.status, 200);
      assert.equal(trackOkPhone.json.data.status, 'shipped');
      assert.equal(trackOkPhone.json.data.tracking_number, 'BD123456789IN');
      assert.equal(trackOkPhone.json.data.courier_name, 'BlueDart Express');
      assert.ok(
        !trackOkPhone.json.data.history.some((h) => String(h.note || '').includes('INTERNAL SECRET STAFF NOTE')),
        'Internal staff notes must not leak to customer tracking',
      );

      // Mark seen clears unseen count
      const seen1 = await req('/admin/order-notifications/mark-seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admToken}` },
        body: JSON.stringify({ last_order_id: notifRes.json.data.latest_order_id }),
      });
      assert.equal(seen1.status, 200);
      assert.equal(seen1.json.data.unseen_count, 0);

      passed.push('Admin live purchase notifications, analytics recent orders & mark-seen');

      // Verify upload security against real admin endpoint
      const badUpload = await req('/admin/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admToken}` },
        body: JSON.stringify({ file_name: 'shell.php.png', mime_type: 'image/png', base64_data: Buffer.from('<?php phpinfo(); ?>').toString('base64') }),
      });
      assert.equal(badUpload.status, 422);
      const mismatchUpload = await req('/admin/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admToken}` },
        body: JSON.stringify({ file_name: 'evil.html', mime_type: 'image/png', base64_data: Buffer.from('<script>alert(1)</script>').toString('base64') }),
      });
      assert.equal(mismatchUpload.status, 422);
      passed.push('Upload security rejects executable/double-ext and MIME mismatch');

      // Dynamic RBAC Roles & Users CRUD
      const capsRes = await req('/admin/capabilities', { headers: { Authorization: `Bearer ${admToken}` } });
      assert.equal(capsRes.status, 200);
      assert.ok(capsRes.json.data.length >= 14, 'Expected full capability catalog');

      const rolesBefore = await req('/admin/roles', { headers: { Authorization: `Bearer ${admToken}` } });
      assert.equal(rolesBefore.status, 200);
      assert.deepEqual(
        rolesBefore.json.data.map((r) => r.slug).sort(),
        ['ayuntra_super_admin', 'customer'],
        'Only protected system roles should exist before custom role creation',
      );

      // Create custom role with orders permission only
      const createRole = await req('/admin/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admToken}` },
        body: JSON.stringify({
          name: 'Order Desk QA',
          description: 'Handles order dispatch only',
          capabilities: ['ayuntra_manage_orders'],
        }),
      });
      assert.equal(createRole.status, 201);
      assert.equal(createRole.json.data.slug, 'order_desk_qa');
      assert.ok(createRole.json.data.capabilities.includes('ayuntra_access_admin'), 'Must auto-grant admin access');

      // Create staff user assigned to custom role
      const createStaff = await req('/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admToken}` },
        body: JSON.stringify({
          name: 'Order Staff',
          email: 'orderstaff.qa@ayuntranutrition.com',
          phone: '+91 98765 00001',
          password: 'StaffPassword@123',
          role: 'order_desk_qa',
        }),
      });
      assert.equal(createStaff.status, 201);
      const staffId = createStaff.json.data.id;

      // Staff logs in & gets ONLY assigned permissions
      const staffLogin = await req('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'orderstaff.qa@ayuntranutrition.com', password: 'StaffPassword@123' }),
      });
      assert.equal(staffLogin.status, 200);
      assert.equal(staffLogin.json.data.user.role_name, 'Order Desk QA');
      const staffToken = staffLogin.json.data.token;

      assert.equal((await req('/admin/orders', { headers: { Authorization: `Bearer ${staffToken}` } })).status, 200);
      assert.equal((await req('/admin/users', { headers: { Authorization: `Bearer ${staffToken}` } })).status, 403);
      assert.equal((await req('/admin/settings', { headers: { Authorization: `Bearer ${staffToken}` } })).status, 403);

      // Live permission update takes effect immediately
      const updRole = await req('/admin/roles/order_desk_qa', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admToken}` },
        body: JSON.stringify({ capabilities: ['ayuntra_manage_orders', 'ayuntra_view_logs'] }),
      });
      assert.equal(updRole.status, 200);
      assert.equal((await req('/admin/activity-logs', { headers: { Authorization: `Bearer ${staffToken}` } })).status, 200);

      // Deleting role in use is blocked (409)
      const delInUse = await req('/admin/roles/order_desk_qa', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${admToken}` },
      });
      assert.equal(delInUse.status, 409);

      // Deleting system role or last Super Admin is blocked
      assert.equal((await req('/admin/roles/ayuntra_super_admin', { method: 'DELETE', headers: { Authorization: `Bearer ${admToken}` } })).status, 400);
      const superId = admLoginRes.json.data.user.id;
      assert.equal((await req(`/admin/users/${superId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admToken}` }, body: JSON.stringify({ role: 'customer' }) })).status, 409);
      assert.equal((await req(`/admin/users/${superId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${admToken}` } })).status, 400);

      // Delete staff user then delete custom role succeeds
      assert.equal((await req(`/admin/users/${staffId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${admToken}` } })).status, 200);
      assert.equal((await req('/admin/roles/order_desk_qa', { method: 'DELETE', headers: { Authorization: `Bearer ${admToken}` } })).status, 200);
      passed.push('Dynamic RBAC roles & users CRUD, live enforcement & lockout guards');
    }

    // 10. Logout revokes token immediately
    const logoutRes = await req('/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(logoutRes.status, 200);
    const afterLogout = await req('/auth/me', { headers: { Authorization: `Bearer ${tokenA}` } });
    assert.equal(afterLogout.status, 401, 'Revoked token must be rejected immediately');
    passed.push('Server-side token revocation on logout');

    console.log(JSON.stringify({ passed: true, total: passed.length, tests: passed }, null, 2));
  } finally {
    db.close();
    if (child.exitCode === null) {
      await new Promise((resolve) => {
        child.once('exit', resolve);
        child.kill('SIGTERM');
        setTimeout(resolve, 1500);
      });
    }
    try {
      fs.rmSync(TMP_DIR, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
    } catch {
      // Windows temp file lock cleanup is non-fatal
    }
    if (stderr.trim()) {
      console.error('Server stderr:', stderr);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
