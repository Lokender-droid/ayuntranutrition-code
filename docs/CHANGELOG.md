# Changelog

## [1.1.0] - 2026-12-21
### Added & Fixed (Senior Developer E-Commerce Audit EC-01 through EC-24)
- **Storefront UX (`EC-01`–`EC-05`, `EC-24`)**: Fixed `/category/:slug` pill navigation via `useNavigate()`, added `min_price`/`max_price` filtering, out-of-stock variant disabling & atomic variant stock decrements, Verified Customer Reviews (`GET/POST /products/:slug/reviews`), Out-of-Stock Notify Me capture (`POST /products/:id/notify-stock`), Sticky Mobile Add-to-Bag bar, and `NotFoundPage` 404 route.
- **Pricing, GST, Coupons & Checkout (`EC-06`–`EC-10`, `EC-23`)**: Enforced coupon `expires_at` & `max_uses` limits, computed GST proportionally on post-discount taxable value, matched active shipping rules by state codes & subtotal ranges, enforced `cod_enabled`/`razorpay_enabled` feature flags, added Pending Razorpay retry (`POST /account/orders/:id/retry-payment`), and implemented atomic SQL stock decrements.
- **Account, Security & Admin Operations (`EC-11`–`EC-14`, `EC-19`–`EC-21`)**: Added Address Book sync, Printable GST Tax Invoice modal, Forgot/Reset/Change Password endpoints & UI, `is_public` visibility filter on order tracking notes, Coupon & Shipping Rule Edit Modals, Admin Orders search & status filter tabs, and extended Media dependency reference checks.
- **WordPress + WooCommerce Plugin Parity (`EC-15`–`EC-18`)**: Added product `addon_ids` processing, `/admin/coupons`, `/admin/blog`, `/admin/customers`, `/admin/export/{entity}`, category `icon`/`show_in_menu`/`image_url` term meta persistence, `_price` meta queries, normalized `track_order` lookup, `stock_alerts` DB table, and 25 MB/video upload support in PHP.

## [1.0.0] - 2026-12-18
### Added
- **WordPress Plugin (`ayuntra-commerce`)**: PHP 8.2+ WooCommerce-compatible commerce engine with 8 custom `wp_ayuntra_*` tables, 7 backend-enforced RBAC roles, REST controllers (`/wp-json/ayuntra/v1/*`), Razorpay HMAC-SHA256 verification + webhooks, COD, WordPress SEO shell (`spa-shell.php`), JSON-LD structured data, and XML sitemap.
- **Local Dev/QA Parity API (`dev-api`)**: Node.js + `node:sqlite` server mirroring `/wp-json/ayuntra/v1/*` with seeded clinical nutrition catalog, coupons, shipping rules, orders, and RBAC test accounts.
- **React 19 + TypeScript + Vite + Tailwind CSS v4 Storefront**: 24+ public pages, bespoke studio SVG catalog artwork, React Bits components, Framer Motion + GSAP ScrollTrigger animations, persistent cart drawer, Razorpay/COD checkout, and customer dashboard.
- **Admin CMS & Visual Homepage Builder**: Role-guarded dashboard with full CRUD, soft delete/restore, CSV export, media library, and drag-and-drop Visual Homepage Builder with preview and live publish.
- **QA & Deployment**: `tests/api-security-qa.mjs`, `tests/playwright-e2e.mjs` (16-viewport responsive matrix + full E2E), and `deploy/build-deploy-package.ps1` producing `deploy/dist/ayuntra-commerce.zip`.

### Fixed
- Resolved mobile header brand collision (`BUG-003`), Hero `SplitText` initial visibility (`BUG-002`), SVG label sizing (`BUG-004`), missing favicon (`BUG-005`), TypeScript union narrowing (`BUG-001`), and Windows PowerShell zip progress exception (`BUG-006`).
