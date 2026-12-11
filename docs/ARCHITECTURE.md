# Ayuntra Nutrition — System Architecture

## 1. High-Level Deployment Topology

```
[ Browser Client ]
   ├── Static HTML Shell (rendered by WordPress PHP template `spa-shell.php`)
   │     ├── Dynamic SEO <title>, <meta>, Canonical, OG/Twitter, JSON-LD
   │     ├── window.__AYUNTRA_BOOTSTRAP__ (REST URL, WP Nonce, Store Config, User Role)
   │     └── Static Vite JS/CSS Bundle (`/wp-content/plugins/ayuntra-commerce/public/`)
   └── REST API Calls (`/wp-json/ayuntra/v1/*` + WooCommerce WC_Product / WC_Order Engine)
         ├── WordPress Core Auth & Nonce + JWT/Session Validation
         ├── 7-Role Capability Enforcement (RBAC)
         ├── Custom MySQL Tables (`wp_ayuntra_*`) + WooCommerce Tables
         └── Razorpay Payment API & Webhook Receiver
```

## 2. Repository Layout

| Directory | Purpose | Production Runtime |
|---|---|---|
| `/frontend` | React 19 + TypeScript + Vite + Tailwind v4 SPA | Compiled to static `/public/assets/` |
| `/wordpress/wp-content/plugins/ayuntra-commerce` | Custom WordPress + WooCommerce PHP 8.2+ plugin | Executed on client WordPress PHP hosting |
| `/dev-api` | Local Node.js + `node:sqlite` REST server mirroring `/wp-json/ayuntra/v1/*` | Local development & automated browser QA only |
| `/docs` | Technical documentation, schemas, QA checklists, deployment guide | Documentation |
| `/deploy` | Packaging script producing production plugin zip with static Vite build | Build tooling |

## 3. Technology Stack

### Frontend
- **React 19** + **TypeScript 5.x** (strict mode)
- **Vite 6** (code-splitting via `React.lazy`, manual chunks for vendor/motion/gsap/admin, WebP/AVIF asset support)
- **Tailwind CSS v4** (`@tailwindcss/vite` + CSS-first `@theme` design tokens)
- **React Router v7** (SPA routing synchronized with WordPress rewrite rules)
- **TanStack Query v5** (API caching, optimistic wishlist/cart invalidation, background refetch)
- **React Hook Form + Zod** (typed schema validation on checkout, auth, and all admin CRUD forms)
- **Framer Motion** (layout transitions, cart drawer, modals, micro-interactions, reduced-motion aware)
- **GSAP + ScrollTrigger** (scroll-driven storytelling, hero parallax, staggered bento reveals with `gsap.context()` cleanup)
- **React Bits** (custom interactive components: SplitText, SpotlightCard, MagnetButton, Marquee, BlurText, CountUp)
- **Lucide React** (consistent vector iconography)

### Backend (WordPress Production)
- **PHP 8.2+** with strict typing and WordPress Coding Standards
- **WooCommerce** (`WC_Product`, `WC_Product_Variable`, `WC_Order`, `WC_Coupon`, `WC_Cart` integration)
- **WordPress REST API** under namespace `ayuntra/v1`
- **MySQL 8.0 / MariaDB 10.6+** (`$wpdb` prepared queries, indexed foreign keys, `dbDelta` migrations)

## 4. WordPress + Vite SPA Routing Integration
1. `ayuntra-commerce.php` registers rewrite rules so public storefront routes (`/`, `/shop`, `/product/*`, `/category/*`, `/cart`, `/checkout`, `/account`, `/admin/*`, `/blog/*`, etc.) resolve to `templates/spa-shell.php` while preserving `/wp-admin`, `/wp-login.php`, `/wp-json`, `/wp-content`, and static files.
2. `spa-shell.php` inspects the requested path, queries the corresponding product/category/blog/page SEO metadata in PHP, renders full crawlable `<head>` tags + `<noscript>` semantic summary, and loads the hashed Vite JS/CSS bundle from `public/.vite/manifest.json`.
3. Client-side React Router takes over seamlessly without extra network round-trips for initial configuration because `window.__AYUNTRA_BOOTSTRAP__` provides nonces, settings, navigation, and published homepage sections inline.

## 5. Security Architecture
- **RBAC Backend Enforcement**: Every admin REST endpoint implements `permission_callback` checking granular capabilities (`ayuntra_manage_products`, `ayuntra_manage_orders`, `ayuntra_manage_cms`, `ayuntra_manage_marketing`, `ayuntra_manage_users`, `ayuntra_support_view`).
- **CSRF**: Mutating requests require `X-WP-Nonce` (cookie session) or signed Bearer token validation.
- **Rate Limiting**: IP + route sliding window via WordPress transients (`ayuntra_rl_*`) on login, registration, contact form, order tracking, and webhook endpoints.
- **Payment Integrity**: Razorpay `key_secret` and `webhook_secret` stored encrypted/server-side in `wp_options`. Order payment verification checks `hash_hmac('sha256', "$razorpay_order_id|$razorpay_payment_id", $secret)` using `hash_equals()`.
- **Media Upload Hardening**: Strict MIME inspection (`wp_check_filetype_and_ext` + `finfo`), allowed extensions (`jpg`, `jpeg`, `png`, `webp`, `avif`), size cap (5 MB), and reference dependency checks before deletion.
