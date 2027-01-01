import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function replaceSeedUrls(value, srcUploads, destUploads) {
  if (typeof value === 'string') {
    return value.replace(/__AYUNTRA_SEED_UPLOAD__\/([^\s"'<>]+)/g, (_m, fname) => {
      const safe = path.basename(decodeURIComponent(fname));
      const src = path.join(srcUploads, safe);
      if (fs.existsSync(src)) {
        const dest = path.join(destUploads, safe);
        if (!fs.existsSync(dest)) {
          fs.copyFileSync(src, dest);
        }
        return `/uploads/${safe}`;
      }
      return _m;
    });
  }
  if (Array.isArray(value)) return value.map((v) => replaceSeedUrls(v, srcUploads, destUploads));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = replaceSeedUrls(v, srcUploads, destUploads);
    return out;
  }
  return value;
}

export function applyBundledSeedIfRequested(db, uploadsDir) {
  if (process.env.AYUNTRA_USE_BUNDLED_SEED !== 'true') return;

  const candidates = [
    path.join(__dirname, 'seed'),
    path.resolve(__dirname, '..', 'wordpress', 'wp-content', 'plugins', 'ayuntra-commerce', 'seed'),
  ];
  const seedDir = candidates.find((d) => fs.existsSync(path.join(d, 'ayuntra-seed.json')));
  if (!seedDir) return;

  const alreadyApplied = db.prepare("SELECT value_json FROM settings WHERE key = 'bundled_seed_applied'").get();
  if (alreadyApplied) return;

  const seed = JSON.parse(fs.readFileSync(path.join(seedDir, 'ayuntra-seed.json'), 'utf8'));
  const srcUploads = path.join(seedDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const now = new Date().toISOString();

  // Copy all bundled real images into uploadsDir
  if (fs.existsSync(srcUploads)) {
    for (const file of fs.readdirSync(srcUploads)) {
      const src = path.join(srcUploads, file);
      const dest = path.join(uploadsDir, file);
      if (fs.statSync(src).isFile() && !fs.existsSync(dest)) {
        fs.copyFileSync(src, dest);
      }
    }
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    // 1. Settings (keep existing Razorpay secrets untouched)
    if (seed.settings && typeof seed.settings === 'object') {
      const merged = replaceSeedUrls(seed.settings, srcUploads, uploadsDir);
      db.prepare("INSERT OR REPLACE INTO settings (key, value_json) VALUES ('store_settings', ?)").run(JSON.stringify(merged));
    }

    // 2. Replace demo products with the 3 real products
    if (Array.isArray(seed.products) && seed.products.length > 0) {
      db.prepare('DELETE FROM products').run();
      const insProd = db.prepare(`
        INSERT INTO products (
          name, slug, sku, short_description, description, regular_price, sale_price,
          stock_quantity, featured, status, rating, review_count, images_json,
          category_ids_json, variants_json, addons_json, tax_rate_percent, hsn_code,
          ingredients, dosage, lab_report_url, supplement_facts_json, faqs_json,
          detail_sections_json, seo_title, seo_description, deleted_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4.9, 0, ?, '[]', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
      `);
      for (const rawP of seed.products) {
        const p = replaceSeedUrls(rawP, srcUploads, uploadsDir);
        insProd.run(
          p.name,
          p.slug,
          p.sku,
          p.short_description || '',
          p.description || '',
          Number(p.regular_price || 0),
          p.sale_price !== null && p.sale_price !== undefined ? Number(p.sale_price) : null,
          Number(p.stock_quantity || 0),
          p.featured ? 1 : 0,
          p.status === 'draft' ? 'draft' : 'publish',
          JSON.stringify(p.images || []),
          JSON.stringify(p.variants || []),
          JSON.stringify(p.addons || []),
          Number(p.tax_rate_percent || 18),
          p.hsn_code || '21069099',
          p.ingredients || '',
          p.dosage || '',
          p.lab_report_url || '',
          JSON.stringify(p.supplement_facts || []),
          JSON.stringify(p.faqs || []),
          JSON.stringify(p.detail_sections || []),
          p.seo_title || '',
          p.seo_description || '',
          now,
          now,
        );
      }
    }

    // 3. Homepage sections
    if (Array.isArray(seed.homepage_sections) && seed.homepage_sections.length > 0) {
      db.prepare('DELETE FROM homepage_sections').run();
      const insSec = db.prepare(`
        INSERT INTO homepage_sections (
          section_key, title, sort_order, status, is_enabled, content_json,
          responsive_json, published_snapshot_json, deleted_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
      `);
      for (const rawS of seed.homepage_sections) {
        const s = replaceSeedUrls(rawS, srcUploads, uploadsDir);
        const cj = JSON.stringify(s.content || {});
        insSec.run(
          s.section_key,
          s.title,
          Number(s.sort_order || 0),
          s.status || 'published',
          s.is_enabled ? 1 : 0,
          cj,
          JSON.stringify(s.responsive || {}),
          cj,
          now,
          now,
        );
      }
    }

    // 4. CMS items
    if (Array.isArray(seed.cms_items) && seed.cms_items.length > 0) {
      db.prepare('DELETE FROM cms_items').run();
      const insCms = db.prepare(`
        INSERT INTO cms_items (
          item_type, slug, title, subtitle, body, media_url, meta_json,
          sort_order, is_active, deleted_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
      `);
      for (const rawC of seed.cms_items) {
        const c = replaceSeedUrls(rawC, srcUploads, uploadsDir);
        insCms.run(
          c.item_type,
          c.slug || '',
          c.title,
          c.subtitle || '',
          c.body || '',
          c.media_url || '',
          JSON.stringify(c.meta || {}),
          Number(c.sort_order || 0),
          c.is_active ? 1 : 0,
          now,
          now,
        );
      }
    }

    // 5. Blog posts
    if (Array.isArray(seed.blog_posts) && seed.blog_posts.length > 0) {
      db.prepare('DELETE FROM blog_posts').run();
      const insBlog = db.prepare(`
        INSERT INTO blog_posts (slug, title, category, excerpt, content, image_url, author_name, read_time, status, deleted_at, published_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
      `);
      for (const rawB of seed.blog_posts) {
        const b = replaceSeedUrls(rawB, srcUploads, uploadsDir);
        insBlog.run(
          b.slug,
          b.title,
          b.category || 'Clinical Science',
          b.excerpt || '',
          b.content || '',
          b.image_url || '',
          b.author_name || 'Ayuntra Clinical Editorial',
          b.read_time || '5 min read',
          b.status === 'draft' ? 'draft' : 'publish',
          b.published_at || now,
        );
      }
    }

    // 6. Coupons
    if (Array.isArray(seed.coupons) && seed.coupons.length > 0) {
      db.prepare('DELETE FROM coupons').run();
      const insCoupon = db.prepare(`
        INSERT INTO coupons (code, discount_type, amount, minimum_amount, max_uses, used_count, expires_at, is_active, deleted_at, created_at)
        VALUES (?, ?, ?, ?, ?, 0, ?, ?, NULL, ?)
      `);
      for (const cp of seed.coupons) {
        insCoupon.run(
          cp.code,
          cp.discount_type === 'fixed' ? 'fixed' : 'percent',
          Number(cp.amount || 0),
          Number(cp.minimum_amount || 0),
          cp.max_uses !== null && cp.max_uses !== undefined ? Number(cp.max_uses) : null,
          cp.expires_at || null,
          cp.is_active ? 1 : 0,
          now,
        );
      }
    }

    // 7. Shipping rules
    if (Array.isArray(seed.shipping_rules) && seed.shipping_rules.length > 0) {
      db.prepare('DELETE FROM shipping_rules').run();
      const insShip = db.prepare(`
        INSERT INTO shipping_rules (name, country_code, state_codes, min_order_amount, max_order_amount, flat_rate, free_shipping_threshold, cod_available, cod_fee, estimated_days, is_active, deleted_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
      `);
      for (const r of seed.shipping_rules) {
        insShip.run(
          r.name,
          r.country_code || 'IN',
          r.state_codes || '*',
          Number(r.min_order_amount || 0),
          r.max_order_amount !== null && r.max_order_amount !== undefined ? Number(r.max_order_amount) : null,
          Number(r.flat_rate || 0),
          r.free_shipping_threshold !== null && r.free_shipping_threshold !== undefined ? Number(r.free_shipping_threshold) : null,
          r.cod_available ? 1 : 0,
          Number(r.cod_fee || 0),
          r.estimated_days || '2-4 business days',
          r.is_active ? 1 : 0,
          now,
          now,
        );
      }
    }

    // 8. Register media assets
    if (fs.existsSync(srcUploads)) {
      db.prepare('DELETE FROM media_assets').run();
      const insMedia = db.prepare(`
        INSERT INTO media_assets (file_name, url, mime_type, file_size, alt_text, uploaded_by, created_at)
        VALUES (?, ?, ?, ?, ?, 1, ?)
      `);
      for (const file of fs.readdirSync(srcUploads)) {
        const full = path.join(srcUploads, file);
        if (!fs.statSync(full).isFile()) continue;
        const ext = path.extname(file).toLowerCase();
        const mime = ext === '.webp' ? 'image/webp' : ext === '.png' ? 'image/png' : ext === '.svg' ? 'image/svg+xml' : 'image/jpeg';
        insMedia.run(file, `/uploads/${file}`, mime, fs.statSync(full).size, path.basename(file, ext), now);
      }
    }

    db.prepare("INSERT OR REPLACE INTO settings (key, value_json) VALUES ('bundled_seed_applied', ?)").run(JSON.stringify({ at: now }));
    db.exec('COMMIT');
    console.log('[ayuntra] Applied bundled real catalog seed (3 products + images + CMS + settings).');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
}
