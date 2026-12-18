# Changelog

## [1.0.0] - 2026-12-18
### Added
- **WordPress Plugin (`ayuntra-commerce`)**: PHP 8.2+ WooCommerce-compatible commerce engine with 8 custom `wp_ayuntra_*` tables, 7 backend-enforced RBAC roles, REST controllers (`/wp-json/ayuntra/v1/*`), Razorpay HMAC-SHA256 verification + webhooks, COD, WordPress SEO shell (`spa-shell.php`), JSON-LD structured data, and XML sitemap.
- **Local Dev/QA Parity API (`dev-api`)**: Node.js + `node:sqlite` server mirroring `/wp-json/ayuntra/v1/*` with seeded clinical nutrition catalog, coupons, shipping rules, orders, and RBAC test accounts.
- **React 19 + TypeScript + Vite + Tailwind CSS v4 Storefront**: 24+ public pages, bespoke studio SVG catalog artwork, React Bits components, Framer Motion + GSAP ScrollTrigger animations, persistent cart drawer, Razorpay/COD checkout, and customer dashboard.
- **Admin CMS & Visual Homepage Builder**: Role-guarded dashboard with full CRUD, soft delete/restore, CSV export, media library, and drag-and-drop Visual Homepage Builder with preview and live publish.
- **QA & Deployment**: `tests/api-security-qa.mjs`, `tests/playwright-e2e.mjs` (16-viewport responsive matrix + full E2E), and `deploy/build-deploy-package.ps1` producing `deploy/dist/ayuntra-commerce.zip`.

### Fixed
- Resolved mobile header brand collision (`BUG-003`), Hero `SplitText` initial visibility (`BUG-002`), SVG label sizing (`BUG-004`), missing favicon (`BUG-005`), TypeScript union narrowing (`BUG-001`), and Windows PowerShell zip progress exception (`BUG-006`).
