# Ayuntra Nutrition — Database Schema

All custom tables are prefixed with `{$wpdb->prefix}ayuntra_` (e.g., `wp_ayuntra_`) and created/updated via `dbDelta()` in `class-ayuntra-activator.php`. WooCommerce core tables (`wp_posts`, `wp_postmeta`, `wp_wc_orders`, `wp_wc_product_meta_lookup`, `wp_woocommerce_order_items`, `wp_woocommerce_order_itemmeta`, `wp_terms`, `wp_term_taxonomy`) remain authoritative for core catalog and order persistence when WooCommerce is active, with custom tables extending CMS, Homepage Builder, cart persistence, shipping rules, order status logs, and audit trails.

## 1. Custom Tables

### `wp_ayuntra_homepage_sections`
Stores Visual Homepage Builder blocks with draft/published state and per-breakpoint responsive JSON.
- `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
- `section_key` `VARCHAR(64) NOT NULL` (e.g. `hero_banner`, `featured_products`, `category_grid`, `clinical_story`, `promo_banner`, `testimonials`, `faq_block`, `newsletter`, `custom_html`)
- `title` `VARCHAR(191) NOT NULL`
- `sort_order` `INT NOT NULL DEFAULT 0`
- `status` `ENUM('draft','published','archived') NOT NULL DEFAULT 'draft'`
- `is_enabled` `TINYINT(1) NOT NULL DEFAULT 1`
- `content_json` `LONGTEXT NOT NULL` (heading, subheading, description, cta_primary, cta_secondary, image_url, background_color, layout_variant, items)
- `responsive_json` `LONGTEXT NOT NULL` (`{ mobile: {...}, tablet: {...}, desktop: {...} }`)
- `published_snapshot_json` `LONGTEXT NULL`
- `deleted_at` `DATETIME NULL`
- `created_at` `DATETIME NOT NULL`
- `updated_at` `DATETIME NOT NULL`
- Indexes: `idx_status_order (status, is_enabled, sort_order)`, `idx_deleted (deleted_at)`

### `wp_ayuntra_cms_items`
Unified structured table for Banners, Testimonials, FAQs, Navigation Items, and Policy/Static Content blocks with soft-delete support.
- `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
- `item_type` `ENUM('banner','testimonial','faq','nav_item','page_content') NOT NULL`
- `slug` `VARCHAR(191) NULL`
- `title` `VARCHAR(255) NOT NULL`
- `subtitle` `VARCHAR(255) NULL`
- `body` `LONGTEXT NULL`
- `media_url` `VARCHAR(500) NULL`
- `meta_json` `LONGTEXT NULL` (e.g., rating, author_role, category, link_url, location, parent_id, badge)
- `sort_order` `INT NOT NULL DEFAULT 0`
- `is_active` `TINYINT(1) NOT NULL DEFAULT 1`
- `deleted_at` `DATETIME NULL`
- `created_at` `DATETIME NOT NULL`
- `updated_at` `DATETIME NOT NULL`
- Indexes: `idx_type_active (item_type, is_active, sort_order)`, `idx_slug (slug)`

### `wp_ayuntra_shipping_rules`
Zone- and weight/subtotal-based shipping matrix evaluated on the backend.
- `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
- `name` `VARCHAR(191) NOT NULL`
- `country_code` `CHAR(2) NOT NULL DEFAULT 'IN'`
- `state_codes` `TEXT NULL` (JSON array or `*`)
- `min_order_amount` `DECIMAL(10,2) NOT NULL DEFAULT 0.00`
- `max_order_amount` `DECIMAL(10,2) NULL`
- `flat_rate` `DECIMAL(10,2) NOT NULL DEFAULT 0.00`
- `free_shipping_threshold` `DECIMAL(10,2) NULL`
- `cod_available` `TINYINT(1) NOT NULL DEFAULT 1`
- `cod_fee` `DECIMAL(10,2) NOT NULL DEFAULT 0.00`
- `estimated_days` `VARCHAR(64) NOT NULL DEFAULT '3-5 business days'`
- `is_active` `TINYINT(1) NOT NULL DEFAULT 1`
- `deleted_at` `DATETIME NULL`
- `created_at` `DATETIME NOT NULL`
- `updated_at` `DATETIME NOT NULL`

### `wp_ayuntra_carts`
Persistent cart storage keyed by `user_id` or `cart_token` (signed HttpOnly cookie/header).
- `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
- `cart_token` `VARCHAR(64) NOT NULL UNIQUE`
- `user_id` `BIGINT UNSIGNED NULL`
- `items_json` `LONGTEXT NOT NULL`
- `coupon_code` `VARCHAR(64) NULL`
- `shipping_rule_id` `BIGINT UNSIGNED NULL`
- `expires_at` `DATETIME NOT NULL`
- `updated_at` `DATETIME NOT NULL`
- Indexes: `idx_user (user_id)`, `idx_expires (expires_at)`

