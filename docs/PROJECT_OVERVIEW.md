# Ayuntra Nutrition — Project Overview

## 1. Executive Summary
**Ayuntra Nutrition** is a production-ready, headless-hybrid e-commerce platform combining a custom **React 19 + TypeScript + Vite + Tailwind CSS v4** storefront & Admin CMS with a **WordPress (PHP 8.2+) + WooCommerce + MySQL** backend plugin (`ayuntra-commerce`).

The architecture is specifically engineered for **standard shared or managed WordPress PHP hosting** where Node.js processes cannot run in production. Vite compiles the entire frontend into static assets bundled directly inside the WordPress plugin, served through a WordPress template shell that provides server-rendered SEO metadata, OpenGraph tags, canonical URLs, XML sitemaps, and security nonces.

## 2. Brand & Storefront Domain
- **Brand Name**: Ayuntra Nutrition
- **Domain Focus**: Clinical Ayurveda + Evidence-Based Sports & Daily Nutrition (India-first D2C)
- **Primary Currency**: INR (`₹`), with server-side GST calculation (12% / 18% configurable per tax class)
- **Payment Gateways**: Razorpay (Online UPI, Cards, NetBanking, Wallets with HMAC-SHA256 verification + webhooks) and Cash on Delivery (COD)

## 3. Core Capabilities
### Public Storefront (24+ Pages & Flows)
- Dynamic Visual Homepage powered by published Homepage Builder sections
- Shop with multi-facet filtering, sorting, search, and pagination
- Product Categories & Product Detail with variant selection, nutrition facts, lab test COAs, gallery zoom, and reviews
- Global Search Overlay & Dedicated Search Page
- Persistent Cart Drawer & Cart Page with server-side coupon, tax, and shipping rules
- Checkout with Razorpay signature verification & COD, Order Confirmation, and Public Order Tracking
- Customer Login, Registration, Dashboard, Order History, Cancellation/Refund Requests, and Wishlist
- Editorial & Informational Pages: About Us, Contact Us, FAQs, Blog & Blog Details, Privacy Policy, Terms & Conditions, Shipping Policy, Refund Policy, Cancellation Policy

### Dynamic Admin CMS & Visual Homepage Builder
- Role-Based Access Control across 7 distinct WordPress roles
- Full CRUD for Products, Categories, Variants, Banners, Homepage Sections, Testimonials, FAQs, Blog Posts, Coupons, Customers, Shipping Rules, Navigation Items, Media Library, Website Settings, Orders, and Admin Users
- Drag-and-drop Visual Homepage Builder with per-breakpoint responsive configuration, draft preview, and atomic publish workflow
- Soft delete & restore, dependency checks, bulk delete, CSV export, and immutable activity logs

## 4. Non-Negotiable Constraints
1. **No Node.js in Production**: Static Vite build served by WordPress PHP 8.2+.
2. **Server-Side Authority**: All pricing, coupon discounts, GST, shipping charges, inventory decrements, RBAC checks, and payment verifications execute on the backend.
3. **16-Viewport Responsive Acceptance**: Verified across 320px–1920px mobile, tablet, and desktop breakpoints.
4. **Security Hardening**: Nonces, CSRF, XSS sanitization, `$wpdb->prepare()` SQL queries, rate limiting, MIME upload checks, and zero private keys in frontend bundles.
