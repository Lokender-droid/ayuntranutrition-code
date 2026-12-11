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
- [ ] Create WordPress plugin `ayuntra-commerce` (PHP 8.2+, WooCommerce integration, DB migrations, 7 RBAC roles, REST controllers, Razorpay HMAC + webhooks, SEO/sitemap, SPA shell)
- [ ] Create local Node.js + SQLite dev/QA API server mirroring `/wp-json/ayuntra/v1/*`

## Phase 5: Design System
- [ ] Initialize Vite + React 19 + TypeScript + Tailwind CSS v4 + design tokens
- [ ] Implement React Bits components + reusable UI primitives + responsive layout shell

## Phase 6: Frontend
- [ ] Implement all 24+ public pages, header mega menu, mobile nav, search overlay, wishlist, account dashboard

## Phase 7: E-Commerce
- [ ] Implement persistent cart drawer/page, coupons, GST/shipping engine, Razorpay + COD checkout, order confirmation, order tracking, cancellations/refunds

## Phase 8: Admin Panel
- [ ] Implement role-guarded Admin CMS with CRUD for all entities, Media Library, Activity Logs, Soft Delete/Restore, CSV Export
- [ ] Implement Drag-and-Drop Visual Homepage Builder with preview & publish

## Phase 9: Animations
- [ ] Integrate Framer Motion, GSAP, and ScrollTrigger with cleanup and reduced-motion support

## Phase 10: SEO & Performance
- [ ] Implement lazy loading, code splitting, WebP/AVIF, LCP priority, JSON-LD, canonicals, breadcrumbs

## Phase 11-13: QA (Responsive, Functional, Security)
- [ ] Execute Playwright responsive matrix across all 16 viewports
- [ ] Execute Antigravity browser testing and visual verification
- [ ] Verify functional CRUD, payment flows, and security controls

## Phase 14: Deployment
- [ ] Build production static Vite bundle into WordPress plugin and verify deployment package
