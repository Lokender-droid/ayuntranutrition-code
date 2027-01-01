<?php
/**
 * Dynamic Role-Based Access Control (RBAC) for Ayuntra Commerce (WordPress + MySQL).
 * Only two protected system roles exist by default: Super Admin and Customer.
 * All custom staff roles & permissions are dynamically created/edited/deleted from /admin/users.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

final class Ayuntra_Roles {
    public const CAPABILITY_CATALOG = [
        ['key' => 'ayuntra_access_admin',     'label' => 'Access Admin Panel',         'group' => 'Core'],
        ['key' => 'ayuntra_manage_products',  'label' => 'Manage Products & Reviews',  'group' => 'Catalog'],
        ['key' => 'ayuntra_manage_orders',    'label' => 'View & Manage Orders',       'group' => 'Orders'],
        ['key' => 'ayuntra_process_refunds',  'label' => 'Process Refunds',            'group' => 'Orders'],
        ['key' => 'ayuntra_manage_shipping',  'label' => 'Manage Shipping Rules',      'group' => 'Orders'],
        ['key' => 'ayuntra_manage_cms',       'label' => 'Manage CMS, Blogs & FAQs',   'group' => 'Content'],
        ['key' => 'ayuntra_publish_homepage', 'label' => 'Publish Homepage Builder',   'group' => 'Content'],
        ['key' => 'ayuntra_manage_media',     'label' => 'Manage Media Library',       'group' => 'Content'],
        ['key' => 'ayuntra_manage_marketing', 'label' => 'Manage Coupons & Offers',    'group' => 'Marketing'],
        ['key' => 'ayuntra_view_customers',   'label' => 'View Customer List',         'group' => 'Customers'],
        ['key' => 'ayuntra_manage_settings',  'label' => 'Manage Store Settings',      'group' => 'System'],
        ['key' => 'ayuntra_manage_users',     'label' => 'Manage Users & Roles',       'group' => 'System'],
        ['key' => 'ayuntra_view_logs',        'label' => 'View Activity Logs',         'group' => 'System'],
        ['key' => 'ayuntra_export_data',      'label' => 'Export CSV Reports',         'group' => 'System'],
    ];

    public const ALL_CAPS = [
        'ayuntra_access_admin',
        'ayuntra_manage_products',
        'ayuntra_manage_orders',
        'ayuntra_process_refunds',
        'ayuntra_manage_cms',
        'ayuntra_publish_homepage',
        'ayuntra_manage_marketing',
        'ayuntra_manage_shipping',
        'ayuntra_manage_media',
        'ayuntra_manage_settings',
        'ayuntra_manage_users',
        'ayuntra_view_customers',
        'ayuntra_view_logs',
        'ayuntra_export_data',
    ];

    public const REMOVED_LEGACY_ROLES = [
        'ayuntra_store_manager',
        'ayuntra_product_manager',
        'ayuntra_order_manager',
        'ayuntra_content_manager',
        'ayuntra_marketing_manager',
        'ayuntra_customer_support',
    ];

    public static function table_name(): string {
        global $wpdb;
        return "{$wpdb->prefix}ayuntra_roles";
    }

    public static function get_capability_catalog(): array {
        return self::CAPABILITY_CATALOG;
    }

    public static function ensure_system_roles(): void {
        global $wpdb;
        $table = self::table_name();
        $now = current_time('mysql');

        // Remove legacy prebuilt demo roles so only Super Admin + Customer + custom roles exist
        foreach (self::REMOVED_LEGACY_ROLES as $legacy_slug) {
            remove_role($legacy_slug);
            $wpdb->delete($table, ['slug' => $legacy_slug, 'is_system' => 0]);
        }

        // Upsert protected system roles in wp_ayuntra_roles
        $existing_super = $wpdb->get_var($wpdb->prepare("SELECT slug FROM {$table} WHERE slug = %s", 'ayuntra_super_admin'));
        if (!$existing_super) {
            $wpdb->insert($table, [
                'slug'              => 'ayuntra_super_admin',
                'name'              => 'Super Admin',
                'description'       => 'Full platform ownership and RBAC role management.',
                'capabilities_json' => wp_json_encode(self::ALL_CAPS),
                'is_system'         => 1,
                'created_at'        => $now,
                'updated_at'        => $now,
            ]);
        }

        $existing_cust = $wpdb->get_var($wpdb->prepare("SELECT slug FROM {$table} WHERE slug = %s", 'customer'));
        if (!$existing_cust) {
            $wpdb->insert($table, [
                'slug'              => 'customer',
                'name'              => 'Customer',
                'description'       => 'Standard storefront customer account.',
                'capabilities_json' => '[]',
                'is_system'         => 1,
                'created_at'        => $now,
                'updated_at'        => $now,
            ]);
        }

        self::sync_wp_roles_from_db();
    }

    public static function register_roles(): void {
        self::ensure_system_roles();
    }

    public static function sync_wp_roles_from_db(): void {
        global $wpdb;
        $table = self::table_name();
        $rows = $wpdb->get_results("SELECT * FROM {$table}", ARRAY_A) ?: [];

        foreach ($rows as $row) {
            $slug = (string) $row['slug'];
            if ($slug === 'customer') {
                continue;
            }
            $caps_list = json_decode((string) ($row['capabilities_json'] ?? '[]'), true) ?: [];
            $wp_caps = ['read' => true];
            foreach ($caps_list as $cap) {
                if (in_array($cap, self::ALL_CAPS, true)) {
                    $wp_caps[$cap] = true;
                }
            }
            if ($slug === 'ayuntra_super_admin') {
                $wp_caps['manage_options'] = true;
            }
            remove_role($slug);
            add_role($slug, (string) $row['name'], $wp_caps);
        }

        // Core WordPress Administrator always keeps full Ayuntra capabilities
        $admin_role = get_role('administrator');
        if ($admin_role) {
            foreach (self::ALL_CAPS as $cap) {
                $admin_role->add_cap($cap);
            }
            $admin_role->remove_cap('ayuntra_manage_categories');
        }
    }

    public static function get_role_record(string $slug): ?array {
        global $wpdb;
        $table = self::table_name();
        $row = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$table} WHERE slug = %s LIMIT 1", $slug), ARRAY_A);
        if (!$row) {
            return null;
        }
        $caps = json_decode((string) ($row['capabilities_json'] ?? '[]'), true);
        return [
            'slug'         => (string) $row['slug'],
            'name'         => (string) $row['name'],
            'description'  => (string) ($row['description'] ?? ''),
            'capabilities' => is_array($caps) ? array_values($caps) : [],
            'is_system'    => (bool) $row['is_system'],
            'created_at'   => (string) ($row['created_at'] ?? ''),
            'updated_at'   => (string) ($row['updated_at'] ?? ''),
        ];
    }

    public static function list_roles_with_counts(): array {
        global $wpdb;
        $table = self::table_name();
        $rows = $wpdb->get_results("SELECT * FROM {$table} ORDER BY is_system DESC, name ASC", ARRAY_A) ?: [];
        $user_counts = count_users();
        $avail = (array) ($user_counts['avail_roles'] ?? []);

        $out = [];
        foreach ($rows as $row) {
            $slug = (string) $row['slug'];
            $count = (int) ($avail[$slug] ?? 0);
            if ($slug === 'ayuntra_super_admin') {
                $count += (int) ($avail['administrator'] ?? 0);
            }
            $caps = json_decode((string) ($row['capabilities_json'] ?? '[]'), true);
            $out[] = [
                'slug'         => $slug,
                'name'         => (string) $row['name'],
                'description'  => (string) ($row['description'] ?? ''),
                'capabilities' => is_array($caps) ? array_values($caps) : [],
                'is_system'    => (bool) $row['is_system'],
                'user_count'   => $count,
                'created_at'   => (string) ($row['created_at'] ?? ''),
                'updated_at'   => (string) ($row['updated_at'] ?? ''),
            ];
        }
        return $out;
    }

    public static function get_user_ayuntra_caps(int $user_id): array {
        $user = get_userdata($user_id);
        if (!$user) {
            return [];
        }
        if ($user->has_cap('manage_options') || in_array('ayuntra_super_admin', $user->roles, true)) {
            return self::ALL_CAPS;
        }
        $primary = self::get_primary_role_slug($user);
        $record = self::get_role_record($primary);
        if ($record !== null) {
            return $record['capabilities'];
        }
        $granted = [];
        foreach (self::ALL_CAPS as $cap) {
            if ($user->has_cap($cap)) {
                $granted[] = $cap;
            }
        }
        return $granted;
    }

    public static function get_primary_role_slug(WP_User $user): string {
        if (in_array('administrator', $user->roles, true) || in_array('ayuntra_super_admin', $user->roles, true)) {
            return 'ayuntra_super_admin';
        }
        return $user->roles[0] ?? 'customer';
    }

    public static function get_role_display_name(string $slug): string {
        $record = self::get_role_record($slug);
        return $record ? $record['name'] : $slug;
    }

    public static function count_super_admins(): int {
        $counts = count_users();
        $avail = (array) ($counts['avail_roles'] ?? []);
        return (int) ($avail['administrator'] ?? 0) + (int) ($avail['ayuntra_super_admin'] ?? 0);
    }
}