### `wp_ayuntra_wishlist`
- `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
- `user_id` `BIGINT UNSIGNED NOT NULL`
- `product_id` `BIGINT UNSIGNED NOT NULL`
- `variant_id` `BIGINT UNSIGNED NULL`
- `created_at` `DATETIME NOT NULL`
- Unique Key: `uniq_user_product (user_id, product_id, variant_id)`

### `wp_ayuntra_order_status_history`
Immutable timeline for order lifecycle, Razorpay payment verification, cancellations, and refunds.
- `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
- `order_id` `BIGINT UNSIGNED NOT NULL`
- `from_status` `VARCHAR(64) NULL`
- `to_status` `VARCHAR(64) NOT NULL`
- `note` `TEXT NULL`
- `actor_id` `BIGINT UNSIGNED NULL`
- `actor_name` `VARCHAR(191) NULL`
- `created_at` `DATETIME NOT NULL`
- Index: `idx_order (order_id, created_at)`

### `wp_ayuntra_activity_logs`
Audit log of every Admin CMS mutation, role change, publish action, and security event.
- `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
- `actor_id` `BIGINT UNSIGNED NOT NULL`
- `actor_email` `VARCHAR(191) NOT NULL`
- `actor_role` `VARCHAR(64) NOT NULL`
- `action` `VARCHAR(64) NOT NULL` (`create`, `update`, `soft_delete`, `restore`, `hard_delete`, `publish`, `status_change`, `refund`, `login_failed`)
- `entity_type` `VARCHAR(64) NOT NULL`
- `entity_id` `VARCHAR(64) NOT NULL`
- `summary` `VARCHAR(255) NOT NULL`
- `diff_json` `LONGTEXT NULL`
- `ip_address` `VARCHAR(45) NOT NULL`
- `created_at` `DATETIME NOT NULL`
- Index: `idx_entity (entity_type, entity_id)`, `idx_actor_time (actor_id, created_at)`

### `wp_ayuntra_media_assets`
Tracks uploaded media metadata and usage references for safe deletion checks.
- `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
- `wp_attachment_id` `BIGINT UNSIGNED NULL`
- `file_name` `VARCHAR(255) NOT NULL`
- `url` `VARCHAR(500) NOT NULL`
- `mime_type` `VARCHAR(100) NOT NULL`
- `file_size` `INT UNSIGNED NOT NULL`
- `width` `INT UNSIGNED NULL`
- `height` `INT UNSIGNED NULL`
- `alt_text` `VARCHAR(255) NULL`
- `uploaded_by` `BIGINT UNSIGNED NOT NULL`
- `created_at` `DATETIME NOT NULL`

## 2. Extended Catalog & Order Tables (WooCommerce-Compatible Layer)
When WooCommerce is active, `WC_Product_Variable` / `WC_Order` / `WC_Coupon` handle storage; the plugin also maintains structured meta fields for:
- Product clinical fields: `supplement_facts_json`, `ingredients`, `dosage`, `lab_report_url`, `seo_title`, `seo_description`, `tax_rate_percent`, `hsn_code`
- Order fields: `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`, `payment_method` (`razorpay` | `cod`), `payment_status`, `tracking_number`, `courier_name`, `cancellation_reason`, `refund_amount`, `refund_id`
