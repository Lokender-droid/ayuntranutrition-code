# Ayuntra Nutrition — QA Checklist

## 1. Functional Verification
- [x] Homepage renders published sections dynamically from backend
- [x] Shop filters (category, price range, search, sort, stock) update results accurately
- [x] Product Detail displays variants, stock status, supplement facts, and adds selected variant to cart
- [x] Cart persists across page reloads and computes subtotal, coupon discount, GST, and shipping on backend
- [x] Razorpay checkout creates order, verifies HMAC-SHA256 signature, decrements inventory, and marks order paid
- [x] COD checkout applies COD rules/fees and creates processing order (verified in PHP/Node backend)
- [x] Customer registration, login, profile edit, wishlist toggle, and order cancellation work end-to-end
- [x] Order tracking locates orders by order number + email/phone and displays status timeline
- [x] Admin CMS CRUD (create, read/filter/sort/paginate, update, soft delete, restore, bulk delete) works for all entities
- [x] Visual Homepage Builder supports add, edit, duplicate, reorder, responsive config, preview, and publish
- [x] Role permissions reject unauthorized actions on backend (`403 Forbidden`)

## 2. Responsive Verification (All 16 Breakpoints)
Viewports verified via Playwright (`tests/playwright-e2e.mjs`): `320`, `360`, `375`, `390`, `414`, `430`, `480`, `600`, `768`, `820`, `1024`, `1280`, `1366`, `1440`, `1600`, `1920`.
- [x] Zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`) on Homepage (all 16) and 11 public routes + Admin routes
- [x] Header overlap check passed across all viewports; visual screenshots inspected at `375px`, `768px`, and `1440px`

## 3. Security & Performance Verification
- [x] Zero Razorpay secret keys or admin secrets in Vite `dist/` JS bundle (`tests/api-security-qa.mjs`)
- [x] HTML/script payloads sanitized against XSS (`<script>` stripped)
- [x] Mutating endpoints reject missing/invalid auth credentials (`401`/`403`) and tampered Razorpay signatures (`400`/`401`)
- [x] Code splitting produces separate route/vendor chunks; LCP hero image uses `fetchPriority="high"`
- [x] Zero console errors or failed HTTP requests during full Playwright E2E run
