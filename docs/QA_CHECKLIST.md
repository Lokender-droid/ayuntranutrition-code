# Ayuntra Nutrition — QA Checklist

## 1. Functional Verification
- [ ] Homepage renders published sections dynamically from backend
- [ ] Shop filters (category, price range, search, sort, stock) update results accurately
- [ ] Product Detail displays variants, stock status, supplement facts, and adds selected variant to cart
- [ ] Cart persists across page reloads and computes subtotal, coupon discount, GST, and shipping on backend
- [ ] Razorpay checkout creates order, verifies HMAC-SHA256 signature, decrements inventory, and marks order paid
- [ ] COD checkout applies COD rules/fees and creates processing order
- [ ] Customer registration, login, profile edit, wishlist toggle, and order cancellation work end-to-end
- [ ] Order tracking locates orders by order number + email/phone and displays status timeline
- [ ] Admin CMS CRUD (create, read/filter/sort/paginate, update, soft delete, restore, bulk delete) works for all entities
- [ ] Visual Homepage Builder supports add, edit, duplicate, reorder, responsive config, preview, and publish
- [ ] Role permissions reject unauthorized actions on backend (`403 Forbidden`)

## 2. Responsive Verification (All 16 Breakpoints)
Viewports: `320`, `360`, `375`, `390`, `414`, `430`, `480`, `600`, `768`, `820`, `1024`, `1280`, `1366`, `1440`, `1600`, `1920`.
- [ ] Zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`) on every public and admin route
- [ ] Every listed component inspected (announcement bar, header, mega menu, mobile nav, hero, product grids/cards, gallery, promo banners, testimonials, FAQ, newsletter, footer, search overlay, cart drawer, wishlist, checkout, login, modals, admin dashboard/tables/forms/media/product editor/orders)

## 3. Security & Performance Verification
- [ ] Zero Razorpay secret keys or admin secrets in Vite `dist/` JS bundle
- [ ] HTML/script payloads sanitized against XSS
- [ ] Mutating endpoints reject missing/invalid CSRF/auth credentials
- [ ] Code splitting produces separate chunks; LCP hero image uses `fetchPriority="high"`
- [ ] Zero console errors or uncaught network failures during browser flows
