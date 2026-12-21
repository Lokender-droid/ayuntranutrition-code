import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { db, initDatabase } from './db.mjs';
import {
  ROLE_MATRIX,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  sanitizeText,
  sanitizeRichHtml,
  checkRateLimit,
  verifyRazorpaySignature,
  createRazorpayTestSignature,
  verifyWebhookSignature,
} from './security.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.join(__dirname, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

initDatabase();

const PORT = Number(process.env.AYUNTRA_API_PORT || 4100);

function json(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-WP-Nonce, X-Ayuntra-Cart-Token, X-Razorpay-Signature',
  });
  res.end(JSON.stringify(payload));
}

const ok = (res, data, meta = undefined, status = 200) =>
  json(res, status, meta ? { success: true, data, meta } : { success: true, data });

const fail = (res, code, message, status = 400, details = undefined) =>
  json(res, status, { success: false, error: details ? { code, message, details } : { code, message } });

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

function getAuthUser(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const decoded = verifyToken(token);
  if (!decoded?.id) return null;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.id);
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    address: JSON.parse(user.address_json || '{}'),
    capabilities: ROLE_MATRIX[user.role] || [],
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

function getSettings() {
  return JSON.parse(db.prepare("SELECT value_json FROM settings WHERE key = 'store_settings'").get().value_json);
}
function getSecrets() {
  return JSON.parse(db.prepare("SELECT value_json FROM settings WHERE key = 'razorpay_secrets'").get().value_json);
}

function serializeProduct(row, full = false) {
  const catIds = JSON.parse(row.category_ids_json || '[]');
  const cats = catIds.length
    ? db.prepare(`SELECT id, name, slug FROM categories WHERE id IN (${catIds.map(() => '?').join(',')})`).all(...catIds)
    : [];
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
    categories: cats,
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

    const qty = Number(entry.quantity);
    const lineSub = Math.round(unitPrice * qty * 100) / 100;
    const taxRate = Number(prod.tax_rate_percent || 18);
    const lineTax = Math.round(lineSub * (taxRate / 100) * 100) / 100;
    subtotal += lineSub;
    taxTotal += lineTax;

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
      image_url: imgs[0] || '',
    });
  }

  let discountTotal = 0;
  let couponError = null;
  if (cart.coupon_code) {
    const coupon = db.prepare('SELECT * FROM coupons WHERE code = ? AND is_active = 1 AND deleted_at IS NULL').get(cart.coupon_code.toUpperCase());
    if (!coupon) {
      couponError = 'Coupon code is invalid or expired.';
    } else if (subtotal < Number(coupon.minimum_amount)) {
      couponError = `Minimum subtotal of ₹${coupon.minimum_amount} required for ${coupon.code}.`;
    } else if (coupon.discount_type === 'percent') {
      discountTotal = Math.round(subtotal * (Number(coupon.amount) / 100) * 100) / 100;
    } else {
      discountTotal = Math.min(subtotal, Number(coupon.amount));
    }
  }

  const rule = db.prepare('SELECT * FROM shipping_rules WHERE is_active = 1 AND deleted_at IS NULL ORDER BY id ASC LIMIT 1').get();
  let shippingTotal = 0;
  let codFee = 0;
  if (rule && subtotal > 0) {
    shippingTotal = rule.free_shipping_threshold !== null && subtotal >= Number(rule.free_shipping_threshold) ? 0 : Number(rule.flat_rate);
    if (paymentMethod === 'cod' && rule.cod_available) {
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
    grand_total: grandTotal,
    free_shipping_threshold: rule ? Number(rule.free_shipping_threshold || 999) : 999,
    estimated_days: rule?.estimated_days || '2-4 business days',
  };
}

