# Ayuntra Nutrition — WordPress Hosting Deployment Guide

## 1. Prerequisites
- WordPress `6.5+`
- PHP `8.2+` (extensions: `json`, `mbstring`, `openssl`, `curl`, `mysqli` / `pdo_mysql`, `fileinfo`)
- MySQL `8.0+` or MariaDB `10.6+`
- WooCommerce `8.5+` / `9.x` installed and activated
- HTTPS SSL certificate enabled (required for Razorpay & secure cookies)

## 2. Build & Package Steps
1. Run `npm run build:wp` from the repository root (or `./deploy/build-deploy-package.ps1`).
   - Builds `/frontend` with Vite into `/wordpress/wp-content/plugins/ayuntra-commerce/public/`.
   - Packages `/wordpress/wp-content/plugins/ayuntra-commerce` into `/deploy/dist/ayuntra-commerce.zip`.
2. Verify `public/.vite/manifest.json` exists inside the plugin directory.

## 3. Installation on Client WordPress Hosting
1. **Backup First**: Create a full WordPress database + `wp-content` backup on the hosting panel before uploading.
2. **Upload Plugin**: In WordPress Admin -> **Plugins -> Add New -> Upload Plugin**, upload `ayuntra-commerce.zip` and activate it.
   - Activation automatically executes `dbDelta()` to create `wp_ayuntra_*` tables, registers the 7 custom RBAC roles, seeds initial Homepage Builder sections/FAQs/shipping rules, and flushes rewrite rules.
3. **Configure Permalinks**: Ensure WordPress Permalinks are set to **Post name** (`/%postname%/`).
4. **Configure Razorpay & Store Settings**:
   - Navigate to `/admin/settings` (logged in as WordPress Administrator / `ayuntra_super_admin`).
   - Enter Razorpay Key ID, Razorpay Key Secret, and Webhook Secret (stored server-side in `wp_options`).
   - Configure Razorpay Dashboard webhook URL to: `https://yourdomain.com/wp-json/ayuntra/v1/webhooks/razorpay`.
5. **Verify Storefront**:
   - Visit `https://yourdomain.com/` -> confirm SPA renders with WordPress SEO `<head>` tags.
   - Visit `https://yourdomain.com/ayuntra-sitemap.xml` -> confirm XML sitemap loads.

## 4. Rollback Plan
1. Deactivate `Ayuntra Commerce` plugin in **WP Admin -> Plugins** (data in `wp_ayuntra_*` tables is preserved on deactivation; uninstall only removes data if explicitly triggered).
2. Restore previous `wp-content` and MySQL backup if reverting to an older theme/storefront.
