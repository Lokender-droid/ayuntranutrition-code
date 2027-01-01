import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { db, initDatabase } from './db.mjs';
import { applyBundledSeedIfRequested } from './import-seed.mjs';
import {
  ROLE_MATRIX,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  hashToken,
  parseCookies,
  sanitizeText,
  sanitizeRichHtml,
  checkRateLimit,
  verifyRazorpaySignature,
  createRazorpayTestSignature,
  verifyWebhookSignature,
  validateUploadMeta,
  sanitizeSvgBuffer,
  isValidOrderTransition,
  logStructured,
} from './security.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = process.env.AYUNTRA_UPLOADS_DIR || path.join(__dirname, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

initDatabase();
applyBundledSeedIfRequested(db, UPLOADS_DIR);

const PORT = Number(process.env.PORT || process.env.AYUNTRA_API_PORT || 4100);
const HOST = process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';
const ALLOWED_ORIGINS = new Set(
  (process.env.AYUNTRA_ALLOWED_ORIGINS || 'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4100,http://localhost:4100,https://ayuntra-nutrition.vercel.app')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
);
const SESSION_COOKIE = 'ayuntra_session';

function getCorsOrigin(req) {
  const origin = req?.headers?.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) return origin;
  return IS_PROD ? 'https://ayuntra-nutrition.vercel.app' : 'http://127.0.0.1:5173';
}

function securityHeaders(req) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Access-Control-Allow-Origin': getCorsOrigin(req),
    'Access-Control-Allow-Credentials': 'true',
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-WP-Nonce, X-Ayuntra-Cart-Token, X-Razorpay-Signature',
  };
}

function setSessionCookie(res, token) {
  const secureFlag = IS_PROD ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7 * 24 * 60 * 60}${secureFlag}`);
}

function clearSessionCookie(res) {
  const secureFlag = IS_PROD ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureFlag}`);
}

function withTx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure if connection aborted
    }
    throw err;
  }
}

function json(res, status, payload, req = null) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...securityHeaders(req),
  });
  res.end(JSON.stringify(payload));
}

const ok = (res, data, meta = undefined, status = 200) =>
  json(res, status, meta ? { success: true, data, meta } : { success: true, data }, res.__req || null);

const fail = (res, code, message, status = 400, details = undefined) =>
  json(res, status, { success: false, error: details ? { code, message, details } : { code, message } }, res.__req || null);

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function readJson(req) {
  const raw = (await readRawBody(req)).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function extractRequestToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    const t = auth.slice(7).trim();
    if (t) return t;
  }
  const cookies = parseCookies(req.headers.cookie || '');
  return cookies[SESSION_COOKIE] || '';
}

function revokeToken(token) {
  if (!token) return;
  const decoded = verifyToken(token);
  const exp = decoded?.exp || Date.now() + 7 * 24 * 60 * 60 * 1000;
  db.prepare('INSERT OR REPLACE INTO revoked_tokens (token_hash, expires_at, revoked_at) VALUES (?, ?, ?)').run(
    hashToken(token),
    exp,
    new Date().toISOString(),
  );
  // opportunistically prune expired revocations
  db.prepare('DELETE FROM revoked_tokens WHERE expires_at < ?').run(Date.now());
}

const CAPABILITY_CATALOG = [
  { key: 'ayuntra_access_admin', label: 'Access Admin Panel', group: 'Core' },
  { key: 'ayuntra_manage_products', label: 'Manage Products & Reviews', group: 'Catalog' },
  { key: 'ayuntra_manage_orders', label: 'View & Manage Orders', group: 'Orders' },
  { key: 'ayuntra_process_refunds', label: 'Process Refunds', group: 'Orders' },
  { key: 'ayuntra_manage_shipping', label: 'Manage Shipping Rules', group: 'Orders' },
  { key: 'ayuntra_manage_cms', label: 'Manage CMS, Blogs & FAQs', group: 'Content' },
  { key: 'ayuntra_publish_homepage', label: 'Publish Homepage Builder', group: 'Content' },
  { key: 'ayuntra_manage_media', label: 'Manage Media Library', group: 'Content' },
  { key: 'ayuntra_manage_marketing', label: 'Manage Coupons & Offers', group: 'Marketing' },
  { key: 'ayuntra_view_customers', label: 'View Customer List', group: 'Customers' },
  { key: 'ayuntra_manage_settings', label: 'Manage Store Settings', group: 'System' },
  { key: 'ayuntra_manage_users', label: 'Manage Users & Roles', group: 'System' },
  { key: 'ayuntra_view_logs', label: 'View Activity Logs', group: 'System' },
  { key: 'ayuntra_export_data', label: 'Export CSV Reports', group: 'System' },
];
const VALID_CAP_KEYS = new Set(CAPABILITY_CATALOG.map((c) => c.key));

function getRoleRecord(roleSlug) {
  return db.prepare('SELECT * FROM roles WHERE slug = ?').get(String(roleSlug || '').trim());
}

