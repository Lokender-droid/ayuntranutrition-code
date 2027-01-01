<?php
/**
 * Plugin activator: creates custom MySQL tables via dbDelta, registers roles,
 * seeds default store settings, shipping rules, homepage sections, and CMS items.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

final class Ayuntra_Activator
{
    public static function activate(): void
    {
        self::create_tables();
        Ayuntra_Roles::register_roles();
        self::seed_defaults();
        Ayuntra_Importer::import_bundled_seed(false);
        flush_rewrite_rules();
    }

    private static function create_tables(): void
    {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';

        $charset = $wpdb->get_charset_collate();
        $p = $wpdb->prefix . 'ayuntra_';

        $sql = "
        CREATE TABLE {$p}homepage_sections (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            section_key VARCHAR(64) NOT NULL,
            title VARCHAR(191) NOT NULL,
            sort_order INT NOT NULL DEFAULT 0,
            status VARCHAR(20) NOT NULL DEFAULT 'draft',
            is_enabled TINYINT(1) NOT NULL DEFAULT 1,
            content_json LONGTEXT NOT NULL,
            responsive_json LONGTEXT NOT NULL,
            published_snapshot_json LONGTEXT NULL,
            deleted_at DATETIME NULL,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            KEY idx_status_order (status, is_enabled, sort_order),
            KEY idx_deleted (deleted_at)
        ) {$charset};

        CREATE TABLE {$p}cms_items (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            item_type VARCHAR(32) NOT NULL,
            slug VARCHAR(191) NULL,
            title VARCHAR(255) NOT NULL,
            subtitle VARCHAR(255) NULL,
            body LONGTEXT NULL,
            media_url VARCHAR(500) NULL,
            meta_json LONGTEXT NULL,
            sort_order INT NOT NULL DEFAULT 0,
            is_active TINYINT(1) NOT NULL DEFAULT 1,
            deleted_at DATETIME NULL,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            KEY idx_type_active (item_type, is_active, sort_order),
            KEY idx_slug (slug)
        ) {$charset};

        CREATE TABLE {$p}shipping_rules (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            name VARCHAR(191) NOT NULL,
            country_code CHAR(2) NOT NULL DEFAULT 'IN',
            state_codes TEXT NULL,
            min_order_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
            max_order_amount DECIMAL(10,2) NULL,
            flat_rate DECIMAL(10,2) NOT NULL DEFAULT 0.00,
            free_shipping_threshold DECIMAL(10,2) NULL,
            cod_available TINYINT(1) NOT NULL DEFAULT 1,
            cod_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
            estimated_days VARCHAR(64) NOT NULL DEFAULT '3-5 business days',
            is_active TINYINT(1) NOT NULL DEFAULT 1,
            deleted_at DATETIME NULL,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            PRIMARY KEY (id)
        ) {$charset};

        CREATE TABLE {$p}carts (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            cart_token VARCHAR(64) NOT NULL,
            user_id BIGINT UNSIGNED NULL,
            items_json LONGTEXT NOT NULL,
            coupon_code VARCHAR(64) NULL,
            shipping_rule_id BIGINT UNSIGNED NULL,
            expires_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uniq_cart_token (cart_token),
            KEY idx_user (user_id),
            KEY idx_expires (expires_at)
        ) {$charset};

        CREATE TABLE {$p}wishlist (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id BIGINT UNSIGNED NOT NULL,
            product_id BIGINT UNSIGNED NOT NULL,
            variant_id BIGINT UNSIGNED NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uniq_user_product (user_id, product_id, variant_id)
        ) {$charset};

        CREATE TABLE {$p}order_status_history (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            order_id BIGINT UNSIGNED NOT NULL,
            from_status VARCHAR(64) NULL,
            to_status VARCHAR(64) NOT NULL,
            note TEXT NULL,
            is_public TINYINT(1) NOT NULL DEFAULT 1,
            actor_id BIGINT UNSIGNED NULL,
            actor_name VARCHAR(191) NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            KEY idx_order (order_id, created_at)
        ) {$charset};

        CREATE TABLE {$p}activity_logs (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            actor_id BIGINT UNSIGNED NOT NULL,
            actor_email VARCHAR(191) NOT NULL,
            actor_role VARCHAR(64) NOT NULL,
            action VARCHAR(64) NOT NULL,
            entity_type VARCHAR(64) NOT NULL,
            entity_id VARCHAR(64) NOT NULL,
            summary VARCHAR(255) NOT NULL,
            diff_json LONGTEXT NULL,
            ip_address VARCHAR(45) NOT NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            KEY idx_entity (entity_type, entity_id),
            KEY idx_actor_time (actor_id, created_at)
        ) {$charset};

        CREATE TABLE {$p}media_assets (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            wp_attachment_id BIGINT UNSIGNED NULL,
            file_name VARCHAR(255) NOT NULL,
            url VARCHAR(500) NOT NULL,
            mime_type VARCHAR(100) NOT NULL,
            file_size INT UNSIGNED NOT NULL,
            width INT UNSIGNED NULL,
            height INT UNSIGNED NULL,
            alt_text VARCHAR(255) NULL,
            uploaded_by BIGINT UNSIGNED NOT NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (id)
        ) {$charset};

        CREATE TABLE {$p}stock_alerts (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            product_id BIGINT UNSIGNED NOT NULL,
            variant_id VARCHAR(120) NULL,
            email VARCHAR(191) NOT NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uniq_alert (product_id, variant_id, email)
        ) {$charset};

        CREATE TABLE {$p}roles (
            slug VARCHAR(64) NOT NULL,
            name VARCHAR(191) NOT NULL,
            description TEXT NULL,
            capabilities_json LONGTEXT NOT NULL,
            is_system TINYINT(1) NOT NULL DEFAULT 0,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            PRIMARY KEY (slug)
        ) {$charset};
        ";

        dbDelta($sql);
    }

    private static function seed_defaults(): void
    {
        global $wpdb;
        $now = current_time('mysql');

        if (get_option('ayuntra_store_settings') === false) {
            update_option('ayuntra_store_settings', [
                'brand_name' => 'Ayuntra Nutrition',
                'tagline' => 'Clinical Ayurveda Meets Modern Performance',
                'currency' => 'INR',
                'currency_symbol' => '₹',
                'announcement_text' => 'Free Express Shipping above ₹999 • Third-Party Lab Tested • Use AYUNTRA10 for 10% Off',
                'support_email' => 'ayuntranutrition2025@gmail.com',
                'support_phone' => '+91 93110 47121',
                'office_address' => "Office No. BH-817-818, 8th Floor,\nPuri Business Hub, Sector 81,\nFaridabad, Haryana - 121004, India",
                'footer_promise_title' => 'Your wellness our promise',
                'footer_description' => 'Discover a smarter approach to nutrition with products designed to complement your fitness journey and support your wellness goals.',
                'footer_closing_line' => 'Your Goals. Your Strength. Your Ayuntra.',
                'footer_quick_links_heading' => 'Quick Links',
                'footer_policies_heading' => 'Services',
                'copyright_text' => 'Copyright © 2026 | Ayuntra Nutrition',
                'footer_quick_links' => [
                    ['id' => 'ql-home', 'label' => 'Home', 'url' => '/', 'is_active' => true],
                    ['id' => 'ql-about', 'label' => 'About', 'url' => '/about', 'is_active' => true],
                    ['id' => 'ql-products', 'label' => 'Products', 'url' => '/shop', 'is_active' => true],
                    ['id' => 'ql-contact', 'label' => 'Contact', 'url' => '/contact', 'is_active' => true],
                ],
                'social_links' => [
                    ['id' => 'soc-youtube', 'platform' => 'youtube', 'label' => 'YouTube', 'url' => 'https://youtube.com', 'is_active' => true],
                    ['id' => 'soc-facebook', 'platform' => 'facebook', 'label' => 'Facebook', 'url' => 'https://facebook.com', 'is_active' => true],
                    ['id' => 'soc-instagram', 'platform' => 'instagram', 'label' => 'Instagram', 'url' => 'https://instagram.com', 'is_active' => true],
                    ['id' => 'soc-threads', 'platform' => 'threads', 'label' => 'Threads', 'url' => 'https://threads.net', 'is_active' => true],
                    ['id' => 'soc-whatsapp', 'platform' => 'whatsapp', 'label' => 'WhatsApp', 'url' => 'https://wa.me/919311047121', 'is_active' => true],
                ],
                'gst_default_percent' => 18,
                'cod_enabled' => true,
                'razorpay_enabled' => true,
                'razorpay_key_id' => '',
                'seo_default_title' => 'Ayuntra Nutrition | Clinical Ayurvedic Supplements & Clean Performance',
                'seo_default_description' => 'Lab-certified KSM-66 Ashwagandha, Himalayan Shilajit Gold, Plant Protein Isolate, and hydration formulas crafted in GMP-certified Indian facilities.',
            ]);
        }

        $ship_table = "{$wpdb->prefix}ayuntra_shipping_rules";
        if ((int) $wpdb->get_var("SELECT COUNT(*) FROM {$ship_table}") === 0) {
            $wpdb->insert($ship_table, [
                'name' => 'Standard Pan-India Express',
                'country_code' => 'IN',
                'state_codes' => '*',
                'min_order_amount' => 0.00,
                'flat_rate' => 79.00,
                'free_shipping_threshold' => 999.00,
                'cod_available' => 1,
                'cod_fee' => 49.00,
                'estimated_days' => '2-4 business days',
                'is_active' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        $sections_table = "{$wpdb->prefix}ayuntra_homepage_sections";
        if ((int) $wpdb->get_var("SELECT COUNT(*) FROM {$sections_table}") === 0) {
            $default_sections = [
                [
                    'hero_banner',
                    'Hero Banner',
                    1,
                    [
                        'badge' => 'CLINICAL AYURVEDA • GMP CERTIFIED',
                        'heading' => 'Rooted in Rigor. Formulated for Daily Peak.',
                        'description' => 'Bioavailable adaptogens, fermented plant protein, and trace-mineral vitality — every batch third-party tested for potency and heavy-metal purity.',
                        'cta_primary_label' => 'Shop Formulations',
                        'cta_primary_url' => '/shop',
                        'cta_secondary_label' => 'Explore Lab Standards',
                        'cta_secondary_url' => '/about',
                        'background_color' => '#0F241D',
                        'layout_variant' => 'split-editorial',
                    ]
                ],
                [
                    'featured_products',
                    'Bestselling Formulations',
                    2,
                    [
                        'heading' => 'Most Trusted Rituals',
                        'description' => 'Standardized extracts with zero proprietary blends and transparent COAs.',
                        'background_color' => '#FFFFFF',
                        'layout_variant' => 'grid-4',
                    ]
                ],
                [
                    'promo_banner',
                    'AM-to-PM Recovery Stack Banner',
                    3,
                    [
                        'badge' => 'COMPLETE AM-TO-PM RITUAL',
                        'heading' => 'The 24-Hour Wellness Stack',
                        'description' => 'Synergize Morning Metabolism Fizz with Evening KSM-66 Ashwagandha recovery in one interactive 3D daily protocol.',
                        'cta_primary_label' => 'Explore Combo',
                        'cta_primary_url' => '/shop',
                        'background_color' => '#EFE7D8',
                        'layout_variant' => 'split-promo',
                    ]
                ],
                [
                    'clinical_story',
                    'The Ayuntra Standard',
                    4,
                    [
                        'heading' => '5,000 Years of Tradition, Verified by Mass Spectrometry',
                        'description' => 'Every raw botanical is cold-extracted and assayed at NABL-accredited labs before encapsulation.',
                        'background_color' => '#142A22',
                        'layout_variant' => 'bento-metrics',
                    ]
                ],
                [
                    'testimonials',
                    'Verified Community Voices',
                    5,
                    [
                        'heading' => 'Real Outcomes. Zero Hype.',
                        'description' => 'Trusted by marathoners, founders, and nutrition practitioners across India.',
                        'background_color' => '#F7F4EE',
                        'layout_variant' => 'carousel-cards',
                    ]
                ],
                [
                    'faq_block',
                    'Clinical & Shipping FAQs',
                    6,
                    [
                        'heading' => 'Questions Answered Transparently',
                        'description' => 'Everything you need to know about dosing, lab testing, and delivery.',
                        'background_color' => '#FFFFFF',
                        'layout_variant' => 'accordion',
                    ]
                ],
                [
                    'newsletter',
                    'Weekly Longevity Dispatch',
                    7,
                    [
                        'heading' => 'Join 28,000+ Readers on Clinical Nutrition',
                        'description' => 'Receive protocol guides, batch transparency notes, and 10% off your first ritual.',
                        'background_color' => '#0F241D',
                        'layout_variant' => 'centered-card',
                    ]
                ],
            ];

            $responsive_default = wp_json_encode([
                'mobile' => ['paddingY' => '48px', 'columns' => 1, 'visible' => true],
                'tablet' => ['paddingY' => '64px', 'columns' => 2, 'visible' => true],
                'desktop' => ['paddingY' => '88px', 'columns' => 4, 'visible' => true],
            ]);

            foreach ($default_sections as [$key, $title, $order, $content]) {
                $content_json = wp_json_encode($content);
                $wpdb->insert($sections_table, [
                    'section_key' => $key,
                    'title' => $title,
                    'sort_order' => $order,
                    'status' => 'published',
                    'is_enabled' => 1,
                    'content_json' => $content_json,
                    'responsive_json' => $responsive_default,
                    'published_snapshot_json' => $content_json,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
        $cms_table = "{$wpdb->prefix}ayuntra_cms_items";
        if ((int) $wpdb->get_var("SELECT COUNT(*) FROM {$cms_table} WHERE item_type = 'page_content'") === 0) {
            $default_pages = [
                ['privacy-policy', 'Privacy Policy', 'Effective 2026', '<p>Ayuntra Nutrition respects your privacy and handles personal data in compliance with the Digital Personal Data Protection Act (DPDPA), India.</p>', 1],
                ['terms', 'Terms & Conditions', 'Storefront Terms', '<p>By accessing and purchasing from Ayuntra Nutrition, you agree to these terms governing orders, supplements usage, and website access.</p>', 2],
                ['shipping-policy', 'Shipping Policy', 'Pan-India Express Dispatch', '<p>Orders confirmed before 2:00 PM IST ship the same business day across India.</p>', 3],
                ['refund-policy', 'Refund Policy', '14-Day Sealed Guarantee', '<p>Damaged or defective orders are replaced free of cost; sealed items may be returned within 14 days.</p>', 4],
                ['cancellation-policy', 'Cancellation Policy', 'Pre-Dispatch Cancellations', '<p>Orders can be cancelled before courier dispatch from your Customer Dashboard with full refund.</p>', 5],
            ];
            foreach ($default_pages as [$p_slug, $p_title, $p_sub, $p_body, $p_order]) {
                $wpdb->insert($cms_table, [
                    'item_type' => 'page_content',
                    'slug' => $p_slug,
                    'title' => $p_title,
                    'subtitle' => $p_sub,
                    'body' => $p_body,
                    'media_url' => '',
                    'meta_json' => '{}',
                    'sort_order' => $p_order,
                    'is_active' => 1,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }
}
