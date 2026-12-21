import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const BASE = 'http://127.0.0.1:4100/wp-json/ayuntra/v1';

async function req(route, opts = {}) {
  const res = await fetch(`${BASE}${route}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function login(email) {
  const { status, json } = await req('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password: 'Ayuntra@2026' }),
  });
  assert.equal(status, 200, `Login failed for ${email}`);
  return json.data.token;
}

async function run() {
  console.log('1. Checking zero secrets leaked in built frontend bundle...');
  const distAssetsDir = path.resolve('frontend/dist/assets');
  const jsFiles = fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.js'));
  assert.ok(jsFiles.length > 0, 'Expected built JS chunks in frontend/dist/assets');
  for (const file of jsFiles) {
    const content = fs.readFileSync(path.join(distAssetsDir, file), 'utf8');
    assert.ok(!content.includes('rzp_test_secret_ayuntra_server_only'), `Secret leaked in ${file}`);
    assert.ok(!content.includes('rzp_webhook_secret_ayuntra_server_only'), `Webhook secret leaked in ${file}`);
  }

  console.log('2. Checking public bootstrap & catalog...');
  const boot = await req('/bootstrap');
  assert.equal(boot.status, 200);
  assert.ok(boot.json.data.sections.length >= 7);
  assert.equal(boot.json.data.settings.razorpay_key_secret, undefined);

  const prods = await req('/products');
  assert.equal(prods.status, 200);
  assert.ok(prods.json.data.length >= 12);

  console.log('3. Checking RBAC backend enforcement...');
  const unauthAdmin = await req('/admin/products');
  assert.equal(unauthAdmin.status, 401);

  const supportToken = await login('support@ayuntranutrition.com');
  const supportEditProd = await req('/admin/products', {
    method: 'POST',
    headers: { Authorization: `Bearer ${supportToken}` },
    body: JSON.stringify({ name: 'Unauthorized Product' }),
  });
  assert.equal(supportEditProd.status, 403, 'Customer support must not create products');

  const prodMgrToken = await login('products@ayuntranutrition.com');
  const prodMgrPublish = await req('/admin/homepage-sections/publish', {
    method: 'POST',
    headers: { Authorization: `Bearer ${prodMgrToken}` },
  });
  assert.equal(prodMgrPublish.status, 403, 'Product manager must not publish homepage');

  console.log('4. Checking Admin CRUD, XSS sanitization, Soft Delete & Restore...');
  const superToken = await login('superadmin@ayuntranutrition.com');
  const createdProd = await req('/admin/products', {
    method: 'POST',
    headers: { Authorization: `Bearer ${superToken}` },
    body: JSON.stringify({
      name: 'QA Test Formula <script>alert(1)</script>',
      regular_price: 1299,
      sale_price: 999,
      stock_quantity: 25,
    }),
  });
  assert.equal(createdProd.status, 201);
  assert.ok(!createdProd.json.data.name.includes('<script>'), 'XSS script tag must be stripped');
  const newProdId = createdProd.json.data.id;

  const softDel = await req(`/admin/products/${newProdId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${superToken}` },
  });
  assert.equal(softDel.status, 200);

  const restore = await req(`/admin/products/${newProdId}/restore`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${superToken}` },
  });
  assert.equal(restore.status, 200);

  // Clean up test product
  await req(`/admin/products/${newProdId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${superToken}` },
  });

  console.log('5. Checking category dependency conflict protection...');
  const delCat = await req('/admin/categories/1', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${superToken}` },
  });
  assert.equal(delCat.status, 409, 'Category with active products must return 409 conflict');

  console.log('6. Checking Cart, Coupon, Razorpay HMAC verification & Webhook...');
  const cartToken = 'qa_cart_' + Date.now();
  const addCart = await req('/cart/items', {
    method: 'POST',
    headers: { 'X-Ayuntra-Cart-Token': cartToken },
    body: JSON.stringify({ product_id: 1, variant_id: 101, quantity: 2 }),
  });
  assert.equal(addCart.status, 200);
  assert.equal(addCart.json.data.subtotal, 1598);

  const couponRes = await req('/cart/coupon', {
    method: 'POST',
    headers: { 'X-Ayuntra-Cart-Token': cartToken },
    body: JSON.stringify({ code: 'AYUNTRA10' }),
  });
  assert.equal(couponRes.status, 200);
  assert.equal(couponRes.json.data.discount_total, 159.8);
  // EC-07: GST must be calculated on post-discount taxable value (1598 - 159.8 = 1438.2)
  assert.ok(couponRes.json.data.tax_total < 280, `Expected GST calculated after discount (<280), got ${couponRes.json.data.tax_total}`);

  const createOrd = await req('/checkout/create-order', {
    method: 'POST',
    headers: { 'X-Ayuntra-Cart-Token': cartToken },
    body: JSON.stringify({
      payment_method: 'razorpay',
      shipping_address: {
        first_name: 'QA',
        last_name: 'Tester',
        email: 'qa@ayuntranutrition.com',
        phone: '9845012345',
        address_1: '100ft Rd Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        postcode: '560038',
      },
    }),
  });
  assert.equal(createOrd.status, 201);

  // Tampered signature must fail with 400
  const badVerify = await req('/checkout/verify-razorpay', {
    method: 'POST',
    headers: { 'X-Ayuntra-Cart-Token': cartToken },
    body: JSON.stringify({
      order_id: createOrd.json.data.order_id,
      razorpay_order_id: createOrd.json.data.razorpay_order_id,
      razorpay_payment_id: 'pay_fake',
      razorpay_signature: 'tampered_sig',
    }),
  });
  assert.equal(badVerify.status, 400, 'Tampered Razorpay signature must be rejected');

  // Valid signature must succeed
  const sim = await req('/checkout/simulate-razorpay-callback', {
    method: 'POST',
    body: JSON.stringify({ razorpay_order_id: createOrd.json.data.razorpay_order_id }),
  });
  const goodVerify = await req('/checkout/verify-razorpay', {
    method: 'POST',
    headers: { 'X-Ayuntra-Cart-Token': cartToken },
    body: JSON.stringify({
      order_id: createOrd.json.data.order_id,
      ...sim.json.data,
    }),
  });
  assert.equal(goodVerify.status, 200);
  assert.equal(goodVerify.json.data.verified, true);

  // Webhook signature test
  const badHook = await req('/webhooks/razorpay', {
    method: 'POST',
    headers: { 'X-Razorpay-Signature': 'bad' },
    body: JSON.stringify({ event: 'payment.captured' }),
  });
  assert.equal(badHook.status, 401);

  const hookPayload = JSON.stringify({ event: 'payment.captured' });
  const hookSig = crypto
    .createHmac('sha256', 'rzp_webhook_secret_ayuntra_server_only')
    .update(hookPayload)
    .digest('hex');
  const goodHook = await req('/webhooks/razorpay', {
    method: 'POST',
    headers: { 'X-Razorpay-Signature': hookSig },
    body: hookPayload,
  });
  assert.equal(goodHook.status, 200);

  console.log('7. Checking Reviews, Stock Alert, State Shipping, Password Reset & Public Tracking Notes...');
  const custToken = await login('customer@ayuntranutrition.com');
  const postRev = await req('/products/ksm-66-ashwagandha-gold/reviews', {
    method: 'POST',
    headers: { Authorization: `Bearer ${custToken}` },
    body: JSON.stringify({ rating: 5, title: 'QA Verified', comment: 'Noticeable calm and sleep quality within 2 weeks.' }),
  });
  assert.equal(postRev.status, 201);

  const notifyRes = await req('/products/1/notify-stock', {
    method: 'POST',
    body: JSON.stringify({ email: 'restock-qa@example.com', variant_id: 101 }),
  });
  assert.equal(notifyRes.status, 201);

  // State shipping rule + COD availability check (EC-08 / EC-19)
  const zoneRule = await req('/admin/shipping-rules', {
    method: 'POST',
    headers: { Authorization: `Bearer ${superToken}` },
    body: JSON.stringify({
      name: 'Ladakh Air Express',
      state_codes: 'LA',
      flat_rate: 199,
      free_shipping_threshold: 2500,
      cod_available: false,
      cod_fee: 0,
    }),
  });
  assert.equal(zoneRule.status, 201);
  const quoteCart = 'qa_quote_' + Date.now();
  await req('/cart/items', {
    method: 'POST',
    headers: { 'X-Ayuntra-Cart-Token': quoteCart },
    body: JSON.stringify({ product_id: 1, variant_id: 101, quantity: 1 }),
  });
  const laQuote = await req('/checkout/quote', {
    method: 'POST',
    headers: { 'X-Ayuntra-Cart-Token': quoteCart },
    body: JSON.stringify({ state: 'LA', payment_method: 'cod' }),
  });
  assert.equal(laQuote.status, 200);
  assert.equal(laQuote.json.data.cod_available, false);
  await req(`/admin/shipping-rules/${zoneRule.json.data.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${superToken}` },
  });

  // Internal order note visibility check (EC-14)
  await req(`/admin/orders/${createOrd.json.data.order_id}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${superToken}` },
    body: JSON.stringify({ status: 'processing', note: 'INTERNAL_SECRET_QA_NOTE', is_public: false }),
  });
  const tracked = await req('/orders/track', {
    method: 'POST',
    body: JSON.stringify({ order_number: `#${createOrd.json.data.order_number}`, contact: '9845012345' }),
  });
  assert.equal(tracked.status, 200);
  assert.ok(!tracked.json.data.history.some((h) => h.note === 'INTERNAL_SECRET_QA_NOTE'), 'Private note leaked to public tracking');

  // Forgot & Reset Password flow (EC-13) - reset customer back to Ayuntra@2026
  const forgotRes = await req('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email: 'customer@ayuntranutrition.com' }),
  });
  assert.equal(forgotRes.status, 200);
  assert.ok(forgotRes.json.data.dev_reset_token);
  const resetRes = await req('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token: forgotRes.json.data.dev_reset_token, new_password: 'Ayuntra@2026' }),
  });
  assert.equal(resetRes.status, 200);

  console.log('ALL FUNCTIONAL & SECURITY QA CHECKS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