function getRoleCapabilities(roleSlug) {
  const row = getRoleRecord(roleSlug);
  if (row) {
    try {
      const parsed = JSON.parse(row.capabilities_json || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function getAuthUser(req) {
  const token = extractRequestToken(req);
  if (!token) return null;
  const decoded = verifyToken(token);
  if (!decoded?.id) return null;
  const revoked = db.prepare('SELECT 1 FROM revoked_tokens WHERE token_hash = ?').get(hashToken(token));
  if (revoked) return null;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.id);
  if (!user) return null;
  const roleRow = getRoleRecord(user.role);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    role_name: roleRow?.name || user.role,
    address: JSON.parse(user.address_json || '{}'),
    capabilities: getRoleCapabilities(user.role),
  };
}

function requireAuth(req, res) {
  const user = getAuthUser(req);
  if (!user) {
    fail(res, 'ayuntra_unauthorized', 'Authentication required.', 401);
    return null;
  }
  return user;
}

function requireCap(req, res, cap) {
  const user = requireAuth(req, res);
  if (!user) return null;
  if (!user.capabilities.includes(cap)) {
    fail(res, 'ayuntra_forbidden', `Permission '${cap}' required.`, 403);
    return null;
  }
  return user;
}

function logActivity(user, action, entityType, entityId, summary, ip = '127.0.0.1') {
  db.prepare(
    'INSERT INTO activity_logs (actor_id, actor_email, actor_role, action, entity_type, entity_id, summary, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(user?.id || 0, user?.email || 'system', user?.role || 'system', action, entityType, String(entityId), summary, ip, new Date().toISOString());
}

const DEFAULT_FOOTER_SETTINGS = {
  footer_logo_url: '',
  office_address: 'Office No. BH-817-818, 8th Floor,\nPuri Business Hub, Sector 81,\nFaridabad, Haryana - 121004, India',
  footer_promise_title: 'Your wellness our promise',
  footer_description:
    'Discover a smarter approach to nutrition with products designed to complement your fitness journey and support your wellness goals.',
  footer_closing_line: 'Your Goals. Your Strength. Your Ayuntra.',
  footer_quick_links_heading: 'Quick Links',
  footer_policies_heading: 'Services',
  copyright_text: 'Copyright © 2026 | Ayuntra Nutrition',
  footer_quick_links: [
    { id: 'ql-home', label: 'Home', url: '/', is_active: true },
    { id: 'ql-about', label: 'About', url: '/about', is_active: true },
    { id: 'ql-products', label: 'Products', url: '/shop', is_active: true },
    { id: 'ql-contact', label: 'Contact', url: '/contact', is_active: true },
  ],
  social_links: [
    { id: 'soc-youtube', platform: 'youtube', label: 'YouTube', url: 'https://youtube.com', is_active: true },
    { id: 'soc-facebook', platform: 'facebook', label: 'Facebook', url: 'https://facebook.com', is_active: true },
    { id: 'soc-instagram', platform: 'instagram', label: 'Instagram', url: 'https://instagram.com', is_active: true },
    { id: 'soc-threads', platform: 'threads', label: 'Threads', url: 'https://threads.net', is_active: true },
    { id: 'soc-whatsapp', platform: 'whatsapp', label: 'WhatsApp', url: 'https://wa.me/919311047121', is_active: true },
  ],
};

function getSettings() {
  const stored = JSON.parse(db.prepare("SELECT value_json FROM settings WHERE key = 'store_settings'").get().value_json);
  return {
    ...DEFAULT_FOOTER_SETTINGS,
    ...stored,
    footer_quick_links: Array.isArray(stored.footer_quick_links) ? stored.footer_quick_links : DEFAULT_FOOTER_SETTINGS.footer_quick_links,
    social_links: Array.isArray(stored.social_links) ? stored.social_links : DEFAULT_FOOTER_SETTINGS.social_links,
  };
}
function getSecrets() {
  return JSON.parse(db.prepare("SELECT value_json FROM settings WHERE key = 'razorpay_secrets'").get().value_json);
}

function serializeProduct(row, full = false) {
  const price = row.sale_price !== null ? Number(row.sale_price) : Number(row.regular_price);
  const out = {
    id: row.id,
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    short_description: row.short_description,
    price,
    regular_price: Number(row.regular_price),
    sale_price: row.sale_price !== null ? Number(row.sale_price) : null,
    stock_quantity: row.stock_quantity,
    in_stock: row.stock_quantity > 0,
    featured: Boolean(row.featured),
    status: row.status,
    rating: Number(row.rating),
    review_count: row.review_count,
    images: JSON.parse(row.images_json || '[]'),
    categories: [],
    variants: JSON.parse(row.variants_json || '[]'),
    addons: JSON.parse(row.addons_json || '[]'),
    tax_rate_percent: Number(row.tax_rate_percent),
    deleted_at: row.deleted_at,
  };
  if (full) {
    out.description = row.description;
    out.ingredients = row.ingredients;
    out.dosage = row.dosage;
    out.lab_report_url = row.lab_report_url;
    out.hsn_code = row.hsn_code;
    out.seo_title = row.seo_title;
    out.seo_description = row.seo_description;
    out.supplement_facts = JSON.parse(row.supplement_facts_json || '[]');
    out.faqs = JSON.parse(row.faqs_json || '[]');
    out.detail_sections = JSON.parse(row.detail_sections_json || '[]');
    out.reviews = db
      .prepare('SELECT id, author_name, rating, title, comment, verified_purchase, created_at FROM product_reviews WHERE product_id = ? ORDER BY id DESC')
      .all(row.id);
  }
  return out;
}

function loadCart(req, userId = null) {
  const token = String(req.headers['x-ayuntra-cart-token'] || '').trim() || crypto.randomBytes(16).toString('hex');
  const row = db.prepare('SELECT * FROM carts WHERE cart_token = ?').get(token);
  if (!row) {
    return { cart_token: token, user_id: userId, items: {}, coupon_code: null };
  }
  return {
    cart_token: token,
    user_id: userId || row.user_id,
    items: JSON.parse(row.items_json || '{}'),
    coupon_code: row.coupon_code || null,
  };
}

function saveCart(cart) {
  db.prepare(`
    INSERT INTO carts (cart_token, user_id, items_json, coupon_code, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(cart_token) DO UPDATE SET user_id = excluded.user_id, items_json = excluded.items_json, coupon_code = excluded.coupon_code, updated_at = excluded.updated_at
  `).run(cart.cart_token, cart.user_id || null, JSON.stringify(cart.items), cart.coupon_code || null, new Date().toISOString());
}

function computeCartTotals(cart, state = '', paymentMethod = 'razorpay') {
  const lineItems = [];
  let subtotal = 0;
  let taxTotal = 0;

  for (const entry of Object.values(cart.items)) {
    const prod = db.prepare('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL').get(entry.product_id);
    if (!prod) continue;
    const variants = JSON.parse(prod.variants_json || '[]');
    const variant = entry.variant_id ? variants.find((v) => Number(v.id) === Number(entry.variant_id)) : null;
    const baseUnitPrice = variant ? Number(variant.price) : prod.sale_price !== null ? Number(prod.sale_price) : Number(prod.regular_price);

    const productAddons = JSON.parse(prod.addons_json || '[]');
    const selectedIds = Array.isArray(entry.addon_ids) ? entry.addon_ids.map(String) : [];
    const matchedAddons = productAddons.filter((a) => a.is_active !== false && selectedIds.includes(String(a.id)));
    const addonsTotal = matchedAddons.reduce((sum, a) => sum + Number(a.price || 0), 0);
    const unitPrice = Math.round((baseUnitPrice + addonsTotal) * 100) / 100;

    const qty = Math.max(1, Math.min(20, Math.floor(Number(entry.quantity || 1))));
    if (entry.variant_id && !variant) continue;
    const lineSub = Math.round(unitPrice * qty * 100) / 100;
    const taxRate = Math.max(0, Math.min(28, Number(prod.tax_rate_percent ?? 18)));
    subtotal += lineSub;

    const imgs = JSON.parse(prod.images_json || '[]');
    lineItems.push({
      item_key: entry.item_key,
      product_id: prod.id,
      variant_id: entry.variant_id || null,
      variant_label: variant?.label || null,
      addons: matchedAddons,
      addons_total: Math.round(addonsTotal * 100) / 100,
      name: prod.name,
      slug: prod.slug,
      price: unitPrice,
      quantity: qty,
      line_total: lineSub,
      tax_rate_percent: taxRate,
      image_url: variant?.image_url || imgs[0] || '',
    });
  }

  let discountTotal = 0;
  let couponError = null;
  if (cart.coupon_code) {
    const coupon = db.prepare('SELECT * FROM coupons WHERE code = ? AND is_active = 1 AND deleted_at IS NULL').get(cart.coupon_code.toUpperCase());
    if (!coupon) {
      couponError = 'Coupon code is invalid or inactive.';
    } else if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
      couponError = `Coupon ${coupon.code} has expired.`;
    } else if (coupon.max_uses !== null && Number(coupon.used_count) >= Number(coupon.max_uses)) {
      couponError = `Coupon ${coupon.code} has reached its usage limit.`;
    } else if (subtotal < Number(coupon.minimum_amount)) {
      couponError = `Minimum subtotal of ₹${coupon.minimum_amount} required for ${coupon.code}.`;
    } else if (coupon.discount_type === 'percent') {
      const pct = Math.max(0, Math.min(100, Number(coupon.amount || 0)));
      discountTotal = Math.min(subtotal, Math.round(subtotal * (pct / 100) * 100) / 100);
    } else {
      discountTotal = Math.max(0, Math.min(subtotal, Number(coupon.amount || 0)));
    }
  }

  // EC-07: Compute GST proportionally on discounted taxable value
  const discountRatio = subtotal > 0 ? Math.max(0, (subtotal - discountTotal) / subtotal) : 1;
  for (const li of lineItems) {
    const taxableLine = li.line_total * discountRatio;
    taxTotal += Math.round(taxableLine * (li.tax_rate_percent / 100) * 100) / 100;
  }

  // EC-08: Match active shipping rule by state_codes and subtotal range (prioritizing state-specific over '*')
  const allRules = db.prepare('SELECT * FROM shipping_rules WHERE is_active = 1 AND deleted_at IS NULL ORDER BY id ASC').all();
  const stateLower = String(state || '').trim().toLowerCase();
  const matchingRules = allRules.filter((r) => {
    const minOk = subtotal >= Number(r.min_order_amount || 0);
    const maxOk = r.max_order_amount === null || r.max_order_amount === undefined || subtotal <= Number(r.max_order_amount);
    if (!minOk || !maxOk) return false;
    const sc = String(r.state_codes || '*').trim();
    if (sc === '*') return true;
    if (!stateLower) return false;
    const list = sc.split(',').map((s) => s.trim().toLowerCase());
    return list.includes(stateLower);
  });
  matchingRules.sort((a, b) => (a.state_codes === '*' ? 1 : 0) - (b.state_codes === '*' ? 1 : 0));
  const rule = matchingRules[0] || allRules[0];

  let shippingTotal = 0;
  let codFee = 0;
  let codAvailable = true;
  if (rule && subtotal > 0) {
    shippingTotal = rule.free_shipping_threshold !== null && subtotal >= Number(rule.free_shipping_threshold) ? 0 : Number(rule.flat_rate);
    codAvailable = Boolean(rule.cod_available);
    if (paymentMethod === 'cod' && codAvailable) {
      codFee = Number(rule.cod_fee);
    }
  }

  const grandTotal = Math.max(0, Math.round((subtotal - discountTotal + taxTotal + shippingTotal + codFee) * 100) / 100);
  return {
    cart_token: cart.cart_token,
    items: lineItems,
    coupon_code: couponError ? null : cart.coupon_code,
    coupon_error: couponError,
    subtotal: Math.round(subtotal * 100) / 100,
    discount_total: Math.round(discountTotal * 100) / 100,
    tax_total: Math.round(taxTotal * 100) / 100,
    shipping_total: Math.round(shippingTotal * 100) / 100,
    cod_fee: Math.round(codFee * 100) / 100,
    cod_available: codAvailable,
    grand_total: grandTotal,
    free_shipping_threshold: rule ? Number(rule.free_shipping_threshold || 999) : 999,
    estimated_days: rule?.estimated_days || '2-4 business days',
  };
}

function decrementProductAndVariantStock(productId, variantId, qty) {
  const upd = db
    .prepare('UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ? AND stock_quantity >= ? AND deleted_at IS NULL')
    .run(qty, productId, qty);
  if (upd.changes === 0) return false;

  if (variantId) {
    const prod = db.prepare('SELECT variants_json FROM products WHERE id = ?').get(productId);
    const variants = JSON.parse(prod?.variants_json || '[]');
    const idx = variants.findIndex((v) => Number(v.id) === Number(variantId));
    if (idx !== -1) {
      const curr = Number(variants[idx].stock_qty ?? 0);
      if (curr < qty) {
        // Rollback product stock
        db.prepare('UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?').run(qty, productId);
        return false;
      }
      variants[idx].stock_qty = curr - qty;
      variants[idx].in_stock = variants[idx].stock_qty > 0;
      db.prepare('UPDATE products SET variants_json = ? WHERE id = ?').run(JSON.stringify(variants), productId);
    }
  }
  return true;
}

function restoreProductAndVariantStock(productId, variantId, qty) {
  db.prepare('UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?').run(qty, productId);
  if (variantId) {
    const prod = db.prepare('SELECT variants_json FROM products WHERE id = ?').get(productId);
    const variants = JSON.parse(prod?.variants_json || '[]');
    const idx = variants.findIndex((v) => Number(v.id) === Number(variantId));
    if (idx !== -1) {
      variants[idx].stock_qty = Number(variants[idx].stock_qty ?? 0) + qty;
      variants[idx].in_stock = variants[idx].stock_qty > 0;
      db.prepare('UPDATE products SET variants_json = ? WHERE id = ?').run(JSON.stringify(variants), productId);
    }
  }
}

function getAdminLastSeenOrderId() {
  const row = db.prepare("SELECT value_json FROM settings WHERE key = 'admin_last_seen_order_id'").get();
  if (!row) return 0;
  try {
    return Number(JSON.parse(row.value_json)?.id || 0);
  } catch {
    return 0;
  }
}

function setAdminLastSeenOrderId(orderId) {
  db.prepare(
    "INSERT INTO settings (key, value_json) VALUES ('admin_last_seen_order_id', ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json",
  ).run(JSON.stringify({ id: Number(orderId || 0), updated_at: new Date().toISOString() }));
}

function summarizeOrderForNotification(row, lastSeenId = 0) {
  const billing = JSON.parse(row.billing_json || '{}');
  const items = JSON.parse(row.items_json || '[]');
  const itemCount = items.reduce((s, it) => s + Number(it.quantity || 1), 0);
  const firstItem = items[0]?.name || 'Order items';
  const itemsSummary = items.length > 1 ? `${firstItem} + ${items.length - 1} more` : `${firstItem}${items[0]?.quantity > 1 ? ` × ${items[0].quantity}` : ''}`;
  const customerName = [billing.first_name, billing.last_name].filter(Boolean).join(' ').trim() || billing.email || 'Guest Customer';
  return {
    id: row.id,
    order_number: row.order_number,
    customer_name: customerName,
    customer_email: billing.email || '',
    customer_phone: billing.phone || '',
    status: row.status,
    payment_method: row.payment_method,
    payment_status: row.payment_status,
    grand_total: Number(row.grand_total),
    item_count: itemCount,
    items_summary: itemsSummary,
    created_at: row.created_at,
    is_new: Number(row.id) > lastSeenId,
  };
}

function serializeOrder(row, publicOnly = false) {
  const history = db
    .prepare(`SELECT * FROM order_status_history WHERE order_id = ? ${publicOnly ? 'AND is_public = 1' : ''} ORDER BY id ASC`)
    .all(row.id);
  return {
    id: row.id,
    order_number: row.order_number,
    user_id: row.user_id,
    status: row.status,
    payment_method: row.payment_method,
    payment_status: row.payment_status,
    subtotal: Number(row.subtotal),
    discount_total: Number(row.discount_total),
    tax_total: Number(row.tax_total),
    shipping_total: Number(row.shipping_total),
    cod_fee: Number(row.cod_fee),
    grand_total: Number(row.grand_total),
    coupon_code: row.coupon_code,
    tracking_number: row.tracking_number,
    courier_name: row.courier_name,
    billing: JSON.parse(row.billing_json || '{}'),
    items: JSON.parse(row.items_json || '[]'),
    history,
    created_at: row.created_at,
  };
}

const server = http.createServer(async (req, res) => {
  res.__req = req;
  if (req.method === 'OPTIONS') {
    res.writeHead(204, securityHeaders(req));
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const pathname = url.pathname;
  const ip = req.socket.remoteAddress || '127.0.0.1';

  // Cloud health check
  if (pathname === '/health' || pathname === '/') {
    return ok(res, { status: 'ok', service: 'ayuntra-api' });
  }

  // Serve uploaded local files
  if (pathname.startsWith('/uploads/')) {
    const safeName = path.basename(pathname);
    const filePath = path.join(UPLOADS_DIR, safeName);
    if (fs.existsSync(filePath)) {
      const ext = path.extname(safeName).toLowerCase();
      const mimeMap = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp',
        '.avif': 'image/avif',
        '.svg': 'image/svg+xml',
        '.mp4': 'video/mp4',
        '.webm': 'video/webm',
        '.ogg': 'video/ogg',
      };
      res.writeHead(200, {
        'Content-Type': mimeMap[ext] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Access-Control-Allow-Origin': getCorsOrigin(req),
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  // XML Sitemap
  if (pathname === '/ayuntra-sitemap.xml') {
    const prods = db.prepare("SELECT slug FROM products WHERE status = 'publish' AND deleted_at IS NULL").all();
    const urls = ['', 'shop', 'about', 'contact', 'faqs', 'blog', 'track-order', ...prods.map((p) => `product/${p.slug}`)];
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
    res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>https://ayuntranutrition.com/${u}</loc></url>`).join('')}</urlset>`);
    return;
  }

  const prefix = '/wp-json/ayuntra/v1';
  if (!pathname.startsWith(prefix)) {
    return fail(res, 'not_found', 'Endpoint not found.', 404);
  }
  const route = pathname.slice(prefix.length) || '/';

  try {
    // ── BOOTSTRAP ──
    if (req.method === 'GET' && route === '/bootstrap') {
      const sections = db
        .prepare('SELECT * FROM homepage_sections WHERE is_enabled = 1 AND deleted_at IS NULL AND published_snapshot_json IS NOT NULL ORDER BY sort_order ASC')
        .all()
        .map((s) => ({
          id: s.id,
          section_key: s.section_key,
          title: s.title,
          sort_order: s.sort_order,
          is_enabled: Boolean(s.is_enabled),
          content: JSON.parse(s.published_snapshot_json),
          responsive: JSON.parse(s.responsive_json || '{}'),
        }));
      const nav_items = db
        .prepare("SELECT id, slug, title, subtitle, body AS url, media_url, sort_order, is_active, meta_json FROM cms_items WHERE item_type = 'nav_item' AND is_active = 1 AND deleted_at IS NULL ORDER BY sort_order ASC, id ASC")
        .all()
        .map((n) => ({ ...n, meta: JSON.parse(n.meta_json || '{}') }));
      const banners = db
        .prepare("SELECT id, title, subtitle, body AS link_url, media_url, meta_json FROM cms_items WHERE item_type = 'banner' AND is_active = 1 AND deleted_at IS NULL ORDER BY sort_order ASC")
        .all()
        .map((b) => ({ ...b, meta: JSON.parse(b.meta_json || '{}') }));
      const policy_pages = db
        .prepare("SELECT id, item_type, slug, title, subtitle, sort_order, is_active FROM cms_items WHERE item_type = 'page_content' AND is_active = 1 AND deleted_at IS NULL AND slug != 'about' ORDER BY sort_order ASC, id ASC")
        .all();
      return ok(res, { settings: getSettings(), sections, nav_items, banners, policy_pages });
    }

    // ── PRODUCTS ──
    if (req.method === 'GET' && route === '/products') {
      const page = Math.max(1, Number(url.searchParams.get('page') || 1));
      const perPage = Math.min(100, Math.max(1, Number(url.searchParams.get('per_page') || 12)));
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const featured = url.searchParams.get('featured');
      const inStock = url.searchParams.get('in_stock');
      const minPrice = Number(url.searchParams.get('min_price') || 0);
      const maxPrice = Number(url.searchParams.get('max_price') || 999999);
      const sort = url.searchParams.get('sort') || 'newest';

      let rows = db.prepare("SELECT * FROM products WHERE status = 'publish' AND deleted_at IS NULL").all().map((r) => serializeProduct(r, false));
      if (search) rows = rows.filter((p) => p.name.toLowerCase().includes(search) || p.short_description.toLowerCase().includes(search));
      if (featured === 'true' || featured === '1') rows = rows.filter((p) => p.featured);
      if (inStock === 'true' || inStock === '1') rows = rows.filter((p) => p.in_stock);
      rows = rows.filter((p) => p.price >= minPrice && p.price <= maxPrice);

      if (sort === 'price_asc') rows.sort((a, b) => a.price - b.price);
      else if (sort === 'price_desc') rows.sort((a, b) => b.price - a.price);
      else if (sort === 'rating') rows.sort((a, b) => b.rating - a.rating);
      else rows.sort((a, b) => b.id - a.id);

      const total = rows.length;
      const paged = rows.slice((page - 1) * perPage, page * perPage);
      return ok(res, paged, { page, per_page: perPage, total, total_pages: Math.max(1, Math.ceil(total / perPage)) });
    }

    const prodMatch = route.match(/^\/products\/([a-zA-Z0-9\-_]+)$/);
    if (req.method === 'GET' && prodMatch) {
      const row = db.prepare("SELECT * FROM products WHERE slug = ? AND status = 'publish' AND deleted_at IS NULL").get(prodMatch[1]);
      if (!row) return fail(res, 'product_not_found', 'Product not found.', 404);
      const product = serializeProduct(row, true);
      const related = db
        .prepare("SELECT * FROM products WHERE id != ? AND status = 'publish' AND deleted_at IS NULL LIMIT 4")
        .all(row.id)
        .map((r) => serializeProduct(r, false));
      const reviews = db
        .prepare('SELECT id, author_name, rating, title, comment, verified_purchase, created_at FROM product_reviews WHERE product_id = ? ORDER BY id DESC')
        .all(row.id);
      return ok(res, { ...product, related, reviews });
    }

    // EC-03: Product Reviews (GET & POST)
    const revMatch = route.match(/^\/products\/([a-zA-Z0-9\-_]+)\/reviews$/);
    if (revMatch && req.method === 'GET') {
      const prod = db.prepare("SELECT id FROM products WHERE slug = ? AND deleted_at IS NULL").get(revMatch[1]);
      if (!prod) return fail(res, 'product_not_found', 'Product not found.', 404);
      return ok(res, db.prepare('SELECT id, author_name, rating, title, comment, verified_purchase, created_at FROM product_reviews WHERE product_id = ? ORDER BY id DESC').all(prod.id));
    }
    if (revMatch && req.method === 'POST') {
      const user = requireAuth(req, res);
      if (!user) return;
      const prod = db.prepare("SELECT id FROM products WHERE slug = ? AND deleted_at IS NULL").get(revMatch[1]);
      if (!prod) return fail(res, 'product_not_found', 'Product not found.', 404);
      const body = await readJson(req);
      const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating || 5))));
      const title = sanitizeText(body.title || '');
      const comment = sanitizeText(body.comment || '');
      if (comment.length < 5) return fail(res, 'validation_error', 'Review comment must be at least 5 characters.', 422);
      const orders = db.prepare("SELECT items_json FROM orders WHERE user_id = ? AND status != 'cancelled'").all(user.id);
      const verified = orders.some((o) => JSON.parse(o.items_json || '[]').some((i) => Number(i.product_id) === prod.id)) ? 1 : 0;
      db.prepare('INSERT INTO product_reviews (product_id, user_id, author_name, rating, title, comment, verified_purchase, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        prod.id,
        user.id,
        user.name,
        rating,
        title,
        comment,
        verified,
        new Date().toISOString(),
      );
      const stats = db.prepare('SELECT AVG(rating) AS avg_r, COUNT(*) AS cnt FROM product_reviews WHERE product_id = ?').get(prod.id);
      db.prepare('UPDATE products SET rating = ?, review_count = ? WHERE id = ?').run(Math.round(Number(stats.avg_r) * 10) / 10, stats.cnt, prod.id);
      return ok(res, db.prepare('SELECT id, author_name, rating, title, comment, verified_purchase, created_at FROM product_reviews WHERE product_id = ? ORDER BY id DESC').all(prod.id), undefined, 201);
    }

    // EC-05: Out-of-stock notify me
    const notifyStockMatch = route.match(/^\/products\/(\d+)\/notify-stock$/);
    if (notifyStockMatch && req.method === 'POST') {
      const pid = Number(notifyStockMatch[1]);
      const body = await readJson(req);
      const email = sanitizeText(body.email).toLowerCase();
      if (!email.includes('@')) return fail(res, 'invalid_email', 'Valid email address required.', 422);
      db.prepare('INSERT OR IGNORE INTO stock_alerts (product_id, variant_id, email, created_at) VALUES (?, ?, ?, ?)').run(
        pid,
        body.variant_id ? Number(body.variant_id) : null,
        email,
        new Date().toISOString(),
      );
      return ok(res, { subscribed: true, email }, undefined, 201);
    }

    // ── BLOG & PUBLIC CMS ──
    if (req.method === 'GET' && route === '/blog') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      let posts = db.prepare("SELECT * FROM blog_posts WHERE status = 'publish' AND deleted_at IS NULL ORDER BY id DESC").all();
      if (search) posts = posts.filter((p) => p.title.toLowerCase().includes(search) || p.excerpt.toLowerCase().includes(search));
      return ok(res, posts);
    }

    const blogMatch = route.match(/^\/blog\/([a-zA-Z0-9\-_]+)$/);
    if (req.method === 'GET' && blogMatch) {
      const post = db.prepare("SELECT * FROM blog_posts WHERE slug = ? AND status = 'publish' AND deleted_at IS NULL").get(blogMatch[1]);
      if (!post) return fail(res, 'post_not_found', 'Article not found.', 404);
      return ok(res, post);
    }

    if (req.method === 'GET' && route === '/cms/faqs') {
      return ok(res, db.prepare("SELECT * FROM cms_items WHERE item_type = 'faq' AND is_active = 1 AND deleted_at IS NULL ORDER BY sort_order ASC").all());
    }
    if (req.method === 'GET' && route === '/cms/testimonials') {
      return ok(res, db.prepare("SELECT * FROM cms_items WHERE item_type = 'testimonial' AND is_active = 1 AND deleted_at IS NULL ORDER BY sort_order ASC").all().map((t) => ({ ...t, meta: JSON.parse(t.meta_json || '{}') })));
    }
    if (req.method === 'GET' && route === '/cms/pages') {
      return ok(res, db.prepare("SELECT id, item_type, slug, title, subtitle, sort_order, is_active FROM cms_items WHERE item_type = 'page_content' AND is_active = 1 AND deleted_at IS NULL ORDER BY sort_order ASC, id ASC").all());
    }
    const pageMatch = route.match(/^\/cms\/pages\/([a-zA-Z0-9\-_]+)$/);
    if (req.method === 'GET' && pageMatch) {
      const row = db.prepare("SELECT * FROM cms_items WHERE item_type = 'page_content' AND slug = ? AND is_active = 1 AND deleted_at IS NULL").get(pageMatch[1]);
      if (!row) return fail(res, 'page_not_found', 'Page not found.', 404);
      return ok(res, row);
    }

    if (req.method === 'POST' && route === '/contact') {
      if (!checkRateLimit(ip, 'contact', 10, 60_000)) return fail(res, 'rate_limited', 'Too many requests.', 429);
      const body = await readJson(req);
      const name = sanitizeText(body.name);
      const email = sanitizeText(body.email);
      const subject = sanitizeText(body.subject || 'General Inquiry');
      const message = sanitizeText(body.message);
      if (!name || !email || !message) return fail(res, 'validation_error', 'Name, email, and message are required.', 422);
      db.prepare('INSERT INTO contact_submissions (name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?)').run(name, email, subject, message, new Date().toISOString());
      return ok(res, { submitted: true });
    }

    if (req.method === 'POST' && route === '/newsletter') {
      const body = await readJson(req);
      const email = sanitizeText(body.email).toLowerCase();
      if (!email.includes('@')) return fail(res, 'invalid_email', 'Valid email required.', 422);
      db.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email, created_at) VALUES (?, ?)').run(email, new Date().toISOString());
      return ok(res, { subscribed: true, email });
    }

    // ── AUTH & ACCOUNT ──
    if (req.method === 'POST' && route === '/auth/register') {
      if (!checkRateLimit(ip, 'register', 15, 60_000)) return fail(res, 'rate_limited', 'Too many attempts.', 429);
      const body = await readJson(req);
      const name = sanitizeText(body.name);
      const email = sanitizeText(body.email).toLowerCase();
      const phone = sanitizeText(body.phone || '');
      const password = String(body.password || '');
      if (!name || !email.includes('@') || password.length < 8) {
        return fail(res, 'validation_error', 'Name, valid email, and password (8+ chars) required.', 422);
      }
      if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
        return fail(res, 'email_exists', 'Email is already registered.', 409);
      }
      const info = db
        .prepare('INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(name, email, phone, hashPassword(password), 'customer', new Date().toISOString());
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
      const token = signToken({ id: user.id, role: user.role });
      setSessionCookie(res, token);
      return ok(res, { token, user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, capabilities: [] } }, undefined, 201);
    }

    if (req.method === 'POST' && route === '/auth/login') {
      if (!checkRateLimit(ip, 'login', 25, 60_000)) return fail(res, 'rate_limited', 'Too many login attempts.', 429);
      const body = await readJson(req);
      const email = sanitizeText(body.email).toLowerCase();
      const password = String(body.password || '');
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      if (!user || !verifyPassword(password, user.password_hash)) {
        return fail(res, 'invalid_credentials', 'Invalid email or password.', 401);
      }
      const token = signToken({ id: user.id, role: user.role });
      const roleRow = getRoleRecord(user.role);
      setSessionCookie(res, token);
      return ok(res, {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          role_name: roleRow?.name || user.role,
          address: JSON.parse(user.address_json || '{}'),
          capabilities: getRoleCapabilities(user.role),
        },
      });
    }

    if (req.method === 'POST' && route === '/auth/logout') {
      revokeToken(extractRequestToken(req));
      clearSessionCookie(res);
      return ok(res, { logged_out: true });
    }

    // EC-13: Forgot & Reset Password + Account Password Change
    if (req.method === 'POST' && route === '/auth/forgot-password') {
      if (!checkRateLimit(ip, 'forgot_pw', 10, 60_000)) return fail(res, 'rate_limited', 'Too many requests.', 429);
      const body = await readJson(req);
      const email = sanitizeText(body.email).toLowerCase();
      const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      let resetToken = null;
      if (user) {
        resetToken = crypto.randomBytes(16).toString('hex');
        db.prepare('INSERT OR REPLACE INTO password_resets (token, user_id, expires_at) VALUES (?, ?, ?)').run(
          resetToken,
          user.id,
          new Date(Date.now() + 30 * 60_000).toISOString(),
        );
      }
      return ok(res, {
        sent: true,
        message: 'If an account matches this email, password reset instructions have been generated.',
        dev_reset_token: process.env.NODE_ENV === 'production' ? undefined : resetToken,
      });
    }

    if (req.method === 'POST' && route === '/auth/reset-password') {
      if (!checkRateLimit(ip, 'reset_pw', 10, 60_000)) return fail(res, 'rate_limited', 'Too many reset attempts.', 429);
      const body = await readJson(req);
      const token = sanitizeText(body.token);
      const newPassword = String(body.new_password || '');
      if (!token || newPassword.length < 8) {
        return fail(res, 'validation_error', 'Reset token and password (8+ chars) required.', 422);
      }
      const row = db.prepare('SELECT * FROM password_resets WHERE token = ?').get(token);
      if (!row || new Date(row.expires_at).getTime() < Date.now()) {
        return fail(res, 'invalid_token', 'Reset token is invalid or expired.', 400);
      }
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), row.user_id);
      db.prepare('DELETE FROM password_resets WHERE token = ?').run(token);
      clearSessionCookie(res);
      return ok(res, { reset: true });
    }

    if (req.method === 'POST' && route === '/account/change-password') {
      const user = requireAuth(req, res);
      if (!user) return;
      const body = await readJson(req);
      const currentPw = String(body.current_password || '');
      const newPw = String(body.new_password || '');
      const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id);
      if (!row || !verifyPassword(currentPw, row.password_hash)) {
        return fail(res, 'invalid_credentials', 'Current password is incorrect.', 401);
      }
      if (newPw.length < 8) {
        return fail(res, 'validation_error', 'New password must be at least 8 characters.', 422);
      }
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPw), user.id);
      return ok(res, { updated: true });
    }
    if (req.method === 'GET' && route === '/auth/me') {
      const user = requireAuth(req, res);
      if (!user) return;
      return ok(res, user);
    }

    if (req.method === 'PATCH' && route === '/account/profile') {
      const user = requireAuth(req, res);
      if (!user) return;
      const body = await readJson(req);
      const name = body.name ? sanitizeText(body.name) : user.name;
      const phone = body.phone !== undefined ? sanitizeText(body.phone) : user.phone;
      const address = body.address ? JSON.stringify(body.address) : JSON.stringify(user.address || {});
      db.prepare('UPDATE users SET name = ?, phone = ?, address_json = ? WHERE id = ?').run(name, phone, address, user.id);
      return ok(res, { ...user, name, phone, address: JSON.parse(address) });
    }

    // ── WISHLIST ──
    if (route === '/wishlist' && req.method === 'GET') {
      const user = requireAuth(req, res);
      if (!user) return;
      db.prepare("DELETE FROM wishlist WHERE user_id = ? AND product_id NOT IN (SELECT id FROM products WHERE status = 'publish' AND deleted_at IS NULL)").run(user.id);
      const rows = db
        .prepare("SELECT w.product_id FROM wishlist w INNER JOIN products p ON p.id = w.product_id WHERE w.user_id = ? AND p.status = 'publish' AND p.deleted_at IS NULL ORDER BY w.id DESC")
        .all(user.id);
      return ok(res, rows.map((r) => Number(r.product_id)));
    }
    if (route === '/wishlist' && req.method === 'POST') {
      const user = requireAuth(req, res);
      if (!user) return;
      const body = await readJson(req);
      const pid = Number(body.product_id);
      if (!pid || !Number.isFinite(pid)) {
        return fail(res, 'invalid_product', 'Invalid product id.', 422);
      }
      const prodExists = db.prepare("SELECT id FROM products WHERE id = ? AND status = 'publish' AND deleted_at IS NULL").get(pid);
      if (!prodExists) {
        db.prepare('DELETE FROM wishlist WHERE product_id = ?').run(pid);
        return fail(res, 'product_not_found', 'Product is not available.', 404);
      }
      const exists = db.prepare('SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?').get(user.id, pid);
      if (exists) {
        db.prepare('DELETE FROM wishlist WHERE id = ?').run(exists.id);
        return ok(res, { product_id: pid, wishlisted: false });
      }
      db.prepare('INSERT INTO wishlist (user_id, product_id, created_at) VALUES (?, ?, ?)').run(user.id, pid, new Date().toISOString());
      return ok(res, { product_id: pid, wishlisted: true });
    }

    // ── CART & CHECKOUT ──
    if (req.method === 'GET' && route === '/cart') {
      const user = getAuthUser(req);
      const cart = loadCart(req, user?.id);
      return ok(res, computeCartTotals(cart));
    }

    if (req.method === 'POST' && route === '/cart/items') {
      const user = getAuthUser(req);
      const body = await readJson(req);
      const pid = Number(body.product_id);
      const vid = body.variant_id ? Number(body.variant_id) : null;
      const addonIds = Array.isArray(body.addon_ids) ? body.addon_ids.map(String).sort() : [];
      const rawQty = Number(body.quantity ?? 1);
      if (!Number.isFinite(rawQty) || rawQty <= 0) {
        return fail(res, 'validation_error', 'Quantity must be a positive integer.', 422);
      }
      const qty = Math.max(1, Math.min(20, Math.floor(rawQty)));

      const prod = db.prepare('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL').get(pid);
      if (!prod || prod.stock_quantity <= 0) return fail(res, 'out_of_stock', 'Product is currently out of stock.', 409);

      const variants = JSON.parse(prod.variants_json || '[]');
      const variant = vid ? variants.find((v) => Number(v.id) === vid) : null;
      if (vid && (!variant || !variant.in_stock || Number(variant.stock_qty ?? 0) <= 0)) {
        return fail(res, 'out_of_stock', 'Selected pack size is currently out of stock.', 409);
      }

      const cart = loadCart(req, user?.id);
      const addonSuffix = addonIds.length ? `:${addonIds.join(',')}` : '';
      const key = `${pid}:${vid || 0}${addonSuffix}`;
      const newQty = (cart.items[key]?.quantity || 0) + qty;
      const maxAvail = variant ? Math.min(prod.stock_quantity, Number(variant.stock_qty ?? prod.stock_quantity)) : prod.stock_quantity;
      if (newQty > maxAvail) return fail(res, 'insufficient_stock', `Only ${maxAvail} units available.`, 409);

      cart.items[key] = { item_key: key, product_id: pid, variant_id: vid, addon_ids: addonIds, quantity: newQty };
      saveCart(cart);
      return ok(res, computeCartTotals(cart));
    }

    const cartItemMatch = route.match(/^\/cart\/items\/([^/]+)$/);
    if (cartItemMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = getAuthUser(req);
      const body = await readJson(req);
      const cart = loadCart(req, user?.id);
      const rawKey = cartItemMatch[1];
      const decodedKey = decodeURIComponent(rawKey);
      const key = cart.items[decodedKey] ? decodedKey : rawKey;
      if (!cart.items[key]) return fail(res, 'item_not_found', 'Item not in cart.', 404);
      const rawQty = Number(body.quantity ?? 0);
      if (!Number.isFinite(rawQty)) return fail(res, 'validation_error', 'Invalid quantity.', 422);
      const qty = Math.floor(rawQty);
      if (qty <= 0) delete cart.items[key];
      else cart.items[key].quantity = Math.min(20, qty);
      saveCart(cart);
      return ok(res, computeCartTotals(cart));
    }
    if (cartItemMatch && req.method === 'DELETE') {
      const user = getAuthUser(req);
      const cart = loadCart(req, user?.id);
      const rawKey = cartItemMatch[1];
      const decodedKey = decodeURIComponent(rawKey);
      delete cart.items[decodedKey];
      delete cart.items[rawKey];
      saveCart(cart);
      return ok(res, computeCartTotals(cart));
    }

    if (req.method === 'POST' && route === '/cart/coupon') {
      const user = getAuthUser(req);
      const body = await readJson(req);
      const code = sanitizeText(body.code).toUpperCase();
      const cart = loadCart(req, user?.id);
      cart.coupon_code = code;
      const totals = computeCartTotals(cart);
      if (totals.coupon_error) return fail(res, 'coupon_ineligible', totals.coupon_error, 422);
      saveCart(cart);
      return ok(res, totals);
    }
    if (req.method === 'DELETE' && route === '/cart/coupon') {
      const user = getAuthUser(req);
      const cart = loadCart(req, user?.id);
      cart.coupon_code = null;
      saveCart(cart);
      return ok(res, computeCartTotals(cart));
    }

    if (req.method === 'POST' && route === '/checkout/quote') {
      const user = getAuthUser(req);
      const body = await readJson(req);
      const cart = loadCart(req, user?.id);
      return ok(res, computeCartTotals(cart, body.state || '', body.payment_method || 'razorpay'));
    }

    if (req.method === 'POST' && route === '/checkout/create-order') {
      const user = getAuthUser(req);
      const body = await readJson(req);
      const addr = body.shipping_address || {};
      const method = body.payment_method === 'cod' ? 'cod' : 'razorpay';
      const settings = getSettings();

      if (method === 'cod' && settings.cod_enabled === false) {
        return fail(res, 'gateway_disabled', 'Cash on Delivery is currently disabled.', 400);
      }
      if (method === 'razorpay' && settings.razorpay_enabled === false) {
        return fail(res, 'gateway_disabled', 'Razorpay online payments are currently disabled.', 400);
      }
      if (!addr.first_name || !addr.email || !addr.phone || !addr.address_1 || !addr.city || !addr.state || !addr.postcode) {
        return fail(res, 'validation_error', 'Complete shipping address is required.', 422);
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(addr.email).trim())) {
        return fail(res, 'validation_error', 'Please enter a valid email address.', 422);
      }
      if (!/^(?:\+91[\s-]?)?[6-9]\d{9}$/.test(String(addr.phone).replace(/[\s-]/g, ''))) {
        return fail(res, 'validation_error', 'Please enter a valid 10-digit Indian mobile number.', 422);
      }
      if (!/^[1-9][0-9]{5}$/.test(String(addr.postcode).trim())) {
        return fail(res, 'validation_error', 'Please enter a valid 6-digit Indian PIN code.', 422);
      }

      const clientRequestId = sanitizeText(body.client_request_id || '');
      if (clientRequestId && method === 'razorpay') {
        const recentPending = db
          .prepare("SELECT * FROM orders WHERE status = 'pending' AND payment_method = 'razorpay' AND billing_json LIKE ? ORDER BY id DESC LIMIT 1")
          .get(`%${clientRequestId}%`);
        if (recentPending) {
          return ok(res, {
            order_id: recentPending.id,
            order_number: recentPending.order_number,
            payment_method: 'razorpay',
            payment_status: recentPending.payment_status,
            razorpay_order_id: recentPending.razorpay_order_id,
            razorpay_key_id: settings.razorpay_key_id,
            amount_paise: Math.round(Number(recentPending.grand_total) * 100),
            currency: 'INR',
          });
        }
      }

      const cart = loadCart(req, user?.id);
      const totals = computeCartTotals(cart, addr.state, method);
      if (totals.items.length === 0) return fail(res, 'empty_cart', 'Your cart is empty.', 400);
      if (cart.coupon_code && totals.coupon_error) {
        return fail(res, 'coupon_exhausted', totals.coupon_error, 409);
      }
      if (method === 'cod' && totals.cod_available === false) {
        return fail(res, 'cod_unavailable', 'Cash on Delivery is not available for this shipping zone/order amount.', 400);
      }

      for (const item of totals.items) {
        const prod = db.prepare('SELECT stock_quantity, variants_json FROM products WHERE id = ? AND deleted_at IS NULL').get(item.product_id);
        if (!prod || prod.stock_quantity < item.quantity) {
          return fail(res, 'stock_conflict', `Insufficient stock for ${item.name}.`, 409);
        }
        if (item.variant_id) {
          const variant = JSON.parse(prod.variants_json || '[]').find((v) => Number(v.id) === Number(item.variant_id));
          if (!variant || !variant.in_stock || Number(variant.stock_qty ?? 0) < item.quantity) {
            return fail(res, 'stock_conflict', `Insufficient stock for ${item.name} (${item.variant_label || 'selected variant'}).`, 409);
          }
        }
      }

      const now = new Date().toISOString();
      const orderNum = `AYU-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const rzpOrderId = method === 'razorpay' ? `order_rzp_${crypto.randomBytes(6).toString('hex')}` : null;
      const initialStatus = method === 'cod' ? 'processing' : 'pending';
      const cleanBilling = { ...addr, ...(clientRequestId ? { client_request_id: clientRequestId } : {}) };

      let txOutcome;
      try {
        txOutcome = withTx(() => {
          if (totals.coupon_code) {
            const cUpd = db
              .prepare('UPDATE coupons SET used_count = used_count + 1 WHERE code = ? AND is_active = 1 AND deleted_at IS NULL AND (max_uses IS NULL OR used_count < max_uses)')
              .run(totals.coupon_code);
            if (cUpd.changes === 0) {
              const err = new Error(`Coupon ${totals.coupon_code} has reached its usage limit.`);
              err.httpStatus = 409;
              err.code = 'coupon_exhausted';
              throw err;
            }
          }

          const info = db
            .prepare(`
              INSERT INTO orders (
                order_number, user_id, status, payment_method, payment_status, razorpay_order_id,
                subtotal, discount_total, tax_total, shipping_total, cod_fee, grand_total, coupon_code,
                billing_json, items_json, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(
              orderNum,
              user?.id || null,
              initialStatus,
              method,
              method === 'cod' ? 'cod_pending' : 'awaiting_payment',
              rzpOrderId,
              totals.subtotal,
              totals.discount_total,
              totals.tax_total,
              totals.shipping_total,
              totals.cod_fee,
              totals.grand_total,
              totals.coupon_code || null,
              JSON.stringify(cleanBilling),
              JSON.stringify(totals.items),
              now,
              now,
            );
          const orderId = Number(info.lastInsertRowid);

          if (method === 'cod') {
            for (const item of totals.items) {
              if (!decrementProductAndVariantStock(item.product_id, item.variant_id, item.quantity)) {
                const err = new Error(`Insufficient stock for ${item.name} during atomic reservation.`);
                err.httpStatus = 409;
                err.code = 'stock_conflict';
                throw err;
              }
            }
            db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, is_public, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, 1, ?, ?, ?)').run(
              orderId,
              'new',
              'processing',
              'Cash on Delivery order confirmed.',
              user?.id || null,
              addr.first_name,
              now,
            );
            logActivity(
              user || { id: 0, email: addr.email, role: 'customer' },
              'purchase',
              'order',
              orderId,
              `New COD order ${orderNum} (₹${totals.grand_total}) by ${addr.first_name}`,
              ip,
            );
            db.prepare('DELETE FROM carts WHERE cart_token = ?').run(cart.cart_token);
            return { order_id: orderId, order_number: orderNum, payment_method: 'cod', status: 'processing', grand_total: totals.grand_total };
          }

          db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, is_public, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, 1, ?, ?, ?)').run(
            orderId,
            'new',
            'pending',
            `Initiated Razorpay order ${rzpOrderId}`,
            user?.id || null,
            addr.first_name,
            now,
          );
          return {
            order_id: orderId,
            order_number: orderNum,
            payment_method: 'razorpay',
            payment_status: 'awaiting_payment',
            razorpay_order_id: rzpOrderId,
            razorpay_key_id: settings.razorpay_key_id,
            amount_paise: Math.round(totals.grand_total * 100),
            currency: 'INR',
          };
        });
      } catch (err) {
        if (err.httpStatus) {
          logStructured('warn', 'checkout_rejected', { code: err.code, message: err.message });
          return fail(res, err.code || 'checkout_failed', err.message, err.httpStatus);
        }
        throw err;
      }

      return ok(res, txOutcome, undefined, 201);
    }

    if (req.method === 'POST' && route === '/checkout/payment-failed') {
      const body = await readJson(req);
      const orderId = Number(body.order_id || 0);
      const rzpOid = sanitizeText(body.razorpay_order_id || '');
      const reason = sanitizeText(body.reason || 'Payment gateway closed or timed out.');
      const nextPayStatus = body.timeout ? 'upi_timeout' : body.abandoned ? 'abandoned' : 'failed';
      const order = db.prepare('SELECT * FROM orders WHERE id = ? AND razorpay_order_id = ?').get(orderId, rzpOid);
      if (!order) return fail(res, 'order_not_found', 'Pending order not found.', 404);
      if (order.payment_status !== 'paid') {
        const now = new Date().toISOString();
        db.prepare('UPDATE orders SET payment_status = ?, updated_at = ? WHERE id = ?').run(nextPayStatus, now, order.id);
        db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, is_public, actor_name, created_at) VALUES (?, ?, ?, ?, 1, ?, ?)').run(
          order.id,
          order.status,
          order.status,
          reason,
          'Razorpay Gateway',
          now,
        );
      }
      const latest = db.prepare('SELECT id, order_number, status, payment_status, payment_method, grand_total FROM orders WHERE id = ?').get(order.id);
      return ok(res, latest);
    }

    if (req.method === 'GET' && route === '/checkout/order-status') {
      const orderNum = sanitizeText(url.searchParams.get('order') || '').toUpperCase();
      if (!orderNum) return fail(res, 'validation_error', 'Order number required.', 422);
      const row = db
        .prepare('SELECT id, order_number, status, payment_status, payment_method, grand_total, created_at FROM orders WHERE order_number = ?')
        .get(orderNum);
      if (!row) return fail(res, 'order_not_found', 'Order not found.', 404);
      return ok(res, row);
    }

    // Local Sandbox Razorpay Test Signature Emitter (strictly disabled in production)
    if (req.method === 'POST' && route === '/checkout/simulate-razorpay-callback') {
      if (IS_PROD) return fail(res, 'not_found', 'Endpoint not available in production.', 404);
      const body = await readJson(req);
      const secrets = getSecrets();
      const pid = `pay_rzp_${crypto.randomBytes(6).toString('hex')}`;
      const sig = createRazorpayTestSignature(body.razorpay_order_id, pid, secrets.key_secret);
      return ok(res, { razorpay_order_id: body.razorpay_order_id, razorpay_payment_id: pid, razorpay_signature: sig });
    }

    if (req.method === 'POST' && route === '/checkout/verify-razorpay') {
      const body = await readJson(req);
      const secrets = getSecrets();
      if (!verifyRazorpaySignature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature, secrets.key_secret)) {
        logStructured('warn', 'razorpay_invalid_signature', { order_id: body.order_id });
        return fail(res, 'invalid_signature', 'Razorpay payment signature verification failed.', 400);
      }

      let result;
      try {
        result = withTx(() => {
          const order = db.prepare('SELECT * FROM orders WHERE id = ? AND razorpay_order_id = ?').get(Number(body.order_id), body.razorpay_order_id);
          if (!order) {
            const err = new Error('Order reference mismatch.');
            err.httpStatus = 404;
            err.code = 'order_mismatch';
            throw err;
          }
          const expectedPaise = Math.round(Number(order.grand_total) * 100);
          if (body.amount_paise !== undefined && Number(body.amount_paise) !== expectedPaise) {
            const err = new Error('Payment amount does not match order total.');
            err.httpStatus = 400;
            err.code = 'amount_mismatch';
            throw err;
          }
          if (body.currency !== undefined && String(body.currency).toUpperCase() !== 'INR') {
            const err = new Error('Unsupported payment currency.');
            err.httpStatus = 400;
            err.code = 'currency_mismatch';
            throw err;
          }

          if (order.payment_status !== 'paid') {
            const items = JSON.parse(order.items_json || '[]');
            for (const item of items) {
              if (!decrementProductAndVariantStock(item.product_id, item.variant_id, item.quantity)) {
                const err = new Error(`Insufficient stock for ${item.name}.`);
                err.httpStatus = 409;
                err.code = 'stock_conflict';
                throw err;
              }
            }
            const now = new Date().toISOString();
            db.prepare("UPDATE orders SET status = 'processing', payment_status = 'paid', razorpay_payment_id = ?, razorpay_signature = ?, updated_at = ? WHERE id = ?").run(
              body.razorpay_payment_id,
              body.razorpay_signature,
              now,
              order.id,
            );
            db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, is_public, actor_name, created_at) VALUES (?, ?, ?, ?, 1, ?, ?)').run(
              order.id,
              order.status,
              'processing',
              `Razorpay payment verified (${body.razorpay_payment_id}).`,
              'Razorpay Gateway',
              now,
            );
            const billing = JSON.parse(order.billing_json || '{}');
            logActivity(
              { id: order.user_id || 0, email: billing.email || 'customer', role: 'customer' },
              'purchase',
              'order',
              order.id,
              `Paid Razorpay order ${order.order_number} (₹${order.grand_total}) by ${billing.first_name || 'Customer'}`,
              ip,
            );
          }
          const cart = loadCart(req);
          db.prepare('DELETE FROM carts WHERE cart_token = ?').run(cart.cart_token);
          return { verified: true, order_id: order.id, order_number: order.order_number, status: 'processing', payment_status: 'paid' };
        });
      } catch (err) {
        if (err.httpStatus) return fail(res, err.code || 'verify_failed', err.message, err.httpStatus);
        throw err;
      }

      return ok(res, result);
    }

    if (req.method === 'POST' && route === '/webhooks/razorpay') {
      const raw = (await readRawBody(req)).toString('utf8');
      const sig = String(req.headers['x-razorpay-signature'] || '');
      const secrets = getSecrets();
      if (!verifyWebhookSignature(raw, sig, secrets.webhook_secret)) {
        logStructured('warn', 'razorpay_webhook_bad_sig', { ip });
        return fail(res, 'invalid_webhook_signature', 'Webhook signature mismatch.', 401);
      }
      let payload;
      try {
        payload = JSON.parse(raw);
      } catch {
        return fail(res, 'invalid_json', 'Malformed webhook payload.', 400);
      }
      const event = String(payload.event || 'unknown');
      const eventId = String(req.headers['x-razorpay-event-id'] || payload.event_id || crypto.createHash('sha256').update(raw).digest('hex'));
      const entity = payload?.payload?.payment?.entity || payload?.payload?.refund?.entity || {};
      const rzpOid = sanitizeText(entity.order_id || '');
      const now = new Date().toISOString();

      try {
        const outcome = withTx(() => {
          const seen = db.prepare('SELECT 1 FROM webhook_events WHERE event_id = ?').get(eventId);
          if (seen) return { received: true, event, duplicate: true };
          db.prepare('INSERT INTO webhook_events (event_id, event_type, processed_at) VALUES (?, ?, ?)').run(eventId, event, now);

          const order = rzpOid ? db.prepare('SELECT * FROM orders WHERE razorpay_order_id = ?').get(rzpOid) : null;
          if (!order) return { received: true, event, matched_order: false };

          if (event === 'payment.captured') {
            if (entity.currency && String(entity.currency).toUpperCase() !== 'INR') {
              return { received: true, event, ignored: 'currency_mismatch' };
            }
            if (entity.amount !== undefined && Number(entity.amount) !== Math.round(Number(order.grand_total) * 100)) {
              logStructured('warn', 'webhook_amount_mismatch', { order_id: order.id, got: entity.amount });
              return { received: true, event, ignored: 'amount_mismatch' };
            }
            if (order.payment_status !== 'paid') {
              for (const item of JSON.parse(order.items_json || '[]')) {
                if (!decrementProductAndVariantStock(item.product_id, item.variant_id, item.quantity)) {
                  const err = new Error(`Insufficient stock for ${item.name} during webhook capture.`);
                  err.httpStatus = 409;
                  err.code = 'stock_conflict';
                  throw err;
                }
              }
              db.prepare("UPDATE orders SET status = 'processing', payment_status = 'paid', razorpay_payment_id = ?, updated_at = ? WHERE id = ?").run(
                sanitizeText(entity.id || ''),
                now,
                order.id,
              );
              db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, is_public, actor_name, created_at) VALUES (?, ?, ?, ?, 1, ?, ?)').run(
                order.id,
                order.status,
                'processing',
                'Payment captured via Razorpay webhook.',
                'Razorpay Webhook',
                now,
              );
              const billing = JSON.parse(order.billing_json || '{}');
              logActivity(
                { id: order.user_id || 0, email: billing.email || 'webhook', role: 'customer' },
                'purchase',
                'order',
                order.id,
                `Webhook captured order ${order.order_number} (₹${order.grand_total}) by ${billing.first_name || 'Customer'}`,
                ip,
              );
            }
          } else if (event === 'payment.failed' && order.payment_status !== 'paid') {
            db.prepare("UPDATE orders SET payment_status = 'failed', updated_at = ? WHERE id = ?").run(now, order.id);
            db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, is_public, actor_name, created_at) VALUES (?, ?, ?, ?, 1, ?, ?)').run(
              order.id,
              order.status,
              order.status,
              'Payment failed via Razorpay webhook.',
              'Razorpay Webhook',
              now,
            );
          } else if (event === 'refund.processed' && order.status !== 'refunded') {
            const wasStockDeducted = order.payment_status === 'paid' || order.payment_method === 'cod';
            if (wasStockDeducted && order.status !== 'cancelled') {
              for (const item of JSON.parse(order.items_json || '[]')) {
                restoreProductAndVariantStock(item.product_id, item.variant_id, item.quantity);
              }
            }
            db.prepare("UPDATE orders SET status = 'refunded', payment_status = 'refunded', updated_at = ? WHERE id = ?").run(now, order.id);
            db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, is_public, actor_name, created_at) VALUES (?, ?, ?, ?, 1, ?, ?)').run(
              order.id,
              order.status,
              'refunded',
              'Refund processed via Razorpay webhook.',
              'Razorpay Webhook',
              now,
            );
          }
          return { received: true, event, matched_order: true, order_id: order.id };
        });
        return ok(res, outcome);
      } catch (err) {
        if (err.httpStatus) return fail(res, err.code || 'webhook_error', err.message, err.httpStatus);
        throw err;
      }
    }

    if (req.method === 'POST' && route === '/orders/track') {
      if (!checkRateLimit(ip, 'track', 30, 60_000)) return fail(res, 'rate_limited', 'Too many tracking requests.', 429);
      const body = await readJson(req);
      const orderNumber = sanitizeText(body.order_number).replace(/^#/, '').trim().toUpperCase();
      const contact = sanitizeText(body.contact).trim().toLowerCase();
      const order = db.prepare('SELECT * FROM orders WHERE UPPER(order_number) = ?').get(orderNumber);
      if (!order) return fail(res, 'order_not_found', 'Order not found. Please check your Order ID.', 404);
      const billing = JSON.parse(order.billing_json || '{}');
      const phoneClean = String(billing.phone || '').replace(/\D/g, '');
      const contactClean = contact.replace(/\D/g, '');
      const emailMatches = contact && contact === String(billing.email || '').trim().toLowerCase();
      const phoneMatches =
        contactClean.length >= 10 &&
        phoneClean.length >= 10 &&
        phoneClean.slice(-10) === contactClean.slice(-10);
      if (!emailMatches && !phoneMatches) {
        return fail(res, 'verification_failed', 'Contact email or phone does not match this order.', 403);
      }
      return ok(res, serializeOrder(order, true));
    }

    if (req.method === 'GET' && route === '/account/orders') {
      const user = requireAuth(req, res);
      if (!user) return;
      const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(user.id);
      return ok(res, rows.map((r) => serializeOrder(r, true)));
    }

    const retryMatch = route.match(/^\/account\/orders\/(\d+)\/retry-payment$/);
    if (req.method === 'POST' && retryMatch) {
      const user = requireAuth(req, res);
      if (!user) return;
      const id = Number(retryMatch[1]);
      const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(id, user.id);
      if (!order) return fail(res, 'order_not_found', 'Order not found.', 404);
      if (order.payment_method !== 'razorpay' || order.status !== 'pending') {
        return fail(res, 'cannot_retry', 'Only pending Razorpay orders can retry payment.', 409);
      }
      const rzpOrderId = order.razorpay_order_id || `order_rzp_${crypto.randomBytes(6).toString('hex')}`;
      if (!order.razorpay_order_id) {
        db.prepare('UPDATE orders SET razorpay_order_id = ? WHERE id = ?').run(rzpOrderId, order.id);
      }
      const settings = getSettings();
      return ok(res, {
        order_id: order.id,
        order_number: order.order_number,
        razorpay_order_id: rzpOrderId,
        razorpay_key_id: settings.razorpay_key_id,
        amount_paise: Math.round(Number(order.grand_total) * 100),
        currency: 'INR',
      });
    }

    const cancelMatch = route.match(/^\/account\/orders\/(\d+)\/cancel$/);
    if (req.method === 'POST' && cancelMatch) {
      const user = requireAuth(req, res);
      if (!user) return;
      const id = Number(cancelMatch[1]);
      const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(id, user.id);
      if (!order) return fail(res, 'order_not_found', 'Order not found.', 404);
      if (!['pending', 'processing', 'on-hold'].includes(order.status)) {
        return fail(res, 'cannot_cancel', 'Order has already shipped and cannot be self-cancelled.', 409);
      }
      const body = await readJson(req);
      const reason = sanitizeText(body.reason || 'Customer requested cancellation');
      const now = new Date().toISOString();
      try {
        const updatedOrder = withTx(() => {
          const upd = db
            .prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ? AND user_id = ? AND status IN ('pending', 'processing', 'on-hold')")
            .run(now, id, user.id);
          if (upd.changes === 0) {
            const err = new Error('Order cannot be cancelled in its current status.');
            err.httpStatus = 409;
            err.code = 'cannot_cancel';
            throw err;
          }
          if (order.payment_status === 'paid' || order.payment_method === 'cod') {
            for (const item of JSON.parse(order.items_json || '[]')) {
              restoreProductAndVariantStock(item.product_id, item.variant_id, item.quantity);
            }
          }
          db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, is_public, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, 1, ?, ?, ?)').run(
            id,
            order.status,
            'cancelled',
            reason,
            user.id,
            user.name,
            now,
          );
          return db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
        });
        return ok(res, serializeOrder(updatedOrder, true));
      } catch (err) {
        if (err.httpStatus) return fail(res, err.code, err.message, err.httpStatus);
        throw err;
      }
    }

    // ── ADMIN ENDPOINTS ──
    if (req.method === 'GET' && route === '/admin/order-notifications') {
      const user = requireCap(req, res, 'ayuntra_access_admin');
      if (!user) return;
      const lastSeenId = getAdminLastSeenOrderId();
      const recentRows = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 12').all();
      const unseenCount = db.prepare('SELECT COUNT(*) AS c FROM orders WHERE id > ?').get(lastSeenId).c;
      const latestOrderId = recentRows.length > 0 ? Number(recentRows[0].id) : 0;
      return ok(res, {
        unseen_count: unseenCount,
        last_seen_order_id: lastSeenId,
        latest_order_id: latestOrderId,
        recent_orders: recentRows.map((r) => summarizeOrderForNotification(r, lastSeenId)),
      });
    }

    if (req.method === 'POST' && route === '/admin/order-notifications/mark-seen') {
      const user = requireCap(req, res, 'ayuntra_access_admin');
      if (!user) return;
      const body = await readJson(req);
      const maxRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS m FROM orders').get();
      const targetId = body.last_order_id ? Math.min(Number(maxRow.m), Number(body.last_order_id)) : Number(maxRow.m);
      const prevSeen = getAdminLastSeenOrderId();
      const nextSeen = Math.max(prevSeen, targetId);
      setAdminLastSeenOrderId(nextSeen);
      return ok(res, { last_seen_order_id: nextSeen, unseen_count: 0 });
    }

    if (req.method === 'GET' && route === '/admin/analytics') {
      const user = requireCap(req, res, 'ayuntra_access_admin');
      if (!user) return;
      const lastSeenId = getAdminLastSeenOrderId();
      const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
      const revenue = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded').reduce((s, o) => s + Number(o.grand_total), 0);
      const products = db.prepare('SELECT id, name, stock_quantity FROM products WHERE deleted_at IS NULL').all();
      const lowStock = products.filter((p) => p.stock_quantity < 60);
      const logs = db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 12').all();
      const unseenCount = orders.filter((o) => Number(o.id) > lastSeenId).length;
      const pendingCount = orders.filter((o) => o.status === 'pending').length;
      const processingCount = orders.filter((o) => o.status === 'processing').length;
      return ok(res, {
        total_revenue: Math.round(revenue * 100) / 100,
        total_orders: orders.length,
        unseen_orders_count: unseenCount,
        pending_orders_count: pendingCount,
        processing_orders_count: processingCount,
        total_products: products.length,
        total_customers: db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'").get().c,
        low_stock_products: lowStock,
        recent_orders: orders.slice(0, 8).map((r) => summarizeOrderForNotification(r, lastSeenId)),
        recent_logs: logs,
      });
    }

    // Admin Products CRUD
    if (req.method === 'GET' && route === '/admin/products') {
      if (!requireCap(req, res, 'ayuntra_manage_products')) return;
      const includeDeleted = url.searchParams.get('include_deleted') === 'true';
      const rows = db
        .prepare(`SELECT * FROM products ${includeDeleted ? '' : 'WHERE deleted_at IS NULL'} ORDER BY id DESC`)
        .all()
        .map((r) => serializeProduct(r, true));
      return ok(res, rows);
    }

    if (req.method === 'POST' && route === '/admin/products') {
      const user = requireCap(req, res, 'ayuntra_manage_products');
      if (!user) return;
      const body = await readJson(req);
      const name = sanitizeText(body.name);
      if (!name) return fail(res, 'validation_error', 'Product name required.', 422);
      const slug = sanitizeText(body.slug || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const now = new Date().toISOString();
      const info = db
        .prepare(`
          INSERT INTO products (
            name, slug, sku, short_description, description, regular_price, sale_price,
            stock_quantity, featured, status, images_json, category_ids_json, variants_json, addons_json,
            faqs_json, detail_sections_json,
            tax_rate_percent, ingredients, dosage, lab_report_url, seo_title, seo_description, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          name,
          `${slug}-${Date.now().toString(36).slice(-3)}`,
          sanitizeText(body.sku || `AYU-${Date.now().toString(36).toUpperCase().slice(-5)}`),
          sanitizeText(body.short_description || ''),
          sanitizeRichHtml(body.description || ''),
          Number(body.regular_price || 999),
          body.sale_price ? Number(body.sale_price) : null,
          Number(body.stock_quantity || 50),
          body.featured ? 1 : 0,
          body.status === 'draft' ? 'draft' : 'publish',
          JSON.stringify(body.images?.length ? body.images : ['/images/prod-ashwagandha.svg']),
          '[]',
          JSON.stringify(body.variants || []),
          JSON.stringify(body.addons || []),
          JSON.stringify(body.faqs || []),
          JSON.stringify(body.detail_sections || []),
          Number(body.tax_rate_percent || 18),
          sanitizeText(body.ingredients || ''),
          sanitizeText(body.dosage || ''),
          sanitizeText(body.lab_report_url || ''),
          sanitizeText(body.seo_title || `${name} | Ayuntra Nutrition`),
          sanitizeText(body.seo_description || body.short_description || ''),
          now,
          now,
        );
      logActivity(user, 'create', 'product', info.lastInsertRowid, `Created product ${name}`, ip);
      return ok(res, serializeProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid), true), undefined, 201);
    }

    const adminProdMatch = route.match(/^\/admin\/products\/(\d+)$/);
    if (adminProdMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = requireCap(req, res, 'ayuntra_manage_products');
      if (!user) return;
      const id = Number(adminProdMatch[1]);
      const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
      if (!existing) return fail(res, 'product_not_found', 'Product not found.', 404);
      const body = await readJson(req);
      db.prepare(`
        UPDATE products SET
          name = ?, short_description = ?, description = ?, regular_price = ?, sale_price = ?,
          stock_quantity = ?, featured = ?, status = ?, images_json = ?, category_ids_json = ?,
          variants_json = ?, addons_json = ?, faqs_json = ?, detail_sections_json = ?,
          tax_rate_percent = ?, ingredients = ?, dosage = ?,
          lab_report_url = ?, seo_title = ?, seo_description = ?, updated_at = ?
        WHERE id = ?
      `).run(
        body.name !== undefined ? sanitizeText(body.name) : existing.name,
        body.short_description !== undefined ? sanitizeText(body.short_description) : existing.short_description,
        body.description !== undefined ? sanitizeRichHtml(body.description) : existing.description,
        body.regular_price !== undefined ? Number(body.regular_price) : existing.regular_price,
        body.sale_price !== undefined ? (body.sale_price ? Number(body.sale_price) : null) : existing.sale_price,
        body.stock_quantity !== undefined ? Number(body.stock_quantity) : existing.stock_quantity,
        body.featured !== undefined ? (body.featured ? 1 : 0) : existing.featured,
        body.status || existing.status,
        body.images ? JSON.stringify(body.images) : existing.images_json,
        '[]',
        body.variants ? JSON.stringify(body.variants) : existing.variants_json,
        body.addons ? JSON.stringify(body.addons) : existing.addons_json,
        body.faqs ? JSON.stringify(body.faqs) : existing.faqs_json,
        body.detail_sections ? JSON.stringify(body.detail_sections) : existing.detail_sections_json,
        body.tax_rate_percent !== undefined ? Number(body.tax_rate_percent) : existing.tax_rate_percent,
        body.ingredients !== undefined ? sanitizeText(body.ingredients) : existing.ingredients,
        body.dosage !== undefined ? sanitizeText(body.dosage) : existing.dosage,
        body.lab_report_url !== undefined ? sanitizeText(body.lab_report_url) : existing.lab_report_url,
        body.seo_title !== undefined ? sanitizeText(body.seo_title) : existing.seo_title,
        body.seo_description !== undefined ? sanitizeText(body.seo_description) : existing.seo_description,
        new Date().toISOString(),
        id,
      );
      logActivity(user, 'update', 'product', id, `Updated product #${id}`, ip);
      return ok(res, serializeProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id), true));
    }

    // Admin Product Reviews (Add / Delete per product from Backend)
    const adminProdRevMatch = route.match(/^\/admin\/products\/(\d+)\/reviews$/);
    if (adminProdRevMatch && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_products');
      if (!user) return;
      const pid = Number(adminProdRevMatch[1]);
      const prod = db.prepare('SELECT id FROM products WHERE id = ? AND deleted_at IS NULL').get(pid);
      if (!prod) return fail(res, 'product_not_found', 'Product not found.', 404);
      const body = await readJson(req);
      const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating || 5))));
      const authorName = sanitizeText(body.author_name || 'Verified Customer');
      const title = sanitizeText(body.title || '');
      const comment = sanitizeText(body.comment || '');
      if (comment.length < 3) return fail(res, 'validation_error', 'Review comment required.', 422);
      const verified = body.verified_purchase !== false ? 1 : 0;
      db.prepare('INSERT INTO product_reviews (product_id, user_id, author_name, rating, title, comment, verified_purchase, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        pid,
        null,
        authorName,
        rating,
        title,
        comment,
        verified,
        new Date().toISOString(),
      );
      const stats = db.prepare('SELECT AVG(rating) AS avg_r, COUNT(*) AS cnt FROM product_reviews WHERE product_id = ?').get(pid);
      db.prepare('UPDATE products SET rating = ?, review_count = ? WHERE id = ?').run(Math.round(Number(stats.avg_r) * 10) / 10, stats.cnt, pid);
      logActivity(user, 'create', 'product_review', pid, `Added review on product #${pid}`, ip);
      return ok(res, db.prepare('SELECT id, author_name, rating, title, comment, verified_purchase, created_at FROM product_reviews WHERE product_id = ? ORDER BY id DESC').all(pid), undefined, 201);
    }
    const adminRevDelMatch = route.match(/^\/admin\/reviews\/(\d+)$/);
    if (adminRevDelMatch && req.method === 'DELETE') {
      const user = requireCap(req, res, 'ayuntra_manage_products');
      if (!user) return;
      const revId = Number(adminRevDelMatch[1]);
      const existingRev = db.prepare('SELECT product_id FROM product_reviews WHERE id = ?').get(revId);
      if (!existingRev) return fail(res, 'not_found', 'Review not found.', 404);
      db.prepare('DELETE FROM product_reviews WHERE id = ?').run(revId);
      const stats = db.prepare('SELECT COALESCE(AVG(rating), 4.8) AS avg_r, COUNT(*) AS cnt FROM product_reviews WHERE product_id = ?').get(existingRev.product_id);
      db.prepare('UPDATE products SET rating = ?, review_count = ? WHERE id = ?').run(
        stats.cnt > 0 ? Math.round(Number(stats.avg_r) * 10) / 10 : 4.8,
        stats.cnt,
        existingRev.product_id,
      );
      return ok(res, { id: revId, deleted: true });
    }

    if (adminProdMatch && req.method === 'DELETE') {
      const user = requireCap(req, res, 'ayuntra_manage_products');
      if (!user) return;
      const id = Number(adminProdMatch[1]);
      db.prepare('UPDATE products SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
      logActivity(user, 'soft_delete', 'product', id, `Soft-deleted product #${id}`, ip);
      return ok(res, { id, deleted: true, soft: true });
    }

    const prodRestoreMatch = route.match(/^\/admin\/products\/(\d+)\/restore$/);
    if (prodRestoreMatch && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_products');
      if (!user) return;
      const id = Number(prodRestoreMatch[1]);
      db.prepare('UPDATE products SET deleted_at = NULL WHERE id = ?').run(id);
      logActivity(user, 'restore', 'product', id, `Restored product #${id}`, ip);
      return ok(res, { id, restored: true });
    }

    if (route === '/admin/products/bulk-delete' && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_products');
      if (!user) return;
      const body = await readJson(req);
      const ids = (body.ids || []).map(Number).filter(Boolean);
      const now = new Date().toISOString();
      for (const id of ids) db.prepare('UPDATE products SET deleted_at = ? WHERE id = ?').run(now, id);
      logActivity(user, 'soft_delete', 'product', ids.join(','), `Bulk soft-deleted ${ids.length} products`, ip);
      return ok(res, { deleted_ids: ids });
    }

    // Admin Orders
    if (req.method === 'GET' && route === '/admin/orders') {
      if (!requireCap(req, res, 'ayuntra_manage_orders')) return;
      return ok(res, db.prepare('SELECT * FROM orders ORDER BY id DESC').all().map(serializeOrder));
    }
    const adminOrdStatus = route.match(/^\/admin\/orders\/(\d+)\/status$/);
    if (adminOrdStatus && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = requireCap(req, res, 'ayuntra_manage_orders');
      if (!user) return;
      const id = Number(adminOrdStatus[1]);
      const ord = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
      if (!ord) return fail(res, 'order_not_found', 'Order not found.', 404);
      const body = await readJson(req);
      const toStatus = sanitizeText(body.status);
      if (!isValidOrderTransition(ord.status, toStatus)) {
        return fail(res, 'invalid_transition', `Cannot transition order from '${ord.status}' to '${toStatus}'.`, 422);
      }
      const now = new Date().toISOString();
      const updated = withTx(() => {
        db.prepare('UPDATE orders SET status = ?, tracking_number = ?, courier_name = ?, updated_at = ? WHERE id = ?').run(
          toStatus,
          body.tracking_number !== undefined ? sanitizeText(body.tracking_number) : ord.tracking_number,
          body.courier_name !== undefined ? sanitizeText(body.courier_name) : ord.courier_name,
          now,
          id,
        );
        if (toStatus === 'cancelled' && ord.status !== 'cancelled' && (ord.payment_status === 'paid' || ord.payment_method === 'cod')) {
          for (const item of JSON.parse(ord.items_json || '[]')) {
            restoreProductAndVariantStock(item.product_id, item.variant_id, item.quantity);
          }
        }
        db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, is_public, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
          id,
          ord.status,
          toStatus,
          sanitizeText(body.note || `Updated to ${toStatus}`),
          body.is_public === false ? 0 : 1,
          user.id,
          user.name,
          now,
        );
        return db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
      });
      logActivity(user, 'status_change', 'order', id, `Order #${ord.order_number} -> ${toStatus}`, ip);
      return ok(res, serializeOrder(updated));
    }
    const adminOrdRefund = route.match(/^\/admin\/orders\/(\d+)\/refund$/);
    if (adminOrdRefund && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_process_refunds');
      if (!user) return;
      const id = Number(adminOrdRefund[1]);
      const ord = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
      if (!ord) return fail(res, 'order_not_found', 'Order not found.', 404);
      if (ord.status === 'refunded') return fail(res, 'already_refunded', 'Order is already refunded.', 409);
      const body = await readJson(req);
      const amount = Number(body.amount || ord.grand_total);
      if (!Number.isFinite(amount) || amount <= 0 || amount > Number(ord.grand_total)) {
        return fail(res, 'invalid_refund_amount', 'Refund amount must be between ₹1 and the order total.', 422);
      }
      const now = new Date().toISOString();
      const updated = withTx(() => {
        const upd = db.prepare("UPDATE orders SET status = 'refunded', payment_status = 'refunded', updated_at = ? WHERE id = ? AND status != 'refunded'").run(now, id);
        if (upd.changes === 0) return null;
        if (ord.status !== 'cancelled' && (ord.payment_status === 'paid' || ord.payment_method === 'cod')) {
          for (const item of JSON.parse(ord.items_json || '[]')) {
            restoreProductAndVariantStock(item.product_id, item.variant_id, item.quantity);
          }
        }
        db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          id,
          ord.status,
          'refunded',
          `Refunded ₹${amount}: ${sanitizeText(body.reason || 'Admin refund')}`,
          user.id,
          user.name,
          now,
        );
        return db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
      });
      if (!updated) return fail(res, 'already_refunded', 'Order is already refunded.', 409);
      logActivity(user, 'refund', 'order', id, `Refunded ₹${amount} on ${ord.order_number}`, ip);
      return ok(res, serializeOrder(updated));
    }

    // Visual Homepage Builder
    if (route === '/admin/homepage-sections' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_cms')) return;
      const rows = db
        .prepare('SELECT * FROM homepage_sections WHERE deleted_at IS NULL ORDER BY sort_order ASC')
        .all()
        .map((s) => ({
          ...s,
          is_enabled: Boolean(s.is_enabled),
          content: JSON.parse(s.content_json || '{}'),
          responsive: JSON.parse(s.responsive_json || '{}'),
        }));
      return ok(res, rows);
    }
    if (route === '/admin/homepage-sections' && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_cms');
      if (!user) return;
      const body = await readJson(req);
      const now = new Date().toISOString();
      const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM homepage_sections').get().m;
      const info = db
        .prepare('INSERT INTO homepage_sections (section_key, title, sort_order, status, is_enabled, content_json, responsive_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(
          sanitizeText(body.section_key || 'promo_banner'),
          sanitizeText(body.title || 'New Section'),
          maxOrder + 1,
          'draft',
          body.is_enabled !== false ? 1 : 0,
          JSON.stringify(body.content || { heading: 'New Custom Block', description: 'Configure heading and CTA.', background_color: '#FBF9F5' }),
          JSON.stringify(body.responsive || { mobile: { paddingY: '48px', columns: 1, visible: true }, tablet: { paddingY: '64px', columns: 2, visible: true }, desktop: { paddingY: '88px', columns: 4, visible: true } }),
          now,
          now,
        );
      logActivity(user, 'create', 'homepage_section', info.lastInsertRowid, `Added section ${body.title || body.section_key}`, ip);
      return ok(res, { id: info.lastInsertRowid }, undefined, 201);
    }
    if (route === '/admin/homepage-sections/reorder' && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_cms');
      if (!user) return;
      const body = await readJson(req);
      (body.ordered_ids || []).forEach((id, idx) => {
        db.prepare('UPDATE homepage_sections SET sort_order = ?, status = ? WHERE id = ?').run(idx + 1, 'draft', Number(id));
      });
      logActivity(user, 'update', 'homepage_section', 'reorder', 'Reordered homepage sections', ip);
      return ok(res, { reordered: true });
    }
    if (route === '/admin/homepage-sections/publish' && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_publish_homepage');
      if (!user) return;
      const now = new Date().toISOString();
      db.prepare("UPDATE homepage_sections SET published_snapshot_json = content_json, status = 'published', updated_at = ? WHERE deleted_at IS NULL").run(now);
      logActivity(user, 'publish', 'homepage', 'all', 'Published Homepage Builder layout', ip);
      return ok(res, { published: true, published_at: now });
    }
    const secIdMatch = route.match(/^\/admin\/homepage-sections\/(\d+)$/);
    if (secIdMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = requireCap(req, res, 'ayuntra_manage_cms');
      if (!user) return;
      const id = Number(secIdMatch[1]);
      const existing = db.prepare('SELECT * FROM homepage_sections WHERE id = ?').get(id);
      if (!existing) return fail(res, 'not_found', 'Section not found.', 404);
      const body = await readJson(req);
      db.prepare('UPDATE homepage_sections SET title = ?, is_enabled = ?, content_json = ?, responsive_json = ?, status = ?, updated_at = ? WHERE id = ?').run(
        body.title !== undefined ? sanitizeText(body.title) : existing.title,
        body.is_enabled !== undefined ? (body.is_enabled ? 1 : 0) : existing.is_enabled,
        body.content ? JSON.stringify(body.content) : existing.content_json,
        body.responsive ? JSON.stringify(body.responsive) : existing.responsive_json,
        'draft',
        new Date().toISOString(),
        id,
      );
      logActivity(user, 'update', 'homepage_section', id, `Edited section #${id}`, ip);
      return ok(res, { id, updated: true });
    }
    if (secIdMatch && req.method === 'DELETE') {
      const user = requireCap(req, res, 'ayuntra_manage_cms');
      if (!user) return;
      const id = Number(secIdMatch[1]);
      db.prepare('UPDATE homepage_sections SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
      logActivity(user, 'soft_delete', 'homepage_section', id, `Deleted section #${id}`, ip);
      return ok(res, { id, deleted: true });
    }

    // Generic CMS CRUD (banner, testimonial, faq, nav_item, page_content)
    const cmsListMatch = route.match(/^\/admin\/cms\/(banner|testimonial|faq|nav_item|page_content)$/);
    if (cmsListMatch && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_cms')) return;
      const type = cmsListMatch[1];
      const includeDeleted = url.searchParams.get('include_deleted') === 'true';
      const rows = db.prepare(`SELECT * FROM cms_items WHERE item_type = ? ${includeDeleted ? '' : 'AND deleted_at IS NULL'} ORDER BY sort_order ASC, id DESC`).all(type);
      return ok(res, rows.map((r) => ({ ...r, meta: JSON.parse(r.meta_json || '{}') })));
    }
    if (cmsListMatch && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_cms');
      if (!user) return;
      const type = cmsListMatch[1];
      const body = await readJson(req);
      const now = new Date().toISOString();
      const info = db
        .prepare('INSERT INTO cms_items (item_type, slug, title, subtitle, body, media_url, meta_json, sort_order, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(
          type,
          sanitizeText(body.slug || body.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          sanitizeText(body.title || ''),
          sanitizeText(body.subtitle || ''),
          sanitizeRichHtml(body.body || ''),
          sanitizeText(body.media_url || ''),
          JSON.stringify(body.meta || {}),
          Number(body.sort_order || 10),
          body.is_active !== false ? 1 : 0,
          now,
          now,
        );
      logActivity(user, 'create', type, info.lastInsertRowid, `Created ${type}`, ip);
      return ok(res, db.prepare('SELECT * FROM cms_items WHERE id = ?').get(info.lastInsertRowid), undefined, 201);
    }
    const cmsIdMatch = route.match(/^\/admin\/cms\/(banner|testimonial|faq|nav_item|page_content)\/(\d+)$/);
    if (cmsIdMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = requireCap(req, res, 'ayuntra_manage_cms');
      if (!user) return;
      const [_, type, idStr] = cmsIdMatch;
      const id = Number(idStr);
      const existing = db.prepare('SELECT * FROM cms_items WHERE id = ? AND item_type = ?').get(id, type);
      if (!existing) return fail(res, 'not_found', 'Item not found.', 404);
      const body = await readJson(req);
      const slug = body.slug !== undefined
        ? sanitizeText(body.slug || body.title || existing.slug).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || existing.slug
        : existing.slug;
      db.prepare('UPDATE cms_items SET slug = ?, title = ?, subtitle = ?, body = ?, media_url = ?, meta_json = ?, sort_order = ?, is_active = ?, updated_at = ? WHERE id = ?').run(
        slug,
        body.title !== undefined ? sanitizeText(body.title) : existing.title,
        body.subtitle !== undefined ? sanitizeText(body.subtitle) : existing.subtitle,
        body.body !== undefined ? sanitizeRichHtml(body.body) : existing.body,
        body.media_url !== undefined ? sanitizeText(body.media_url) : existing.media_url,
        body.meta ? JSON.stringify(body.meta) : existing.meta_json,
        body.sort_order !== undefined ? Number(body.sort_order) : existing.sort_order,
        body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active,
        new Date().toISOString(),
        id,
      );
      logActivity(user, 'update', type, id, `Updated ${type} #${id}`, ip);
      const updated = db.prepare('SELECT * FROM cms_items WHERE id = ?').get(id);
      return ok(res, { ...updated, meta: JSON.parse(updated.meta_json || '{}') });
    }
    if (cmsIdMatch && req.method === 'DELETE') {
      const user = requireCap(req, res, 'ayuntra_manage_cms');
      if (!user) return;
      const [_, type, idStr] = cmsIdMatch;
      const id = Number(idStr);
      db.prepare('UPDATE cms_items SET deleted_at = ? WHERE id = ? AND item_type = ?').run(new Date().toISOString(), id, type);
      logActivity(user, 'soft_delete', type, id, `Soft-deleted ${type} #${id}`, ip);
      return ok(res, { id, deleted: true });
    }
    const cmsRestoreMatch = route.match(/^\/admin\/cms\/(banner|testimonial|faq|nav_item|page_content)\/(\d+)\/restore$/);
    if (cmsRestoreMatch && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_cms');
      if (!user) return;
      const [_, type, idStr] = cmsRestoreMatch;
      const id = Number(idStr);
      db.prepare('UPDATE cms_items SET deleted_at = NULL WHERE id = ? AND item_type = ?').run(id, type);
      logActivity(user, 'restore', type, id, `Restored ${type} #${id}`, ip);
      return ok(res, { id, restored: true });
    }

    // Admin Blog CRUD
    if (route === '/admin/blog' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_cms')) return;
      return ok(res, db.prepare('SELECT * FROM blog_posts WHERE deleted_at IS NULL ORDER BY id DESC').all());
    }
    if (route === '/admin/blog' && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_cms');
      if (!user) return;
      const body = await readJson(req);
      const title = sanitizeText(body.title);
      if (!title) return fail(res, 'validation_error', 'Blog title is required.', 422);
      const slug = sanitizeText(body.slug || title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const now = new Date().toISOString();
      const postStatus = body.status === 'draft' ? 'draft' : 'publish';
      const info = db
        .prepare('INSERT INTO blog_posts (slug, title, category, excerpt, content, image_url, author_name, read_time, status, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(
          `${slug}-${Date.now().toString(36).slice(-3)}`,
          title,
          sanitizeText(body.category || 'Clinical Science'),
          sanitizeText(body.excerpt || ''),
          sanitizeRichHtml(body.content || ''),
          body.image_url || '/images/prod-ashwagandha.svg',
          sanitizeText(body.author_name || user.name),
          sanitizeText(body.read_time || '5 min read'),
          postStatus,
          now,
        );
      logActivity(user, 'create', 'blog', info.lastInsertRowid, `${postStatus === 'publish' ? 'Published' : 'Drafted'} post ${title}`, ip);
      return ok(res, db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(info.lastInsertRowid), undefined, 201);
    }
    const blogIdMatch = route.match(/^\/admin\/blog\/(\d+)$/);
    if (blogIdMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = requireCap(req, res, 'ayuntra_manage_cms');
      if (!user) return;
      const id = Number(blogIdMatch[1]);
      const existing = db.prepare('SELECT * FROM blog_posts WHERE id = ? AND deleted_at IS NULL').get(id);
      if (!existing) return fail(res, 'not_found', 'Blog post not found.', 404);
      const body = await readJson(req);
      db.prepare(`
        UPDATE blog_posts SET
          title = ?, category = ?, excerpt = ?, content = ?, image_url = ?,
          author_name = ?, read_time = ?, status = ?
        WHERE id = ?
      `).run(
        body.title !== undefined ? sanitizeText(body.title) : existing.title,
        body.category !== undefined ? sanitizeText(body.category) : existing.category,
        body.excerpt !== undefined ? sanitizeText(body.excerpt) : existing.excerpt,
        body.content !== undefined ? sanitizeRichHtml(body.content) : existing.content,
        body.image_url !== undefined ? sanitizeText(body.image_url) : existing.image_url,
        body.author_name !== undefined ? sanitizeText(body.author_name) : existing.author_name,
        body.read_time !== undefined ? sanitizeText(body.read_time) : existing.read_time,
        body.status !== undefined ? (body.status === 'draft' ? 'draft' : 'publish') : existing.status,
        id,
      );
      logActivity(user, 'update', 'blog', id, `Updated blog post #${id}`, ip);
      return ok(res, db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(id));
    }
    if (blogIdMatch && req.method === 'DELETE') {
      const user = requireCap(req, res, 'ayuntra_manage_cms');
      if (!user) return;
      const id = Number(blogIdMatch[1]);
      db.prepare('UPDATE blog_posts SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
      logActivity(user, 'soft_delete', 'blog', id, `Deleted blog post #${id}`, ip);
      return ok(res, { id, deleted: true });
    }

    // Admin Coupons & Shipping Rules
    if (route === '/admin/coupons' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_marketing')) return;
      return ok(res, db.prepare('SELECT * FROM coupons WHERE deleted_at IS NULL ORDER BY id DESC').all());
    }
    if (route === '/admin/coupons' && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_marketing');
      if (!user) return;
      const body = await readJson(req);
      const code = sanitizeText(body.code).toUpperCase();
      const info = db.prepare('INSERT INTO coupons (code, discount_type, amount, minimum_amount, max_uses, expires_at, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        code,
        body.discount_type === 'fixed' ? 'fixed' : 'percent',
        Number(body.amount || 10),
        Number(body.minimum_amount || 0),
        body.max_uses ? Number(body.max_uses) : 500,
        body.expires_at ? sanitizeText(body.expires_at) : null,
        body.is_active !== false ? 1 : 0,
        new Date().toISOString(),
      );
      logActivity(user, 'create', 'coupon', info.lastInsertRowid, `Created coupon ${code}`, ip);
      return ok(res, db.prepare('SELECT * FROM coupons WHERE id = ?').get(info.lastInsertRowid), undefined, 201);
    }
    const coupIdMatch = route.match(/^\/admin\/coupons\/(\d+)$/);
    if (coupIdMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = requireCap(req, res, 'ayuntra_manage_marketing');
      if (!user) return;
      const id = Number(coupIdMatch[1]);
      const existing = db.prepare('SELECT * FROM coupons WHERE id = ?').get(id);
      if (!existing) return fail(res, 'not_found', 'Coupon not found.', 404);
      const body = await readJson(req);
      db.prepare('UPDATE coupons SET code = ?, discount_type = ?, amount = ?, minimum_amount = ?, max_uses = ?, expires_at = ?, is_active = ? WHERE id = ?').run(
        body.code !== undefined ? sanitizeText(body.code).toUpperCase() : existing.code,
        body.discount_type !== undefined ? (body.discount_type === 'fixed' ? 'fixed' : 'percent') : existing.discount_type,
        body.amount !== undefined ? Number(body.amount) : existing.amount,
        body.minimum_amount !== undefined ? Number(body.minimum_amount) : existing.minimum_amount,
        body.max_uses !== undefined ? (body.max_uses ? Number(body.max_uses) : null) : existing.max_uses,
        body.expires_at !== undefined ? (body.expires_at ? sanitizeText(body.expires_at) : null) : existing.expires_at,
        body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active,
        id,
      );
      logActivity(user, 'update', 'coupon', id, `Updated coupon #${id}`, ip);
      return ok(res, db.prepare('SELECT * FROM coupons WHERE id = ?').get(id));
    }
    if (coupIdMatch && req.method === 'DELETE') {
      const user = requireCap(req, res, 'ayuntra_manage_marketing');
      if (!user) return;
      const id = Number(coupIdMatch[1]);
      db.prepare('UPDATE coupons SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
      logActivity(user, 'soft_delete', 'coupon', id, `Deleted coupon #${id}`, ip);
      return ok(res, { id, deleted: true });
    }

    if (route === '/admin/shipping-rules' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_shipping')) return;
      return ok(res, db.prepare('SELECT * FROM shipping_rules WHERE deleted_at IS NULL ORDER BY id ASC').all());
    }
    if (route === '/admin/shipping-rules' && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_shipping');
      if (!user) return;
      const body = await readJson(req);
      const now = new Date().toISOString();
      const info = db
        .prepare('INSERT INTO shipping_rules (name, country_code, state_codes, min_order_amount, max_order_amount, flat_rate, free_shipping_threshold, cod_available, cod_fee, estimated_days, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(
          sanitizeText(body.name || 'Regional Rule'),
          'IN',
          sanitizeText(body.state_codes || '*'),
          Number(body.min_order_amount || 0),
          body.max_order_amount ? Number(body.max_order_amount) : null,
          Number(body.flat_rate || 79),
          body.free_shipping_threshold ? Number(body.free_shipping_threshold) : null,
          body.cod_available !== false ? 1 : 0,
          Number(body.cod_fee || 49),
          sanitizeText(body.estimated_days || '2-4 business days'),
          body.is_active !== false ? 1 : 0,
          now,
          now,
        );
      logActivity(user, 'create', 'shipping_rule', info.lastInsertRowid, `Created shipping rule ${body.name}`, ip);
      return ok(res, db.prepare('SELECT * FROM shipping_rules WHERE id = ?').get(info.lastInsertRowid), undefined, 201);
    }
    const shipIdMatch = route.match(/^\/admin\/shipping-rules\/(\d+)$/);
    if (shipIdMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = requireCap(req, res, 'ayuntra_manage_shipping');
      if (!user) return;
      const id = Number(shipIdMatch[1]);
      const existing = db.prepare('SELECT * FROM shipping_rules WHERE id = ?').get(id);
      if (!existing) return fail(res, 'not_found', 'Shipping rule not found.', 404);
      const body = await readJson(req);
      db.prepare('UPDATE shipping_rules SET name = ?, state_codes = ?, min_order_amount = ?, max_order_amount = ?, flat_rate = ?, free_shipping_threshold = ?, cod_available = ?, cod_fee = ?, estimated_days = ?, is_active = ?, updated_at = ? WHERE id = ?').run(
        body.name !== undefined ? sanitizeText(body.name) : existing.name,
        body.state_codes !== undefined ? sanitizeText(body.state_codes) : existing.state_codes,
        body.min_order_amount !== undefined ? Number(body.min_order_amount) : existing.min_order_amount,
        body.max_order_amount !== undefined ? (body.max_order_amount ? Number(body.max_order_amount) : null) : existing.max_order_amount,
        body.flat_rate !== undefined ? Number(body.flat_rate) : existing.flat_rate,
        body.free_shipping_threshold !== undefined ? (body.free_shipping_threshold ? Number(body.free_shipping_threshold) : null) : existing.free_shipping_threshold,
        body.cod_available !== undefined ? (body.cod_available ? 1 : 0) : existing.cod_available,
        body.cod_fee !== undefined ? Number(body.cod_fee) : existing.cod_fee,
        body.estimated_days !== undefined ? sanitizeText(body.estimated_days) : existing.estimated_days,
        body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active,
        new Date().toISOString(),
        id,
      );
      logActivity(user, 'update', 'shipping_rule', id, `Updated shipping rule #${id}`, ip);
      return ok(res, db.prepare('SELECT * FROM shipping_rules WHERE id = ?').get(id));
    }
    if (shipIdMatch && req.method === 'DELETE') {
      const user = requireCap(req, res, 'ayuntra_manage_shipping');
      if (!user) return;
      const id = Number(shipIdMatch[1]);
      db.prepare('UPDATE shipping_rules SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
      logActivity(user, 'soft_delete', 'shipping_rule', id, `Deleted shipping rule #${id}`, ip);
      return ok(res, { id, deleted: true });
    }

    // Media Library (Base64/JSON upload for zero-dependency reliability + strict MIME check)
    if (route === '/admin/media' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_media')) return;
      return ok(res, db.prepare('SELECT * FROM media_assets ORDER BY id DESC').all());
    }
    if (route === '/admin/media/upload' && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_media');
      if (!user) return;
      const body = await readJson(req);
      const check = validateUploadMeta(body.file_name || '', body.mime_type || '');
      if (!check.valid) {
        return fail(res, 'invalid_upload', check.message, 422);
      }
      let buf = Buffer.from(String(body.base64_data || ''), 'base64');
      if (buf.length === 0 || buf.length > 25 * 1024 * 1024) {
        return fail(res, 'invalid_upload', 'File must be between 1 byte and 25 MB.', 422);
      }
      if (check.ext === '.svg') {
        buf = sanitizeSvgBuffer(buf);
      }
      const storedName = `${Date.now()}-${check.fileName}`;
      const targetPath = path.resolve(UPLOADS_DIR, storedName);
      if (!targetPath.startsWith(path.resolve(UPLOADS_DIR) + path.sep)) {
        return fail(res, 'invalid_upload', 'Invalid storage path.', 422);
      }
      fs.writeFileSync(targetPath, buf);
      const uploadBase = (process.env.AYUNTRA_PUBLIC_UPLOAD_BASE || '').replace(/\/$/, '');
      const fileUrl = uploadBase ? `${uploadBase}/uploads/${storedName}` : `/uploads/${storedName}`;
      const info = db
        .prepare('INSERT INTO media_assets (file_name, url, mime_type, file_size, alt_text, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(check.fileName, fileUrl, check.mime, buf.length, sanitizeText(body.alt_text || check.fileName), user.id, new Date().toISOString());
      logActivity(user, 'create', 'media', info.lastInsertRowid, `Uploaded ${check.fileName}`, ip);
      return ok(res, db.prepare('SELECT * FROM media_assets WHERE id = ?').get(info.lastInsertRowid), undefined, 201);
    }
    const mediaIdMatch = route.match(/^\/admin\/media\/(\d+)$/);
    if (mediaIdMatch && req.method === 'DELETE') {
      const user = requireCap(req, res, 'ayuntra_manage_media');
      if (!user) return;
      const id = Number(mediaIdMatch[1]);
      const asset = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id);
      if (!asset) return fail(res, 'not_found', 'Media not found.', 404);
      const usedInSec = db.prepare('SELECT COUNT(*) AS c FROM homepage_sections WHERE deleted_at IS NULL AND content_json LIKE ?').get(`%${asset.url}%`).c;
      const usedInProd = db.prepare('SELECT COUNT(*) AS c FROM products WHERE deleted_at IS NULL AND images_json LIKE ?').get(`%${asset.url}%`).c;
      const usedInCms = db.prepare('SELECT COUNT(*) AS c FROM cms_items WHERE deleted_at IS NULL AND media_url LIKE ?').get(`%${asset.url}%`).c;
      if (usedInSec + usedInProd + usedInCms > 0) {
        return fail(res, 'dependency_conflict', 'Asset is currently referenced by a product, CMS item, or homepage section.', 409);
      }
      db.prepare('DELETE FROM media_assets WHERE id = ?').run(id);
      logActivity(user, 'hard_delete', 'media', id, `Deleted media #${id}`, ip);
      return ok(res, { id, deleted: true });
    }

    // Customers, Admin Users, Settings, Activity Logs, CSV Export
    if (route === '/admin/customers' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_view_customers')) return;
      return ok(res, db.prepare("SELECT id, name, email, phone, role, created_at FROM users WHERE role = 'customer' ORDER BY id DESC").all());
    }
    // ── DYNAMIC RBAC ROLES & USERS MANAGEMENT ──
    if (route === '/admin/capabilities' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_users')) return;
      return ok(res, CAPABILITY_CATALOG);
    }

    if (route === '/admin/roles' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_users')) return;
      const roles = db.prepare('SELECT * FROM roles ORDER BY is_system DESC, name ASC').all();
      const counts = db.prepare('SELECT role, COUNT(*) AS c FROM users GROUP BY role').all();
      const countMap = new Map(counts.map((r) => [r.role, Number(r.c)]));
      return ok(
        res,
        roles.map((r) => ({
          slug: r.slug,
          name: r.name,
          description: r.description || '',
          capabilities: (() => {
            try {
              const p = JSON.parse(r.capabilities_json || '[]');
              return Array.isArray(p) ? p : [];
            } catch {
              return [];
            }
          })(),
          is_system: Boolean(r.is_system),
          user_count: countMap.get(r.slug) || 0,
          created_at: r.created_at,
          updated_at: r.updated_at,
        })),
      );
    }

    if (route === '/admin/roles' && req.method === 'POST') {
      const actor = requireCap(req, res, 'ayuntra_manage_users');
      if (!actor) return;
      const body = await readJson(req);
      const name = sanitizeText(body.name || '');
      if (name.length < 2) return fail(res, 'validation_error', 'Role name must be at least 2 characters.', 422);
      const rawSlug = sanitizeText(body.slug || name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      if (!rawSlug || rawSlug.length < 2) return fail(res, 'validation_error', 'Invalid role key.', 422);
      if (getRoleRecord(rawSlug)) return fail(res, 'role_exists', `Role '${rawSlug}' already exists.`, 409);

      let caps = Array.isArray(body.capabilities)
        ? Array.from(new Set(body.capabilities.map(String).filter((c) => VALID_CAP_KEYS.has(c))))
        : [];
      if (caps.length > 0 && !caps.includes('ayuntra_access_admin')) {
        caps = ['ayuntra_access_admin', ...caps];
      }
      const now = new Date().toISOString();
      db.prepare(
        'INSERT INTO roles (slug, name, description, capabilities_json, is_system, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)',
      ).run(rawSlug, name, sanitizeText(body.description || ''), JSON.stringify(caps), now, now);
      logActivity(actor, 'create', 'role', rawSlug, `Created custom role ${name} (${rawSlug})`, ip);
      return ok(
        res,
        { slug: rawSlug, name, description: sanitizeText(body.description || ''), capabilities: caps, is_system: false, user_count: 0, created_at: now, updated_at: now },
        undefined,
        201,
      );
    }

    const roleSlugMatch = route.match(/^\/admin\/roles\/([a-z0-9_]+)$/);
    if (roleSlugMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const actor = requireCap(req, res, 'ayuntra_manage_users');
      if (!actor) return;
      const slug = roleSlugMatch[1];
      const existing = getRoleRecord(slug);
      if (!existing) return fail(res, 'role_not_found', 'Role not found.', 404);
      const body = await readJson(req);
      const nextName = body.name !== undefined ? sanitizeText(body.name) : existing.name;
      if (nextName.length < 2) return fail(res, 'validation_error', 'Role name must be at least 2 characters.', 422);
      const nextDesc = body.description !== undefined ? sanitizeText(body.description) : existing.description;

      let nextCaps = JSON.parse(existing.capabilities_json || '[]');
      if (Array.isArray(body.capabilities)) {
        if (slug === 'ayuntra_super_admin') {
          return fail(res, 'protected_role', 'Super Admin retains all platform permissions.', 400);
        }
        nextCaps = Array.from(new Set(body.capabilities.map(String).filter((c) => VALID_CAP_KEYS.has(c))));
        if (slug !== 'customer' && nextCaps.length > 0 && !nextCaps.includes('ayuntra_access_admin')) {
          nextCaps = ['ayuntra_access_admin', ...nextCaps];
        }
        if (slug === 'customer') nextCaps = [];
      }
      const now = new Date().toISOString();
      db.prepare('UPDATE roles SET name = ?, description = ?, capabilities_json = ?, updated_at = ? WHERE slug = ?').run(
        nextName,
        nextDesc,
        JSON.stringify(nextCaps),
        now,
        slug,
      );
      logActivity(actor, 'update', 'role', slug, `Updated role ${nextName} (${slug})`, ip);
      const userCount = db.prepare('SELECT COUNT(*) AS c FROM users WHERE role = ?').get(slug).c;
      return ok(res, { slug, name: nextName, description: nextDesc, capabilities: nextCaps, is_system: Boolean(existing.is_system), user_count: userCount, updated_at: now });
    }

    if (roleSlugMatch && req.method === 'DELETE') {
      const actor = requireCap(req, res, 'ayuntra_manage_users');
      if (!actor) return;
      const slug = roleSlugMatch[1];
      const existing = getRoleRecord(slug);
      if (!existing) return fail(res, 'role_not_found', 'Role not found.', 404);
      if (existing.is_system) {
        return fail(res, 'protected_role', 'System roles (Super Admin, Customer) cannot be deleted.', 400);
      }
      const assigned = db.prepare('SELECT COUNT(*) AS c FROM users WHERE role = ?').get(slug).c;
      if (assigned > 0) {
        return fail(res, 'role_in_use', `Cannot delete role '${existing.name}' because ${assigned} user(s) are assigned to it. Reassign them first.`, 409);
      }
      db.prepare('DELETE FROM roles WHERE slug = ?').run(slug);
      logActivity(actor, 'delete', 'role', slug, `Deleted custom role ${existing.name} (${slug})`, ip);
      return ok(res, { slug, deleted: true });
    }

    if (route === '/admin/users' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_users')) return;
      const rows = db
        .prepare(
          `SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at, COALESCE(r.name, u.role) AS role_name
           FROM users u
           LEFT JOIN roles r ON r.slug = u.role
           ORDER BY u.id DESC`,
        )
        .all();
      return ok(res, rows);
    }

    if (route === '/admin/users' && req.method === 'POST') {
      const actor = requireCap(req, res, 'ayuntra_manage_users');
      if (!actor) return;
      const body = await readJson(req);
      const name = sanitizeText(body.name || '');
      const email = sanitizeText(body.email || '').toLowerCase();
      const role = sanitizeText(body.role || '');
      const password = String(body.password || '');
      if (name.length < 2) return fail(res, 'validation_error', 'Full name is required.', 422);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 'validation_error', 'Valid email address is required.', 422);
      if (password.length < 8) return fail(res, 'validation_error', 'Password must be at least 8 characters.', 422);
      if (!getRoleRecord(role)) return fail(res, 'invalid_role', 'Selected role does not exist. Create the role first.', 422);
      if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return fail(res, 'email_exists', 'Email already exists.', 409);
      const info = db
        .prepare('INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(name, email, sanitizeText(body.phone || ''), hashPassword(password), role, new Date().toISOString());
      logActivity(actor, 'create', 'admin_user', info.lastInsertRowid, `Created user ${email} with role ${role}`, ip);
      const created = db
        .prepare('SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at, COALESCE(r.name, u.role) AS role_name FROM users u LEFT JOIN roles r ON r.slug = u.role WHERE u.id = ?')
        .get(info.lastInsertRowid);
      return ok(res, created, undefined, 201);
    }

    const adminUserIdMatch = route.match(/^\/admin\/users\/(\d+)$/);
    if (adminUserIdMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const actor = requireCap(req, res, 'ayuntra_manage_users');
      if (!actor) return;
      const targetId = Number(adminUserIdMatch[1]);
      const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
      if (!existing) return fail(res, 'user_not_found', 'User not found.', 404);
      const body = await readJson(req);
      const nextName = body.name !== undefined ? sanitizeText(body.name) : existing.name;
      const nextPhone = body.phone !== undefined ? sanitizeText(body.phone) : existing.phone;
      const nextRole = body.role !== undefined ? sanitizeText(body.role) : existing.role;
      if (nextName.length < 2) return fail(res, 'validation_error', 'Full name must be at least 2 characters.', 422);
      if (!getRoleRecord(nextRole)) return fail(res, 'invalid_role', 'Selected role does not exist.', 422);

      if (existing.role === 'ayuntra_super_admin' && nextRole !== 'ayuntra_super_admin') {
        const superAdmins = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'ayuntra_super_admin'").get().c;
        if (superAdmins <= 1) {
          return fail(res, 'last_super_admin', 'Cannot demote the last remaining Super Admin.', 409);
        }
      }

      if (body.password && String(body.password).trim() !== '') {
        const pw = String(body.password);
        if (pw.length < 8) return fail(res, 'validation_error', 'New password must be at least 8 characters.', 422);
        db.prepare('UPDATE users SET name = ?, phone = ?, role = ?, password_hash = ? WHERE id = ?').run(
          nextName,
          nextPhone,
          nextRole,
          hashPassword(pw),
          targetId,
        );
      } else {
        db.prepare('UPDATE users SET name = ?, phone = ?, role = ? WHERE id = ?').run(
          nextName,
          nextPhone,
          nextRole,
          targetId,
        );
      }
      logActivity(actor, 'update', 'admin_user', targetId, `Updated user ${existing.email} (role: ${nextRole})`, ip);
      const updated = db
        .prepare('SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at, COALESCE(r.name, u.role) AS role_name FROM users u LEFT JOIN roles r ON r.slug = u.role WHERE u.id = ?')
        .get(targetId);
      return ok(res, updated);
    }

    if (adminUserIdMatch && req.method === 'DELETE') {
      const actor = requireCap(req, res, 'ayuntra_manage_users');
      if (!actor) return;
      const targetId = Number(adminUserIdMatch[1]);
      if (targetId === actor.id) {
        return fail(res, 'cannot_delete_self', 'You cannot delete your own currently logged-in account.', 400);
      }
      const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
      if (!existing) return fail(res, 'user_not_found', 'User not found.', 404);
      if (existing.role === 'ayuntra_super_admin') {
        const superAdmins = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'ayuntra_super_admin'").get().c;
        if (superAdmins <= 1) {
          return fail(res, 'last_super_admin', 'Cannot delete the last remaining Super Admin.', 409);
        }
      }
      db.prepare('DELETE FROM wishlist WHERE user_id = ?').run(targetId);
      db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(targetId);
      db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
      logActivity(actor, 'delete', 'admin_user', targetId, `Deleted user ${existing.email}`, ip);
      return ok(res, { id: targetId, deleted: true });
    }

    if (route === '/admin/settings' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_settings')) return;
      const pub = getSettings();
      const sec = getSecrets();
      return ok(res, { ...pub, razorpay_key_secret_configured: Boolean(sec.key_secret), razorpay_webhook_secret_configured: Boolean(sec.webhook_secret) });
    }
    if (route === '/admin/settings' && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = requireCap(req, res, 'ayuntra_manage_settings');
      if (!user) return;
      const body = await readJson(req);
      const pub = getSettings();
      const sec = getSecrets();
      for (const k of [
        'brand_name',
        'tagline',
        'logo_url',
        'footer_logo_url',
        'favicon_url',
        'brand_icon',
        'announcement_text',
        'support_email',
        'support_phone',
        'office_address',
        'footer_promise_title',
        'footer_description',
        'footer_closing_line',
        'footer_quick_links_heading',
        'footer_policies_heading',
        'copyright_text',
        'razorpay_key_id',
        'seo_default_title',
        'seo_default_description',
      ]) {
        if (body[k] !== undefined) pub[k] = sanitizeText(body[k]);
      }
      if (Array.isArray(body.footer_quick_links)) {
        pub.footer_quick_links = body.footer_quick_links
          .map((q, idx) => ({
            id: sanitizeText(q?.id || `ql-${Date.now()}-${idx}`),
            label: sanitizeText(q?.label || ''),
            url: sanitizeText(q?.url || '/'),
            is_active: q?.is_active !== false,
          }))
          .filter((q) => q.label.length > 0);
      }
      if (Array.isArray(body.social_links)) {
        const allowedPlatforms = ['youtube', 'facebook', 'instagram', 'threads', 'whatsapp', 'twitter', 'linkedin'];
        pub.social_links = body.social_links
          .map((s, idx) => {
            const plat = sanitizeText(s?.platform || 'instagram').toLowerCase();
            return {
              id: sanitizeText(s?.id || `soc-${Date.now()}-${idx}`),
              platform: allowedPlatforms.includes(plat) ? plat : 'instagram',
              label: sanitizeText(s?.label || plat),
              url: sanitizeText(s?.url || ''),
              is_active: s?.is_active !== false,
            };
          })
          .filter((s) => s.url.length > 0);
      }
      if (body.cod_enabled !== undefined) pub.cod_enabled = Boolean(body.cod_enabled);
      if (body.razorpay_enabled !== undefined) pub.razorpay_enabled = Boolean(body.razorpay_enabled);
      if (body.gst_default_percent !== undefined) pub.gst_default_percent = Number(body.gst_default_percent);
      if (body.razorpay_key_secret) sec.key_secret = String(body.razorpay_key_secret);
      if (body.razorpay_webhook_secret) sec.webhook_secret = String(body.razorpay_webhook_secret);
      db.prepare("UPDATE settings SET value_json = ? WHERE key = 'store_settings'").run(JSON.stringify(pub));
      db.prepare("UPDATE settings SET value_json = ? WHERE key = 'razorpay_secrets'").run(JSON.stringify(sec));
      logActivity(user, 'update', 'settings', 'store', 'Updated website settings', ip);
      return ok(res, { ...pub, razorpay_key_secret_configured: Boolean(sec.key_secret) });
    }

    if (route === '/admin/activity-logs' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_view_logs')) return;
      return ok(res, db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 100').all());
    }

    const exportMatch = route.match(/^\/admin\/export\/(products|orders|customers)$/);
    if (exportMatch && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_export_data')) return;
      const entity = exportMatch[1];
      let rows = [];
      if (entity === 'products') rows = db.prepare('SELECT id, name, sku, regular_price, sale_price, stock_quantity, status FROM products WHERE deleted_at IS NULL').all();
      else if (entity === 'orders') rows = db.prepare('SELECT id, order_number, status, payment_method, payment_status, grand_total, created_at FROM orders').all();
      else rows = db.prepare("SELECT id, name, email, phone, created_at FROM users WHERE role = 'customer'").all();
      const headers = rows.length ? Object.keys(rows[0]) : ['id'];
      const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="ayuntra-${entity}.csv"`,
      ...securityHeaders(req),
    });
      res.end(csv);
      return;
    }

    return fail(res, 'not_found', `Route ${req.method} ${route} not found.`, 404);
  } catch (err) {
    logStructured('error', 'unhandled_api_error', { method: req.method, route, error: err?.message });
    return fail(res, 'internal_error', IS_PROD ? 'An unexpected server error occurred.' : err?.message || 'Server error', 500);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Ayuntra dev-api listening on http://${HOST}:${PORT}/wp-json/ayuntra/v1`);
});
