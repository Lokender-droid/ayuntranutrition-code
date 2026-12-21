# Ayuntra Nutrition — Senior Developer E-Commerce Audit: Issues & Solutions

**Audit Date**: 2026-12-21  
**Resolution Date**: 2026-12-21  
**Scope**: Full-stack audit of Storefront (`React 19 + Vite`), Local Dev/QA API (`dev-api`), and Production WordPress Plugin (`ayuntra-commerce` / WooCommerce) against real-world D2C e-commerce workflows. All 24 audit items (`EC-01` – `EC-24`) are resolved and verified.

---

## 1. Storefront & Catalog UX Issues

| ID | Severity | Status | Area / File | Issue Identified | Business / User Impact | Solution Implemented |
|---|---|---|---|---|---|---|
| **EC-01** | **High** | **Resolved** | Category Filter (`frontend/src/pages/ShopPage.tsx`) | On `/category/:slug`, `activeCategory = slug ?? selectedCat` prioritizes the URL param `slug`. Clicking "All" or another category pill updates `selectedCat` state without navigating away from `/category/:slug`, so the product list stays locked to the initial category. | Customers browsing a category page cannot switch to another category or reset to "All" using the filter pills. | Replaced shadowed state with `useNavigate()` (`navigate('/shop')` or `navigate(\`/category/${cat.slug}\`)`) plus min/max price filter inputs. |
| **EC-02** | **Medium** | **Resolved** | Variant Stock (`frontend/src/pages/ProductDetailPage.tsx`, `dev-api/server.mjs`) | Product-level `stock_quantity` is checked, but individual pack variants (`v.in_stock`, `v.stock_qty`) are neither visually disabled on the UI nor validated/decremented per variant on `/cart/items` and `/checkout/create-order`. | Customers could add an out-of-stock pack size, or variant stock counts remain unchanged after purchase. | Disabled out-of-stock variants in `ProductDetailPage.tsx` and added per-variant stock validation & atomic decrement on both backends. |
| **EC-03** | **Medium** | **Resolved** | Customer Reviews (`frontend/src/pages/ProductDetailPage.tsx`) | `rating` and `review_count` display aggregate numbers, but there is no reviews list or verified-buyer review submission form. | Lower buyer trust on high-AOV supplements where customers expect ingredient & outcome reviews before purchasing. | Added `product_reviews` / WP product review comments, `GET/POST /products/:slug/reviews`, auto-recalculated product ratings, and review UI/form. |
| **EC-04** | **Medium** | **Resolved** | Mobile Buy Bar (`frontend/src/pages/ProductDetailPage.tsx`) | Page reserves `pb-24 lg:pb-12` at the bottom, but no sticky mobile Add-to-Bag bar is rendered on `< 1024px` viewports. | Mobile shoppers scrolling down to read Supplement Facts and Ingredients must scroll back up to click "Add to Bag". | Added fixed sticky mobile Add-to-Bag bar (`lg:hidden`) displaying active price & one-tap CTA. |
| **EC-05** | **Low** | **Resolved** | Out-of-Stock Notify Me (`frontend/src/pages/ProductDetailPage.tsx`) | When `in_stock` is false, the Add to Bag button is simply disabled with no restock notification capture. | Lost demand for temporarily out-of-stock formulations (e.g., seasonal Shilajit batches). | Added `stock_alerts` DB/WP table, `POST /products/:id/notify-stock`, and inline "Notify Me When Restocked" form. |

---

## 2. Cart, Pricing, Coupons, Tax & Checkout Issues

| ID | Severity | Status | Area / File | Issue Identified | Business / User Impact | Solution Implemented |
|---|---|---|---|---|---|---|
| **EC-06** | **High** | **Resolved** | Coupon Limits & Expiry (`dev-api/server.mjs`, `class-ayuntra-cart-checkout-api.php`) | `coupons` table defines `max_uses`, `used_count`, and `expires_at`, but `computeCartTotals()` only checks `is_active` and `minimum_amount`. | Expired or usage-capped promo codes (`AYUNTRA10`, `WELLNESS15`) could be reused without exhausting limits. | Enforced `expires_at` & `used_count < max_uses` in both backends and incremented `used_count` on order creation. |
| **EC-07** | **High** | **Resolved** | GST Calculation Order (`dev-api/server.mjs`, `class-ayuntra-cart-checkout-api.php`) | `tax_total` was computed on `subtotal` before subtracting `discount_total`. | Customers applying a coupon were charged GST before discount deduction. | Applied GST proportionally on post-discount taxable value (`subtotal - discount_total`) across both backends. |
| **EC-08** | **Medium** | **Resolved** | Zone/State Shipping Rules (`dev-api/server.mjs`, `class-ayuntra-cart-checkout-api.php`) | Shipping rule query previously fetched `ORDER BY id ASC LIMIT 1` without matching `state_codes` or subtotal range. | Regional shipping rules or state-specific COD restrictions added in Admin Shipping Rules did not take effect at checkout. | Matched active rules by state code (`state_codes` vs `*`) and `[min_order_amount, max_order_amount]`, exposing `cod_available`. |
| **EC-09** | **Medium** | **Resolved** | Gateway Feature Flags (`dev-api/server.mjs`, `CheckoutPage.tsx`, `AdminCmsResourcesPage.tsx`) | `store_settings` exposed `cod_enabled` and `razorpay_enabled`, but neither Checkout nor backend rejected disabled gateways. | Disabling COD or Razorpay in Store Settings would not stop checkout submissions for that gateway. | Added Admin Settings gateway toggles, Checkout UI gating, and server-side rejection in `/checkout/create-order` (dev + WP). |
| **EC-10** | **Medium** | **Resolved** | Pending Payment Retry (`frontend/src/pages/AccountDashboardPage.tsx`) | Closing Razorpay modal left a `pending` order with no retry payment button in `/account`. | Customers experiencing UPI timeout had to rebuild their cart. | Added `POST /account/orders/:id/retry-payment` (dev + WP) and **"Pay Now"** retry modal on `AccountDashboardPage.tsx`. |

