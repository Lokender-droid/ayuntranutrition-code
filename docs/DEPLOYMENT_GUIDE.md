# Ayuntra Nutrition — WordPress Hosting Deployment Guide

## 1. Prerequisites
- WordPress `6.5+`
- PHP `8.2+` (extensions: `json`, `mbstring`, `openssl`, `curl`, `mysqli` / `pdo_mysql`, `fileinfo`)
- MySQL `8.0+` or MariaDB `10.6+`
- WooCommerce `8.5+` / `9.x` installed and activated
- HTTPS SSL certificate enabled (required for Razorpay & secure cookies)

## 2. Build & Package Steps
1. Run `powershell -ExecutionPolicy Bypass -File deploy/build-deploy-package.ps1` from the repository root.
   - Builds `/frontend` with Vite into `/wordpress/wp-content/plugins/ayuntra-commerce/public/`.
   - Includes the bundled real catalog seed (`/seed/ayuntra-seed.json` + `/seed/uploads/`).
   - Packages `/wordpress/wp-content/plugins/ayuntra-commerce` into `/deploy/dist/ayuntra-commerce.zip`.
2. Verify `public/.vite/manifest.json` exists inside the plugin directory.

## 3. Installation on Hostinger WordPress Hosting
1. **Backup First**: Create a full WordPress database + `wp-content` backup in Hostinger hPanel before uploading.
2. **Verify Requirements**: PHP `8.2+`, MySQL `8.0+` / MariaDB `10.6+`, HTTPS SSL active, **WooCommerce** installed & activated.
3. **Upload Plugin**: In WordPress Admin -> **Plugins -> Add New -> Upload Plugin**, upload `ayuntra-commerce.zip` and activate it.
   - Activation automatically executes `dbDelta()` to create all `wp_ayuntra_*` MySQL tables (including `wp_ayuntra_roles`), registers protected system roles (**Super Admin** & **Customer** only — create all custom roles dynamically from `/admin/users`), removes legacy prebuilt demo roles, auto-imports the bundled 3 real products + 24 product/brand images into the WordPress Media Library + homepage sections + FAQs + testimonials + nav (`Home`, `Shop All`, `About Us`, `Blog's`) + policies + blogs + coupons + shipping rules, and flushes rewrite rules.
4. **Configure Permalinks**: Set WordPress **Settings -> Permalinks** to **Post name** (`/%postname%/`).
5. **Configure Razorpay & Store Settings**:
   - Navigate to `/admin/settings` (logged in as WordPress Administrator / `ayuntra_super_admin`).
   - Enter Razorpay Key ID, Razorpay Key Secret, and Webhook Secret (stored server-side in `wp_options`).
   - Configure Razorpay Dashboard webhook URL to: `https://yourdomain.com/wp-json/ayuntra/v1/webhooks/razorpay`.
6. **Verify Storefront & Re-Import Option**:
   - Visit `https://yourdomain.com/` -> confirm SPA renders with WordPress SEO `<head>` tags and all 3 real products load.
   - Visit `https://yourdomain.com/ayuntra-sitemap.xml` -> confirm XML sitemap loads.
   - To re-run the bundled seed importer later if needed: `POST /wp-json/ayuntra/v1/admin/import-seed` with `{"force": false}` (or `{"force": true}` to overwrite).

## 4. Rollback Plan
1. Deactivate `Ayuntra Commerce` plugin in **WP Admin -> Plugins** (data in `wp_ayuntra_*` tables is preserved on deactivation; uninstall only removes data if explicitly triggered).
2. Restore previous `wp-content` and MySQL backup if reverting to an older theme/storefront.
