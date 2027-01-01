<?php
/**
 * CMS, Visual Homepage Builder, Auth/Account, Wishlist, Media Library,
 * Coupons, Shipping Rules, Settings, Roles/Users, and Activity Logs REST API.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

final class Ayuntra_CMS_API extends Ayuntra_REST_Controller {
    public function register_routes(): void {
        // Public storefront endpoints
        register_rest_route($this->namespace, '/bootstrap', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'get_bootstrap'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/blog', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'list_blog'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/blog/(?P<slug>[a-zA-Z0-9\-_]+)', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'get_blog_post'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/cms/faqs', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => fn() => $this->list_public_cms('faq'),
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/cms/testimonials', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => fn() => $this->list_public_cms('testimonial'),
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/cms/pages', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => fn() => $this->list_public_cms('page_content'),
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/cms/pages/(?P<slug>[a-zA-Z0-9\-_]+)', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'get_policy_page'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/contact', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'submit_contact'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/newsletter', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'subscribe_newsletter'],
            'permission_callback' => '__return_true',
        ]);

        // Auth & Account
        register_rest_route($this->namespace, '/auth/register', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'register_user'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/auth/login', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'login_user'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/auth/logout', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'logout_user'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/auth/forgot-password', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'forgot_password'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/auth/reset-password', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'reset_password'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/account/change-password', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'change_password'],
            'permission_callback' => fn() => $this->require_logged_in(),
        ]);
        register_rest_route($this->namespace, '/auth/me', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'get_me'],
            'permission_callback' => fn() => $this->require_logged_in(),
        ]);
        register_rest_route($this->namespace, '/account/profile', [
            'methods'             => WP_REST_Server::EDITABLE,
            'callback'            => [$this, 'update_profile'],
            'permission_callback' => fn() => $this->require_logged_in(),
        ]);

        // Wishlist
        register_rest_route($this->namespace, '/wishlist', [
            [
                'methods'             => WP_REST_Server::READABLE,
                'callback'            => [$this, 'get_wishlist'],
                'permission_callback' => fn() => $this->require_logged_in(),
            ],
            [
                'methods'             => WP_REST_Server::CREATABLE,
                'callback'            => [$this, 'toggle_wishlist'],
                'permission_callback' => fn() => $this->require_logged_in(),
            ],
        ]);

        // Admin Analytics
        register_rest_route($this->namespace, '/admin/analytics', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'admin_analytics'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_access_admin'),
        ]);

        // Admin Visual Homepage Builder
        register_rest_route($this->namespace, '/admin/homepage-sections', [
            [
                'methods'             => WP_REST_Server::READABLE,
                'callback'            => [$this, 'admin_list_sections'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
            [
                'methods'             => WP_REST_Server::CREATABLE,
                'callback'            => [$this, 'admin_create_section'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/homepage-sections/(?P<id>\d+)', [
            [
                'methods'             => WP_REST_Server::EDITABLE,
                'callback'            => [$this, 'admin_update_section'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
            [
                'methods'             => WP_REST_Server::DELETABLE,
                'callback'            => [$this, 'admin_delete_section'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/homepage-sections/reorder', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'admin_reorder_sections'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
        ]);
        register_rest_route($this->namespace, '/admin/homepage-sections/publish', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'admin_publish_homepage'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_publish_homepage'),
        ]);

        // Generic Admin CMS items (banner, testimonial, faq, nav_item, page_content)
        register_rest_route($this->namespace, '/admin/cms/(?P<type>banner|testimonial|faq|nav_item|page_content)', [
            [
                'methods'             => WP_REST_Server::READABLE,
                'callback'            => [$this, 'admin_list_cms'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
            [
                'methods'             => WP_REST_Server::CREATABLE,
                'callback'            => [$this, 'admin_create_cms'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/cms/(?P<type>banner|testimonial|faq|nav_item|page_content)/(?P<id>\d+)', [
            [
                'methods'             => WP_REST_Server::EDITABLE,
                'callback'            => [$this, 'admin_update_cms'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
            [
                'methods'             => WP_REST_Server::DELETABLE,
                'callback'            => [$this, 'admin_delete_cms'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/cms/(?P<type>banner|testimonial|faq|nav_item|page_content)/(?P<id>\d+)/restore', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'admin_restore_cms'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
        ]);

        // Shipping Rules, Coupons, Blog, Customers, Export, Media, Settings, Users, Logs
        register_rest_route($this->namespace, '/admin/shipping-rules', [
            [
                'methods'             => WP_REST_Server::READABLE,
                'callback'            => [$this, 'admin_list_shipping'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_shipping'),
            ],
            [
                'methods'             => WP_REST_Server::CREATABLE,
                'callback'            => [$this, 'admin_create_shipping'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_shipping'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/shipping-rules/(?P<id>\d+)', [
            [
                'methods'             => WP_REST_Server::EDITABLE,
                'callback'            => [$this, 'admin_update_shipping'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_shipping'),
            ],
            [
                'methods'             => WP_REST_Server::DELETABLE,
                'callback'            => [$this, 'admin_delete_shipping'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_shipping'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/coupons', [
            [
                'methods'             => WP_REST_Server::READABLE,
                'callback'            => [$this, 'admin_list_coupons'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_marketing'),
            ],
            [
                'methods'             => WP_REST_Server::CREATABLE,
                'callback'            => [$this, 'admin_create_coupon'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_marketing'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/coupons/(?P<id>\d+)', [
            [
                'methods'             => WP_REST_Server::EDITABLE,
                'callback'            => [$this, 'admin_update_coupon'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_marketing'),
            ],
            [
                'methods'             => WP_REST_Server::DELETABLE,
                'callback'            => [$this, 'admin_delete_coupon'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_marketing'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/blog', [
            [
                'methods'             => WP_REST_Server::READABLE,
                'callback'            => [$this, 'admin_list_blog'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
            [
                'methods'             => WP_REST_Server::CREATABLE,
                'callback'            => [$this, 'admin_create_blog'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/blog/(?P<id>\d+)', [
            [
                'methods'             => WP_REST_Server::EDITABLE,
                'callback'            => [$this, 'admin_update_blog'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
            [
                'methods'             => WP_REST_Server::DELETABLE,
                'callback'            => [$this, 'admin_delete_blog'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_cms'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/customers', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'admin_list_customers'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_access_admin'),
        ]);
        register_rest_route($this->namespace, '/admin/export/(?P<entity>products|orders|customers)', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'admin_export_entity'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_access_admin'),
        ]);
        register_rest_route($this->namespace, '/admin/media', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'admin_list_media'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_media'),
        ]);
        register_rest_route($this->namespace, '/admin/media/upload', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'admin_upload_media'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_media'),
        ]);
        register_rest_route($this->namespace, '/admin/media/(?P<id>\d+)', [
            'methods'             => WP_REST_Server::DELETABLE,
            'callback'            => [$this, 'admin_delete_media'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_media'),
        ]);
        register_rest_route($this->namespace, '/admin/settings', [
            [
                'methods'             => WP_REST_Server::READABLE,
                'callback'            => [$this, 'admin_get_settings'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_settings'),
            ],
            [
                'methods'             => WP_REST_Server::EDITABLE,
                'callback'            => [$this, 'admin_update_settings'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_settings'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/capabilities', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'admin_list_capabilities'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_users'),
        ]);
        register_rest_route($this->namespace, '/admin/roles', [
            [
                'methods'             => WP_REST_Server::READABLE,
                'callback'            => [$this, 'admin_list_roles'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_users'),
            ],
            [
                'methods'             => WP_REST_Server::CREATABLE,
                'callback'            => [$this, 'admin_create_role'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_users'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/roles/(?P<slug>[a-z0-9_]+)', [
            [
                'methods'             => WP_REST_Server::EDITABLE,
                'callback'            => [$this, 'admin_update_role'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_users'),
            ],
            [
                'methods'             => WP_REST_Server::DELETABLE,
                'callback'            => [$this, 'admin_delete_role'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_users'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/users', [
            [
                'methods'             => WP_REST_Server::READABLE,
                'callback'            => [$this, 'admin_list_users'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_users'),
            ],
            [
                'methods'             => WP_REST_Server::CREATABLE,
                'callback'            => [$this, 'admin_create_user'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_users'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/users/(?P<id>\d+)', [
            [
                'methods'             => WP_REST_Server::EDITABLE,
                'callback'            => [$this, 'admin_update_user'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_users'),
            ],
            [
                'methods'             => WP_REST_Server::DELETABLE,
                'callback'            => [$this, 'admin_delete_user'],
                'permission_callback' => fn() => $this->require_capability('ayuntra_manage_users'),
            ],
        ]);
        register_rest_route($this->namespace, '/admin/import-seed', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'admin_import_seed'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_settings'),
        ]);
        register_rest_route($this->namespace, '/admin/activity-logs', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'admin_activity_logs'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_view_logs'),
        ]);
    }

    private function with_footer_defaults(array $settings): array {
        $defaults = [
            'footer_logo_url'            => '',
            'office_address'             => "Office No. BH-817-818, 8th Floor,\nPuri Business Hub, Sector 81,\nFaridabad, Haryana - 121004, India",
            'footer_promise_title'       => 'Your wellness our promise',
            'footer_description'         => 'Discover a smarter approach to nutrition with products designed to complement your fitness journey and support your wellness goals.',
            'footer_closing_line'        => 'Your Goals. Your Strength. Your Ayuntra.',
            'footer_quick_links_heading' => 'Quick Links',
            'footer_policies_heading'    => 'Services',
            'copyright_text'             => 'Copyright © 2026 | Ayuntra Nutrition',
            'footer_quick_links'         => [
                ['id' => 'ql-home', 'label' => 'Home', 'url' => '/', 'is_active' => true],
                ['id' => 'ql-about', 'label' => 'About', 'url' => '/about', 'is_active' => true],
                ['id' => 'ql-products', 'label' => 'Products', 'url' => '/shop', 'is_active' => true],
                ['id' => 'ql-contact', 'label' => 'Contact', 'url' => '/contact', 'is_active' => true],
            ],
            'social_links'               => [
                ['id' => 'soc-youtube', 'platform' => 'youtube', 'label' => 'YouTube', 'url' => 'https://youtube.com', 'is_active' => true],
                ['id' => 'soc-facebook', 'platform' => 'facebook', 'label' => 'Facebook', 'url' => 'https://facebook.com', 'is_active' => true],
                ['id' => 'soc-instagram', 'platform' => 'instagram', 'label' => 'Instagram', 'url' => 'https://instagram.com', 'is_active' => true],
                ['id' => 'soc-threads', 'platform' => 'threads', 'label' => 'Threads', 'url' => 'https://threads.net', 'is_active' => true],
                ['id' => 'soc-whatsapp', 'platform' => 'whatsapp', 'label' => 'WhatsApp', 'url' => 'https://wa.me/919311047121', 'is_active' => true],
            ],
        ];
        foreach ($defaults as $k => $v) {
            if (!array_key_exists($k, $settings)) {
                $settings[$k] = $v;
            }
        }
        return $settings;
    }

    public function get_bootstrap(): WP_REST_Response {
        global $wpdb;
        $settings = $this->with_footer_defaults((array) get_option('ayuntra_store_settings', []));
        unset($settings['razorpay_key_secret']);

        $sections = $wpdb->get_results(
            "SELECT * FROM {$wpdb->prefix}ayuntra_homepage_sections WHERE is_enabled = 1 AND deleted_at IS NULL AND published_snapshot_json IS NOT NULL AND section_key != 'category_grid' ORDER BY sort_order ASC",
            ARRAY_A
        );

        foreach ($sections as &$sec) {
            $sec['id'] = (int) $sec['id'];
            $sec['sort_order'] = (int) $sec['sort_order'];
            $sec['is_enabled'] = (bool) $sec['is_enabled'];
            $sec['content'] = json_decode((string) $sec['published_snapshot_json'], true) ?: [];
            $sec['responsive'] = json_decode((string) $sec['responsive_json'], true) ?: [];
            unset($sec['published_snapshot_json'], $sec['content_json'], $sec['responsive_json']);
        }

        $nav = $wpdb->get_results(
            "SELECT id, slug, title, subtitle, body AS url, media_url, meta_json, sort_order, is_active FROM {$wpdb->prefix}ayuntra_cms_items WHERE item_type = 'nav_item' AND is_active = 1 AND deleted_at IS NULL ORDER BY sort_order ASC",
            ARRAY_A
        ) ?: [];
        foreach ($nav as &$n) {
            $n['meta'] = json_decode((string) ($n['meta_json'] ?? '{}'), true) ?: [];
            unset($n['meta_json']);
        }

        $policy_pages = $wpdb->get_results(
            "SELECT id, item_type, slug, title, subtitle, sort_order, is_active FROM {$wpdb->prefix}ayuntra_cms_items WHERE item_type = 'page_content' AND is_active = 1 AND deleted_at IS NULL AND slug != 'about' ORDER BY sort_order ASC, id ASC",
            ARRAY_A
        ) ?: [];

        return $this->ok([
            'settings'     => $settings,
            'sections'     => $sections,
            'nav_items'    => $nav,
            'policy_pages' => $policy_pages,
        ]);
    }

    public function list_blog(WP_REST_Request $request): WP_REST_Response {
        $pg = $this->get_pagination_params($request);
        $q = new WP_Query([
            'post_type'      => 'post',
            'post_status'    => 'publish',
            'posts_per_page' => $pg['per_page'],
            'paged'          => $pg['page'],
            's'              => $pg['search'],
        ]);
        $posts = array_map(fn($p) => [
            'id'           => $p->ID,
            'slug'         => $p->post_name,
            'title'        => $p->post_title,
            'category'     => (string) (get_post_meta($p->ID, '_ayuntra_category', true) ?: 'Clinical Science'),
            'excerpt'      => get_the_excerpt($p),
            'image_url'    => get_the_post_thumbnail_url($p->ID, 'large') ?: (string) get_post_meta($p->ID, '_ayuntra_blog_image_url', true),
            'author_name'  => (string) (get_post_meta($p->ID, '_ayuntra_author_name', true) ?: get_the_author_meta('display_name', $p->post_author)),
            'read_time'    => (string) (get_post_meta($p->ID, '_ayuntra_read_time', true) ?: '5 min read'),
            'published_at' => get_the_date('c', $p),
        ], $q->posts);

        return $this->ok($posts, [
            'page'        => $pg['page'],
            'per_page'    => $pg['per_page'],
            'total'       => (int) $q->found_posts,
            'total_pages' => (int) $q->max_num_pages,
        ]);
    }

    public function get_blog_post(WP_REST_Request $request): WP_REST_Response {
        $slug = sanitize_title((string) $request->get_param('slug'));
        $post = get_page_by_path($slug, OBJECT, 'post');
        if (!$post || $post->post_status !== 'publish') {
            return $this->fail('post_not_found', 'Article not found.', 404);
        }
        return $this->ok([
            'id'           => $post->ID,
            'slug'         => $post->post_name,
            'title'        => $post->post_title,
            'category'     => (string) (get_post_meta($post->ID, '_ayuntra_category', true) ?: 'Clinical Science'),
            'excerpt'      => get_the_excerpt($post),
            'content'      => apply_filters('the_content', $post->post_content),
            'image_url'    => get_the_post_thumbnail_url($post->ID, 'full') ?: (string) get_post_meta($post->ID, '_ayuntra_blog_image_url', true),
            'author_name'  => (string) (get_post_meta($post->ID, '_ayuntra_author_name', true) ?: get_the_author_meta('display_name', $post->post_author)),
            'read_time'    => (string) (get_post_meta($post->ID, '_ayuntra_read_time', true) ?: '5 min read'),
            'published_at' => get_the_date('c', $post),
        ]);
    }

    public function list_public_cms(string $type): WP_REST_Response {
        global $wpdb;
        $rows = $wpdb->get_results(
            $wpdb->prepare("SELECT * FROM {$wpdb->prefix}ayuntra_cms_items WHERE item_type = %s AND is_active = 1 AND deleted_at IS NULL ORDER BY sort_order ASC", $type),
            ARRAY_A
        );
        return $this->ok($rows ?: []);
    }

    public function get_policy_page(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $slug = sanitize_title((string) $request->get_param('slug'));
        $row = $wpdb->get_row(
            $wpdb->prepare("SELECT * FROM {$wpdb->prefix}ayuntra_cms_items WHERE item_type = 'page_content' AND slug = %s AND is_active = 1 AND deleted_at IS NULL LIMIT 1", $slug),
            ARRAY_A
        );
        if (!$row) {
            return $this->fail('page_not_found', 'Page content not found.', 404);
        }
        return $this->ok($row);
    }

    public function submit_contact(WP_REST_Request $request): WP_REST_Response {
        if (!Ayuntra_Security::check_rate_limit('contact_form', 5, 300)) {
            return $this->fail('rate_limited', 'Please wait before sending another inquiry.', 429);
        }
        $body = Ayuntra_Security::sanitize_recursive((array) $request->get_json_params());
        if (empty($body['email']) || empty($body['message'])) {
            return $this->fail('validation_error', 'Email and message are required.', 422);
        }
        wp_mail(
            get_option('admin_email'),
            '[Ayuntra Contact] ' . ($body['subject'] ?? 'Customer Inquiry'),
            "From: {$body['name']} ({$body['email']})\n\n{$body['message']}"
        );
        return $this->ok(['submitted' => true]);
    }

    public function subscribe_newsletter(WP_REST_Request $request): WP_REST_Response {
        if (!Ayuntra_Security::check_rate_limit('newsletter', 10, 300)) {
            return $this->fail('rate_limited', 'Too many requests.', 429);
        }
        $body = (array) $request->get_json_params();
        $email = sanitize_email((string) ($body['email'] ?? ''));
        if (!is_email($email)) {
            return $this->fail('invalid_email', 'Please provide a valid email address.', 422);
        }
        $list = (array) get_option('ayuntra_newsletter_subscribers', []);
        if (!in_array($email, $list, true)) {
            $list[] = $email;
            update_option('ayuntra_newsletter_subscribers', $list);
        }
        return $this->ok(['subscribed' => true, 'email' => $email]);
    }

    public function register_user(WP_REST_Request $request): WP_REST_Response {
        if (!Ayuntra_Security::check_rate_limit('register', 5, 300)) {
            return $this->fail('rate_limited', 'Too many registration attempts.', 429);
        }
        $body = (array) $request->get_json_params();
        $email = sanitize_email((string) ($body['email'] ?? ''));
        $pass  = (string) ($body['password'] ?? '');
        $name  = sanitize_text_field((string) ($body['name'] ?? ''));

        if (!is_email($email) || strlen($pass) < 8) {
            return $this->fail('validation_error', 'Valid email and password (min 8 chars) required.', 422);
        }
        if (email_exists($email)) {
            return $this->fail('email_exists', 'An account with this email already exists.', 409);
        }

        $user_id = wp_create_user($email, $pass, $email);
        if (is_wp_error($user_id)) {
            return $this->fail('registration_failed', $user_id->get_error_message(), 400);
        }
        wp_update_user(['ID' => $user_id, 'display_name' => $name ?: $email, 'role' => 'customer']);
        wp_set_auth_cookie($user_id, true);

        return $this->ok([
            'user'  => $this->serialize_user(get_userdata($user_id)),
            'nonce' => wp_create_nonce('wp_rest'),
        ], [], 201);
    }

    public function login_user(WP_REST_Request $request): WP_REST_Response {
        if (!Ayuntra_Security::check_rate_limit('login', 10, 300)) {
            return $this->fail('rate_limited', 'Too many login attempts. Try again in 5 minutes.', 429);
        }
        $body = (array) $request->get_json_params();
        $user = wp_signon([
            'user_login'    => sanitize_text_field((string) ($body['email'] ?? '')),
            'user_password' => (string) ($body['password'] ?? ''),
            'remember'      => true,
        ], is_ssl());

        if (is_wp_error($user)) {
            return $this->fail('invalid_credentials', 'Invalid email or password.', 401);
        }

        return $this->ok([
            'user'  => $this->serialize_user($user),
            'nonce' => wp_create_nonce('wp_rest'),
        ]);
    }

    public function logout_user(): WP_REST_Response {
        wp_logout();
        return $this->ok(['logged_out' => true]);
    }

    public function get_me(): WP_REST_Response {
        return $this->ok($this->serialize_user(wp_get_current_user()));
    }

    public function update_profile(WP_REST_Request $request): WP_REST_Response {
        $body = Ayuntra_Security::sanitize_recursive((array) $request->get_json_params());
        $uid  = get_current_user_id();
        if (!empty($body['name'])) {
            wp_update_user(['ID' => $uid, 'display_name' => $body['name']]);
        }
        if (array_key_exists('phone', $body)) {
            update_user_meta($uid, 'billing_phone', sanitize_text_field((string) $body['phone']));
        }
        if (!empty($body['address']) && is_array($body['address'])) {
            $addr = $body['address'];
            foreach (['address_1', 'city', 'state', 'postcode'] as $field) {
                if (array_key_exists($field, $addr)) {
                    update_user_meta($uid, "billing_{$field}", sanitize_text_field((string) $addr[$field]));
                    update_user_meta($uid, "shipping_{$field}", sanitize_text_field((string) $addr[$field]));
                }
            }
        }
        return $this->ok($this->serialize_user(get_userdata($uid)));
    }

    public function forgot_password(WP_REST_Request $request): WP_REST_Response {
        if (!Ayuntra_Security::check_rate_limit('forgot_pw', 10, 60)) {
            return $this->fail('rate_limited', 'Too many requests.', 429);
        }
        $body = (array) $request->get_json_params();
        $email = sanitize_email((string) ($body['email'] ?? ''));
        $user = get_user_by('email', $email);
        if ($user instanceof WP_User) {
            $key = get_password_reset_key($user);
            if (!is_wp_error($key)) {
                $token = $user->user_login . ':' . $key;
                wp_mail($user->user_email, 'Ayuntra Nutrition Password Reset', "Your reset token is: {$token}");
                set_transient('ayuntra_pw_reset_' . md5($token), $user->ID, 30 * MINUTE_IN_SECONDS);
            }
        }
        return $this->ok([
            'sent'    => true,
            'message' => 'If an account matches this email, password reset instructions have been sent.',
        ]);
    }

    public function reset_password(WP_REST_Request $request): WP_REST_Response {
        $body = (array) $request->get_json_params();
        $token = trim(sanitize_text_field((string) ($body['token'] ?? '')));
        $new_pw = (string) ($body['new_password'] ?? '');
        if ($token === '' || strlen($new_pw) < 8) {
            return $this->fail('validation_error', 'Reset token and password (8+ chars) required.', 422);
        }
        $parts = explode(':', $token, 2);
        if (count($parts) !== 2) {
            return $this->fail('invalid_token', 'Reset token is invalid or expired.', 400);
        }
        $user = check_password_reset_key($parts[1], $parts[0]);
        if (is_wp_error($user)) {
            return $this->fail('invalid_token', 'Reset token is invalid or expired.', 400);
        }
        reset_password($user, $new_pw);
        return $this->ok(['reset' => true]);
    }

    public function change_password(WP_REST_Request $request): WP_REST_Response {
        $user = wp_get_current_user();
        $body = (array) $request->get_json_params();
        $current_pw = (string) ($body['current_password'] ?? '');
        $new_pw = (string) ($body['new_password'] ?? '');
        if (!$user || !wp_check_password($current_pw, $user->user_pass, $user->ID)) {
            return $this->fail('invalid_credentials', 'Current password is incorrect.', 401);
        }
        if (strlen($new_pw) < 8) {
            return $this->fail('validation_error', 'New password must be at least 8 characters.', 422);
        }
        wp_set_password($new_pw, $user->ID);
        return $this->ok(['updated' => true]);
    }

    public function get_wishlist(): WP_REST_Response {
        global $wpdb;
        $table = "{$wpdb->prefix}ayuntra_wishlist";
        $ids = $wpdb->get_col($wpdb->prepare(
            "SELECT w.product_id FROM {$table} w INNER JOIN {$wpdb->posts} p ON p.ID = w.product_id WHERE w.user_id = %d AND p.post_type = 'product' AND p.post_status = 'publish' ORDER BY w.id DESC",
            get_current_user_id()
        ));
        return $this->ok(array_map('intval', $ids ?: []));
    }

    public function toggle_wishlist(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $body  = (array) $request->get_json_params();
        $pid   = (int) ($body['product_id'] ?? 0);
        $uid   = get_current_user_id();
        $table = "{$wpdb->prefix}ayuntra_wishlist";

        if ($pid <= 0 || get_post_type($pid) !== 'product' || get_post_status($pid) !== 'publish') {
            $wpdb->delete($table, ['product_id' => $pid]);
            return $this->fail('product_not_found', 'Product is not available.', 404);
        }

        $exists = $wpdb->get_var($wpdb->prepare("SELECT id FROM {$table} WHERE user_id = %d AND product_id = %d", $uid, $pid));
        if ($exists) {
            $wpdb->delete($table, ['id' => $exists]);
            return $this->ok(['product_id' => $pid, 'wishlisted' => false]);
        }
        $wpdb->insert($table, ['user_id' => $uid, 'product_id' => $pid, 'created_at' => current_time('mysql')]);
        return $this->ok(['product_id' => $pid, 'wishlisted' => true]);
    }

    public function admin_analytics(): WP_REST_Response {
        global $wpdb;
        $logs = $wpdb->get_results("SELECT * FROM {$wpdb->prefix}ayuntra_activity_logs ORDER BY id DESC LIMIT 12", ARRAY_A);
        $last_seen_id = (int) get_option('ayuntra_admin_last_seen_order_id', 0);
        $total_revenue = 0.0;
        $total_orders = 0;
        $unseen_count = 0;
        $pending_count = 0;
        $processing_count = 0;
        $recent_orders = [];
        $low_stock_products = [];
        $total_products = 0;

        if (function_exists('wc_get_orders')) {
            $orders = wc_get_orders(['limit' => 200, 'orderby' => 'date', 'order' => 'DESC']);
            $total_orders = count($orders);
            foreach ($orders as $idx => $order) {
                $status = $order->get_status();
                if (!in_array($status, ['cancelled', 'refunded'], true)) {
                    $total_revenue += (float) $order->get_total();
                }
                if ((int) $order->get_id() > $last_seen_id) {
                    $unseen_count++;
                }
                if ($status === 'pending') {
                    $pending_count++;
                } elseif ($status === 'processing') {
                    $processing_count++;
                }
                if ($idx < 8) {
                    $items = array_values($order->get_items());
                    $item_count = 0;
                    foreach ($items as $it) {
                        $item_count += (int) $it->get_quantity();
                    }
                    $first = !empty($items) ? $items[0] : null;
                    $first_name = $first ? $first->get_name() : 'Order items';
                    $summary = count($items) > 1
                        ? sprintf('%s + %d more', $first_name, count($items) - 1)
                        : ($first && $first->get_quantity() > 1 ? sprintf('%s × %d', $first_name, $first->get_quantity()) : $first_name);
                    $pay_status = $order->is_paid()
                        ? 'paid'
                        : ((string) $order->get_meta('_ayuntra_payment_status') ?: ($order->get_payment_method() === 'cod' ? 'cod_pending' : 'awaiting_payment'));
                    $cname = trim($order->get_billing_first_name() . ' ' . $order->get_billing_last_name());
                    $recent_orders[] = [
                        'id'             => $order->get_id(),
                        'order_number'   => $order->get_order_number(),
                        'customer_name'  => $cname !== '' ? $cname : ($order->get_billing_email() ?: 'Guest Customer'),
                        'customer_email' => $order->get_billing_email(),
                        'customer_phone' => $order->get_billing_phone(),
                        'status'         => $status,
                        'payment_method' => $order->get_payment_method(),
                        'payment_status' => $pay_status,
                        'grand_total'    => (float) $order->get_total(),
                        'item_count'     => $item_count,
                        'items_summary'  => $summary,
                        'created_at'     => $order->get_date_created() ? $order->get_date_created()->date('c') : current_time('c'),
                        'is_new'         => (int) $order->get_id() > $last_seen_id,
                    ];
                }
            }
        }

        if (function_exists('wc_get_products')) {
            $prods = wc_get_products(['limit' => 200, 'status' => 'publish']);
            $total_products = count($prods);
            foreach ($prods as $p) {
                $qty = $p->managing_stock() ? (int) $p->get_stock_quantity() : 100;
                if ($qty < 60) {
                    $low_stock_products[] = ['id' => $p->get_id(), 'name' => $p->get_name(), 'stock_quantity' => $qty];
                }
            }
        }

        $cust_count = count_users();
        $total_customers = (int) ($cust_count['avail_roles']['customer'] ?? 0);

        return $this->ok([
            'total_revenue'           => round($total_revenue, 2),
            'total_orders'            => $total_orders,
            'unseen_orders_count'     => $unseen_count,
            'pending_orders_count'    => $pending_count,
            'processing_orders_count' => $processing_count,
            'total_products'          => $total_products,
            'total_customers'         => $total_customers,
            'low_stock_products'      => $low_stock_products,
            'recent_orders'           => $recent_orders,
            'recent_logs'             => $logs ?: [],
            'timestamp'               => current_time('c'),
        ]);
    }

    public function admin_list_sections(): WP_REST_Response {
        global $wpdb;
        $rows = $wpdb->get_results("SELECT * FROM {$wpdb->prefix}ayuntra_homepage_sections WHERE deleted_at IS NULL ORDER BY sort_order ASC", ARRAY_A);
        foreach ($rows as &$r) {
            $r['content'] = json_decode((string) $r['content_json'], true) ?: [];
            $r['responsive'] = json_decode((string) $r['responsive_json'], true) ?: [];
        }
        return $this->ok($rows);
    }

    public function admin_create_section(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $body = (array) $request->get_json_params();
        $now = current_time('mysql');
        $wpdb->insert("{$wpdb->prefix}ayuntra_homepage_sections", [
            'section_key'     => sanitize_key((string) ($body['section_key'] ?? 'custom_banner')),
            'title'           => sanitize_text_field((string) ($body['title'] ?? 'New Section')),
            'sort_order'      => (int) ($body['sort_order'] ?? 99),
            'status'          => 'draft',
            'is_enabled'      => (int) ($body['is_enabled'] ?? 1),
            'content_json'    => wp_json_encode(Ayuntra_Security::sanitize_recursive((array) ($body['content'] ?? []))),
            'responsive_json' => wp_json_encode(Ayuntra_Security::sanitize_recursive((array) ($body['responsive'] ?? []))),
            'created_at'      => $now,
            'updated_at'      => $now,
        ]);
        $id = (int) $wpdb->insert_id;
        Ayuntra_Security::log_activity('create', 'homepage_section', (string) $id, 'Created homepage section');
        return $this->ok(['id' => $id], [], 201);
    }

    public function admin_update_section(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $id = (int) $request->get_param('id');
        $body = (array) $request->get_json_params();
        $data = ['updated_at' => current_time('mysql'), 'status' => 'draft'];
        if (isset($body['title'])) {
            $data['title'] = sanitize_text_field((string) $body['title']);
        }
        if (isset($body['is_enabled'])) {
            $data['is_enabled'] = (int) (bool) $body['is_enabled'];
        }
        if (isset($body['content'])) {
            $data['content_json'] = wp_json_encode(Ayuntra_Security::sanitize_recursive((array) $body['content']));
        }
        if (isset($body['responsive'])) {
            $data['responsive_json'] = wp_json_encode(Ayuntra_Security::sanitize_recursive((array) $body['responsive']));
        }
        $wpdb->update("{$wpdb->prefix}ayuntra_homepage_sections", $data, ['id' => $id]);
        Ayuntra_Security::log_activity('update', 'homepage_section', (string) $id, "Updated homepage section #{$id}");
        return $this->ok(['id' => $id, 'updated' => true]);
    }

    public function admin_delete_section(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $id = (int) $request->get_param('id');
        $wpdb->update("{$wpdb->prefix}ayuntra_homepage_sections", ['deleted_at' => current_time('mysql')], ['id' => $id]);
        Ayuntra_Security::log_activity('soft_delete', 'homepage_section', (string) $id, "Soft-deleted section #{$id}");
        return $this->ok(['id' => $id, 'deleted' => true]);
    }

    public function admin_reorder_sections(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $body = (array) $request->get_json_params();
        $ordered_ids = array_map('intval', (array) ($body['ordered_ids'] ?? []));
        foreach ($ordered_ids as $index => $sec_id) {
            $wpdb->update("{$wpdb->prefix}ayuntra_homepage_sections", ['sort_order' => $index + 1], ['id' => $sec_id]);
        }
        Ayuntra_Security::log_activity('update', 'homepage_section', 'order', 'Reordered homepage sections');
        return $this->ok(['reordered' => true]);
    }

    public function admin_publish_homepage(): WP_REST_Response {
        global $wpdb;
        $table = "{$wpdb->prefix}ayuntra_homepage_sections";
        $wpdb->query("UPDATE {$table} SET published_snapshot_json = content_json, status = 'published', updated_at = '" . esc_sql(current_time('mysql')) . "' WHERE deleted_at IS NULL");
        Ayuntra_Security::log_activity('publish', 'homepage', 'all', 'Published homepage layout to live storefront');
        return $this->ok(['published' => true, 'published_at' => current_time('c')]);
    }

    public function admin_list_cms(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $type = sanitize_key((string) $request->get_param('type'));
        $include_deleted = (bool) $request->get_param('include_deleted');
        $where = $include_deleted ? '' : 'AND deleted_at IS NULL';
        $rows = $wpdb->get_results($wpdb->prepare("SELECT * FROM {$wpdb->prefix}ayuntra_cms_items WHERE item_type = %s {$where} ORDER BY sort_order ASC, id DESC", $type), ARRAY_A);
        return $this->ok($rows ?: []);
    }

    public function admin_create_cms(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $type = sanitize_key((string) $request->get_param('type'));
        $body = (array) $request->get_json_params();
        $now = current_time('mysql');
        $wpdb->insert("{$wpdb->prefix}ayuntra_cms_items", [
            'item_type'  => $type,
            'slug'       => sanitize_title((string) ($body['slug'] ?? $body['title'] ?? '')),
            'title'      => sanitize_text_field((string) ($body['title'] ?? '')),
            'subtitle'   => sanitize_text_field((string) ($body['subtitle'] ?? '')),
            'body'       => Ayuntra_Security::sanitize_rich_html((string) ($body['body'] ?? $body['url'] ?? '')),
            'media_url'  => esc_url_raw((string) ($body['media_url'] ?? '')),
            'meta_json'  => wp_json_encode(Ayuntra_Security::sanitize_recursive((array) ($body['meta'] ?? []))),
            'sort_order' => (int) ($body['sort_order'] ?? 0),
            'is_active'  => (int) ($body['is_active'] ?? 1),
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        $id = (int) $wpdb->insert_id;
        Ayuntra_Security::log_activity('create', $type, (string) $id, "Created {$type} #{$id}");
        return $this->ok(['id' => $id], [], 201);
    }

    public function admin_update_cms(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $id = (int) $request->get_param('id');
        $type = sanitize_key((string) $request->get_param('type'));
        $body = (array) $request->get_json_params();
        $data = [
            'title'      => sanitize_text_field((string) ($body['title'] ?? '')),
            'subtitle'   => sanitize_text_field((string) ($body['subtitle'] ?? '')),
            'body'       => Ayuntra_Security::sanitize_rich_html((string) ($body['body'] ?? $body['url'] ?? '')),
            'media_url'  => esc_url_raw((string) ($body['media_url'] ?? '')),
            'meta_json'  => wp_json_encode(Ayuntra_Security::sanitize_recursive((array) ($body['meta'] ?? []))),
            'sort_order' => (int) ($body['sort_order'] ?? 0),
            'is_active'  => (int) ($body['is_active'] ?? 1),
            'updated_at' => current_time('mysql'),
        ];
        if (isset($body['slug']) && trim((string) $body['slug']) !== '') {
            $data['slug'] = sanitize_title((string) $body['slug']);
        }
        $wpdb->update("{$wpdb->prefix}ayuntra_cms_items", $data, ['id' => $id, 'item_type' => $type]);
        Ayuntra_Security::log_activity('update', $type, (string) $id, "Updated {$type} #{$id}");
        return $this->ok(['id' => $id, 'updated' => true]);
    }

    public function admin_delete_cms(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $id = (int) $request->get_param('id');
        $type = sanitize_key((string) $request->get_param('type'));
        $wpdb->update("{$wpdb->prefix}ayuntra_cms_items", ['deleted_at' => current_time('mysql')], ['id' => $id, 'item_type' => $type]);
        Ayuntra_Security::log_activity('soft_delete', $type, (string) $id, "Soft-deleted {$type} #{$id}");
        return $this->ok(['id' => $id, 'deleted' => true]);
    }

    public function admin_restore_cms(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $id = (int) $request->get_param('id');
        $type = sanitize_key((string) $request->get_param('type'));
        $wpdb->update("{$wpdb->prefix}ayuntra_cms_items", ['deleted_at' => null], ['id' => $id, 'item_type' => $type]);
        Ayuntra_Security::log_activity('restore', $type, (string) $id, "Restored {$type} #{$id}");
        return $this->ok(['id' => $id, 'restored' => true]);
    }

    public function admin_list_shipping(): WP_REST_Response {
        global $wpdb;
        return $this->ok($wpdb->get_results("SELECT * FROM {$wpdb->prefix}ayuntra_shipping_rules WHERE deleted_at IS NULL ORDER BY id ASC", ARRAY_A) ?: []);
    }

    public function admin_create_shipping(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $body = Ayuntra_Security::sanitize_recursive((array) $request->get_json_params());
        $now = current_time('mysql');
        $wpdb->insert("{$wpdb->prefix}ayuntra_shipping_rules", [
            'name'                    => $body['name'] ?? 'Shipping Rule',
            'country_code'            => 'IN',
            'state_codes'             => $body['state_codes'] ?? '*',
            'min_order_amount'        => (float) ($body['min_order_amount'] ?? 0),
            'max_order_amount'        => isset($body['max_order_amount']) && $body['max_order_amount'] !== '' ? (float) $body['max_order_amount'] : null,
            'flat_rate'               => (float) ($body['flat_rate'] ?? 0),
            'free_shipping_threshold' => isset($body['free_shipping_threshold']) && $body['free_shipping_threshold'] !== '' ? (float) $body['free_shipping_threshold'] : null,
            'cod_available'           => !empty($body['cod_available']) || !array_key_exists('cod_available', $body) ? 1 : 0,
            'cod_fee'                 => (float) ($body['cod_fee'] ?? 0),
            'estimated_days'          => $body['estimated_days'] ?? '2-4 business days',
            'is_active'               => !array_key_exists('is_active', $body) || !empty($body['is_active']) ? 1 : 0,
            'created_at'              => $now,
            'updated_at'              => $now,
        ]);
        $id = (int) $wpdb->insert_id;
        return $this->ok($wpdb->get_row($wpdb->prepare("SELECT * FROM {$wpdb->prefix}ayuntra_shipping_rules WHERE id = %d", $id), ARRAY_A), [], 201);
    }

    public function admin_update_shipping(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $id = (int) $request->get_param('id');
        $table = "{$wpdb->prefix}ayuntra_shipping_rules";
        $existing = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$table} WHERE id = %d AND deleted_at IS NULL", $id), ARRAY_A);
        if (!$existing) {
            return $this->fail('not_found', 'Shipping rule not found.', 404);
        }
        $body = Ayuntra_Security::sanitize_recursive((array) $request->get_json_params());
        $wpdb->update($table, [
            'name'                    => $body['name'] ?? $existing['name'],
            'state_codes'             => $body['state_codes'] ?? $existing['state_codes'],
            'min_order_amount'        => array_key_exists('min_order_amount', $body) ? (float) $body['min_order_amount'] : (float) $existing['min_order_amount'],
            'max_order_amount'        => array_key_exists('max_order_amount', $body) ? ($body['max_order_amount'] !== '' && $body['max_order_amount'] !== null ? (float) $body['max_order_amount'] : null) : $existing['max_order_amount'],
            'flat_rate'               => array_key_exists('flat_rate', $body) ? (float) $body['flat_rate'] : (float) $existing['flat_rate'],
            'free_shipping_threshold' => array_key_exists('free_shipping_threshold', $body) ? ($body['free_shipping_threshold'] !== '' && $body['free_shipping_threshold'] !== null ? (float) $body['free_shipping_threshold'] : null) : $existing['free_shipping_threshold'],
            'cod_available'           => array_key_exists('cod_available', $body) ? (!empty($body['cod_available']) ? 1 : 0) : (int) $existing['cod_available'],
            'cod_fee'                 => array_key_exists('cod_fee', $body) ? (float) $body['cod_fee'] : (float) $existing['cod_fee'],
            'estimated_days'          => $body['estimated_days'] ?? $existing['estimated_days'],
            'is_active'               => array_key_exists('is_active', $body) ? (!empty($body['is_active']) ? 1 : 0) : (int) $existing['is_active'],
            'updated_at'              => current_time('mysql'),
        ], ['id' => $id]);
        Ayuntra_Security::log_activity('update', 'shipping_rule', (string) $id, "Updated shipping rule #{$id}");
        return $this->ok($wpdb->get_row($wpdb->prepare("SELECT * FROM {$table} WHERE id = %d", $id), ARRAY_A));
    }

    public function admin_delete_shipping(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $id = (int) $request->get_param('id');
        $wpdb->update("{$wpdb->prefix}ayuntra_shipping_rules", ['deleted_at' => current_time('mysql')], ['id' => $id]);
        Ayuntra_Security::log_activity('soft_delete', 'shipping_rule', (string) $id, "Deleted shipping rule #{$id}");
        return $this->ok(['id' => $id, 'deleted' => true]);
    }

    public function admin_list_coupons(): WP_REST_Response {
        $posts = get_posts([
            'post_type'      => 'shop_coupon',
            'post_status'    => ['publish', 'draft'],
            'posts_per_page' => 100,
        ]);
        $out = [];
        foreach ($posts as $p) {
            if (!class_exists('WC_Coupon')) {
                continue;
            }
            $c = new WC_Coupon($p->ID);
            $exp = $c->get_date_expires();
            $out[] = [
                'id'             => $c->get_id(),
                'code'           => strtoupper($c->get_code()),
                'discount_type'  => $c->get_discount_type() === 'percent' ? 'percent' : 'fixed',
                'amount'         => (float) $c->get_amount(),
                'minimum_amount' => (float) $c->get_minimum_amount(),
                'max_uses'       => $c->get_usage_limit() ?: null,
                'used_count'     => (int) $c->get_usage_count(),
                'expires_at'     => $exp ? $exp->date('Y-m-d') : null,
                'is_active'      => $p->post_status === 'publish' ? 1 : 0,
                'created_at'     => $p->post_date_gmt,
            ];
        }
        return $this->ok($out);
    }

    public function admin_create_coupon(WP_REST_Request $request): WP_REST_Response {
        if (!class_exists('WC_Coupon')) {
            return $this->fail('woocommerce_missing', 'WooCommerce is not active.', 503);
        }
        $body = (array) $request->get_json_params();
        $code = strtoupper(sanitize_text_field((string) ($body['code'] ?? '')));
        if ($code === '') {
            return $this->fail('validation_error', 'Coupon code is required.', 422);
        }
        $coupon = new WC_Coupon();
        $this->hydrate_and_save_coupon($coupon, $body, $code);
        Ayuntra_Security::log_activity('create', 'coupon', (string) $coupon->get_id(), "Created coupon {$code}");
        return $this->ok(['id' => $coupon->get_id(), 'code' => $code], [], 201);
    }

    public function admin_update_coupon(WP_REST_Request $request): WP_REST_Response {
        if (!class_exists('WC_Coupon')) {
            return $this->fail('woocommerce_missing', 'WooCommerce is not active.', 503);
        }
        $id = (int) $request->get_param('id');
        $coupon = new WC_Coupon($id);
        if ($coupon->get_id() <= 0) {
            return $this->fail('not_found', 'Coupon not found.', 404);
        }
        $body = (array) $request->get_json_params();
        $code = isset($body['code']) ? strtoupper(sanitize_text_field((string) $body['code'])) : $coupon->get_code();
        $this->hydrate_and_save_coupon($coupon, $body, $code);
        Ayuntra_Security::log_activity('update', 'coupon', (string) $id, "Updated coupon #{$id}");
        return $this->ok(['id' => $id, 'updated' => true]);
    }

    public function admin_delete_coupon(WP_REST_Request $request): WP_REST_Response {
        $id = (int) $request->get_param('id');
        wp_trash_post($id);
        Ayuntra_Security::log_activity('soft_delete', 'coupon', (string) $id, "Deleted coupon #{$id}");
        return $this->ok(['id' => $id, 'deleted' => true]);
    }

    private function hydrate_and_save_coupon(WC_Coupon $coupon, array $body, string $code): void {
        $coupon->set_code($code);
        if (isset($body['discount_type'])) {
            $coupon->set_discount_type($body['discount_type'] === 'fixed' ? 'fixed_cart' : 'percent');
        }
        if (isset($body['amount'])) {
            $coupon->set_amount((string) (float) $body['amount']);
        }
        if (isset($body['minimum_amount'])) {
            $coupon->set_minimum_amount((string) (float) $body['minimum_amount']);
        }
        if (array_key_exists('max_uses', $body)) {
            $coupon->set_usage_limit($body['max_uses'] ? (int) $body['max_uses'] : 0);
        }
        if (array_key_exists('expires_at', $body)) {
            $coupon->set_date_expires(!empty($body['expires_at']) ? sanitize_text_field((string) $body['expires_at']) : null);
        }
        $coupon->save();
        if (array_key_exists('is_active', $body)) {
            wp_update_post([
                'ID'          => $coupon->get_id(),
                'post_status' => !empty($body['is_active']) ? 'publish' : 'draft',
            ]);
        }
    }

    public function admin_list_blog(WP_REST_Request $request): WP_REST_Response {
        $posts = get_posts(['post_type' => 'post', 'post_status' => ['publish', 'draft'], 'posts_per_page' => 100]);
        $out = array_map(fn($p) => [
            'id'           => $p->ID,
            'title'        => $p->post_title,
            'slug'         => $p->post_name,
            'category'     => (string) (get_post_meta($p->ID, '_ayuntra_category', true) ?: 'Clinical Science'),
            'excerpt'      => $p->post_excerpt ?: wp_trim_words($p->post_content, 24),
            'content'      => $p->post_content,
            'image_url'    => get_the_post_thumbnail_url($p->ID, 'large') ?: (string) get_post_meta($p->ID, '_ayuntra_blog_image_url', true),
            'author_name'  => (string) (get_post_meta($p->ID, '_ayuntra_author_name', true) ?: 'Ayuntra Clinical Editorial'),
            'read_time'    => (string) (get_post_meta($p->ID, '_ayuntra_read_time', true) ?: '5 min read'),
            'status'       => $p->post_status === 'draft' ? 'draft' : 'publish',
            'published_at' => $p->post_date_gmt,
        ], $posts);
        return $this->ok($out);
    }

    public function admin_create_blog(WP_REST_Request $request): WP_REST_Response {
        $body = (array) $request->get_json_params();
        $title = sanitize_text_field((string) ($body['title'] ?? ''));
        if ($title === '') {
            return $this->fail('validation_error', 'Blog title is required.', 422);
        }
        $status = ($body['status'] ?? 'publish') === 'draft' ? 'draft' : 'publish';
        $id = wp_insert_post([
            'post_title'   => $title,
            'post_name'    => sanitize_title((string) ($body['slug'] ?? $title)),
            'post_content' => Ayuntra_Security::sanitize_rich_html((string) ($body['content'] ?? '')),
            'post_excerpt' => sanitize_textarea_field((string) ($body['excerpt'] ?? '')),
            'post_status'  => $status,
            'post_type'    => 'post',
        ]);
        if (is_wp_error($id)) {
            return $this->fail('blog_create_failed', $id->get_error_message(), 400);
        }
        $this->save_blog_meta((int) $id, $body);
        return $this->ok(['id' => (int) $id, 'title' => $title, 'status' => $status], [], 201);
    }

    public function admin_update_blog(WP_REST_Request $request): WP_REST_Response {
        $id = (int) $request->get_param('id');
        $post = get_post($id);
        if (!$post || $post->post_type !== 'post') {
            return $this->fail('not_found', 'Blog post not found.', 404);
        }
        $body = (array) $request->get_json_params();
        $update = ['ID' => $id];
        if (isset($body['title'])) {
            $update['post_title'] = sanitize_text_field((string) $body['title']);
        }
        if (isset($body['content'])) {
            $update['post_content'] = Ayuntra_Security::sanitize_rich_html((string) $body['content']);
        }
        if (isset($body['excerpt'])) {
            $update['post_excerpt'] = sanitize_textarea_field((string) $body['excerpt']);
        }
        if (isset($body['status'])) {
            $update['post_status'] = $body['status'] === 'draft' ? 'draft' : 'publish';
        }
        wp_update_post($update);
        $this->save_blog_meta($id, $body);
        return $this->ok(['id' => $id, 'updated' => true]);
    }

    private function save_blog_meta(int $post_id, array $body): void {
        if (isset($body['image_url'])) {
            update_post_meta($post_id, '_ayuntra_blog_image_url', esc_url_raw((string) $body['image_url']));
        }
        if (isset($body['category'])) {
            update_post_meta($post_id, '_ayuntra_category', sanitize_text_field((string) $body['category']));
        }
        if (isset($body['author_name'])) {
            update_post_meta($post_id, '_ayuntra_author_name', sanitize_text_field((string) $body['author_name']));
        }
        if (isset($body['read_time'])) {
            update_post_meta($post_id, '_ayuntra_read_time', sanitize_text_field((string) $body['read_time']));
        }
    }

    public function admin_delete_blog(WP_REST_Request $request): WP_REST_Response {
        $id = (int) $request->get_param('id');
        wp_trash_post($id);
        return $this->ok(['id' => $id, 'deleted' => true]);
    }

    public function admin_list_customers(): WP_REST_Response {
        $users = get_users(['role' => 'customer', 'number' => 200]);
        $out = [];
        foreach ($users as $u) {
            $out[] = array_merge($this->serialize_user($u), [
                'order_count' => function_exists('wc_get_customer_order_count') ? (int) wc_get_customer_order_count($u->ID) : 0,
                'total_spent' => function_exists('wc_get_customer_total_spent') ? (float) wc_get_customer_total_spent($u->ID) : 0.0,
            ]);
        }
        return $this->ok($out);
    }

    public function admin_export_entity(WP_REST_Request $request): void {
        $entity = sanitize_key((string) $request->get_param('entity'));
        $rows = [];
        if ($entity === 'customers') {
            foreach (get_users(['role' => 'customer', 'number' => 500]) as $u) {
                $rows[] = [
                    'id'         => $u->ID,
                    'name'       => $u->display_name,
                    'email'      => $u->user_email,
                    'phone'      => (string) get_user_meta($u->ID, 'billing_phone', true),
                    'created_at' => $u->user_registered,
                ];
            }
        } elseif ($entity === 'orders' && function_exists('wc_get_orders')) {
            foreach (wc_get_orders(['limit' => 500]) as $o) {
                $rows[] = [
                    'id'             => $o->get_id(),
                    'order_number'   => $o->get_order_number(),
                    'status'         => $o->get_status(),
                    'payment_method' => $o->get_payment_method(),
                    'payment_status' => $o->is_paid() ? 'paid' : ((string) $o->get_meta('_ayuntra_payment_status') ?: 'pending'),
                    'grand_total'    => (float) $o->get_total(),
                    'email'          => $o->get_billing_email(),
                    'created_at'     => $o->get_date_created()?->date('c'),
                ];
            }
        } elseif ($entity === 'products' && function_exists('wc_get_products')) {
            foreach (wc_get_products(['limit' => 500]) as $p) {
                $rows[] = [
                    'id'             => $p->get_id(),
                    'name'           => $p->get_name(),
                    'sku'            => $p->get_sku(),
                    'regular_price'  => (float) $p->get_regular_price(),
                    'sale_price'     => $p->get_sale_price() !== '' ? (float) $p->get_sale_price() : '',
                    'stock_quantity' => (int) ($p->get_stock_quantity() ?? 0),
                    'status'         => $p->get_status(),
                ];
            }
        }

        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="ayuntra-' . $entity . '.csv"');
        $out = fopen('php://output', 'w');
        if (!empty($rows)) {
            fputcsv($out, array_keys($rows[0]));
            foreach ($rows as $r) {
                fputcsv($out, array_values($r));
            }
        } else {
            fputcsv($out, ['id']);
        }
        fclose($out);
        exit;
    }

    public function admin_list_media(): WP_REST_Response {
        global $wpdb;
        $rows = $wpdb->get_results("SELECT * FROM {$wpdb->prefix}ayuntra_media_assets ORDER BY id DESC", ARRAY_A);
        return $this->ok($rows ?: []);
    }

    public function admin_upload_media(WP_REST_Request $request): WP_REST_Response {
        $files = $request->get_file_params();
        $file  = $files['file'] ?? null;
        $is_temp_base64 = false;

        if (!is_array($file)) {
            $body = (array) $request->get_json_params();
            if (!empty($body['base64_data']) && !empty($body['file_name'])) {
                $raw = base64_decode((string) $body['base64_data'], true);
                if ($raw === false || strlen($raw) === 0) {
                    return $this->fail('invalid_upload', 'Invalid base64 image payload.', 422);
                }
                require_once ABSPATH . 'wp-admin/includes/file.php';
                $tmp_path = wp_tempnam(sanitize_file_name((string) $body['file_name']));
                file_put_contents($tmp_path, $raw);
                $file = [
                    'name'     => sanitize_file_name((string) $body['file_name']),
                    'type'     => sanitize_mime_type((string) ($body['mime_type'] ?? 'image/png')),
                    'tmp_name' => $tmp_path,
                    'error'    => 0,
                    'size'     => strlen($raw),
                ];
                $is_temp_base64 = true;
            }
        }

        if (!is_array($file)) {
            return $this->fail('missing_file', 'No file uploaded.', 422);
        }

        if (!$is_temp_base64) {
            $check = Ayuntra_Security::validate_image_upload($file);
            if (!$check['valid']) {
                return $this->fail('invalid_upload', $check['message'], 422);
            }
        } else {
            $checked = wp_check_filetype_and_ext($file['tmp_name'], $file['name']);
            $allowed_exts = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'svg', 'mp4', 'webm', 'mov'];
            $ext = strtolower((string) ($checked['ext'] ?: pathinfo((string) $file['name'], PATHINFO_EXTENSION)));
            $check = ['mime' => $checked['type'] ?: $file['type']];
            if ((int) $file['size'] > 25 * 1024 * 1024 || !in_array($ext, $allowed_exts, true)) {
                @unlink($file['tmp_name']);
                return $this->fail('invalid_upload', 'Unsupported file format or size exceeds 25 MB.', 422);
            }
        }

        require_once ABSPATH . 'wp-admin/includes/file.php';
        require_once ABSPATH . 'wp-admin/includes/media.php';
        require_once ABSPATH . 'wp-admin/includes/image.php';

        $attach_id = media_handle_sideload($file, 0);
        if (is_wp_error($attach_id)) {
            if ($is_temp_base64 && file_exists($file['tmp_name'])) {
                @unlink($file['tmp_name']);
            }
            return $this->fail('upload_failed', $attach_id->get_error_message(), 500);
        }

        $url = wp_get_attachment_url($attach_id);
        global $wpdb;
        $wpdb->insert("{$wpdb->prefix}ayuntra_media_assets", [
            'wp_attachment_id' => $attach_id,
            'file_name'        => sanitize_file_name((string) $file['name']),
            'url'              => $url,
            'mime_type'        => $check['mime'],
            'file_size'        => (int) $file['size'],
            'uploaded_by'      => get_current_user_id(),
            'created_at'       => current_time('mysql'),
        ]);
        Ayuntra_Security::log_activity('create', 'media', (string) $wpdb->insert_id, "Uploaded media {$file['name']}");
        return $this->ok(['id' => (int) $wpdb->insert_id, 'url' => $url], [], 201);
    }

    public function admin_delete_media(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $id = (int) $request->get_param('id');
        $asset = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$wpdb->prefix}ayuntra_media_assets WHERE id = %d", $id), ARRAY_A);
        if (!$asset) {
            return $this->fail('not_found', 'Media asset not found.', 404);
        }
        $like = '%' . $wpdb->esc_like($asset['url']) . '%';
        $in_sections = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT COUNT(*) FROM {$wpdb->prefix}ayuntra_homepage_sections WHERE deleted_at IS NULL AND content_json LIKE %s",
            $like
        ));
        $in_cms = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT COUNT(*) FROM {$wpdb->prefix}ayuntra_cms_items WHERE deleted_at IS NULL AND media_url LIKE %s",
            $like
        ));
        $in_products = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT COUNT(*) FROM {$wpdb->postmeta} WHERE meta_key = '_ayuntra_image_urls' AND meta_value LIKE %s",
            $like
        ));
        if ($in_sections > 0 || $in_cms > 0 || $in_products > 0) {
            return $this->fail('dependency_conflict', 'Media asset is currently referenced by active storefront content.', 409);
        }
        if ($asset['wp_attachment_id']) {
            wp_delete_attachment((int) $asset['wp_attachment_id'], true);
        }
        $wpdb->delete("{$wpdb->prefix}ayuntra_media_assets", ['id' => $id]);
        Ayuntra_Security::log_activity('hard_delete', 'media', (string) $id, "Deleted media #{$id}");
        return $this->ok(['id' => $id, 'deleted' => true]);
    }

    public function admin_get_settings(): WP_REST_Response {
        $settings = $this->with_footer_defaults((array) get_option('ayuntra_store_settings', []));
        $secrets  = (array) get_option('ayuntra_razorpay_secrets', []);
        $settings['razorpay_key_secret_configured'] = !empty($secrets['key_secret']);
        $settings['razorpay_webhook_secret_configured'] = !empty($secrets['webhook_secret']);
        return $this->ok($settings);
    }

    public function admin_update_settings(WP_REST_Request $request): WP_REST_Response {
        $body = (array) $request->get_json_params();
        $settings = $this->with_footer_defaults((array) get_option('ayuntra_store_settings', []));
        $secrets  = (array) get_option('ayuntra_razorpay_secrets', []);

        foreach ([
            'brand_name',
            'tagline',
            'logo_url',
            'footer_logo_url',
            'favicon_url',
            'brand_icon',
            'announcement_text',
            'support_email',
            'support_phone',
            'footer_promise_title',
            'footer_description',
            'footer_closing_line',
            'footer_quick_links_heading',
            'footer_policies_heading',
            'copyright_text',
            'razorpay_key_id',
            'seo_default_title',
            'seo_default_description',
        ] as $key) {
            if (isset($body[$key])) {
                $settings[$key] = sanitize_text_field((string) $body[$key]);
            }
        }
        if (isset($body['office_address'])) {
            $settings['office_address'] = sanitize_textarea_field((string) $body['office_address']);
        }
        if (isset($body['footer_quick_links']) && is_array($body['footer_quick_links'])) {
            $clean_links = [];
            foreach ($body['footer_quick_links'] as $idx => $link) {
                $lbl = sanitize_text_field((string) ($link['label'] ?? ''));
                if ($lbl === '') continue;
                $clean_links[] = [
                    'id'        => sanitize_text_field((string) ($link['id'] ?? ('ql-' . $idx))),
                    'label'     => $lbl,
                    'url'       => sanitize_text_field((string) ($link['url'] ?? '/')),
                    'is_active' => !isset($link['is_active']) || (bool) $link['is_active'],
                ];
            }
            $settings['footer_quick_links'] = $clean_links;
        }
        if (isset($body['social_links']) && is_array($body['social_links'])) {
            $allowed_platforms = ['youtube', 'facebook', 'instagram', 'threads', 'whatsapp', 'twitter', 'linkedin'];
            $clean_social = [];
            foreach ($body['social_links'] as $idx => $soc) {
                $url = esc_url_raw((string) ($soc['url'] ?? ''));
                if ($url === '') continue;
                $plat = strtolower(sanitize_key((string) ($soc['platform'] ?? 'instagram')));
                $clean_social[] = [
                    'id'        => sanitize_text_field((string) ($soc['id'] ?? ('soc-' . $idx))),
                    'platform'  => in_array($plat, $allowed_platforms, true) ? $plat : 'instagram',
                    'label'     => sanitize_text_field((string) ($soc['label'] ?? ucfirst($plat))),
                    'url'       => $url,
                    'is_active' => !isset($soc['is_active']) || (bool) $soc['is_active'],
                ];
            }
            $settings['social_links'] = $clean_social;
        }
        if (isset($body['cod_enabled'])) {
            $settings['cod_enabled'] = (bool) $body['cod_enabled'];
        }
        if (isset($body['razorpay_enabled'])) {
            $settings['razorpay_enabled'] = (bool) $body['razorpay_enabled'];
        }
        if (isset($body['gst_default_percent'])) {
            $settings['gst_default_percent'] = (float) $body['gst_default_percent'];
        }
        if (!empty($body['razorpay_key_secret'])) {
            $secrets['key_secret'] = sanitize_text_field((string) $body['razorpay_key_secret']);
        }
        if (!empty($body['razorpay_webhook_secret'])) {
            $secrets['webhook_secret'] = sanitize_text_field((string) $body['razorpay_webhook_secret']);
        }

        update_option('ayuntra_store_settings', $settings);
        update_option('ayuntra_razorpay_secrets', $secrets);
        Ayuntra_Security::log_activity('update', 'settings', 'store', 'Updated website & payment settings');
        return $this->admin_get_settings();
    }

    public function admin_list_capabilities(): WP_REST_Response {
        return $this->ok(Ayuntra_Roles::get_capability_catalog());
    }

    public function admin_list_roles(): WP_REST_Response {
        Ayuntra_Roles::ensure_system_roles();
        return $this->ok(Ayuntra_Roles::list_roles_with_counts());
    }

    public function admin_create_role(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $body = (array) $request->get_json_params();
        $name = sanitize_text_field((string) ($body['name'] ?? ''));
        if (mb_strlen($name) < 2) {
            return $this->fail('validation_error', 'Role name must be at least 2 characters.', 422);
        }
        $raw_slug = strtolower((string) ($body['slug'] ?? $name));
        $slug = trim((string) preg_replace('/[^a-z0-9]+/', '_', $raw_slug), '_');
        if ($slug === '' || strlen($slug) < 2) {
            return $this->fail('validation_error', 'Invalid role key.', 422);
        }
        if (Ayuntra_Roles::get_role_record($slug) !== null) {
            return $this->fail('role_exists', "Role '{$slug}' already exists.", 409);
        }
        $requested_caps = is_array($body['capabilities'] ?? null) ? $body['capabilities'] : [];
        $caps = array_values(array_unique(array_filter(
            array_map('strval', $requested_caps),
            fn(string $c) => in_array($c, Ayuntra_Roles::ALL_CAPS, true)
        )));
        if (!empty($caps) && !in_array('ayuntra_access_admin', $caps, true)) {
            array_unshift($caps, 'ayuntra_access_admin');
        }
        $desc = sanitize_text_field((string) ($body['description'] ?? ''));
        $now = current_time('mysql');
        $wpdb->insert(Ayuntra_Roles::table_name(), [
            'slug'              => $slug,
            'name'              => $name,
            'description'       => $desc,
            'capabilities_json' => wp_json_encode($caps),
            'is_system'         => 0,
            'created_at'        => $now,
            'updated_at'        => $now,
        ]);
        Ayuntra_Roles::sync_wp_roles_from_db();
        Ayuntra_Security::log_activity('create', 'role', $slug, "Created custom role {$name} ({$slug})");
        return $this->ok([
            'slug'         => $slug,
            'name'         => $name,
            'description'  => $desc,
            'capabilities' => $caps,
            'is_system'    => false,
            'user_count'   => 0,
            'created_at'   => $now,
            'updated_at'   => $now,
        ], [], 201);
    }

    public function admin_update_role(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $slug = sanitize_key((string) $request->get_param('slug'));
        $existing = Ayuntra_Roles::get_role_record($slug);
        if ($existing === null) {
            return $this->fail('role_not_found', 'Role not found.', 404);
        }
        $body = (array) $request->get_json_params();
        $next_name = isset($body['name']) ? sanitize_text_field((string) $body['name']) : $existing['name'];
        if (mb_strlen($next_name) < 2) {
            return $this->fail('validation_error', 'Role name must be at least 2 characters.', 422);
        }
        $next_desc = array_key_exists('description', $body) ? sanitize_text_field((string) $body['description']) : $existing['description'];
        $next_caps = $existing['capabilities'];

        if (isset($body['capabilities']) && is_array($body['capabilities'])) {
            if ($slug === 'ayuntra_super_admin') {
                return $this->fail('protected_role', 'Super Admin retains all platform permissions.', 400);
            }
            $next_caps = array_values(array_unique(array_filter(
                array_map('strval', $body['capabilities']),
                fn(string $c) => in_array($c, Ayuntra_Roles::ALL_CAPS, true)
            )));
            if ($slug !== 'customer' && !empty($next_caps) && !in_array('ayuntra_access_admin', $next_caps, true)) {
                array_unshift($next_caps, 'ayuntra_access_admin');
            }
            if ($slug === 'customer') {
                $next_caps = [];
            }
        }
        $now = current_time('mysql');
        $wpdb->update(Ayuntra_Roles::table_name(), [
            'name'              => $next_name,
            'description'       => $next_desc,
            'capabilities_json' => wp_json_encode($next_caps),
            'updated_at'        => $now,
        ], ['slug' => $slug]);
        Ayuntra_Roles::sync_wp_roles_from_db();
        Ayuntra_Security::log_activity('update', 'role', $slug, "Updated role {$next_name} ({$slug})");

        $all = Ayuntra_Roles::list_roles_with_counts();
        foreach ($all as $r) {
            if ($r['slug'] === $slug) {
                return $this->ok($r);
            }
        }
        return $this->ok(Ayuntra_Roles::get_role_record($slug));
    }

    public function admin_delete_role(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $slug = sanitize_key((string) $request->get_param('slug'));
        $existing = Ayuntra_Roles::get_role_record($slug);
        if ($existing === null) {
            return $this->fail('role_not_found', 'Role not found.', 404);
        }
        if ($existing['is_system']) {
            return $this->fail('protected_role', 'System roles (Super Admin, Customer) cannot be deleted.', 400);
        }
        $counts = count_users();
        $assigned = (int) ($counts['avail_roles'][$slug] ?? 0);
        if ($assigned > 0) {
            return $this->fail('role_in_use', "Cannot delete role '{$existing['name']}' because {$assigned} user(s) are assigned to it. Reassign them first.", 409);
        }
        remove_role($slug);
        $wpdb->delete(Ayuntra_Roles::table_name(), ['slug' => $slug]);
        Ayuntra_Security::log_activity('delete', 'role', $slug, "Deleted custom role {$existing['name']} ({$slug})");
        return $this->ok(['slug' => $slug, 'deleted' => true]);
    }

    public function admin_list_users(): WP_REST_Response {
        $users = get_users(['number' => 200, 'orderby' => 'ID', 'order' => 'DESC']);
        return $this->ok(array_map([$this, 'serialize_user'], $users));
    }

    public function admin_create_user(WP_REST_Request $request): WP_REST_Response {
        $body  = (array) $request->get_json_params();
        $name  = sanitize_text_field((string) ($body['name'] ?? ''));
        $email = sanitize_email((string) ($body['email'] ?? ''));
        $phone = sanitize_text_field((string) ($body['phone'] ?? ''));
        $role  = sanitize_key((string) ($body['role'] ?? 'customer'));
        $pass  = (string) ($body['password'] ?? '');

        if (mb_strlen($name) < 2) {
            return $this->fail('validation_error', 'Full name is required.', 422);
        }
        if (!is_email($email)) {
            return $this->fail('validation_error', 'Valid email address is required.', 422);
        }
        if (strlen($pass) < 8) {
            return $this->fail('validation_error', 'Password must be at least 8 characters.', 422);
        }
        if (Ayuntra_Roles::get_role_record($role) === null) {
            return $this->fail('invalid_role', 'Selected role does not exist. Create the role first.', 422);
        }
        if (email_exists($email)) {
            return $this->fail('email_exists', 'Email already exists.', 409);
        }

        Ayuntra_Roles::sync_wp_roles_from_db();
        $uid = wp_create_user($email, $pass, $email);
        if (is_wp_error($uid)) {
            return $this->fail('user_create_failed', $uid->get_error_message(), 400);
        }
        wp_update_user(['ID' => $uid, 'display_name' => $name, 'role' => $role]);
        if ($phone !== '') {
            update_user_meta($uid, 'billing_phone', $phone);
        }
        Ayuntra_Security::log_activity('create', 'admin_user', (string) $uid, "Created user {$email} with role {$role}");
        return $this->ok($this->serialize_user(get_userdata($uid)), [], 201);
    }

    public function admin_update_user(WP_REST_Request $request): WP_REST_Response {
        $target_id = (int) $request->get_param('id');
        $user = get_userdata($target_id);
        if (!$user) {
            return $this->fail('user_not_found', 'User not found.', 404);
        }
        $body = (array) $request->get_json_params();
        $next_name = isset($body['name']) ? sanitize_text_field((string) $body['name']) : $user->display_name;
        $next_phone = array_key_exists('phone', $body) ? sanitize_text_field((string) $body['phone']) : (string) get_user_meta($target_id, 'billing_phone', true);
        $current_role = Ayuntra_Roles::get_primary_role_slug($user);
        $next_role = isset($body['role']) ? sanitize_key((string) $body['role']) : $current_role;

        if (mb_strlen($next_name) < 2) {
            return $this->fail('validation_error', 'Full name must be at least 2 characters.', 422);
        }
        if (Ayuntra_Roles::get_role_record($next_role) === null) {
            return $this->fail('invalid_role', 'Selected role does not exist.', 422);
        }
        if ($current_role === 'ayuntra_super_admin' && $next_role !== 'ayuntra_super_admin' && Ayuntra_Roles::count_super_admins() <= 1) {
            return $this->fail('last_super_admin', 'Cannot demote the last remaining Super Admin.', 409);
        }

        Ayuntra_Roles::sync_wp_roles_from_db();
        $update = ['ID' => $target_id, 'display_name' => $next_name];
        if (!empty($body['password'])) {
            $pw = (string) $body['password'];
            if (strlen($pw) < 8) {
                return $this->fail('validation_error', 'New password must be at least 8 characters.', 422);
            }
            $update['user_pass'] = $pw;
        }
        wp_update_user($update);
        $user_obj = new WP_User($target_id);
        $user_obj->set_role($next_role === 'ayuntra_super_admin' && in_array('administrator', $user->roles, true) ? 'administrator' : $next_role);
        update_user_meta($target_id, 'billing_phone', $next_phone);

        Ayuntra_Security::log_activity('update', 'admin_user', (string) $target_id, "Updated user {$user->user_email} (role: {$next_role})");
        return $this->ok($this->serialize_user(get_userdata($target_id)));
    }

    public function admin_delete_user(WP_REST_Request $request): WP_REST_Response {
        $target_id = (int) $request->get_param('id');
        if ($target_id === get_current_user_id()) {
            return $this->fail('cannot_delete_self', 'You cannot delete your own currently logged-in account.', 400);
        }
        $user = get_userdata($target_id);
        if (!$user) {
            return $this->fail('user_not_found', 'User not found.', 404);
        }
        $role = Ayuntra_Roles::get_primary_role_slug($user);
        if ($role === 'ayuntra_super_admin' && Ayuntra_Roles::count_super_admins() <= 1) {
            return $this->fail('last_super_admin', 'Cannot delete the last remaining Super Admin.', 409);
        }
        require_once ABSPATH . 'wp-admin/includes/user.php';
        global $wpdb;
        $wpdb->delete("{$wpdb->prefix}ayuntra_wishlist", ['user_id' => $target_id]);
        $email = $user->user_email;
        wp_delete_user($target_id, get_current_user_id());
        Ayuntra_Security::log_activity('delete', 'admin_user', (string) $target_id, "Deleted user {$email}");
        return $this->ok(['id' => $target_id, 'deleted' => true]);
    }

    public function admin_import_seed(WP_REST_Request $request): WP_REST_Response {
        $body = (array) $request->get_json_params();
        $force = !empty($body['force']);
        $res = Ayuntra_Importer::import_bundled_seed($force);
        return $this->ok($res);
    }

    public function admin_activity_logs(WP_REST_Request $request): WP_REST_Response {
        global $wpdb;
        $pg = $this->get_pagination_params($request);
        $offset = ($pg['page'] - 1) * $pg['per_page'];
        $rows = $wpdb->get_results($wpdb->prepare(
            "SELECT * FROM {$wpdb->prefix}ayuntra_activity_logs ORDER BY id DESC LIMIT %d OFFSET %d",
            $pg['per_page'],
            $offset
        ), ARRAY_A);
        return $this->ok($rows ?: []);
    }

    private function serialize_user(WP_User $user): array {
        $role_slug = Ayuntra_Roles::get_primary_role_slug($user);
        return [
            'id'           => $user->ID,
            'name'         => $user->display_name,
            'email'        => $user->user_email,
            'phone'        => (string) get_user_meta($user->ID, 'billing_phone', true),
            'created_at'   => $user->user_registered,
            'address'      => [
                'address_1' => (string) get_user_meta($user->ID, 'billing_address_1', true),
                'city'      => (string) get_user_meta($user->ID, 'billing_city', true),
                'state'     => (string) get_user_meta($user->ID, 'billing_state', true),
                'postcode'  => (string) get_user_meta($user->ID, 'billing_postcode', true),
            ],
            'role'         => $role_slug,
            'role_name'    => Ayuntra_Roles::get_role_display_name($role_slug),
            'capabilities' => Ayuntra_Roles::get_user_ayuntra_caps($user->ID),
        ];
    }
}
