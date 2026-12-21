<?php
/**
 * WooCommerce Catalog & Category REST API + Admin Product/Variant/Category CRUD.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

final class Ayuntra_Catalog_API extends Ayuntra_REST_Controller {
    public function register_routes(): void {
        // Public routes
        register_rest_route($this->namespace, '/products', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'list_products'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/products/(?P<slug>[a-zA-Z0-9\-_]+)', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'get_product'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/categories', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'list_categories'],
            'permission_callback' => '__return_true',
        ]);

        // Admin Product CRUD
        register_rest_route($this->namespace, '/admin/products', [
            [
                'methods'             => WP_REST_Server::READABLE,
                'callback'            => [$this, 'admin_list_products'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_products'),
            ],
            [
                'methods'             => WP_REST_Server::CREATABLE,
                'callback'            => [$this, 'admin_create_product'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_products'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/products/(?P<id>\d+)', [
            [
                'methods'             => WP_REST_Server::EDITABLE,
                'callback'            => [$this, 'admin_update_product'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_products'),
            ],
            [
                'methods'             => WP_REST_Server::DELETABLE,
                'callback'            => [$this, 'admin_delete_product'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_products'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/products/(?P<id>\d+)/restore', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'admin_restore_product'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_products'),
        ]);
        register_rest_route($this->namespace, '/admin/products/bulk-delete', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'admin_bulk_delete_products'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_products'),
        ]);

        // Admin Category CRUD
        register_rest_route($this->namespace, '/admin/categories', [
            [
                'methods'             => WP_REST_Server::READABLE,
                'callback'            => [$this, 'list_categories'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_categories'),
            ],
            [
                'methods'             => WP_REST_Server::CREATABLE,
                'callback'            => [$this, 'admin_create_category'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_categories'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/categories/(?P<id>\d+)', [
            [
                'methods'             => WP_REST_Server::EDITABLE,
                'callback'            => [$this, 'admin_update_category'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_categories'),
            ],
            [
                'methods'             => WP_REST_Server::DELETABLE,
                'callback'            => [$this, 'admin_delete_category'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_categories'),
            ],
        ]);
    }

    public function list_products(WP_REST_Request $request): WP_REST_Response {
        if (!function_exists('wc_get_products')) {
            return $this->fail('woocommerce_missing', 'WooCommerce is not active.', 503);
        }

        $pg       = $this->get_pagination_params($request);
        $category = sanitize_title((string) ($request->get_param('category') ?? ''));
        $featured = $request->get_param('featured');
        $in_stock = $request->get_param('in_stock');

        $args = [
            'status'   => 'publish',
            'limit'    => $pg['per_page'],
            'page'     => $pg['page'],
            'paginate' => true,
        ];

        if ($pg['search'] !== '') {
            $args['s'] = $pg['search'];
        }
        if ($category !== '') {
            $args['category'] = [$category];
        }
        if ($featured === 'true' || $featured === '1') {
            $args['featured'] = true;
        }
        if ($in_stock === 'true' || $in_stock === '1') {
            $args['stock_status'] = 'instock';
        }

        switch ($pg['sort']) {
            case 'price_asc':
                $args['orderby'] = 'meta_value_num';
                $args['meta_key'] = '_price';
                $args['order'] = 'ASC';
                break;
            case 'price_desc':
                $args['orderby'] = 'meta_value_num';
                $args['meta_key'] = '_price';
                $args['order'] = 'DESC';
                break;
            case 'rating':
                $args['orderby'] = 'rating';
                $args['order'] = 'DESC';
                break;
            default:
                $args['orderby'] = 'date';
                $args['order'] = 'DESC';
                break;
        }

        $results = wc_get_products($args);
        $items = array_map([$this, 'serialize_product'], $results->products);

        return $this->ok($items, [
            'page'        => $pg['page'],
            'per_page'    => $pg['per_page'],
            'total'       => (int) $results->total,
            'total_pages' => (int) $results->max_num_pages,
        ]);
    }

    public function get_product(WP_REST_Request $request): WP_REST_Response {
        if (!function_exists('wc_get_products')) {
            return $this->fail('woocommerce_missing', 'WooCommerce is not active.', 503);
        }

        $slug = sanitize_title((string) $request->get_param('slug'));
        $post = get_page_by_path($slug, OBJECT, 'product');
        if (!$post) {
            return $this->fail('product_not_found', 'Product not found.', 404);
        }

        $product = wc_get_product($post->ID);
        if (!$product || $product->get_status() !== 'publish') {
            return $this->fail('product_not_found', 'Product not found.', 404);
        }

        return $this->ok($this->serialize_product($product, true));
    }

    public function list_categories(WP_REST_Request $request): WP_REST_Response {
        $terms = get_terms([
            'taxonomy'   => 'product_cat',
            'hide_empty' => false,
            'orderby'    => 'menu_order',
        ]);

        if (is_wp_error($terms)) {
            return $this->fail('category_query_failed', $terms->get_error_message(), 500);
        }

        $items = [];
        foreach ($terms as $term) {
            if ($term->slug === 'uncategorized') {
                continue;
            }
            $thumb_id = (int) get_term_meta($term->term_id, 'thumbnail_id', true);
            $items[] = [
                'id'          => (int) $term->term_id,
                'name'        => $term->name,
                'slug'        => $term->slug,
                'description' => $term->description,
                'count'       => (int) $term->count,
                'image_url'   => $thumb_id ? wp_get_attachment_image_url($thumb_id, 'large') : '',
            ];
        }

        return $this->ok($items);
    }

    public function admin_list_products(WP_REST_Request $request): WP_REST_Response {
        if (!function_exists('wc_get_products')) {
            return $this->fail('woocommerce_missing', 'WooCommerce is not active.', 503);
        }
        $pg = $this->get_pagination_params($request);
        $status = sanitize_key((string) ($request->get_param('status') ?? 'any'));
        $allowed_statuses = ['publish', 'draft', 'trash', 'any'];
        if (!in_array($status, $allowed_statuses, true)) {
            $status = 'any';
        }

        $results = wc_get_products([
            'status'   => $status === 'any' ? ['publish', 'draft'] : [$status],
            'limit'    => $pg['per_page'],
            'page'     => $pg['page'],
            's'        => $pg['search'],
            'paginate' => true,
        ]);

        return $this->ok(
            array_map(fn($p) => $this->serialize_product($p, true), $results->products),
            [
                'page'        => $pg['page'],
                'per_page'    => $pg['per_page'],
                'total'       => (int) $results->total,
                'total_pages' => (int) $results->max_num_pages,
            ]
        );
    }

    public function admin_create_product(WP_REST_Request $request): WP_REST_Response {
        if (!class_exists('WC_Product_Simple')) {
            return $this->fail('woocommerce_missing', 'WooCommerce is not active.', 503);
        }
        $body = (array) $request->get_json_params();
        $name = sanitize_text_field((string) ($body['name'] ?? ''));
        if ($name === '') {
            return $this->fail('validation_error', 'Product name is required.', 422);
        }

        $product = !empty($body['variants']) && is_array($body['variants'])
            ? new WC_Product_Variable()
            : new WC_Product_Simple();

        $this->hydrate_product($product, $body);
        $product_id = $product->save();

        Ayuntra_Security::log_activity('create', 'product', (string) $product_id, "Created product {$name}");
        return $this->ok($this->serialize_product(wc_get_product($product_id), true), [], 201);
    }

    public function admin_update_product(WP_REST_Request $request): WP_REST_Response {
        $id = (int) $request->get_param('id');
        $product = function_exists('wc_get_product') ? wc_get_product($id) : null;
        if (!$product) {
            return $this->fail('product_not_found', 'Product not found.', 404);
        }

        $body = (array) $request->get_json_params();
        $this->hydrate_product($product, $body);
        $product->save();

        Ayuntra_Security::log_activity('update', 'product', (string) $id, "Updated product #{$id}");
        return $this->ok($this->serialize_product(wc_get_product($id), true));
    }

    public function admin_delete_product(WP_REST_Request $request): WP_REST_Response {
        $id = (int) $request->get_param('id');
        $force = (bool) $request->get_param('force');
        $product = function_exists('wc_get_product') ? wc_get_product($id) : null;
        if (!$product) {
            return $this->fail('product_not_found', 'Product not found.', 404);
        }

        $product->delete($force);
        Ayuntra_Security::log_activity($force ? 'hard_delete' : 'soft_delete', 'product', (string) $id, "Deleted product #{$id}");
        return $this->ok(['id' => $id, 'deleted' => true, 'soft' => !$force]);
    }

    public function admin_restore_product(WP_REST_Request $request): WP_REST_Response {
        $id = (int) $request->get_param('id');
        if (get_post_status($id) !== 'trash') {
            return $this->fail('not_trashed', 'Product is not in trash.', 400);
        }
        wp_untrash_post($id);
        Ayuntra_Security::log_activity('restore', 'product', (string) $id, "Restored product #{$id}");
        return $this->ok(['id' => $id, 'restored' => true]);
    }

    public function admin_bulk_delete_products(WP_REST_Request $request): WP_REST_Response {
        $body = (array) $request->get_json_params();
        $ids = array_map('intval', (array) ($body['ids'] ?? []));
        $deleted = [];
        foreach ($ids as $id) {
            $product = function_exists('wc_get_product') ? wc_get_product($id) : null;
            if ($product) {
                $product->delete(false);
                $deleted[] = $id;
            }
        }
        Ayuntra_Security::log_activity('soft_delete', 'product', implode(',', $deleted), 'Bulk soft-deleted ' . count($deleted) . ' products');
        return $this->ok(['deleted_ids' => $deleted]);
    }

    public function admin_create_category(WP_REST_Request $request): WP_REST_Response {
        $body = (array) $request->get_json_params();
        $name = sanitize_text_field((string) ($body['name'] ?? ''));
        if ($name === '') {
            return $this->fail('validation_error', 'Category name is required.', 422);
        }
        $res = wp_insert_term($name, 'product_cat', [
            'slug'        => sanitize_title((string) ($body['slug'] ?? $name)),
            'description' => sanitize_textarea_field((string) ($body['description'] ?? '')),
        ]);
        if (is_wp_error($res)) {
            return $this->fail('category_create_failed', $res->get_error_message(), 400);
        }
        Ayuntra_Security::log_activity('create', 'category', (string) $res['term_id'], "Created category {$name}");
        return $this->ok(['id' => (int) $res['term_id'], 'name' => $name], [], 201);
    }

    public function admin_update_category(WP_REST_Request $request): WP_REST_Response {
        $id = (int) $request->get_param('id');
        $body = (array) $request->get_json_params();
        $res = wp_update_term($id, 'product_cat', [
            'name'        => sanitize_text_field((string) ($body['name'] ?? '')),
            'description' => sanitize_textarea_field((string) ($body['description'] ?? '')),
        ]);
        if (is_wp_error($res)) {
            return $this->fail('category_update_failed', $res->get_error_message(), 400);
        }
        Ayuntra_Security::log_activity('update', 'category', (string) $id, "Updated category #{$id}");
        return $this->ok(['id' => $id, 'updated' => true]);
    }

    public function admin_delete_category(WP_REST_Request $request): WP_REST_Response {
        $id = (int) $request->get_param('id');
        $term = get_term($id, 'product_cat');
        if (!$term || is_wp_error($term)) {
            return $this->fail('category_not_found', 'Category not found.', 404);
        }
        if ((int) $term->count > 0 && !$request->get_param('force')) {
            return $this->fail(
                'dependency_conflict',
                "Cannot delete category with {$term->count} assigned products. Reassign products first.",
                409
            );
        }
        wp_delete_term($id, 'product_cat');
        Ayuntra_Security::log_activity('hard_delete', 'category', (string) $id, "Deleted category #{$id}");
        return $this->ok(['id' => $id, 'deleted' => true]);
    }

    private function hydrate_product(WC_Product $product, array $body): void {
        if (isset($body['name'])) {
            $product->set_name(sanitize_text_field((string) $body['name']));
        }
        if (isset($body['slug'])) {
            $product->set_slug(sanitize_title((string) $body['slug']));
        }
        if (isset($body['short_description'])) {
            $product->set_short_description(Ayuntra_Security::sanitize_rich_html((string) $body['short_description']));
        }
        if (isset($body['description'])) {
            $product->set_description(Ayuntra_Security::sanitize_rich_html((string) $body['description']));
        }
        if (isset($body['regular_price'])) {
            $product->set_regular_price((string) (float) $body['regular_price']);
        }
        if (isset($body['sale_price'])) {
            $product->set_sale_price($body['sale_price'] !== null && $body['sale_price'] !== '' ? (string) (float) $body['sale_price'] : '');
        }
        if (isset($body['sku'])) {
            $product->set_sku(sanitize_text_field((string) $body['sku']));
        }
        if (isset($body['stock_quantity'])) {
            $product->set_manage_stock(true);
            $product->set_stock_quantity((int) $body['stock_quantity']);
            $product->set_stock_status(((int) $body['stock_quantity']) > 0 ? 'instock' : 'outofstock');
        }
        if (isset($body['featured'])) {
            $product->set_featured((bool) $body['featured']);
        }
        if (isset($body['status']) && in_array($body['status'], ['publish', 'draft'], true)) {
            $product->set_status($body['status']);
        }
        if (isset($body['category_ids']) && is_array($body['category_ids'])) {
            $product->set_category_ids(array_map('intval', $body['category_ids']));
        }
        if (isset($body['images']) && is_array($body['images'])) {
            $clean_urls = array_values(array_filter(array_map('esc_url_raw', $body['images'])));
            $attachment_ids = [];
            foreach ($clean_urls as $img_url) {
                $aid = attachment_url_to_postid($img_url);
                if ($aid > 0) {
                    $attachment_ids[] = $aid;
                }
            }
            if (!empty($attachment_ids)) {
                $product->set_image_id($attachment_ids[0]);
                $product->set_gallery_image_ids(array_slice($attachment_ids, 1));
            }
            $product->update_meta_data('_ayuntra_image_urls', wp_json_encode($clean_urls));
        }

        // Clinical nutrition custom meta
        $meta_fields = ['ingredients', 'dosage', 'lab_report_url', 'seo_title', 'seo_description', 'hsn_code'];
        foreach ($meta_fields as $field) {
            if (isset($body[$field])) {
                $product->update_meta_data("_ayuntra_{$field}", sanitize_text_field((string) $body[$field]));
            }
        }
        if (isset($body['tax_rate_percent'])) {
            $product->update_meta_data('_ayuntra_tax_rate_percent', (float) $body['tax_rate_percent']);
        }
        if (isset($body['supplement_facts']) && is_array($body['supplement_facts'])) {
            $product->update_meta_data('_ayuntra_supplement_facts', wp_json_encode(Ayuntra_Security::sanitize_recursive($body['supplement_facts'])));
        }
        if (isset($body['addons']) && is_array($body['addons'])) {
            $product->update_meta_data('_ayuntra_addons', wp_json_encode(Ayuntra_Security::sanitize_recursive($body['addons'])));
        }
    }

    private function serialize_product(WC_Product $product, bool $full = false): array {
        $image_id = (int) $product->get_image_id();
        $gallery_ids = $product->get_gallery_image_ids();
        $images = [];
        if ($image_id) {
            $images[] = wp_get_attachment_image_url($image_id, 'large');
        }
        foreach ($gallery_ids as $gid) {
            $url = wp_get_attachment_image_url((int) $gid, 'large');
            if ($url) {
                $images[] = $url;
            }
        }
        if (empty($images)) {
            $fallback_raw = (string) $product->get_meta('_ayuntra_image_urls');
            $fallback = $fallback_raw ? json_decode($fallback_raw, true) : [];
            if (is_array($fallback)) {
                $images = $fallback;
            }
        }

        $variants = [];
        if ($product->is_type('variable')) {
            /** @var WC_Product_Variable $product */
            foreach ($product->get_available_variations() as $v) {
                $variants[] = [
                    'id'            => (int) $v['variation_id'],
                    'sku'           => (string) ($v['sku'] ?? ''),
                    'label'         => implode(' / ', array_values($v['attributes'] ?? [])),
                    'price'         => (float) ($v['display_price'] ?? 0),
                    'regular_price' => (float) ($v['display_regular_price'] ?? 0),
                    'in_stock'      => (bool) ($v['is_in_stock'] ?? true),
                    'stock_qty'     => (int) ($v['max_qty'] ?? 10),
                ];
            }
        }

        $cats = [];
        foreach (wp_get_post_terms($product->get_id(), 'product_cat') as $t) {
            $cats[] = ['id' => (int) $t->term_id, 'name' => $t->name, 'slug' => $t->slug];
        }

        $data = [
            'id'                => $product->get_id(),
            'name'              => $product->get_name(),
            'slug'              => $product->get_slug(),
            'sku'               => $product->get_sku(),
            'short_description' => $product->get_short_description(),
            'price'             => (float) $product->get_price(),
            'regular_price'     => (float) $product->get_regular_price(),
            'sale_price'        => $product->get_sale_price() !== '' ? (float) $product->get_sale_price() : null,
            'stock_quantity'    => (int) ($product->get_stock_quantity() ?? 0),
            'in_stock'          => $product->is_in_stock(),
            'featured'          => $product->is_featured(),
            'status'            => $product->get_status(),
            'rating'            => (float) $product->get_average_rating(),
            'review_count'      => (int) $product->get_review_count(),
            'images'            => $images,
            'categories'        => $cats,
            'variants'          => $variants,
            'addons'            => json_decode((string) ($product->get_meta('_ayuntra_addons') ?: '[]'), true) ?: [],
            'tax_rate_percent'  => (float) ($product->get_meta('_ayuntra_tax_rate_percent') ?: 18),
        ];

        if ($full) {
            $facts_raw = (string) $product->get_meta('_ayuntra_supplement_facts');
            $data['description']      = $product->get_description();
            $data['ingredients']      = (string) $product->get_meta('_ayuntra_ingredients');
            $data['dosage']           = (string) $product->get_meta('_ayuntra_dosage');
            $data['lab_report_url']   = (string) $product->get_meta('_ayuntra_lab_report_url');
            $data['hsn_code']         = (string) $product->get_meta('_ayuntra_hsn_code');
            $data['seo_title']        = (string) $product->get_meta('_ayuntra_seo_title');
            $data['seo_description']  = (string) $product->get_meta('_ayuntra_seo_description');
            $data['supplement_facts'] = $facts_raw ? json_decode($facts_raw, true) : [];
        }

        return $data;
    }
}