---

## 3. Customer Account, Auth & Order Lifecycle Issues

| ID | Severity | Status | Area / File | Issue Identified | Business / User Impact | Solution Implemented |
|---|---|---|---|---|---|---|
| **EC-11** | **Medium** | **Resolved** | Address Book UI (`frontend/src/pages/AccountDashboardPage.tsx`, `class-ayuntra-cms-api.php`) | `AccountDashboardPage.tsx` only rendered `name` and `phone`, and WP `update_profile` didn't save address meta. | Returning customers could not save or update their default delivery address in `/account`. | Added `address_1`, `city`, `state`, `postcode` form fields synced to `user.address` and WooCommerce billing/shipping user meta. |
| **EC-12** | **Medium** | **Resolved** | Tax Invoice / Print Receipt (`OrderConfirmationPage.tsx`, `AccountDashboardPage.tsx`) | Order confirmation and customer order cards lacked a printable GST tax invoice view. | D2C and B2B buyers require an itemized GST receipt. | Added Tax Invoice modal with GSTIN, billing address, itemized tax/discount breakdown & Print button + Order Confirmation Print Receipt CTA. |
| **EC-13** | **Medium** | **Resolved** | Password Reset & Change (`AuthPages.tsx`, `AccountDashboardPage.tsx`) | Missing Forgot Password flow and Change Password form. | Locked-out customers could not self-recover access. | Added `/auth/forgot-password`, `/auth/reset-password`, and `/account/change-password` across dev-api, WP PHP, Login modal & Dashboard. |
| **EC-14** | **Low** | **Resolved** | Public vs Internal Tracking Notes (`dev-api/server.mjs`, `AdminOrdersPage.tsx`, WP PHP) | Admin status updates allowed internal notes that appeared verbatim on public `/track-order`. | Internal support remarks could accidentally surface to end customers on public tracking. | Added `is_public` column to `order_status_history`, public filtering on `/orders/track` & `/account/orders`, and visibility toggle in `AdminOrdersPage.tsx`. |

---

## 4. WordPress + WooCommerce Plugin Parity Gaps (`wordpress/wp-content/plugins/ayuntra-commerce/`)

| ID | Severity | Status | Area / File | Issue Identified | Business / User Impact | Solution Implemented |
|---|---|---|---|---|---|---|
| **EC-15** | **Critical** | **Resolved** | WP Cart & Checkout Add-ons (`includes/class-ayuntra-cart-checkout-api.php`) | `class-ayuntra-cart-checkout-api.php` did not yet process `addon_ids` in cart/checkout. | Selecting a paid add-on would not carry into WooCommerce totals on live WordPress hosting. | Updated `add_cart_item`, `calculate_cart_totals`, and `create_order` to validate `addon_ids` against `_ayuntra_addons` and attach order item meta/subtotals. |
| **EC-16** | **Critical** | **Resolved** | Missing WP Admin REST Routes (`includes/class-ayuntra-cms-api.php`) | Routes `/admin/coupons`, `/admin/blog`, `/admin/customers`, and `/admin/export/{entity}` were missing in WP PHP. | Live WP Coupons, Blog, Customers & Export screens would return `404`. | Registered and implemented `/admin/coupons` (`WC_Coupon`), `/admin/blog` (`wp_insert_post`), `/admin/customers`, and `/admin/export/{entity}`. |
| **EC-17** | **High** | **Resolved** | WP Category Edit & Term Meta (`includes/class-ayuntra-catalog-api.php`) | Category `image_url`, `icon`, `show_in_menu`, and `sort_order` term meta were not persisted/serialized in PHP. | Category toggles & icons in Admin CMS would not persist on live WordPress. | Implemented `save_category_meta` and serialized `image_url`, `icon`, `show_in_menu`, and `sort_order` in `list_categories`. |
| **EC-18** | **High** | **Resolved** | WP Price Filter & Order Tracking Normalization (`class-ayuntra-catalog-api.php`, `class-ayuntra-cart-checkout-api.php`, `class-ayuntra-cms-api.php`) | `min_price`/`max_price`, formatted `#AYU-` tracking numbers, last-10-digit phones, 25 MB/video upload cap, and `sort_order` on `admin_update_cms` differed from `dev-api`. | Search filters, order lookup, and nav sorting behaved differently between dev and live WP. | Harmonized `_price` meta queries, normalized `track_order` lookup, `sort_order` updates, `bootstrap` `nav_items` decoding, and 25 MB media cap in PHP. |

