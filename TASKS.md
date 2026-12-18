# Project Tasks

## Phase 1: Audit
- [x] Inspect repository, `package.json`, local runtimes, and WordPress hosting constraints

## Phase 2: Architecture
- [x] Finalize frontend, WordPress plugin, WooCommerce integration, REST API, and database architecture

## Phase 3: Documentation
- [x] Create `/docs/PROJECT_OVERVIEW.md`
- [x] Create `/docs/ARCHITECTURE.md`
- [x] Create `/docs/DATABASE_SCHEMA.md`
- [x] Create `/docs/API_DOCUMENTATION.md`
- [x] Create `/docs/RESPONSIVE_DESIGN.md`
- [x] Create `/docs/DEVELOPMENT_ROADMAP.md`
- [x] Create `/docs/QA_CHECKLIST.md`
- [x] Create `/docs/DEPLOYMENT_GUIDE.md`
- [x] Create `/docs/CHANGELOG.md`
- [x] Create `TASKS.md`, `IMPLEMENTATION_STATUS.md`, `BUG_TRACKER.md`

## Phase 4: Backend
- [x] Create WordPress plugin `ayuntra-commerce` (PHP 8.2+, WooCommerce integration, DB migrations, 7 RBAC roles, REST controllers, Razorpay HMAC + webhooks, SEO/sitemap, SPA shell)
- [x] Create local Node.js + SQLite dev/QA API server mirroring `/wp-json/ayuntra/v1/*`

## Phase 5: Design System
- [x] Initialize Vite + React 19 + TypeScript + Tailwind CSS v4 + design tokens
- [x] Implement React Bits components (`SplitText`, `SpotlightCard`, `MagnetButton`, `Marquee`, `CountUp`) + reusable UI primitives + responsive layout shell

## Phase 6: Frontend
- [x] Implement all public pages (Homepage, Shop, Category, Search, Product Detail, Cart, Checkout, Order Confirmation, Login, Register, Account Dashboard, Wishlist, Order Tracking, About, Contact, FAQs, Blog, Blog Detail, Privacy, Terms, Shipping, Refund, Cancellation)

## Phase 7: E-Commerce
- [x] Implement persistent cart drawer/page, coupons, GST/shipping engine, Razorpay HMAC + COD checkout, order confirmation, order tracking, cancellations/refunds

## Phase 8: Admin Panel
- [x] Implement role-guarded Admin CMS with CRUD for products, categories, orders, coupons, shipping rules, FAQs, testimonials, banners, nav items, blog, media library, users/roles, settings, activity logs, soft delete/restore, CSV export
- [x] Implement Drag-and-Drop Visual Homepage Builder with responsive breakpoint config, mobile/tablet/desktop preview, and publish workflow

## Phase 9: Animations
- [x] Integrate Framer Motion, GSAP, and ScrollTrigger with `gsap.context()` cleanup and `prefers-reduced-motion` support

## Phase 10: SEO & Performance
- [x] Implement lazy loading, route code splitting, LCP priority, JSON-LD structured data, canonicals, breadcrumbs, XML sitemap, robots.txt integration

## Phase 11-13: QA (Responsive, Functional, Security)
- [x] Execute Playwright responsive matrix across all 16 viewports (`320px`–`1920px`) & 11 public routes + admin routes
- [x] Capture and visually inspect screenshots across mobile (`375px`), tablet (`768px`), and desktop (`1440px`)
- [x] Verify functional CRUD, checkout/payment HMAC verification, RBAC permissions, XSS sanitization, and zero leaked secrets via `tests/api-security-qa.mjs` & `tests/playwright-e2e.mjs`

## Phase 14: Deployment
- [x] Build static Vite bundle into `wordpress/wp-content/plugins/ayuntra-commerce/public/` and package `deploy/dist/ayuntra-commerce.zip`
