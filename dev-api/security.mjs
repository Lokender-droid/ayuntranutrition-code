import crypto from 'node:crypto';

export const ROLE_MATRIX = {
  ayuntra_super_admin: [
    'ayuntra_access_admin',
    'ayuntra_manage_products',
    'ayuntra_manage_categories',
    'ayuntra_manage_orders',
    'ayuntra_process_refunds',
    'ayuntra_manage_cms',
    'ayuntra_publish_homepage',
    'ayuntra_manage_marketing',
    'ayuntra_manage_shipping',
    'ayuntra_manage_media',
    'ayuntra_manage_settings',
    'ayuntra_manage_users',
    'ayuntra_view_customers',
    'ayuntra_view_logs',
    'ayuntra_export_data',
  ],
  ayuntra_store_manager: [
    'ayuntra_access_admin',
    'ayuntra_manage_products',
    'ayuntra_manage_categories',
    'ayuntra_manage_orders',
    'ayuntra_process_refunds',
    'ayuntra_manage_cms',
    'ayuntra_publish_homepage',
    'ayuntra_manage_marketing',
    'ayuntra_manage_shipping',
    'ayuntra_manage_media',
    'ayuntra_manage_settings',
    'ayuntra_view_customers',
    'ayuntra_view_logs',
    'ayuntra_export_data',
  ],
  ayuntra_product_manager: [
    'ayuntra_access_admin',
    'ayuntra_manage_products',
    'ayuntra_manage_categories',
    'ayuntra_manage_media',
    'ayuntra_export_data',
  ],
  ayuntra_order_manager: [
    'ayuntra_access_admin',
    'ayuntra_manage_orders',
    'ayuntra_process_refunds',
    'ayuntra_manage_shipping',
    'ayuntra_view_customers',
    'ayuntra_export_data',
  ],
  ayuntra_content_manager: [
    'ayuntra_access_admin',
    'ayuntra_manage_cms',
    'ayuntra_publish_homepage',
    'ayuntra_manage_media',
  ],
  ayuntra_marketing_manager: [
    'ayuntra_access_admin',
    'ayuntra_manage_marketing',
    'ayuntra_manage_cms',
    'ayuntra_manage_media',
    'ayuntra_view_customers',
  ],
  ayuntra_customer_support: [
    'ayuntra_access_admin',
    'ayuntra_manage_orders',
    'ayuntra_view_customers',
  ],
  customer: [],
};

const TOKEN_SECRET = process.env.AYUNTRA_DEV_TOKEN_SECRET || 'ayuntra-local-dev-signing-secret-2026';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, expectedHex] = String(stored || '').split(':');
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function signToken(payload) {
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function sanitizeText(value) {
  return String(value ?? '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

export function sanitizeRichHtml(html) {
  return String(html ?? '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '');
}

const rateBuckets = new Map();

export function checkRateLimit(ip, bucket, max = 30, windowMs = 60_000) {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= max) return false;
  current.count += 1;
  return true;
}

export function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function createRazorpayTestSignature(orderId, paymentId, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

export function verifyWebhookSignature(rawBody, signature, secret) {
  if (!rawBody || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function parseCookies(header) {
  const out = {};
  if (!header || typeof header !== 'string') return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

const EXT_MIME_MAP = {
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

const BLOCKED_EXTS = ['.php', '.phtml', '.phar', '.js', '.mjs', '.cjs', '.html', '.htm', '.exe', '.sh', '.bat', '.cmd', '.ps1'];

export function validateUploadMeta(fileName, mimeType) {
  const cleanName = String(fileName || '').replace(/[^a-zA-Z0-9._-]/g, '_');
  const lower = cleanName.toLowerCase();
  for (const bad of BLOCKED_EXTS) {
    if (lower.endsWith(bad) || lower.includes(`${bad}.`)) {
      return { valid: false, message: 'Executable or script files are strictly forbidden.' };
    }
  }
  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : '';
  const expectedMime = EXT_MIME_MAP[ext];
  if (!expectedMime || expectedMime !== String(mimeType || '')) {
    return { valid: false, message: 'File extension does not match allowed MIME type (PNG, JPEG, WebP, AVIF, SVG, MP4, WebM, OGG).' };
  }
  return { valid: true, fileName: cleanName, ext, mime: expectedMime };
}

export function sanitizeSvgBuffer(buf) {
  const clean = buf
    .toString('utf8')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
    .replace(/javascript:/gi, '');
  return Buffer.from(clean, 'utf8');
}

export const ORDER_STATUS_TRANSITIONS = {
  pending: ['processing', 'on-hold', 'cancelled', 'failed', 'refunded'],
  'on-hold': ['processing', 'cancelled', 'failed', 'refunded'],
  processing: ['shipped', 'completed', 'delivered', 'on-hold', 'cancelled', 'refunded'],
  shipped: ['delivered', 'completed', 'refunded'],
  delivered: ['completed', 'refunded'],
  completed: ['refunded'],
  failed: ['pending', 'processing', 'cancelled'],
  cancelled: [],
  refunded: [],
};

export function isValidOrderTransition(fromStatus, toStatus) {
  if (!toStatus || !Object.prototype.hasOwnProperty.call(ORDER_STATUS_TRANSITIONS, toStatus)) return false;
  if (fromStatus === toStatus) return true;
  return (ORDER_STATUS_TRANSITIONS[fromStatus] || []).includes(toStatus);
}

export function logStructured(level, event, meta = {}) {
  const safe = {};
  for (const [k, v] of Object.entries(meta || {})) {
    if (/secret|password|token|authorization|signature/i.test(k)) {
      safe[k] = '[REDACTED]';
    } else {
      safe[k] = v;
    }
  }
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...safe });
  if (level === 'error') console.error(line);
  else console.log(line);
}