---

## 5. Admin CMS Operational Completeness Issues

| ID | Severity | Status | Area / File | Issue Identified | Business / User Impact | Solution Implemented |
|---|---|---|---|---|---|---|
| **EC-19** | **Medium** | **Resolved** | Coupon & Shipping Rule Editing (`AdminCmsResourcesPage.tsx`) | `AdminCouponsPage` and `AdminShippingPage` lacked Edit modals, `max_uses`/`expires_at` coupon fields, and `state_codes`/`cod_available`/`cod_fee` shipping rule fields. | Admins had to delete and recreate rules just to tweak thresholds, expiry dates, or COD fees. | Added `PATCH /admin/coupons/:id`, `PATCH/DELETE /admin/shipping-rules/:id` (dev + WP) and full Edit Modals in `AdminCmsResourcesPage.tsx`. |
| **EC-20** | **Medium** | **Resolved** | Order Search & Status Filters (`AdminOrdersPage.tsx`) | `AdminOrdersPage` lacked status filter tabs or order search. | Store & Order Managers could not quickly isolate `processing` or `pending` orders. | Added status filter pills (with live counts) and instant search by order `#`, customer name, email, or phone. |
| **EC-21** | **Low** | **Resolved** | Media Library Dependency Map (`dev-api/server.mjs`, `class-ayuntra-cms-api.php`) | `DELETE /admin/media/:id` only checked `homepage_sections` before deletion. | Deleting a media asset used in products, categories, or CMS banners could break links. | Extended dependency check across `homepage_sections`, product images, category thumbnails, and CMS `media_url` on both backends. |

---

## 6. Security, Data Integrity & Performance Checklist

| ID | Severity | Status | Area / File | Issue Identified | Business / User Impact | Solution Implemented |
|---|---|---|---|---|---|---|
| **EC-22** | **High** | **Resolved** | Token & Cookie Hardening (`frontend/src/lib/api.ts`, WP PHP, `dev-api`) | Local dev auth uses Bearer tokens while WordPress production enforces `HttpOnly` auth cookies + `X-WP-Nonce`, requiring strict XSS hygiene everywhere. | Any unescaped HTML could introduce XSS risk. | Preserved strict server-side HTML sanitization (`sanitizeRichHtml` / `Ayuntra_Security::sanitize_rich_html`) and production `HttpOnly` cookies + `X-WP-Nonce`. |
| **EC-23** | **Medium** | **Resolved** | Stock Concurrency & Atomicity (`dev-api/server.mjs`, `class-ayuntra-cart-checkout-api.php`) | Stock check and decrement previously ran as separate steps. | Concurrent checkouts on last 1 unit could oversell stock. | Implemented atomic conditional SQL stock decrements (`UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ? AND stock_quantity >= ?`) inside transactional checkout. |
| **EC-24** | **Low** | **Resolved** | Client-Side Route 404 Handling (`frontend/src/App.tsx`, `NotFoundPage.tsx`) | Unknown routes `<Route path="*" element={<Navigate to="/" replace />} />` silently redirected to `/` instead of rendering a semantic 404 page. | Broken backlinks returned soft 200 homepage content instead of a clear 404 screen. | Created `NotFoundPage.tsx` and wired `<Route path="*" element={<NotFoundPage />} />` inside `StoreLayout`. |

---

## Priority Implementation Order
1. **P0 (Critical — Production & Revenue Integrity)**: `EC-15` (WP Add-ons), `EC-16` (Missing WP Admin Routes), `EC-06` (Coupon limits/expiry), `EC-07` (GST after discount), `EC-01` (ShopPage category pill navigation), `EC-23` (Atomic stock decrement).
2. **P1 (High/Medium — Storefront & Admin Operations)**: `EC-02` (Variant stock), `EC-08` (State shipping rules), `EC-09` (Gateway toggles), `EC-10` (Pending payment retry), `EC-11` (Address book), `EC-17` & `EC-18` (WP meta/price/tracking parity), `EC-19` & `EC-20` (Admin coupon/shipping edit + order search/filter).
3. **P2 (Conversion & Polish)**: `EC-03` (Verified customer reviews), `EC-04` (Sticky mobile buy bar), `EC-12` (Printable GST invoice), `EC-13` (Password reset/change), `EC-21` (Media reference checks), `EC-24` (404 page).
