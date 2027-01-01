<?php
/**
 * Idempotent Seed Importer for Ayuntra Commerce (WordPress + WooCommerce + MySQL).
 * Imports bundled products, media assets, homepage sections, CMS items (nav, FAQs,
 * testimonials, policy pages), blog posts, shipping rules, coupons, and settings.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

final class Ayuntra_Importer {
    private static array $url_cache = [];

    public static function get_seed_path(): string {
        return AYUNTRA_COMMERCE_PATH . 'seed/ayuntra-seed.json';
    }

    public static function import_bundled_seed(bool $force = false): array {
        $path = self::get_seed_path();
        if (!file_exists($path)) {
            return ['imported' => false, 'reason' => 'seed_file_missing'];
        }
        $raw = (string) file_get_contents($path);
        $data = json_decode($raw, true);
        if (!is_array($data)) {
            return ['imported' => false, 'reason' => 'seed_json_invalid'];
        }

        // Only auto-import on activation when no WooCommerce products exist yet
        if (!$force && function_exists('wc_get_products')) {
            $existing = wc_get_products(['limit' => 1, 'status' => ['publish', 'draft'], 'return' => 'ids']);
            if (!empty($existing)) {
                return ['imported' => false, 'reason' => 'catalog_already_populated'];
            }
        }

        global $wpdb;
        $now = current_time('mysql');
        $stats = [
            'imported'          => true,
            'media_uploaded'    => 0,
            'products_imported' => 0,
            'sections_imported' => 0,
            'cms_imported'      => 0,
            'blogs_imported'    => 0,
            'coupons_imported'  => 0,
            'shipping_imported' => 0,
        ];

        // 1. Settings (preserve existing Razorpay credentials!)
        if (!empty($data['settings']) && is_array($data['settings'])) {
            $current = (array) get_option('ayuntra_store_settings', []);
            $incoming = self::replace_seed_urls($data['settings'], $stats);
            $merged = array_merge($current, $incoming);
            if (!empty($current['razorpay_key_id'])) {
                $merged['razorpay_key_id'] = $current['razorpay_key_id'];
            }
            if (empty($merged['brand_name'])) {
                $merged['brand_name'] = 'Ayuntra Nutrition';
            }
            update_option('ayuntra_store_settings', $merged);
        }

        // 2. Shipping Rules (insert when missing by name)
        $ship_table = "{$wpdb->prefix}ayuntra_shipping_rules";
        foreach ((array) ($data['shipping_rules'] ?? []) as $rule) {
            $name = sanitize_text_field((string) ($rule['name'] ?? ''));
            if ($name === '') continue;
            $exists = $wpdb->get_var($wpdb->prepare("SELECT id FROM {$ship_table} WHERE name = %s AND deleted_at IS NULL LIMIT 1", $name));
            if ($exists && !$force) continue;
            if (!$exists) {
                $wpdb->insert($ship_table, [
                    'name'                    => $name,
                    'country_code'            => sanitize_text_field((string) ($rule['country_code'] ?? 'IN')),
                    'state_codes'             => sanitize_text_field((string) ($rule['state_codes'] ?? '*')),
                    'min_order_amount'        => (float) ($rule['min_order_amount'] ?? 0),
                    'max_order_amount'        => $rule['max_order_amount'] !== null ? (float) $rule['max_order_amount'] : null,
                    'flat_rate'               => (float) ($rule['flat_rate'] ?? 0),
                    'free_shipping_threshold' => $rule['free_shipping_threshold'] !== null ? (float) $rule['free_shipping_threshold'] : null,
                    'cod_available'           => !empty($rule['cod_available']) ? 1 : 0,
                    'cod_fee'                 => (float) ($rule['cod_fee'] ?? 0),
                    'estimated_days'          => sanitize_text_field((string) ($rule['estimated_days'] ?? '2-4 business days')),
                    'is_active'               => !empty($rule['is_active']) ? 1 : 0,
                    'created_at'              => $now,
                    'updated_at'              => $now,
                ]);
                $stats['shipping_imported']++;
            }
        }

        // 3. Homepage Sections
        $sec_table = "{$wpdb->prefix}ayuntra_homepage_sections";
        if (!empty($data['homepage_sections']) && is_array($data['homepage_sections'])) {
            $existing_secs = (int) $wpdb->get_var("SELECT COUNT(*) FROM {$sec_table} WHERE deleted_at IS NULL");
            if ($existing_secs === 0 || $force) {
                if ($force) {
                    $wpdb->query("DELETE FROM {$sec_table}");
                }
                foreach ($data['homepage_sections'] as $sec) {
                    $content = self::replace_seed_urls((array) ($sec['content'] ?? []), $stats);
                    $content_json = wp_json_encode($content);
                    $responsive_json = wp_json_encode((array) ($sec['responsive'] ?? [
                        'mobile'  => ['paddingY' => '48px', 'columns' => 1, 'visible' => true],
                        'tablet'  => ['paddingY' => '64px', 'columns' => 2, 'visible' => true],
                        'desktop' => ['paddingY' => '88px', 'columns' => 4, 'visible' => true],
                    ]));
                    $wpdb->insert($sec_table, [
                        'section_key'             => sanitize_key((string) ($sec['section_key'] ?? 'custom_banner')),
                        'title'                   => sanitize_text_field((string) ($sec['title'] ?? 'Section')),
                        'sort_order'              => (int) ($sec['sort_order'] ?? 0),
                        'status'                  => sanitize_key((string) ($sec['status'] ?? 'published')),
                        'is_enabled'              => !empty($sec['is_enabled']) ? 1 : 0,
                        'content_json'            => $content_json,
                        'responsive_json'         => $responsive_json,
                        'published_snapshot_json' => $content_json,
                        'created_at'              => $now,
                        'updated_at'              => $now,
                    ]);
                    $stats['sections_imported']++;
                }
            }
        }

        // 4. CMS Items (nav_item, faq, testimonial, banner, page_content)
        $cms_table = "{$wpdb->prefix}ayuntra_cms_items";
        foreach ((array) ($data['cms_items'] ?? []) as $item) {
            $type = sanitize_key((string) ($item['item_type'] ?? ''));
            $title = sanitize_text_field((string) ($item['title'] ?? ''));
            $slug = sanitize_title((string) ($item['slug'] ?? $title));
            if ($type === '' || $title === '') continue;

            $exists = $wpdb->get_var($wpdb->prepare(
                "SELECT id FROM {$cms_table} WHERE item_type = %s AND (slug = %s OR title = %s) AND deleted_at IS NULL LIMIT 1",
                $type,
                $slug,
                $title
            ));
            if ($exists && !$force) continue;

            $media_url = (string) self::replace_seed_urls((string) ($item['media_url'] ?? ''), $stats);
            $meta = self::replace_seed_urls((array) ($item['meta'] ?? []), $stats);
            $row = [
                'item_type'  => $type,
                'slug'       => $slug,
                'title'      => $title,
                'subtitle'   => sanitize_text_field((string) ($item['subtitle'] ?? '')),
                'body'       => Ayuntra_Security::sanitize_rich_html((string) ($item['body'] ?? '')),
                'media_url'  => $media_url,
                'meta_json'  => wp_json_encode($meta),
                'sort_order' => (int) ($item['sort_order'] ?? 0),
                'is_active'  => !empty($item['is_active']) ? 1 : 0,
                'updated_at' => $now,
            ];
            if ($exists) {
                $wpdb->update($cms_table, $row, ['id' => (int) $exists]);
            } else {
                $row['created_at'] = $now;
                $wpdb->insert($cms_table, $row);
                $stats['cms_imported']++;
            }
        }

        // 5. WooCommerce Products (with real media sideloaded into WP Media Library!)
        if (class_exists('WC_Product_Simple')) {
            foreach ((array) ($data['products'] ?? []) as $prod_data) {
                $sku = sanitize_text_field((string) ($prod_data['sku'] ?? ''));
                $slug = sanitize_title((string) ($prod_data['slug'] ?? $prod_data['name'] ?? ''));
                $existing_id = $sku !== '' ? wc_get_product_id_by_sku($sku) : 0;
                if (!$existing_id && $slug !== '') {
                    $post = get_page_by_path($slug, OBJECT, 'product');
                    $existing_id = $post ? (int) $post->ID : 0;
                }
                if ($existing_id && !$force) {
                    continue;
                }

                $product = $existing_id ? wc_get_product($existing_id) : new WC_Product_Simple();
                if (!$product) {
                    $product = new WC_Product_Simple();
                }

                $product->set_name(sanitize_text_field((string) ($prod_data['name'] ?? '')));
                if ($slug !== '') {
                    $product->set_slug($slug);
                }
                if ($sku !== '') {
                    $product->set_sku($sku);
                }
                $product->set_short_description(Ayuntra_Security::sanitize_rich_html((string) ($prod_data['short_description'] ?? '')));
                $product->set_description(Ayuntra_Security::sanitize_rich_html((string) ($prod_data['description'] ?? '')));
                $product->set_regular_price((string) (float) ($prod_data['regular_price'] ?? 0));
                if (isset($prod_data['sale_price']) && $prod_data['sale_price'] !== null && $prod_data['sale_price'] !== '') {
                    $product->set_sale_price((string) (float) $prod_data['sale_price']);
                } else {
                    $product->set_sale_price('');
                }
                $stock = (int) ($prod_data['stock_quantity'] ?? 0);
                $product->set_manage_stock(true);
                $product->set_stock_quantity($stock);
                $product->set_stock_status($stock > 0 ? 'instock' : 'outofstock');
                $product->set_featured(!empty($prod_data['featured']));
                $product->set_status(($prod_data['status'] ?? 'publish') === 'draft' ? 'draft' : 'publish');

                // Sideload product images
                $resolved_urls = [];
                $attach_ids = [];
                foreach ((array) ($prod_data['images'] ?? []) as $img_ref) {
                    $res = self::sideload_seed_asset((string) $img_ref, $stats);
                    if ($res['url'] !== '') {
                        $resolved_urls[] = $res['url'];
                    }
                    if ($res['attachment_id'] > 0) {
                        $attach_ids[] = $res['attachment_id'];
                    }
                }
                if (!empty($attach_ids)) {
                    $product->set_image_id($attach_ids[0]);
                    $product->set_gallery_image_ids(array_slice($attach_ids, 1));
                }
                $product->update_meta_data('_ayuntra_image_urls', wp_json_encode($resolved_urls));

                // Resolve seed image refs inside variants, addons, and A+ detail sections
                $variants = self::replace_seed_urls((array) ($prod_data['variants'] ?? []), $stats);
                $addons = self::replace_seed_urls((array) ($prod_data['addons'] ?? []), $stats);
                $detail_sections = self::replace_seed_urls((array) ($prod_data['detail_sections'] ?? []), $stats);

                $product->update_meta_data('_ayuntra_custom_variants', wp_json_encode($variants));
                $product->update_meta_data('_ayuntra_addons', wp_json_encode($addons));
                $product->update_meta_data('_ayuntra_tax_rate_percent', (float) ($prod_data['tax_rate_percent'] ?? 18));
                $product->update_meta_data('_ayuntra_hsn_code', sanitize_text_field((string) ($prod_data['hsn_code'] ?? '21069099')));
                $product->update_meta_data('_ayuntra_ingredients', sanitize_text_field((string) ($prod_data['ingredients'] ?? '')));
                $product->update_meta_data('_ayuntra_dosage', sanitize_text_field((string) ($prod_data['dosage'] ?? '')));
                $product->update_meta_data('_ayuntra_lab_report_url', esc_url_raw((string) ($prod_data['lab_report_url'] ?? '')));
                $product->update_meta_data('_ayuntra_supplement_facts', wp_json_encode((array) ($prod_data['supplement_facts'] ?? [])));
                $product->update_meta_data('_ayuntra_faqs', wp_json_encode((array) ($prod_data['faqs'] ?? [])));
                $product->update_meta_data('_ayuntra_detail_sections', wp_json_encode($detail_sections));
                $product->update_meta_data('_ayuntra_seo_title', sanitize_text_field((string) ($prod_data['seo_title'] ?? '')));
                $product->update_meta_data('_ayuntra_seo_description', sanitize_text_field((string) ($prod_data['seo_description'] ?? '')));

                $product->save();
                $stats['products_imported']++;
            }
        }

        // 6. Coupons (WooCommerce shop_coupon)
        if (class_exists('WC_Coupon')) {
            foreach ((array) ($data['coupons'] ?? []) as $cp) {
                $code = strtoupper(sanitize_text_field((string) ($cp['code'] ?? '')));
                if ($code === '') continue;
                $coupon = new WC_Coupon($code);
                if ($coupon->get_id() > 0 && !$force) continue;
                $coupon->set_code($code);
                $coupon->set_discount_type(($cp['discount_type'] ?? 'percent') === 'fixed' ? 'fixed_cart' : 'percent');
                $coupon->set_amount((string) (float) ($cp['amount'] ?? 0));
                $coupon->set_minimum_amount((string) (float) ($cp['minimum_amount'] ?? 0));
                if (!empty($cp['max_uses'])) {
                    $coupon->set_usage_limit((int) $cp['max_uses']);
                }
                if (!empty($cp['expires_at'])) {
                    $coupon->set_date_expires(sanitize_text_field((string) $cp['expires_at']));
                }
                $coupon->save();
                wp_update_post([
                    'ID'          => $coupon->get_id(),
                    'post_status' => !empty($cp['is_active']) ? 'publish' : 'draft',
                ]);
                $stats['coupons_imported']++;
            }
        }

        // 7. Blog Posts (WordPress native posts)
        foreach ((array) ($data['blog_posts'] ?? []) as $post_data) {
            $slug = sanitize_title((string) ($post_data['slug'] ?? $post_data['title'] ?? ''));
            $title = sanitize_text_field((string) ($post_data['title'] ?? ''));
            if ($slug === '' || $title === '') continue;
            $existing_post = get_page_by_path($slug, OBJECT, 'post');
            if ($existing_post && !$force) continue;

            $img_url = (string) self::replace_seed_urls((string) ($post_data['image_url'] ?? ''), $stats);
            $post_args = [
                'post_title'   => $title,
                'post_name'    => $slug,
                'post_excerpt' => sanitize_textarea_field((string) ($post_data['excerpt'] ?? '')),
                'post_content' => Ayuntra_Security::sanitize_rich_html((string) ($post_data['content'] ?? '')),
                'post_status'  => ($post_data['status'] ?? 'publish') === 'draft' ? 'draft' : 'publish',
                'post_type'    => 'post',
            ];
            if ($existing_post) {
                $post_args['ID'] = $existing_post->ID;
                $pid = wp_update_post($post_args);
            } else {
                $pid = wp_insert_post($post_args);
            }
            if (!is_wp_error($pid) && $pid) {
                update_post_meta((int) $pid, '_ayuntra_category', sanitize_text_field((string) ($post_data['category'] ?? 'Clinical Science')));
                update_post_meta((int) $pid, '_ayuntra_author_name', sanitize_text_field((string) ($post_data['author_name'] ?? 'Ayuntra Clinical Editorial')));
                update_post_meta((int) $pid, '_ayuntra_read_time', sanitize_text_field((string) ($post_data['read_time'] ?? '5 min read')));
                update_post_meta((int) $pid, '_ayuntra_blog_image_url', $img_url);
                $stats['blogs_imported']++;
            }
        }

        Ayuntra_Security::log_activity('import', 'seed', 'bundle', 'Imported Ayuntra seed bundle into WordPress/WooCommerce/MySQL', $stats);
        return $stats;
    }

    private static function replace_seed_urls(mixed $value, array &$stats): mixed {
        if (is_string($value)) {
            if (str_contains($value, '__AYUNTRA_SEED_UPLOAD__/')) {
                return (string) preg_replace_callback(
                    '/__AYUNTRA_SEED_UPLOAD__\/([^\s"\'<>]+)/',
                    function (array $m) use (&$stats): string {
                        $res = self::sideload_seed_asset('__AYUNTRA_SEED_UPLOAD__/' . $m[1], $stats);
                        return $res['url'] !== '' ? $res['url'] : $m[0];
                    },
                    $value
                );
            }
            return $value;
        }
        if (is_array($value)) {
            $out = [];
            foreach ($value as $k => $v) {
                $out[$k] = self::replace_seed_urls($v, $stats);
            }
            return $out;
        }
        return $value;
    }

    private static function sideload_seed_asset(string $ref, array &$stats): array {
        if (!str_starts_with($ref, '__AYUNTRA_SEED_UPLOAD__/')) {
            return ['url' => $ref, 'attachment_id' => 0];
        }
        $fname = sanitize_file_name(basename(substr($ref, strlen('__AYUNTRA_SEED_UPLOAD__/'))));
        if (isset(self::$url_cache[$fname])) {
            return self::$url_cache[$fname];
        }

        global $wpdb;
        $media_table = "{$wpdb->prefix}ayuntra_media_assets";
        $existing = $wpdb->get_row($wpdb->prepare("SELECT wp_attachment_id, url FROM {$media_table} WHERE file_name = %s LIMIT 1", $fname), ARRAY_A);
        if ($existing && !empty($existing['url'])) {
            $result = ['url' => (string) $existing['url'], 'attachment_id' => (int) ($existing['wp_attachment_id'] ?? 0)];
            self::$url_cache[$fname] = $result;
            return $result;
        }

        $src = AYUNTRA_COMMERCE_PATH . 'seed/uploads/' . $fname;
        if (!file_exists($src)) {
            return ['url' => '', 'attachment_id' => 0];
        }

        require_once ABSPATH . 'wp-admin/includes/file.php';
        require_once ABSPATH . 'wp-admin/includes/media.php';
        require_once ABSPATH . 'wp-admin/includes/image.php';

        $tmp = wp_tempnam($fname);
        if (!$tmp || !@copy($src, $tmp)) {
            return ['url' => AYUNTRA_COMMERCE_URL . 'seed/uploads/' . rawurlencode($fname), 'attachment_id' => 0];
        }

        $checked = wp_check_filetype($fname);
        $file_array = [
            'name'     => $fname,
            'type'     => $checked['type'] ?: 'image/webp',
            'tmp_name' => $tmp,
            'error'    => 0,
            'size'     => (int) filesize($src),
        ];

        $attach_id = media_handle_sideload($file_array, 0);
        if (is_wp_error($attach_id)) {
            @unlink($tmp);
            return ['url' => AYUNTRA_COMMERCE_URL . 'seed/uploads/' . rawurlencode($fname), 'attachment_id' => 0];
        }

        $url = (string) wp_get_attachment_url((int) $attach_id);
        $wpdb->insert($media_table, [
            'wp_attachment_id' => (int) $attach_id,
            'file_name'        => $fname,
            'url'              => $url,
            'mime_type'        => $file_array['type'],
            'file_size'        => $file_array['size'],
            'alt_text'         => pathinfo($fname, PATHINFO_FILENAME),
            'uploaded_by'      => get_current_user_id() ?: 1,
            'created_at'       => current_time('mysql'),
        ]);
        $stats['media_uploaded']++;

        $result = ['url' => $url, 'attachment_id' => (int) $attach_id];
        self::$url_cache[$fname] = $result;
        return $result;
    }
}