function serializeOrder(row) {
  const history = db.prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC').all(row.id);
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
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-WP-Nonce, X-Ayuntra-Cart-Token, X-Razorpay-Signature',
    });
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const pathname = url.pathname;
  const ip = req.socket.remoteAddress || '127.0.0.1';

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
      res.writeHead(200, { 'Content-Type': mimeMap[ext] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' });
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
      return ok(res, { settings: getSettings(), sections, nav_items, banners });
    }

    // ── PRODUCTS & CATEGORIES ──
    if (req.method === 'GET' && route === '/products') {
      const page = Math.max(1, Number(url.searchParams.get('page') || 1));
      const perPage = Math.min(100, Math.max(1, Number(url.searchParams.get('per_page') || 12)));
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const catSlug = url.searchParams.get('category') || '';
      const featured = url.searchParams.get('featured');
      const inStock = url.searchParams.get('in_stock');
      const minPrice = Number(url.searchParams.get('min_price') || 0);
      const maxPrice = Number(url.searchParams.get('max_price') || 999999);
      const sort = url.searchParams.get('sort') || 'newest';

      let rows = db.prepare("SELECT * FROM products WHERE status = 'publish' AND deleted_at IS NULL").all().map((r) => serializeProduct(r, false));
      if (search) rows = rows.filter((p) => p.name.toLowerCase().includes(search) || p.short_description.toLowerCase().includes(search));
      if (catSlug) rows = rows.filter((p) => p.categories.some((c) => c.slug === catSlug));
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
      return ok(res, { ...product, related });
    }

    if (req.method === 'GET' && route === '/categories') {
      const cats = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();
      const prods = db.prepare("SELECT category_ids_json FROM products WHERE status = 'publish' AND deleted_at IS NULL").all();
      const counts = new Map();
      for (const p of prods) {
        for (const cid of JSON.parse(p.category_ids_json || '[]')) {
          counts.set(cid, (counts.get(cid) || 0) + 1);
        }
      }
      return ok(res, cats.map((c) => ({ ...c, count: counts.get(c.id) || 0 })));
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
    const pageMatch = route.match(/^\/cms\/pages\/([a-zA-Z0-9\-_]+)$/);
    if (req.method === 'GET' && pageMatch) {
      const row = db.prepare("SELECT * FROM cms_items WHERE item_type = 'page_content' AND slug = ? AND deleted_at IS NULL").get(pageMatch[1]);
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
      return ok(res, {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          address: JSON.parse(user.address_json || '{}'),
          capabilities: ROLE_MATRIX[user.role] || [],
        },
      });
    }

    if (req.method === 'POST' && route === '/auth/logout') return ok(res, { logged_out: true });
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
      const rows = db.prepare('SELECT product_id FROM wishlist WHERE user_id = ? ORDER BY id DESC').all(user.id);
      return ok(res, rows.map((r) => r.product_id));
    }
    if (route === '/wishlist' && req.method === 'POST') {
      const user = requireAuth(req, res);
      if (!user) return;
      const body = await readJson(req);
      const pid = Number(body.product_id);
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
      const qty = Math.max(1, Math.min(20, Number(body.quantity || 1)));

      const prod = db.prepare('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL').get(pid);
      if (!prod || prod.stock_quantity <= 0) return fail(res, 'out_of_stock', 'Product is currently out of stock.', 409);

      const cart = loadCart(req, user?.id);
      const addonSuffix = addonIds.length ? `:${addonIds.join(',')}` : '';
      const key = `${pid}:${vid || 0}${addonSuffix}`;
      const newQty = (cart.items[key]?.quantity || 0) + qty;
      if (newQty > prod.stock_quantity) return fail(res, 'insufficient_stock', `Only ${prod.stock_quantity} units available.`, 409);

      cart.items[key] = { item_key: key, product_id: pid, variant_id: vid, addon_ids: addonIds, quantity: newQty };
      saveCart(cart);
      return ok(res, computeCartTotals(cart));
    }

    const cartItemMatch = route.match(/^\/cart\/items\/([a-zA-Z0-9_\-:]+)$/);
    if (cartItemMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = getAuthUser(req);
      const body = await readJson(req);
      const cart = loadCart(req, user?.id);
      const key = decodeURIComponent(cartItemMatch[1]);
      if (!cart.items[key]) return fail(res, 'item_not_found', 'Item not in cart.', 404);
      const qty = Number(body.quantity || 0);
      if (qty <= 0) delete cart.items[key];
      else cart.items[key].quantity = Math.min(20, qty);
      saveCart(cart);
      return ok(res, computeCartTotals(cart));
    }
    if (cartItemMatch && req.method === 'DELETE') {
      const user = getAuthUser(req);
      const cart = loadCart(req, user?.id);
      delete cart.items[decodeURIComponent(cartItemMatch[1])];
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
      if (!addr.first_name || !addr.email || !addr.phone || !addr.address_1 || !addr.city || !addr.state || !addr.postcode) {
        return fail(res, 'validation_error', 'Complete shipping address is required.', 422);
      }

      const cart = loadCart(req, user?.id);
      const totals = computeCartTotals(cart, addr.state, method);
      if (totals.items.length === 0) return fail(res, 'empty_cart', 'Your cart is empty.', 400);

      for (const item of totals.items) {
        const prod = db.prepare('SELECT stock_quantity FROM products WHERE id = ?').get(item.product_id);
        if (!prod || prod.stock_quantity < item.quantity) {
          return fail(res, 'stock_conflict', `Insufficient stock for ${item.name}.`, 409);
        }
      }

      const now = new Date().toISOString();
      const orderNum = `AYU-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const rzpOrderId = method === 'razorpay' ? `order_rzp_${crypto.randomBytes(6).toString('hex')}` : null;
      const initialStatus = method === 'cod' ? 'processing' : 'pending';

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
          JSON.stringify(addr),
          JSON.stringify(totals.items),
          now,
          now,
        );
      const orderId = Number(info.lastInsertRowid);

      if (method === 'cod') {
        for (const item of totals.items) {
          db.prepare('UPDATE products SET stock_quantity = MAX(0, stock_quantity - ?) WHERE id = ?').run(item.quantity, item.product_id);
        }
        db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          orderId,
          'new',
          'processing',
          'Cash on Delivery order confirmed.',
          user?.id || null,
          addr.first_name,
          now,
        );
        db.prepare('DELETE FROM carts WHERE cart_token = ?').run(cart.cart_token);
        return ok(res, { order_id: orderId, order_number: orderNum, payment_method: 'cod', status: 'processing', grand_total: totals.grand_total }, undefined, 201);
      }

      db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        orderId,
        'new',
        'pending',
        `Initiated Razorpay order ${rzpOrderId}`,
        user?.id || null,
        addr.first_name,
        now,
      );

      // In local test mode, also return a demo test payment helper flag (never the secret!)
      const settings = getSettings();
      return ok(
        res,
        {
          order_id: orderId,
          order_number: orderNum,
          payment_method: 'razorpay',
          razorpay_order_id: rzpOrderId,
          razorpay_key_id: settings.razorpay_key_id,
          amount_paise: Math.round(totals.grand_total * 100),
          currency: 'INR',
        },
        undefined,
        201,
      );
    }

    // Local Sandbox Razorpay Test Signature Emitter (simulates Razorpay Checkout modal callback in local QA)
    if (req.method === 'POST' && route === '/checkout/simulate-razorpay-callback') {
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
        return fail(res, 'invalid_signature', 'Razorpay payment signature verification failed.', 400);
      }
      const order = db.prepare('SELECT * FROM orders WHERE id = ? AND razorpay_order_id = ?').get(Number(body.order_id), body.razorpay_order_id);
      if (!order) return fail(res, 'order_mismatch', 'Order reference mismatch.', 404);

      if (order.payment_status !== 'paid') {
        const items = JSON.parse(order.items_json || '[]');
        for (const item of items) {
          db.prepare('UPDATE products SET stock_quantity = MAX(0, stock_quantity - ?) WHERE id = ?').run(item.quantity, item.product_id);
        }
        const now = new Date().toISOString();
        db.prepare("UPDATE orders SET status = 'processing', payment_status = 'paid', razorpay_payment_id = ?, razorpay_signature = ?, updated_at = ? WHERE id = ?").run(
          body.razorpay_payment_id,
          body.razorpay_signature,
          now,
          order.id,
        );
        db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, actor_name, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
          order.id,
          'pending',
          'processing',
          `Razorpay payment verified (${body.razorpay_payment_id}).`,
          'Razorpay Gateway',
          now,
        );
      }
      const cart = loadCart(req);
      db.prepare('DELETE FROM carts WHERE cart_token = ?').run(cart.cart_token);
      return ok(res, { verified: true, order_id: order.id, order_number: order.order_number, status: 'processing' });
    }

    if (req.method === 'POST' && route === '/webhooks/razorpay') {
      const raw = (await readRawBody(req)).toString('utf8');
      const sig = String(req.headers['x-razorpay-signature'] || '');
      const secrets = getSecrets();
      if (!verifyWebhookSignature(raw, sig, secrets.webhook_secret)) {
        return fail(res, 'invalid_webhook_signature', 'Webhook signature mismatch.', 401);
      }
      const payload = JSON.parse(raw);
      return ok(res, { received: true, event: payload.event || 'unknown' });
    }

    if (req.method === 'POST' && route === '/orders/track') {
      if (!checkRateLimit(ip, 'track', 30, 60_000)) return fail(res, 'rate_limited', 'Too many tracking requests.', 429);
      const body = await readJson(req);
      const orderNumber = sanitizeText(body.order_number).replace(/^#/, '').trim().toUpperCase();
      const contact = sanitizeText(body.contact).trim().toLowerCase();
      const order = db.prepare('SELECT * FROM orders WHERE UPPER(order_number) = ?').get(orderNumber);
      if (!order) return fail(res, 'order_not_found', 'Order not found. Please check your Order ID (e.g. AYU-2026-1001).', 404);
      const billing = JSON.parse(order.billing_json || '{}');
      const phoneClean = String(billing.phone || '').replace(/\D/g, '');
      const contactClean = contact.replace(/\D/g, '');
      const emailMatches = contact && contact === String(billing.email || '').trim().toLowerCase();
      const phoneMatches = contactClean.length >= 6 && phoneClean.endsWith(contactClean.slice(-10));
      if (!emailMatches && !phoneMatches) {
        return fail(res, 'verification_failed', 'Contact email or phone does not match this order.', 403);
      }
      return ok(res, serializeOrder(order));
    }

    if (req.method === 'GET' && route === '/account/orders') {
      const user = requireAuth(req, res);
      if (!user) return;
      const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(user.id);
      return ok(res, rows.map(serializeOrder));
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
      for (const item of JSON.parse(order.items_json || '[]')) {
        db.prepare('UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?').run(item.quantity, item.product_id);
      }
      db.prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?").run(now, id);
      db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        id,
        order.status,
        'cancelled',
        reason,
        user.id,
        user.name,
        now,
      );
      return ok(res, serializeOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id)));
    }

    // ── ADMIN ENDPOINTS ──
    if (req.method === 'GET' && route === '/admin/analytics') {
      const user = requireCap(req, res, 'ayuntra_access_admin');
      if (!user) return;
      const orders = db.prepare('SELECT * FROM orders').all();
      const revenue = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + Number(o.grand_total), 0);
      const products = db.prepare('SELECT id, name, stock_quantity FROM products WHERE deleted_at IS NULL').all();
      const lowStock = products.filter((p) => p.stock_quantity < 60);
      const logs = db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 12').all();
      return ok(res, {
        total_revenue: Math.round(revenue * 100) / 100,
        total_orders: orders.length,
        total_products: products.length,
        total_customers: db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'").get().c,
        low_stock_products: lowStock,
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
            tax_rate_percent, ingredients, dosage, lab_report_url, seo_title, seo_description, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          JSON.stringify(body.category_ids || [1]),
          JSON.stringify(body.variants || []),
          JSON.stringify(body.addons || []),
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
          variants_json = ?, addons_json = ?, tax_rate_percent = ?, ingredients = ?, dosage = ?,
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
        body.category_ids ? JSON.stringify(body.category_ids) : existing.category_ids_json,
        body.variants ? JSON.stringify(body.variants) : existing.variants_json,
        body.addons ? JSON.stringify(body.addons) : existing.addons_json,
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

    // Admin Categories CRUD
    if (route === '/admin/categories' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_categories')) return;
      return ok(res, db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all());
    }
    if (route === '/admin/categories' && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_categories');
      if (!user) return;
      const body = await readJson(req);
      const name = sanitizeText(body.name);
      const slug = sanitizeText(body.slug || name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const info = db.prepare('INSERT INTO categories (name, slug, description, image_url, icon, show_in_menu, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        name,
        slug,
        sanitizeText(body.description || ''),
        body.image_url || '/images/cat-adaptogens.svg',
        sanitizeText(body.icon || 'Leaf'),
        body.show_in_menu !== false ? 1 : 0,
        Number(body.sort_order || 10),
      );
      logActivity(user, 'create', 'category', info.lastInsertRowid, `Created category ${name}`, ip);
      return ok(res, db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid), undefined, 201);
    }
    const catIdMatch = route.match(/^\/admin\/categories\/(\d+)$/);
    if (catIdMatch && (req.method === 'PATCH' || req.method === 'PUT')) {
      const user = requireCap(req, res, 'ayuntra_manage_categories');
      if (!user) return;
      const id = Number(catIdMatch[1]);
      const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
      if (!existing) return fail(res, 'not_found', 'Category not found.', 404);
      const body = await readJson(req);
      db.prepare('UPDATE categories SET name = ?, description = ?, image_url = ?, icon = ?, show_in_menu = ?, sort_order = ? WHERE id = ?').run(
        body.name !== undefined ? sanitizeText(body.name) : existing.name,
        body.description !== undefined ? sanitizeText(body.description) : existing.description,
        body.image_url !== undefined ? sanitizeText(body.image_url) : existing.image_url,
        body.icon !== undefined ? sanitizeText(body.icon) : existing.icon,
        body.show_in_menu !== undefined ? (body.show_in_menu ? 1 : 0) : existing.show_in_menu,
        body.sort_order !== undefined ? Number(body.sort_order) : existing.sort_order,
        id,
      );
      logActivity(user, 'update', 'category', id, `Updated category #${id}`, ip);
      return ok(res, db.prepare('SELECT * FROM categories WHERE id = ?').get(id));
    }
    if (catIdMatch && req.method === 'DELETE') {
      const user = requireCap(req, res, 'ayuntra_manage_categories');
      if (!user) return;
      const id = Number(catIdMatch[1]);
      const prods = db.prepare('SELECT category_ids_json FROM products WHERE deleted_at IS NULL').all();
      const used = prods.some((p) => JSON.parse(p.category_ids_json || '[]').includes(id));
      if (used) return fail(res, 'dependency_conflict', 'Category has active products assigned. Reassign products first.', 409);
      db.prepare('DELETE FROM categories WHERE id = ?').run(id);
      logActivity(user, 'hard_delete', 'category', id, `Deleted category #${id}`, ip);
      return ok(res, { id, deleted: true });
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
      const now = new Date().toISOString();
      db.prepare('UPDATE orders SET status = ?, tracking_number = ?, courier_name = ?, updated_at = ? WHERE id = ?').run(
        toStatus,
        body.tracking_number !== undefined ? sanitizeText(body.tracking_number) : ord.tracking_number,
        body.courier_name !== undefined ? sanitizeText(body.courier_name) : ord.courier_name,
        now,
        id,
      );
      db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        id,
        ord.status,
        toStatus,
        sanitizeText(body.note || `Updated to ${toStatus}`),
        user.id,
        user.name,
        now,
      );
      logActivity(user, 'status_change', 'order', id, `Order #${ord.order_number} -> ${toStatus}`, ip);
      return ok(res, serializeOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id)));
    }
    const adminOrdRefund = route.match(/^\/admin\/orders\/(\d+)\/refund$/);
    if (adminOrdRefund && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_process_refunds');
      if (!user) return;
      const id = Number(adminOrdRefund[1]);
      const ord = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
      if (!ord) return fail(res, 'order_not_found', 'Order not found.', 404);
      const body = await readJson(req);
      const amount = Number(body.amount || ord.grand_total);
      const now = new Date().toISOString();
      db.prepare("UPDATE orders SET status = 'refunded', payment_status = 'refunded', updated_at = ? WHERE id = ?").run(now, id);
      db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        id,
        ord.status,
        'refunded',
        `Refunded ₹${amount}: ${sanitizeText(body.reason || 'Admin refund')}`,
        user.id,
        user.name,
        now,
      );
      logActivity(user, 'refund', 'order', id, `Refunded ₹${amount} on ${ord.order_number}`, ip);
      return ok(res, serializeOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id)));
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
      db.prepare('UPDATE cms_items SET title = ?, subtitle = ?, body = ?, media_url = ?, meta_json = ?, sort_order = ?, is_active = ?, updated_at = ? WHERE id = ?').run(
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
      const slug = sanitizeText(body.slug || title).toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const now = new Date().toISOString();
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
          'publish',
          now,
        );
      logActivity(user, 'create', 'blog', info.lastInsertRowid, `Published post ${title}`, ip);
      return ok(res, db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(info.lastInsertRowid), undefined, 201);
    }
    const blogIdMatch = route.match(/^\/admin\/blog\/(\d+)$/);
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
      const info = db.prepare('INSERT INTO coupons (code, discount_type, amount, minimum_amount, max_uses, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)').run(
        code,
        body.discount_type === 'fixed' ? 'fixed' : 'percent',
        Number(body.amount || 10),
        Number(body.minimum_amount || 0),
        body.max_uses ? Number(body.max_uses) : 500,
        new Date().toISOString(),
      );
      logActivity(user, 'create', 'coupon', info.lastInsertRowid, `Created coupon ${code}`, ip);
      return ok(res, db.prepare('SELECT * FROM coupons WHERE id = ?').get(info.lastInsertRowid), undefined, 201);
    }
    const coupIdMatch = route.match(/^\/admin\/coupons\/(\d+)$/);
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
        .prepare('INSERT INTO shipping_rules (name, country_code, state_codes, flat_rate, free_shipping_threshold, cod_available, cod_fee, estimated_days, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)')
        .run(
          sanitizeText(body.name || 'Regional Rule'),
          'IN',
          sanitizeText(body.state_codes || '*'),
          Number(body.flat_rate || 79),
          body.free_shipping_threshold ? Number(body.free_shipping_threshold) : null,
          body.cod_available !== false ? 1 : 0,
          Number(body.cod_fee || 49),
          sanitizeText(body.estimated_days || '2-4 business days'),
          now,
          now,
        );
      logActivity(user, 'create', 'shipping_rule', info.lastInsertRowid, `Created shipping rule ${body.name}`, ip);
      return ok(res, db.prepare('SELECT * FROM shipping_rules WHERE id = ?').get(info.lastInsertRowid), undefined, 201);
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
      const fileName = sanitizeText(body.file_name || `asset-${Date.now()}.png`).replace(/[^a-zA-Z0-9._-]/g, '_');
      const mime = String(body.mime_type || '');
      const allowedMimes = [
        'image/png',
        'image/jpeg',
        'image/webp',
        'image/avif',
        'image/svg+xml',
        'video/mp4',
        'video/webm',
        'video/ogg',
      ];
      if (!allowedMimes.includes(mime)) {
        return fail(res, 'invalid_upload', 'Unsupported file MIME type. Allowed: PNG, JPEG, WebP, AVIF, SVG, MP4, WebM, OGG.', 422);
      }
      const buf = Buffer.from(String(body.base64_data || ''), 'base64');
      if (buf.length === 0 || buf.length > 25 * 1024 * 1024) {
        return fail(res, 'invalid_upload', 'File must be between 1 byte and 25 MB.', 422);
      }
      const storedName = `${Date.now()}-${fileName}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, storedName), buf);
      const fileUrl = `http://127.0.0.1:${PORT}/uploads/${storedName}`;
      const info = db
        .prepare('INSERT INTO media_assets (file_name, url, mime_type, file_size, alt_text, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(fileName, fileUrl, mime, buf.length, sanitizeText(body.alt_text || fileName), user.id, new Date().toISOString());
      logActivity(user, 'create', 'media', info.lastInsertRowid, `Uploaded ${fileName}`, ip);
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
      if (usedInSec > 0) return fail(res, 'dependency_conflict', 'Asset is currently used in a Homepage section.', 409);
      db.prepare('DELETE FROM media_assets WHERE id = ?').run(id);
      logActivity(user, 'hard_delete', 'media', id, `Deleted media #${id}`, ip);
      return ok(res, { id, deleted: true });
    }

    // Customers, Admin Users, Settings, Activity Logs, CSV Export
    if (route === '/admin/customers' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_view_customers')) return;
      return ok(res, db.prepare("SELECT id, name, email, phone, role, created_at FROM users WHERE role = 'customer' ORDER BY id DESC").all());
    }
    if (route === '/admin/users' && req.method === 'GET') {
      if (!requireCap(req, res, 'ayuntra_manage_users')) return;
      return ok(res, db.prepare('SELECT id, name, email, phone, role, created_at FROM users ORDER BY id DESC').all());
    }
    if (route === '/admin/users' && req.method === 'POST') {
      const user = requireCap(req, res, 'ayuntra_manage_users');
      if (!user) return;
      const body = await readJson(req);
      const email = sanitizeText(body.email).toLowerCase();
      const role = sanitizeText(body.role);
      if (!ROLE_MATRIX[role]) return fail(res, 'invalid_role', 'Unsupported role.', 422);
      if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return fail(res, 'email_exists', 'Email already exists.', 409);
      const info = db.prepare('INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        sanitizeText(body.name || email),
        email,
        sanitizeText(body.phone || ''),
        hashPassword(body.password || 'Ayuntra@2026'),
        role,
        new Date().toISOString(),
      );
      logActivity(user, 'create', 'admin_user', info.lastInsertRowid, `Provisioned ${role} (${email})`, ip);
      return ok(res, db.prepare('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?').get(info.lastInsertRowid), undefined, 201);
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
      for (const k of ['brand_name', 'tagline', 'logo_url', 'favicon_url', 'brand_icon', 'announcement_text', 'support_email', 'support_phone', 'razorpay_key_id', 'seo_default_title', 'seo_default_description']) {
        if (body[k] !== undefined) pub[k] = sanitizeText(body[k]);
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
        'Access-Control-Allow-Origin': '*',
      });
      res.end(csv);
      return;
    }

    return fail(res, 'not_found', `Route ${req.method} ${route} not found.`, 404);
  } catch (err) {
    console.error('[dev-api error]', err);
    return fail(res, 'internal_error', err.message || 'Server error', 500);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Ayuntra dev-api listening on http://127.0.0.1:${PORT}/wp-json/ayuntra/v1`);
});
