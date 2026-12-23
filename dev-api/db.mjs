import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './security.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.AYUNTRA_DB_PATH || path.join(__dirname, 'ayuntra-dev.sqlite');

export const db = new DatabaseSync(DB_PATH);

export function initDatabase() {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      address_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      icon TEXT DEFAULT 'Leaf',
      show_in_menu INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      sku TEXT NOT NULL,
      short_description TEXT DEFAULT '',
      description TEXT DEFAULT '',
      regular_price REAL NOT NULL,
      sale_price REAL NULL,
      stock_quantity INTEGER NOT NULL DEFAULT 0,
      featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'publish',
      rating REAL NOT NULL DEFAULT 4.8,
      review_count INTEGER NOT NULL DEFAULT 0,
      images_json TEXT NOT NULL DEFAULT '[]',
      category_ids_json TEXT NOT NULL DEFAULT '[]',
      variants_json TEXT NOT NULL DEFAULT '[]',
      addons_json TEXT NOT NULL DEFAULT '[]',
      tax_rate_percent REAL NOT NULL DEFAULT 18,
      hsn_code TEXT DEFAULT '21069099',
      ingredients TEXT DEFAULT '',
      dosage TEXT DEFAULT '',
      lab_report_url TEXT DEFAULT '',
      supplement_facts_json TEXT NOT NULL DEFAULT '[]',
      faqs_json TEXT NOT NULL DEFAULT '[]',
      detail_sections_json TEXT NOT NULL DEFAULT '[]',
      seo_title TEXT DEFAULT '',
      seo_description TEXT DEFAULT '',
      deleted_at TEXT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      discount_type TEXT NOT NULL DEFAULT 'percent',
      amount REAL NOT NULL,
      minimum_amount REAL NOT NULL DEFAULT 0,
      max_uses INTEGER NULL,
      used_count INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      deleted_at TEXT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS shipping_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      country_code TEXT NOT NULL DEFAULT 'IN',
      state_codes TEXT DEFAULT '*',
      flat_rate REAL NOT NULL DEFAULT 79,
      free_shipping_threshold REAL NULL,
      cod_available INTEGER NOT NULL DEFAULT 1,
      cod_fee REAL NOT NULL DEFAULT 49,
      estimated_days TEXT NOT NULL DEFAULT '2-4 business days',
      is_active INTEGER NOT NULL DEFAULT 1,
      deleted_at TEXT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS carts (
      cart_token TEXT PRIMARY KEY,
      user_id INTEGER NULL,
      items_json TEXT NOT NULL DEFAULT '{}',
      coupon_code TEXT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'pending',
      razorpay_order_id TEXT NULL,
      razorpay_payment_id TEXT NULL,
      razorpay_signature TEXT NULL,
      subtotal REAL NOT NULL,
      discount_total REAL NOT NULL DEFAULT 0,
      tax_total REAL NOT NULL DEFAULT 0,
      shipping_total REAL NOT NULL DEFAULT 0,
      cod_fee REAL NOT NULL DEFAULT 0,
      grand_total REAL NOT NULL,
      coupon_code TEXT NULL,
      tracking_number TEXT DEFAULT '',
      courier_name TEXT DEFAULT '',
      billing_json TEXT NOT NULL,
      items_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      from_status TEXT NULL,
      to_status TEXT NOT NULL,
      note TEXT DEFAULT '',
      is_public INTEGER NOT NULL DEFAULT 1,
      actor_id INTEGER NULL,
      actor_name TEXT DEFAULT 'System',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER NULL,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      title TEXT DEFAULT '',
      comment TEXT NOT NULL,
      verified_purchase INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      variant_id INTEGER NULL,
      email TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(product_id, variant_id, email)
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS homepage_sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section_key TEXT NOT NULL,
      title TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      is_enabled INTEGER NOT NULL DEFAULT 1,
      content_json TEXT NOT NULL DEFAULT '{}',
      responsive_json TEXT NOT NULL DEFAULT '{}',
      published_snapshot_json TEXT NULL,
      deleted_at TEXT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cms_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_type TEXT NOT NULL,
      slug TEXT NULL,
      title TEXT NOT NULL,
      subtitle TEXT DEFAULT '',
      body TEXT DEFAULT '',
      media_url TEXT DEFAULT '',
      meta_json TEXT NOT NULL DEFAULT '{}',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      deleted_at TEXT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS blog_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Clinical Science',
      excerpt TEXT DEFAULT '',
      content TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      author_name TEXT DEFAULT 'Dr. Meera Kulkarni',
      read_time TEXT DEFAULT '5 min read',
      status TEXT NOT NULL DEFAULT 'publish',
      deleted_at TEXT NULL,
      published_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT NOT NULL,
      url TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      alt_text TEXT DEFAULT '',
      uploaded_by INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER NOT NULL,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      diff_json TEXT NULL,
      ip_address TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revoked_tokens (
      token_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL,
      revoked_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS webhook_events (
      event_id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      processed_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug);
    CREATE INDEX IF NOT EXISTS idx_products_status_deleted ON products(status, deleted_at);
    CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order_id ON orders(razorpay_order_id);
    CREATE INDEX IF NOT EXISTS idx_order_history_order_id ON order_status_history(order_id);
    CREATE INDEX IF NOT EXISTS idx_product_reviews_product_id ON product_reviews(product_id);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code);
  `);

  // Safe additive column migrations for existing local SQLite DBs
  const catCols = db.prepare('PRAGMA table_info(categories)').all().map((c) => c.name);
  if (!catCols.includes('icon')) db.exec("ALTER TABLE categories ADD COLUMN icon TEXT DEFAULT 'Leaf'");
  if (!catCols.includes('show_in_menu')) db.exec('ALTER TABLE categories ADD COLUMN show_in_menu INTEGER NOT NULL DEFAULT 1');

  const prodCols = db.prepare('PRAGMA table_info(products)').all().map((c) => c.name);
  if (!prodCols.includes('addons_json')) db.exec("ALTER TABLE products ADD COLUMN addons_json TEXT NOT NULL DEFAULT '[]'");
  if (!prodCols.includes('faqs_json')) db.exec("ALTER TABLE products ADD COLUMN faqs_json TEXT NOT NULL DEFAULT '[]'");
  if (!prodCols.includes('detail_sections_json')) db.exec("ALTER TABLE products ADD COLUMN detail_sections_json TEXT NOT NULL DEFAULT '[]'");

  const histCols = db.prepare('PRAGMA table_info(order_status_history)').all().map((c) => c.name);
  if (!histCols.includes('is_public')) db.exec('ALTER TABLE order_status_history ADD COLUMN is_public INTEGER NOT NULL DEFAULT 1');

  const shipCols = db.prepare('PRAGMA table_info(shipping_rules)').all().map((c) => c.name);
  if (!shipCols.includes('min_order_amount')) db.exec('ALTER TABLE shipping_rules ADD COLUMN min_order_amount REAL NOT NULL DEFAULT 0');
  if (!shipCols.includes('max_order_amount')) db.exec('ALTER TABLE shipping_rules ADD COLUMN max_order_amount REAL NULL');

  seedIfEmpty();
  seedExtraReviews();
}

function seedIfEmpty() {
  const now = new Date().toISOString();
  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (userCount > 0) return;

  // 1. Seed Settings (public + private server-only Razorpay secrets)
  const publicSettings = {
    brand_name: 'Ayuntra Nutrition',
    tagline: 'Clinical Ayurveda Meets Modern Performance',
    logo_url: '',
    favicon_url: '/favicon.svg',
    brand_icon: 'Leaf',
    currency: 'INR',
    currency_symbol: '₹',
    announcement_text: 'Free Express Shipping above ₹999 • NABL Lab-Tested Purity • Use code AYUNTRA10 for 10% Off',
    support_email: 'ayuntranutrition2025@gmail.com',
    support_phone: '+91 93110 47121',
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
    gst_default_percent: 18,
    cod_enabled: true,
    razorpay_enabled: true,
    razorpay_key_id: 'rzp_test_ayuntra_demo',
    seo_default_title: 'Ayuntra Nutrition | Clinical Ayurvedic Supplements & Clean Performance',
    seo_default_description: 'Third-party lab-tested KSM-66 Ashwagandha, Himalayan Shilajit Gold, Plant Protein Isolate, and hydration formulas engineered in GMP-certified Indian facilities.',
  };
  const privateSecrets = {
    key_secret: 'rzp_test_secret_ayuntra_server_only',
    webhook_secret: 'rzp_webhook_secret_ayuntra_server_only',
  };
  db.prepare('INSERT INTO settings (key, value_json) VALUES (?, ?)').run('store_settings', JSON.stringify(publicSettings));
  db.prepare('INSERT INTO settings (key, value_json) VALUES (?, ?)').run('razorpay_secrets', JSON.stringify(privateSecrets));

  // 2. Seed Users across all 7 RBAC roles + Customer
  const demoPass = hashPassword('Ayuntra@2026');
  const users = [
    ['Aarav Sharma', 'superadmin@ayuntranutrition.com', '+91 98450 11223', 'ayuntra_super_admin'],
    ['Kavya Nair', 'store@ayuntranutrition.com', '+91 98450 22334', 'ayuntra_store_manager'],
    ['Dr. Rohan Verma', 'products@ayuntranutrition.com', '+91 98450 33445', 'ayuntra_product_manager'],
    ['Vikram Deshmukh', 'orders@ayuntranutrition.com', '+91 98450 44556', 'ayuntra_order_manager'],
    ['Ananya Iyer', 'content@ayuntranutrition.com', '+91 98450 55667', 'ayuntra_content_manager'],
    ['Siddharth Rao', 'marketing@ayuntranutrition.com', '+91 98450 66778', 'ayuntra_marketing_manager'],
    ['Neha Kapoor', 'support@ayuntranutrition.com', '+91 98450 77889', 'ayuntra_customer_support'],
    ['Priya Menon', 'customer@ayuntranutrition.com', '+91 99001 44556', 'customer'],
  ];
  const insertUser = db.prepare(
    'INSERT INTO users (name, email, phone, password_hash, role, address_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  for (const [name, email, phone, role] of users) {
    insertUser.run(
      name,
      email,
      phone,
      demoPass,
      role,
      JSON.stringify({ address_1: '42 Indiranagar 100ft Rd', city: 'Bengaluru', state: 'Karnataka', postcode: '560038' }),
      now,
    );
  }

  // 3. Seed Categories
  const categories = [
    ['Adaptogens & Stress', 'adaptogens-stress', 'Standardized botanical extracts for cortisol balance, resilience, and deep sleep.', '/images/cat-adaptogens.svg', 1],
    ['Strength & Vitality', 'strength-vitality', 'Pure Himalayan Shilajit, Safed Musli, and performance minerals for peak energy.', '/images/cat-strength.svg', 2],
    ['Plant Proteins', 'plant-proteins', 'Fermented pea & brown rice isolate with digestive enzymes — zero bloating.', '/images/cat-protein.svg', 3],
    ['Hydration & Electrolytes', 'hydration-electrolytes', 'Clean coconut-mineral hydration salts with zero refined sugar.', '/images/cat-hydration.svg', 4],
    ['Gut & Immunity', 'gut-immunity', 'Triphala prebiotics, liposomal curcumin, and daily immune defense.', '/images/cat-immunity.svg', 5],
    ['Daily Stacks', 'daily-stacks', 'Synergistic AM-to-PM protocol bundles engineered for value and consistency.', '/images/cat-stacks.svg', 6],
  ];
  const insertCat = db.prepare('INSERT INTO categories (name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?)');
  for (const c of categories) insertCat.run(...c);

  // 4. Seed 12 Clinical Products
  const products = [
    {
      name: 'KSM-66 Ashwagandha Gold 600mg',
      slug: 'ksm-66-ashwagandha-gold',
      sku: 'AYU-ASH-60',
      short_description: 'Full-spectrum organic root extract standardized to 5% withanolides with Black Pepper BioPerine.',
      description: '<p>Formulated using clinically studied KSM-66 Ashwagandha root extract (zero leaves) paired with BioPerine for enhanced absorption. Supports healthy cortisol modulation, restful deep sleep, and athletic recovery.</p>',
      regular_price: 999,
      sale_price: 799,
      stock_quantity: 140,
      featured: 1,
      rating: 4.9,
      review_count: 342,
      images: ['/images/prod-ashwagandha.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [1, 6],
      variants: [
        { id: 101, sku: 'AYU-ASH-60', label: '60 Veg Capsules (30-Day)', price: 799, regular_price: 999, in_stock: true, stock_qty: 140 },
        { id: 102, sku: 'AYU-ASH-120', label: '120 Veg Capsules (60-Day)', price: 1449, regular_price: 1899, in_stock: true, stock_qty: 85 },
      ],
      tax_rate_percent: 18,
      ingredients: 'KSM-66 Organic Ashwagandha Root Extract (Withania somnifera) 600mg, BioPerine Black Pepper Extract 5mg',
      dosage: 'Take 2 capsules daily after dinner with warm water or milk.',
      lab_report_url: '/docs/COA-AYU-ASH-2026.pdf',
      supplement_facts: [
        { nutrient: 'KSM-66 Ashwagandha Root (5% Withanolides)', amount: '600 mg', dv: '*' },
        { nutrient: 'BioPerine (95% Piperine)', amount: '5 mg', dv: '*' },
      ],
    },
    {
      name: 'Pure Himalayan Shilajit Resin Gold',
      slug: 'himalayan-shilajit-resin-gold',
      sku: 'AYU-SHL-20',
      short_description: 'Harvested at 16,000 ft, 75%+ fulvic acid & 84 trace minerals, heavy-metal lab certified.',
      description: '<p>Slow-purified using traditional Triphala decoction for maximum mineral bioavailability. Boosts mitochondrial ATP synthesis, endurance, and natural vitality.</p>',
      regular_price: 1799,
      sale_price: 1499,
      stock_quantity: 95,
      featured: 1,
      rating: 4.9,
      review_count: 289,
      images: ['/images/prod-shilajit.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [2],
      variants: [
        { id: 201, sku: 'AYU-SHL-20', label: '20g Glass Jar + Copper Spoon', price: 1499, regular_price: 1799, in_stock: true, stock_qty: 95 },
        { id: 202, sku: 'AYU-SHL-40', label: '40g Twin Value Pack', price: 2799, regular_price: 3499, in_stock: true, stock_qty: 42 },
      ],
      tax_rate_percent: 18,
      ingredients: '100% Pure Shilajit Resin (Asphaltum punjabianum) standardized to >75% Fulvic Acid',
      dosage: 'Dissolve a pea-sized portion (250mg) in lukewarm water or milk once every morning.',
      lab_report_url: '/docs/COA-AYU-SHL-2026.pdf',
      supplement_facts: [
        { nutrient: 'Purified Himalayan Shilajit Resin', amount: '250 mg', dv: '*' },
        { nutrient: 'Fulvic Acid (min. 75%)', amount: '187.5 mg', dv: '*' },
      ],
    },
    {
      name: 'Fermented Plant Protein Isolate — Belgian Cacao',
      slug: 'fermented-plant-protein-cacao',
      sku: 'AYU-PRO-1KG',
      short_description: '26g complete protein, 5.2g BCAAs, Ayurvedic digestive enzyme blend, zero gums or stevia aftertaste.',
      description: '<p>Dual-source fermented European Golden Pea & Sprouted Brown Rice protein with Trikatu & Papain enzymes for effortless digestion and lean muscle synthesis.</p>',
      regular_price: 2699,
      sale_price: 2299,
      stock_quantity: 68,
      featured: 1,
      rating: 4.8,
      review_count: 418,
      images: ['/images/prod-protein.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [3],
      variants: [
        { id: 301, sku: 'AYU-PRO-500', label: '500g Pouch (15 Servings)', price: 1299, regular_price: 1499, in_stock: true, stock_qty: 54 },
        { id: 302, sku: 'AYU-PRO-1KG', label: '1kg Jar (30 Servings)', price: 2299, regular_price: 2699, in_stock: true, stock_qty: 68 },
      ],
      tax_rate_percent: 18,
      ingredients: 'Fermented Pea Protein Isolate, Sprouted Brown Rice Protein, Raw Dutch Cacao, Trikatu Digestive Blend, Monk Fruit',
      dosage: 'Blend 1 level scoop (34g) in 250ml chilled water or almond milk post-workout.',
      lab_report_url: '/docs/COA-AYU-PRO-2026.pdf',
      supplement_facts: [
        { nutrient: 'Protein', amount: '26 g', dv: '52%' },
        { nutrient: 'Naturally Occurring BCAAs', amount: '5.2 g', dv: '*' },
        { nutrient: 'Ayurvedic Enzyme Blend', amount: '150 mg', dv: '*' },
      ],
    },
    {
      name: 'ElectraVeda Clean Hydration Electrolytes',
      slug: 'electraveda-clean-hydration',
      sku: 'AYU-HYD-30',
      short_description: 'Tender coconut water powder, pink Himalayan salt, magnesium glycinate & Amla vitamin C.',
      description: '<p>Precision 3:1 sodium-potassium electrolyte matrix engineered for humid Indian endurance conditions with zero artificial dyes or cane sugar.</p>',
      regular_price: 899,
      sale_price: 749,
      stock_quantity: 210,
      featured: 1,
      rating: 4.9,
      review_count: 194,
      images: ['/images/prod-hydration.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [4],
      variants: [
        { id: 401, sku: 'AYU-HYD-20', label: '20 Sachets — Kala Khatta Citrus', price: 749, regular_price: 899, in_stock: true, stock_qty: 210 },
        { id: 402, sku: 'AYU-HYD-40', label: '40 Sachets — Kokum Lime', price: 1399, regular_price: 1699, in_stock: true, stock_qty: 120 },
      ],
      tax_rate_percent: 12,
      ingredients: 'Freeze-Dried Tender Coconut Water, Pink Himalayan Salt, Magnesium Bisglycinate, Amla Extract',
      dosage: 'Stir 1 sachet into 400ml cold water during or after training.',
      lab_report_url: '/docs/COA-AYU-HYD-2026.pdf',
      supplement_facts: [
        { nutrient: 'Sodium', amount: '500 mg', dv: '22%' },
        { nutrient: 'Potassium', amount: '200 mg', dv: '6%' },
        { nutrient: 'Magnesium (Glycinate)', amount: '60 mg', dv: '14%' },
      ],
    },
    {
      name: 'Magnesium Glycinate + L-Theanine Calm',
      slug: 'magnesium-glycinate-calm',
      sku: 'AYU-MAG-60',
      short_description: 'Chelated elemental magnesium 440mg with Suntheanine & Brahmi for deep restorative sleep.',
      description: '<p>Gentle, non-laxative chelated magnesium bisglycinate paired with clinically dosed L-Theanine and Brahmi to quiet evening nervous system chatter.</p>',
      regular_price: 1199,
      sale_price: 999,
      stock_quantity: 115,
      featured: 0,
      rating: 4.8,
      review_count: 164,
      images: ['/images/prod-ashwagandha.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [1],
      variants: [
        { id: 501, sku: 'AYU-MAG-60', label: '60 Tablets', price: 999, regular_price: 1199, in_stock: true, stock_qty: 115 },
      ],
      tax_rate_percent: 18,
      ingredients: 'Magnesium Bisglycinate (TRAACS), L-Theanine 200mg, Bacopa monnieri (Brahmi) 150mg',
      dosage: 'Take 2 tablets 45 minutes before bedtime.',
      lab_report_url: '/docs/COA-AYU-MAG-2026.pdf',
      supplement_facts: [
        { nutrient: 'Elemental Magnesium (Bisglycinate)', amount: '220 mg', dv: '52%' },
        { nutrient: 'L-Theanine', amount: '200 mg', dv: '*' },
      ],
    },
    {
      name: 'Liposomal Curcumin C3 + Boswellia',
      slug: 'liposomal-curcumin-boswellia',
      sku: 'AYU-CUR-60',
      short_description: '95% curcuminoids with AKBA Boswellia for joint comfort and systemic recovery.',
      description: '<p>High-absorption liposomal turmeric extract standardized to 95% curcuminoids combined with 65% boswellic acid for post-training joint resilience.</p>',
      regular_price: 1399,
      sale_price: 1149,
      stock_quantity: 82,
      featured: 0,
      rating: 4.7,
      review_count: 118,
      images: ['/images/prod-immunity.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [5, 2],
      variants: [
        { id: 601, sku: 'AYU-CUR-60', label: '60 Softgels', price: 1149, regular_price: 1399, in_stock: true, stock_qty: 82 },
      ],
      tax_rate_percent: 18,
      ingredients: 'Curcuma longa (95% Curcuminoids) 500mg, Boswellia serrata Extract 250mg, BioPerine 5mg',
      dosage: 'Take 1-2 capsules daily with a meal containing healthy fats.',
      lab_report_url: '/docs/COA-AYU-CUR-2026.pdf',
      supplement_facts: [
        { nutrient: 'Curcumin C3 Complex', amount: '500 mg', dv: '*' },
        { nutrient: 'Boswellia Serrata (65% AKBA)', amount: '250 mg', dv: '*' },
      ],
    },
    {
      name: 'Triphala + 30B CFU Gut Biome Synbiotic',
      slug: 'triphala-gut-biome-synbiotic',
      sku: 'AYU-GUT-30',
      short_description: 'Delayed-release probiotic capsules with organic Triphala prebiotic polyphenols.',
      description: '<p>Combines 8 clinically validated probiotic strains with cold-milled Amalaki, Bibhitaki, and Haritaki to soothe bloating and strengthen gut barrier integrity.</p>',
      regular_price: 1299,
      sale_price: 1099,
      stock_quantity: 74,
      featured: 0,
      rating: 4.8,
      review_count: 92,
      images: ['/images/prod-immunity.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [5],
      variants: [
        { id: 701, sku: 'AYU-GUT-30', label: '30 Delayed-Release Capsules', price: 1099, regular_price: 1299, in_stock: true, stock_qty: 74 },
      ],
      tax_rate_percent: 18,
      ingredients: '30 Billion CFU Multi-Strain Probiotic Blend, Organic Triphala Extract 400mg, Chicory Inulin',
      dosage: 'Take 1 capsule daily before breakfast.',
      lab_report_url: '/docs/COA-AYU-GUT-2026.pdf',
      supplement_facts: [
        { nutrient: 'Multi-Strain Probiotic Culture', amount: '30 Billion CFU', dv: '*' },
        { nutrient: 'Organic Triphala Extract', amount: '400 mg', dv: '*' },
      ],
    },
    {
      name: 'Micronized Creatine + Gokshura Complex',
      slug: 'micronized-creatine-gokshura',
      sku: 'AYU-CRE-250',
      short_description: '200-mesh ultra-pure Creatine Monohydrate paired with Tribulus Terrestris extract.',
      description: '<p>Zero-grit micronized creatine monohydrate fortified with standardized Gokshura extract for explosive power output and lean strength gains.</p>',
      regular_price: 1199,
      sale_price: 949,
      stock_quantity: 130,
      featured: 0,
      rating: 4.9,
      review_count: 205,
      images: ['/images/prod-shilajit.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [2],
      variants: [
        { id: 801, sku: 'AYU-CRE-250', label: '250g Unflavored (62 Servings)', price: 949, regular_price: 1199, in_stock: true, stock_qty: 130 },
      ],
      tax_rate_percent: 18,
      ingredients: '200-Mesh Creatine Monohydrate 3g, Standardized Gokshura (45% Saponins) 500mg',
      dosage: 'Mix 1 scoop (4g) daily in water or post-workout shake.',
      lab_report_url: '/docs/COA-AYU-CRE-2026.pdf',
      supplement_facts: [
        { nutrient: 'Creatine Monohydrate', amount: '3000 mg', dv: '*' },
        { nutrient: 'Gokshura Root Extract', amount: '500 mg', dv: '*' },
      ],
    },
    {
      name: 'Vegan Omega-3 DHA+EPA Algae Oil',
      slug: 'vegan-omega-3-algae-oil',
      sku: 'AYU-OMG-60',
      short_description: '600mg marine-free microalgae DHA + EPA with zero fishy burps, sustainably fermented.',
      description: '<p>Pure plant-derived Omega-3 sourced from Schizochytrium microalgae, protecting cardiovascular, cognitive, and ocular health without heavy-metal ocean contaminants.</p>',
      regular_price: 1499,
      sale_price: 1249,
      stock_quantity: 64,
      featured: 0,
      rating: 4.8,
      review_count: 87,
      images: ['/images/prod-immunity.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [5],
      variants: [
        { id: 901, sku: 'AYU-OMG-60', label: '60 Vegan Softgels', price: 1249, regular_price: 1499, in_stock: true, stock_qty: 64 },
      ],
      tax_rate_percent: 18,
      ingredients: 'Schizochytrium Microalgae Oil (400mg DHA / 200mg EPA), Natural Rosemary Antioxidant',
      dosage: 'Take 2 softgels daily with lunch.',
      lab_report_url: '/docs/COA-AYU-OMG-2026.pdf',
      supplement_facts: [
        { nutrient: 'Total Algae Omega-3s', amount: '600 mg', dv: '*' },
        { nutrient: 'DHA / EPA', amount: '400 mg / 200 mg', dv: '*' },
      ],
    },
    {
      name: 'Plant Collagen Builder — Hibiscus & Amla',
      slug: 'plant-collagen-builder-hibiscus',
      sku: 'AYU-COL-250',
      short_description: 'Glycine, L-Proline, Bamboo Silica & Sesbania Biotin to stimulate endogenous collagen.',
      description: '<p>100% vegan amino-acid matrix paired with Amla Vitamin C and Hibiscus anthocyanins to support skin elasticity, hair density, and nail strength.</p>',
      regular_price: 1599,
      sale_price: 1349,
      stock_quantity: 90,
      featured: 0,
      rating: 4.7,
      review_count: 141,
      images: ['/images/prod-protein.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [3, 5],
      variants: [
        { id: 1001, sku: 'AYU-COL-250', label: '250g Rose-Hibiscus', price: 1349, regular_price: 1599, in_stock: true, stock_qty: 90 },
      ],
      tax_rate_percent: 18,
      ingredients: 'Vegan Collagen Amino Matrix (Glycine, Proline, Hydroxyproline), Organic Amla, Bamboo Silica, Sesbania Biotin',
      dosage: 'Stir 1 scoop into 200ml water every morning.',
      lab_report_url: '/docs/COA-AYU-COL-2026.pdf',
      supplement_facts: [
        { nutrient: 'Pro-Collagen Amino Matrix', amount: '5000 mg', dv: '*' },
        { nutrient: 'Bamboo Extract (70% Silica)', amount: '100 mg', dv: '*' },
      ],
    },
    {
      name: 'AM-to-PM Peak Recovery Stack',
      slug: 'am-to-pm-peak-recovery-stack',
      sku: 'AYU-STK-01',
      short_description: 'Shilajit Resin Gold + KSM-66 Ashwagandha + ElectraVeda Hydration (Save 20%).',
      description: '<p>Our bestselling 24-hour protocol: morning mitochondrial energy with Himalayan Shilajit, afternoon hydration with ElectraVeda, and evening cortisol recovery with KSM-66.</p>',
      regular_price: 3697,
      sale_price: 2899,
      stock_quantity: 48,
      featured: 1,
      rating: 5.0,
      review_count: 156,
      images: ['/images/prod-stack.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [6, 2],
      variants: [
        { id: 1101, sku: 'AYU-STK-01', label: '30-Day Complete Bundle', price: 2899, regular_price: 3697, in_stock: true, stock_qty: 48 },
      ],
      tax_rate_percent: 18,
      ingredients: 'Full-size Himalayan Shilajit Resin 20g + KSM-66 Ashwagandha 60 Caps + ElectraVeda 20 Sachets',
      dosage: 'Morning Shilajit + Midday ElectraVeda + Night Ashwagandha.',
      lab_report_url: '/docs/COA-AYU-STK-2026.pdf',
      supplement_facts: [
        { nutrient: 'Complete 3-Step Protocol', amount: '3 Full-Size Units', dv: '*' },
      ],
    },
    {
      name: 'Lion’s Mane + Bacopa Cognitive Focus',
      slug: 'lions-mane-bacopa-focus',
      sku: 'AYU-FOC-60',
      short_description: 'Dual-extracted Hericium erinaceus 500mg + Brahmi 300mg for sustained mental clarity.',
      description: '<p>Clean nootropic synergy combining fruiting-body Lion’s Mane mushroom (>30% beta-glucans) with standardized Bacopa monnieri for jitter-free deep work.</p>',
      regular_price: 1399,
      sale_price: 1199,
      stock_quantity: 77,
      featured: 0,
      rating: 4.8,
      review_count: 109,
      images: ['/images/prod-ashwagandha.svg', '/images/prod-bottle-alt.svg'],
      category_ids: [1],
      variants: [
        { id: 1201, sku: 'AYU-FOC-60', label: '60 Veg Capsules', price: 1199, regular_price: 1399, in_stock: true, stock_qty: 77 },
      ],
      tax_rate_percent: 18,
      ingredients: 'Fruiting-Body Lion’s Mane Extract (30% Beta-Glucans) 500mg, Bacopa monnieri (50% Bacosides) 300mg',
      dosage: 'Take 2 capsules with breakfast.',
      lab_report_url: '/docs/COA-AYU-FOC-2026.pdf',
      supplement_facts: [
        { nutrient: 'Lion’s Mane Fruiting Body', amount: '500 mg', dv: '*' },
        { nutrient: 'Bacopa Monnieri Extract', amount: '300 mg', dv: '*' },
      ],
    },
  ];

  const insertProd = db.prepare(`
    INSERT INTO products (
      name, slug, sku, short_description, description, regular_price, sale_price,
      stock_quantity, featured, status, rating, review_count, images_json, category_ids_json,
      variants_json, tax_rate_percent, ingredients, dosage, lab_report_url, supplement_facts_json,
      seo_title, seo_description, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'publish', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of products) {
    insertProd.run(
      p.name,
      p.slug,
      p.sku,
      p.short_description,
      p.description,
      p.regular_price,
      p.sale_price,
      p.stock_quantity,
      p.featured,
      p.rating,
      p.review_count,
      JSON.stringify(p.images),
      JSON.stringify(p.category_ids),
      JSON.stringify(p.variants),
      p.tax_rate_percent,
      p.ingredients,
      p.dosage,
      p.lab_report_url,
      JSON.stringify(p.supplement_facts),
      `${p.name} | Ayuntra Nutrition`,
      p.short_description,
      now,
      now,
    );
  }

  // 5. Coupons & Shipping Rules
  db.prepare('INSERT INTO coupons (code, discount_type, amount, minimum_amount, max_uses, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)').run('AYUNTRA10', 'percent', 10, 499, 1000, now);
  db.prepare('INSERT INTO coupons (code, discount_type, amount, minimum_amount, max_uses, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)').run('FLAT200', 'fixed', 200, 1499, 500, now);
  db.prepare('INSERT INTO coupons (code, discount_type, amount, minimum_amount, max_uses, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)').run('WELLNESS15', 'percent', 15, 2499, 300, now);

  db.prepare('INSERT INTO shipping_rules (name, country_code, state_codes, flat_rate, free_shipping_threshold, cod_available, cod_fee, estimated_days, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)').run(
    'Pan-India Express Delivery',
    'IN',
    '*',
    79,
    999,
    1,
    49,
    '2-4 business days',
    now,
    now,
  );

  // 6. Seed Homepage Builder Sections (Published + Draft parity)
  const sections = [
    ['hero_banner', 'Hero Banner', 1, {
      badge: 'NABL LAB CERTIFIED • CLINICAL AYURVEDA',
      heading: 'Rooted in Rigor. Formulated for Daily Peak.',
      description: 'Bioavailable adaptogens, Himalayan Shilajit, and fermented plant protein — every batch third-party assayed for potency and heavy-metal purity.',
      cta_primary_label: 'Shop Formulations',
      cta_primary_url: '/shop',
      cta_secondary_label: 'Our Lab Standards',
      cta_secondary_url: '/about',
      image_url: '/images/hero-clinical.svg',
      background_color: '#0F241D',
      layout_variant: 'split-editorial',
    }],
    ['category_grid', 'Targeted Daily Protocols', 2, {
      badge: 'SHOP BY HEALTH GOAL',
      heading: 'Targeted Daily Protocols',
      description: 'Precision botanicals and clean macros tailored to stress resilience, strength, hydration, and gut longevity.',
      background_color: '#FBF9F5',
      layout_variant: 'grid-6',
    }],
    ['featured_products', 'Bestselling Formulations', 3, {
      badge: 'CLINICAL BESTSELLERS',
      heading: 'Most Trusted Rituals',
      description: 'Standardized extracts with zero proprietary blends and publicly verifiable Certificates of Analysis.',
      cta_primary_label: 'View Full Catalog',
      cta_primary_url: '/shop',
      background_color: '#FFFFFF',
      layout_variant: 'grid-4',
    }],
    ['promo_banner', 'AM-to-PM Recovery Stack Banner', 4, {
      badge: 'SAVE 20% ON COMPLETE PROTOCOL',
      heading: 'The 24-Hour Peak Recovery Stack',
      description: 'Pair Himalayan Shilajit Gold, ElectraVeda Hydration, and KSM-66 Ashwagandha in one cohesive monthly ritual.',
      cta_primary_label: 'Explore Bundle — ₹2,899',
      cta_primary_url: '/product/am-to-pm-peak-recovery-stack',
      image_url: '/images/prod-stack.svg',
      background_color: '#EFE7D8',
      layout_variant: 'split-promo',
    }],
    ['clinical_story', 'The Ayuntra Standard', 5, {
      badge: 'BATCH TRANSPARENCY',
      heading: '5,000 Years of Wisdom, Verified by Mass Spectrometry',
      description: 'We reject fillers, synthetic binders, and mystery blends. Every bottle carries a batch-level Certificate of Analysis.',
      background_color: '#11251E',
      layout_variant: 'bento-metrics',
    }],
    ['testimonials', 'Verified Community Voices', 6, {
      badge: '4.9 / 5 AVERAGE RATING',
      heading: 'Real Outcomes. Zero Hype.',
      description: 'Trusted by endurance runners, founders, and integrative nutritionists across 28 Indian states.',
      background_color: '#FBF9F5',
      layout_variant: 'grid-3',
    }],
    ['faq_block', 'Clinical & Delivery FAQs', 7, {
      badge: 'TRANSPARENT ANSWERS',
      heading: 'Questions Answered Clearly',
      description: 'Everything about clinical dosing, NABL heavy-metal screening, COD eligibility, and express shipping.',
      background_color: '#FFFFFF',
      layout_variant: 'accordion',
    }],
    ['newsletter', 'Longevity Dispatch', 8, {
      badge: 'WEEKLY CLINICAL BRIEF',
      heading: 'Join 28,000+ Readers on Evidence-Based Ayurveda',
      description: 'Receive dosing protocols, peer-reviewed research digests, and 10% off your first order.',
      cta_primary_label: 'Subscribe Now',
      background_color: '#0F241D',
      layout_variant: 'centered-card',
    }],
  ];
  const respCfg = JSON.stringify({
    mobile: { paddingY: '48px', columns: 1, visible: true },
    tablet: { paddingY: '64px', columns: 2, visible: true },
    desktop: { paddingY: '88px', columns: 4, visible: true },
  });
  const insertSec = db.prepare(`
    INSERT INTO homepage_sections (section_key, title, sort_order, status, is_enabled, content_json, responsive_json, published_snapshot_json, created_at, updated_at)
    VALUES (?, ?, ?, 'published', 1, ?, ?, ?, ?, ?)
  `);
  for (const [key, title, order, content] of sections) {
    const cj = JSON.stringify(content);
    insertSec.run(key, title, order, cj, respCfg, cj, now, now);
  }

  // 7. Seed CMS Items (FAQs, Testimonials, Banners, Nav Items, Policy Pages)
  const insertCms = db.prepare(`
    INSERT INTO cms_items (item_type, slug, title, subtitle, body, media_url, meta_json, sort_order, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  const faqs = [
    ['Are Ayuntra supplements tested for heavy metals and potency?', 'Quality & Testing', 'Yes. Every single production batch undergoes ICP-MS heavy metal testing (lead, arsenic, mercury, cadmium), microbial screening, and active-compound assay at NABL-accredited laboratories in India.'],
    ['How long does shipping take across India?', 'Shipping & COD', 'Orders placed before 2 PM IST ship the same business day. Metro cities receive delivery in 1-2 business days; rest of India takes 2-4 business days. Express shipping is free above ₹999.'],
    ['Is Cash on Delivery (COD) available?', 'Shipping & COD', 'Yes, Cash on Delivery is available across 19,000+ Indian pin codes for a nominal ₹49 courier handling fee. Online UPI/Card payments via Razorpay carry zero extra fee.'],
    ['Can I take KSM-66 Ashwagandha and Himalayan Shilajit together?', 'Clinical Dosing', 'Yes — they are complementary. Shilajit is best taken in the morning for mitochondrial energy and endurance, while KSM-66 Ashwagandha is ideal in the evening for cortisol recovery and deep sleep.'],
    ['What is your return and refund policy?', 'Returns & Refunds', 'Unopened bottles in original sealed packaging may be returned within 14 days of delivery. Damaged or defective shipments are replaced immediately at zero cost.'],
  ];
  faqs.forEach(([q, cat, a], idx) => insertCms.run('faq', `faq-${idx + 1}`, q, cat, a, '', JSON.stringify({ category: cat }), idx + 1, now, now));

  const testimonials = [
    ['Arjun Mehta', 'Sub-3hr Marathoner, Mumbai', 'ElectraVeda and Shilajit Gold completely eliminated my late-race cramping during Mumbai humidity. Knowing every batch is heavy-metal tested gives me total peace of mind.', '', { rating: 5, product: 'Himalayan Shilajit Gold', verified: true }],
    ['Dr. Sneha Patwardhan', 'Sports Nutritionist, Pune', 'Finally an Indian brand using full-disclosure standardized extracts like KSM-66 instead of hiding behind proprietary blends. My clients love the fermented plant protein.', '', { rating: 5, product: 'KSM-66 Ashwagandha Gold', verified: true }],
    ['Raghavendra Bhat', 'Tech Founder, Bengaluru', 'My Garmin sleep score jumped from 68 to 86 within three weeks of adding Magnesium Glycinate + Ashwagandha to my evening wind-down.', '', { rating: 5, product: 'Magnesium Glycinate Calm', verified: true }],
  ];
  testimonials.forEach(([name, role, quote, img, meta], idx) => insertCms.run('testimonial', `test-${idx + 1}`, name, role, quote, img, JSON.stringify(meta), idx + 1, now, now));

  const banners = [
    ['Monsoon Immunity & Recovery Sale', 'Use code AYUNTRA10 for 10% off all single bottles + free shipping above ₹999', '/shop', '/images/prod-stack.svg', { position: 'shop_top', cta: 'Shop Now' }],
    ['Zero-Fillers Guarantee', 'Every formula is manufactured in FSSAI, ISO-22000 & GMP certified facilities', '/about', '/images/hero-clinical.svg', { position: 'about_banner', cta: 'Read Lab Charter' }],
  ];
  banners.forEach(([t, sub, link, img, meta], idx) => insertCms.run('banner', `banner-${idx + 1}`, t, sub, link, img, JSON.stringify(meta), idx + 1, now, now));

  const navs = [
    ['Shop All', '/shop', 'Browse full clinical catalog', { mega: true, icon: 'ShoppingBag', show_in_desktop: true, show_in_mobile: true }],
    ['Adaptogens', '/category/adaptogens-stress', 'KSM-66, Magnesium & Calm', { mega: false, icon: 'Leaf', show_in_desktop: true, show_in_mobile: true }],
    ['Strength & Shilajit', '/category/strength-vitality', 'Pure resin & creatine', { mega: false, icon: 'Zap', show_in_desktop: true, show_in_mobile: true }],
    ['Plant Protein', '/category/plant-proteins', 'Fermented clean protein', { mega: false, icon: 'Package', show_in_desktop: true, show_in_mobile: true }],
    ['Our Science', '/about', 'NABL lab testing & sourcing', { mega: false, icon: 'FlaskConical', show_in_desktop: true, show_in_mobile: true }],
    ['Journal', '/blog', 'Clinical guides & protocols', { mega: false, icon: 'BookOpen', show_in_desktop: true, show_in_mobile: true }],
  ];
  navs.forEach(([t, url, sub, meta], idx) => insertCms.run('nav_item', `nav-${idx + 1}`, t, sub, url, '', JSON.stringify(meta), idx + 1, now, now));

  const pages = [
    ['about', 'About Ayuntra Nutrition', 'Clinical Ayurveda Meets Modern Performance', '<h2>Our Charter</h2><p>Ayuntra Nutrition was founded in Bengaluru by biochemists and Ayurvedic Vaidyas frustrated by under-dosed, unverified supplements. Every Ayuntra formulation pairs standardized clinical extracts with transparent third-party NABL lab verification.</p><h3>Three Pillars of Purity</h3><ul><li><strong>100% Standardized Actives:</strong> We publish exact withanolide, fulvic acid, and curcuminoid percentages.</li><li><strong>Zero Proprietary Blends:</strong> Full label transparency down to the milligram.</li><li><strong>Batch-Level COAs:</strong> Heavy metal, aflatoxin, and microbial testing on every lot.</li></ul>'],
    ['privacy-policy', 'Privacy Policy', 'Effective January 2026', '<p>Ayuntra Nutrition respects your privacy and complies with the Digital Personal Data Protection Act (DPDPA), India. We collect only the contact, shipping, and order details required to fulfill your purchases and improve your experience. Payment card and UPI details are processed securely via Razorpay PCI-DSS compliant servers and are never stored on Ayuntra servers.</p>'],
    ['terms', 'Terms & Conditions', 'Governing Storefront Terms', '<p>By accessing ayuntranutrition.com and placing an order, you confirm that you are 18 years or older. Nutritional supplements are not intended to diagnose, treat, cure, or prevent any disease. Consult your physician if pregnant, nursing, or on prescription medication.</p>'],
    ['shipping-policy', 'Shipping Policy', 'Pan-India Express Dispatch', '<p>Orders confirmed before 2:00 PM IST Monday through Saturday ship the same day from our Bengaluru or Gurugram fulfillment hubs. Standard express shipping is ₹79 and complimentary on all orders of ₹999 or more. Cash on Delivery carries a ₹49 verification and courier handling fee.</p>'],
    ['refund-policy', 'Refund Policy', '14-Day Sealed Guarantee', '<p>If you receive a damaged, leaked, or incorrect item, share a photo within 48 hours of delivery at ayuntranutrition2025@gmail.com for an instant free replacement or full refund. Unopened sealed bottles may be returned within 14 days. Online Razorpay refunds settle to your original payment method within 5-7 business days.</p>'],
    ['cancellation-policy', 'Cancellation Policy', 'Self-Service & Support Cancellations', '<p>Orders in <strong>Pending</strong> or <strong>Processing</strong> status prior to courier dispatch can be cancelled instantly from your Customer Dashboard with automatic inventory restoration and refund initiation. Once dispatched, orders cannot be cancelled mid-transit.</p>'],
  ];
  pages.forEach(([slug, title, sub, body], idx) => insertCms.run('page_content', slug, title, sub, body, '', '{}', idx + 1, now, now));

  // 8. Seed Blog Posts
  const insertBlog = db.prepare(`
    INSERT INTO blog_posts (slug, title, category, excerpt, content, image_url, author_name, read_time, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const posts = [
    [
      'why-ksm66-root-only-ashwagandha-matters',
      'Why Root-Only KSM-66 Ashwagandha Outperforms Generic Leaf Blends',
      'Clinical Science',
      'Most cheap Ashwagandha capsules dilute potency with leaf material. Here is what human clinical trials actually measured.',
      '<p>Traditional Ayurvedic texts specify Withania somnifera root—never the leaves—for daily Rasayana use. KSM-66 uses a green-chemistry aqueous extraction strictly on roots, preserving the natural ratio of withanolides.</p><p>In randomized double-blind trials at 600mg/day, subjects demonstrated measurable reductions in serum cortisol and improvements in VO2 max and sleep latency.</p>',
      '/images/prod-ashwagandha.svg',
      'Dr. Meera Kulkarni, BAMS, MSc',
      '6 min read',
    ],
    [
      'himalayan-shilajit-heavy-metal-testing-guide',
      'How to Read a Shilajit Lab Report: Fulvic Acid vs Heavy Metals',
      'Purity & Lab Standards',
      'Raw rock exudate can harbor lead and arsenic if improperly purified. Learn the 4 markers every COA must verify.',
      '<p>Authentic Shilajit harvested above 16,000 feet is rich in dibenzo-alpha-pyrones and fulvic acid, but unrefined resin poses contamination risks. At Ayuntra, every lot undergoes Triphala shodhana purification followed by ICP-MS screening below 0.5 ppm heavy metal thresholds.</p>',
      '/images/prod-shilajit.svg',
      'Dr. Rohan Verma, PhD Biochemistry',
      '5 min read',
    ],
    [
      'hydration-science-for-indian-summers',
      'Beyond Plain Water: Sodium-Potassium Ratios for Humid Training',
      'Endurance & Macros',
      'Drinking plain water after heavy sweating dilutes serum sodium. Optimize electrolyte retention cleanly without sugar.',
      '<p>Sweat losses in 35°C+ Indian conditions can exceed 1,000mg of sodium per liter. Pairing 500mg sodium with bioavailable potassium and magnesium bisglycinate restores cellular hydration without glucose spikes.</p>',
      '/images/prod-hydration.svg',
      'Coach Siddharth Rao',
      '4 min read',
    ],
  ];
  for (const b of posts) insertBlog.run(...b, now);

  // 9. Seed Sample Order for Testing Order Tracking & Admin Order Management
  const sampleBilling = JSON.stringify({
    first_name: 'Priya',
    last_name: 'Menon',
    email: 'customer@ayuntranutrition.com',
    phone: '9900144556',
    address_1: '42 Indiranagar 100ft Rd',
    city: 'Bengaluru',
    state: 'Karnataka',
    postcode: '560038',
  });
  const sampleItems = JSON.stringify([
    { product_id: 1, variant_id: 101, name: 'KSM-66 Ashwagandha Gold 600mg', quantity: 1, price: 799, line_total: 799 },
    { product_id: 2, variant_id: 201, name: 'Pure Himalayan Shilajit Resin Gold', quantity: 1, price: 1499, line_total: 1499 },
  ]);
  db.prepare(`
    INSERT INTO orders (
      order_number, user_id, status, payment_method, payment_status,
      subtotal, discount_total, tax_total, shipping_total, cod_fee, grand_total,
      tracking_number, courier_name, billing_json, items_json, created_at, updated_at
    ) VALUES (?, ?, 'shipped', 'razorpay', 'paid', 2298, 229.8, 413.64, 0, 0, 2481.84, 'BLR78492011IN', 'BlueDart Express', ?, ?, ?, ?)
  `).run('AYU-2026-1001', 8, sampleBilling, sampleItems, now, now);

  db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    1,
    'new',
    'processing',
    'Razorpay payment verified (pay_demo_1001).',
    8,
    'Priya Menon',
    now,
  );
  db.prepare('INSERT INTO order_status_history (order_id, from_status, to_status, note, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    1,
    'processing',
    'shipped',
    'Dispatched via BlueDart Express (AWB: BLR78492011IN).',
    4,
    'Vikram Deshmukh',
    now,
  );
}

function seedExtraReviews() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM product_reviews').get().c;
  if (count > 0) return;
  const now = new Date().toISOString();
  const reviews = [
    [1, 8, 'Priya Menon', 5, 'Noticeable calm within 2 weeks', 'Zero stomach upset unlike cheaper root+leaf blends. My deep sleep duration improved consistently.', 1],
    [1, null, 'Karthik Reddy', 5, 'Clean recovery after evening runs', 'Love that the batch COA and 5% withanolides are printed transparently.', 1],
    [2, 8, 'Priya Menon', 5, 'Purest resin texture', 'Dissolves cleanly in warm water with zero gritty residue. Great morning focus without caffeine crash.', 1],
    [3, null, 'Rohan Deshpande', 5, 'Zero bloating plant protein', 'Finally a fermented pea + rice protein in India that mixes smooth and tastes like real cacao.', 1],
    [4, null, 'Arjun Mehta', 5, 'Saved my marathon training', 'Balanced sodium-potassium without syrupy sweetness.', 1],
  ];
  const stmt = db.prepare(
    'INSERT INTO product_reviews (product_id, user_id, author_name, rating, title, comment, verified_purchase, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  for (const r of reviews) stmt.run(...r, now);
}
