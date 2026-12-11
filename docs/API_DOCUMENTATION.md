# Ayuntra Nutrition — REST API Documentation

**Base URL**: `/wp-json/ayuntra/v1`
**Authentication**: WordPress Cookie + `X-WP-Nonce` header or `Authorization: Bearer <token>` (for headless/API clients).
**Response Envelope**:
- Success: `{ "success": true, "data": ..., "meta": { "page": 1, "per_page": 12, "total": 48, "total_pages": 4 } }`
- Error: `{ "success": false, "error": { "code": "string", "message": "string", "details": {} } }`

## 1. Public Storefront & Catalog Endpoints
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/bootstrap` | Public site settings, navigation, published homepage sections, active banners |
| `GET` | `/products` | Paginated catalog with `search`, `category`, `min_price`, `max_price`, `sort`, `in_stock`, `featured` |
| `GET` | `/products/{slug}` | Full product details, variants, nutrition facts, reviews, related products, SEO JSON-LD |
| `GET` | `/categories` | Active product categories with item counts |
| `GET` | `/blog` | Paginated blog posts (`search`, `category`) |
| `GET` | `/blog/{slug}` | Single blog post + SEO metadata |
| `GET` | `/cms/faqs` | Active FAQs grouped by category |
| `GET` | `/cms/testimonials` | Active verified testimonials |
| `GET` | `/cms/pages/{slug}` | Dynamic policy & informational pages (`about`, `privacy-policy`, `terms`, `shipping-policy`, `refund-policy`, `cancellation-policy`) |
| `POST` | `/contact` | Rate-limited contact inquiry submission |
| `POST` | `/newsletter` | Newsletter subscription |
| `POST` | `/orders/track` | Public order tracking by `order_number` + `email` or `phone` |

## 2. Cart, Checkout, Payment & Webhook Endpoints
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/cart` | Fetch persistent cart with server-computed subtotal, discount, GST, shipping, and total |
| `POST` | `/cart/items` | Add item (`product_id`, `variant_id`, `quantity`) with live stock validation |
| `PATCH` | `/cart/items/{item_key}` | Update item quantity |
| `DELETE` | `/cart/items/{item_key}` | Remove item |
| `POST` | `/cart/coupon` | Apply/validate coupon server-side |
| `DELETE` | `/cart/coupon` | Remove applied coupon |
| `POST` | `/checkout/quote` | Compute shipping rule, COD eligibility/fee, GST, and final total for shipping address |
| `POST` | `/checkout/create-order` | Validate stock & totals server-side; create WooCommerce order (`pending`) + Razorpay order ID (if Razorpay) or confirm COD order |
| `POST` | `/checkout/verify-razorpay` | Verify `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature` via HMAC-SHA256; decrement inventory atomically |
| `POST` | `/webhooks/razorpay` | Verify `X-Razorpay-Signature` header against raw payload; idempotently handle `payment.captured`, `payment.failed`, `refund.processed` |

## 3. Customer Account Endpoints (`is_user_logged_in`)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/register` | Create customer account with Zod/server validation & rate limit |
| `POST` | `/auth/login` | Authenticate user and issue session/token |
| `POST` | `/auth/logout` | Invalidate session |
| `GET` | `/auth/me` | Current user profile, role, and capabilities |
| `PATCH` | `/account/profile` | Update customer profile and saved shipping addresses |
| `GET` | `/account/orders` | List authenticated customer's orders |
| `GET` | `/account/orders/{id}` | Order details + status timeline |
| `POST` | `/account/orders/{id}/cancel` | Cancel eligible order (`pending`/`processing`), restore inventory, log history |
| `GET` | `/wishlist` | Fetch customer wishlist |
| `POST` | `/wishlist` | Toggle/add product to wishlist |
| `DELETE` | `/wishlist/{product_id}` | Remove product from wishlist |

## 4. Admin CMS & Operations Endpoints (Role-Protected)
All admin endpoints enforce strict backend capability checks and write to `wp_ayuntra_activity_logs`.
- **Dashboard**: `GET /admin/analytics` (revenue, orders, low-stock alerts, top products)
- **Products & Variants**: `GET|POST /admin/products`, `PATCH|DELETE /admin/products/{id}`, `POST /admin/products/{id}/restore`, `POST /admin/products/bulk-delete`
- **Categories**: `GET|POST /admin/categories`, `PATCH|DELETE /admin/categories/{id}` (dependency check blocks delete if products assigned unless reassigned)
- **Orders & Refunds**: `GET /admin/orders`, `GET /admin/orders/{id}`, `PATCH /admin/orders/{id}/status`, `POST /admin/orders/{id}/refund`
- **Coupons**: `GET|POST /admin/coupons`, `PATCH|DELETE /admin/coupons/{id}`
- **Shipping Rules**: `GET|POST /admin/shipping-rules`, `PATCH|DELETE /admin/shipping-rules/{id}`
- **Homepage Builder**: `GET|POST /admin/homepage-sections`, `PATCH|DELETE /admin/homepage-sections/{id}`, `POST /admin/homepage-sections/reorder`, `POST /admin/homepage-sections/publish`
- **CMS Content (`banner`, `testimonial`, `faq`, `nav_item`, `page_content`)**: `GET|POST /admin/cms/{type}`, `PATCH|DELETE /admin/cms/{type}/{id}`, `POST /admin/cms/{type}/{id}/restore`
- **Blog**: `GET|POST /admin/blog`, `PATCH|DELETE /admin/blog/{id}`
- **Media Library**: `GET /admin/media`, `POST /admin/media/upload`, `DELETE /admin/media/{id}` (dependency check prevents deleting in-use assets)
- **Customers & Admin Users**: `GET|POST /admin/customers`, `GET|POST /admin/users`, `PATCH|DELETE /admin/users/{id}` (Super Admin only)
- **Settings & Logs**: `GET|PATCH /admin/settings`, `GET /admin/activity-logs`, `GET /admin/export/{entity}` (CSV export)
