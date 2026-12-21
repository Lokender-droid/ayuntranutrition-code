import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = 'http://127.0.0.1:5173';
const SCREENSHOT_DIR = path.resolve('qa-screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const ALL_16_VIEWPORTS = [
  320, 360, 375, 390, 414, 430, 480,
  600, 768, 820, 1024,
  1280, 1366, 1440, 1600, 1920,
];

const REPRESENTATIVE_VIEWPORTS = [320, 375, 768, 1280, 1440];

async function checkLayoutHealth(page, route, width) {
  await page.setViewportSize({ width, height: width < 768 ? 812 : 900 });
  await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll('img'));
    for (const img of imgs) {
      if (img.offsetParent !== null && !img.complete) {
        img.scrollIntoView({ behavior: 'instant', block: 'center' });
        await new Promise((r) => setTimeout(r, 80));
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForTimeout(250);
  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const imgs = Array.from(document.querySelectorAll('img'));
    const brokenImgs = imgs
      .filter((img) => img.offsetParent !== null && (!img.complete || img.naturalWidth === 0))
      .map((img) => img.src);
    const headerOverlap = (() => {
      const brand = document.querySelector('header a[href="/"]');
      const searchBtn = document.querySelector('header button[aria-label="Search products"]');
      if (!brand || !searchBtn) return false;
      return brand.getBoundingClientRect().right > searchBtn.getBoundingClientRect().left + 1;
    })();
    return {
      scrollWidth: doc.scrollWidth,
      innerWidth: window.innerWidth,
      brokenImgs,
      headerOverlap,
      bodyLen: document.body.innerText.trim().length,
    };
  });
  assert.equal(metrics.headerOverlap, false, `Header brand overlaps icons on ${route} at ${width}px`);
  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth,
    `Horizontal overflow on ${route} at ${width}px: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
  );
  assert.equal(
    metrics.brokenImgs.length,
    0,
    `Broken images on ${route} at ${width}px: ${metrics.brokenImgs.join(', ')}`,
  );
  assert.ok(metrics.bodyLen > 40, `Empty body on ${route} at ${width}px`);
}

async function run() {
  const executablePath = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
    ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
    : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

  const browser = await chromium.launch({
    headless: true,
    executablePath,
  });

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const failedRequests = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
  });

  console.log('1. Testing Homepage across all 16 viewports...');
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const h1Opacity = await page.locator('h1 span span').first().evaluate((el) => Number(getComputedStyle(el).opacity));
  assert.ok(h1Opacity > 0.9, `Hero H1 word span opacity expected > 0.9, got ${h1Opacity}`);
  for (const w of ALL_16_VIEWPORTS) {
    await checkLayoutHealth(page, '/', w);
    if (w === 375 || w === 768 || w === 1440) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `home-${w}.png`), fullPage: false });
    }
  }
  console.log('   ✓ All 16 Homepage viewports passed with 0 overflow and 0 broken images.');

  console.log('1b. Testing Phone Menu Drawer height & visibility at 375px...');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByLabel('Open navigation menu').click();
  const mobileDialog = page.getByRole('dialog', { name: 'Mobile menu' });
  await mobileDialog.waitFor({ state: 'visible' });
  const asideBox = await mobileDialog.locator('aside').boundingBox();
  assert.ok(asideBox && asideBox.height >= 700, `Phone menu drawer height must span viewport (>= 700px), got ${asideBox?.height}`);
  await mobileDialog.getByRole('link', { name: /Track Order/i }).waitFor({ state: 'visible' });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-menu-375.png') });
  await mobileDialog.getByLabel('Close navigation menu').click();
  await page.waitForTimeout(250);

  console.log('2. Testing public pages across representative viewports...');
  const publicRoutes = [
    '/shop',
    '/category/adaptogens-stress',
    '/product/ksm-66-ashwagandha-gold',
    '/cart',
    '/login',
    '/track-order',
    '/about',
    '/contact',
    '/faqs',
    '/blog',
    '/privacy-policy',
    '/route-that-does-not-exist',
  ];
  for (const r of publicRoutes) {
    await page.goto(`${BASE_URL}${r}`, { waitUntil: 'networkidle' });
    for (const w of REPRESENTATIVE_VIEWPORTS) {
      await checkLayoutHealth(page, r, w);
    }
  }
  console.log('   ✓ All ' + publicRoutes.length + ' public routes passed responsive matrix.');

  // EC-01: Category filter pills must navigate away from /category/:slug when clicking "All"
  await page.goto(`${BASE_URL}/category/adaptogens-stress`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /^All$/i }).click();
  await page.waitForURL('**/shop');

  // EC-24: Dedicated 404 NotFoundPage check
  await page.goto(`${BASE_URL}/this-page-does-not-exist`, { waitUntil: 'networkidle' });
  await page.getByText(/404 — Route Not Found/i).waitFor({ state: 'visible' });

  console.log('3. Testing Search -> Product Detail -> Cart Drawer -> Coupon -> Razorpay Checkout...');
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.getByLabel('Search products').click();
  const searchDialog = page.getByRole('dialog', { name: 'Search store' });
  await searchDialog.getByPlaceholder(/Search Ashwagandha/i).fill('Shilajit');
  await searchDialog.getByRole('link', { name: /Pure Himalayan Shilajit Resin Gold/i }).first().click();
  await page.waitForURL('**/product/himalayan-shilajit-resin-gold');
  // EC-03 & EC-04: Verify Customer Reviews section + Sticky mobile Add-to-Bag bar
  await page.getByText(/Customer Reviews/i).waitFor({ state: 'visible' });
  await page.setViewportSize({ width: 375, height: 812 });
  await checkLayoutHealth(page, '/product/himalayan-shilajit-resin-gold', 375);
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.getByRole('button', { name: /Add to Bag/i }).first().click();

  // Cart drawer opens
  await page.getByRole('heading', { name: /Your Ritual Bag/i }).waitFor({ state: 'visible' });
  await page.getByPlaceholder(/Coupon code/i).fill('AYUNTRA10');
  await page.getByRole('button', { name: /^Apply$/i }).click();
  await page.getByText(/AYUNTRA10 applied/i).first().waitFor({ state: 'visible' });

  await page.getByRole('link', { name: /^Checkout$/i }).click();
  await page.waitForURL('**/checkout');
  await checkLayoutHealth(page, '/checkout', 375);
  await checkLayoutHealth(page, '/checkout', 1440);
  await page.setViewportSize({ width: 1280, height: 850 });

  await page.locator('input[name="first_name"]').fill('Aarav');
  await page.locator('input[name="last_name"]').fill('Kulkarni');
  await page.locator('input[name="email"]').fill('aarav@example.com');
  await page.locator('input[name="phone"]').fill('9845012345');
  await page.locator('input[name="address_1"]').fill('42 100ft Rd Indiranagar');
  await page.locator('input[name="city"]').fill('Bengaluru');
  await page.locator('input[name="state"]').fill('Karnataka');
  await page.locator('input[name="postcode"]').fill('560038');

  await page.getByRole('button', { name: /Pay .* via Razorpay/i }).click();
  await page.getByRole('button', { name: /Authorize & Verify Payment/i }).click();
  await page.waitForURL('**/order-confirmation*');
  await page.getByText(/Thank you for your order/i).waitFor({ state: 'visible' });
  await page.getByRole('link', { name: /Track Order/i }).click();
  await page.waitForURL('**/track-order*');
  await page.getByText(/Items Ordered/i).waitFor({ state: 'visible' });
  await page.getByText(/Packed & Verified/i).waitFor({ state: 'visible' });
  console.log('   ✓ Full checkout, Razorpay verification & live Order Tracking E2E passed.');

  console.log('4. Testing Admin Login -> Dashboard -> Product CRUD -> Homepage Builder...');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Super Admin' }).click();
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL('**/admin');
  await page.getByText('Operations Overview').waitFor({ state: 'visible' });

  for (const w of [375, 768, 1440]) {
    await checkLayoutHealth(page, '/admin', w);
  }
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'admin-1440.png') });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'admin-375.png') });
  await page.setViewportSize({ width: 1280, height: 850 });

  // Product CRUD + 8 Variation/Gallery Images check
  await page.goto(`${BASE_URL}/admin/products`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Add Product/i }).click();
  const modal = page.getByRole('dialog');
  await modal.locator('input').first().fill('QA Ashwa Plus');
  const sampleImgs = [
    '/images/prod-ashwagandha.svg',
    '/images/prod-shilajit.svg',
    '/images/prod-protein.svg',
    '/images/prod-electrolytes.svg',
    '/images/prod-magnesium.svg',
    '/images/prod-curcumin.svg',
    '/images/prod-gut.svg',
    '/images/prod-creatine.svg',
  ];
  for (const imgUrl of sampleImgs) {
    await modal.getByPlaceholder(/Or paste image URL/i).fill(imgUrl);
    await modal.getByRole('button', { name: /Add URL/i }).click();
  }
  await modal.getByText(/\(8 photos\)/i).waitFor({ state: 'visible' });
  await modal.getByRole('button', { name: /Save Product/i }).click();
  await page.getByText('QA Ashwa Plus').waitFor({ state: 'visible' });

  // Delete the QA product
  page.once('dialog', (d) => d.accept());
  const row = page.locator('tr', { hasText: 'QA Ashwa Plus' });
  await row.getByLabel('Delete product').click();
  await page.waitForTimeout(400);
  await checkLayoutHealth(page, '/admin/products', 375);

  // Homepage Builder: verify Image/Video media selector, Section Add-on Card, Preview & Publish
  await page.goto(`${BASE_URL}/admin/homepage-builder`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /^Video$/i }).click();
  await page.getByPlaceholder(/https:\/\/\.\.\.mp4/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: /^Image$/i }).click();
  await page.getByRole('button', { name: /Preview/i }).click();
  await page.getByRole('button', { name: 'Mobile 375' }).click();
  await page.getByRole('button', { name: 'Desktop' }).click();
  await page.getByLabel('Close modal').click();
  await page.getByRole('button', { name: /Publish Changes/i }).click();
  await page.getByText(/Published live to Homepage/i).waitFor({ state: 'visible' });
  await checkLayoutHealth(page, '/admin/homepage-builder', 375);
  await page.goto(`${BASE_URL}/admin/orders`, { waitUntil: 'networkidle' });
  await checkLayoutHealth(page, '/admin/orders', 375);
  await page.getByPlaceholder(/Search order #/i).waitFor({ state: 'visible' });

  // EC-19: Coupon Edit Modal check + Admin Settings icon removal & Website Logo behavior check
  await page.goto(`${BASE_URL}/admin/coupons`, { waitUntil: 'networkidle' });
  await page.getByLabel('Edit coupon AYUNTRA10').click();
  await page.getByText(/Edit Coupon AYUNTRA10/i).waitFor({ state: 'visible' });
  await page.getByLabel('Close modal').click();

  await page.goto(`${BASE_URL}/admin/settings`, { waitUntil: 'networkidle' });
  assert.equal(await page.getByText(/Fallback Header Icon/i).count(), 0, 'Icon picker must not appear in Settings');
  await page.getByPlaceholder(/Upload or paste image URL/i).fill('/images/prod-ashwagandha.svg');
  await page.getByRole('button', { name: /Save Settings/i }).click();
  await page.getByText(/Website & Payment settings saved/i).waitFor({ state: 'visible' });
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  assert.equal(await page.locator('header a[href="/"] img').count(), 1, 'Header must show uploaded logo image');
  assert.equal((await page.locator('header a[href="/"]').innerText()).trim(), '', 'Header must show ONLY image when logo image is set');

  await page.goto(`${BASE_URL}/admin/settings`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Clear Image/i }).click();
  await page.getByRole('button', { name: /Save Settings/i }).click();
  await page.getByText(/Website & Payment settings saved/i).waitFor({ state: 'visible' });
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  assert.ok((await page.locator('header a[href="/"]').innerText()).includes('Ayuntra Nutrition'), 'Write-on brand text must show when logo image is cleared');
  console.log('   ✓ Admin CRUD (8+ product photos), Coupon Edit, Website Logo, Homepage Builder & Responsive checks passed.');

  await browser.close();

  assert.equal(consoleErrors.length, 0, `Console/Page errors detected: ${consoleErrors.join(' | ')}`);
  assert.equal(failedRequests.length, 0, `5xx HTTP responses detected: ${failedRequests.join(' | ')}`);
  console.log('ALL PLAYWRIGHT E2E & 16-VIEWPORT RESPONSIVE CHECKS PASSED WITH 0 ERRORS!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
