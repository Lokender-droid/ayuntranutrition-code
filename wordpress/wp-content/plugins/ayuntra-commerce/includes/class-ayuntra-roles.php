<?php
/**
 * Role-Based Access Control (RBAC) for Ayuntra Commerce.
 * Defines 7 distinct roles with backend-enforced capabilities.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

final class Ayuntra_Roles {
    public const ALL_CAPS = [
        'ayuntra_access_admin',
        'ayuntra_manage_products',
        'ayuntra_manage_categories',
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

    public static function get_role_matrix(): array {
        return [
            'ayuntra_super_admin' => [
                'label' => 'Super Admin',
                'caps'  => self::ALL_CAPS,
            ],
            'ayuntra_store_manager' => [
                'label' => 'Store Manager',
                'caps'  => [
                    'ayuntra_access_admin',
                    'ayuntra_manage_products',
                    'ayuntra_manage_categories',
                    'ayuntra_manage_orders',
                    'ayuntra_process_refunds',
                    'ayuntra_manage_cms',
                    'ayuntra_publish_homepage',
                    'ayuntra_manage_marketing',
                    'ayuntra_manage_shipping',
                    'ayuntra_manage_media',
                    'ayuntra_manage_settings',
                    'ayuntra_view_customers',
                    'ayuntra_view_logs',
                    'ayuntra_export_data',
                ],
            ],
            'ayuntra_product_manager' => [
                'label' => 'Product Manager',
                'caps'  => [
                    'ayuntra_access_admin',
                    'ayuntra_manage_products',
                    'ayuntra_manage_categories',
                    'ayuntra_manage_media',
                    'ayuntra_export_data',
                ],
            ],
            'ayuntra_order_manager' => [
                'label' => 'Order Manager',
                'caps'  => [
                    'ayuntra_access_admin',
                    'ayuntra_manage_orders',
                    'ayuntra_process_refunds',
                    'ayuntra_manage_shipping',
                    'ayuntra_view_customers',
                    'ayuntra_export_data',
                ],
            ],
            'ayuntra_content_manager' => [
                'label' => 'Content Manager',
                'caps'  => [
                    'ayuntra_access_admin',
                    'ayuntra_manage_cms',
                    'ayuntra_publish_homepage',
                    'ayuntra_manage_media',
                ],
            ],
            'ayuntra_marketing_manager' => [
                'label' => 'Marketing Manager',
                'caps'  => [
                    'ayuntra_access_admin',
                    'ayuntra_manage_marketing',
                    'ayuntra_manage_cms',
                    'ayuntra_manage_media',
                    'ayuntra_view_customers',
                ],
            ],
            'ayuntra_customer_support' => [
                'label' => 'Customer Support',
                'caps'  => [
                    'ayuntra_access_admin',
                    'ayuntra_manage_orders',
                    'ayuntra_view_customers',
                ],
            ],
        ];
    }

    public static function register_roles(): void {
        foreach (self::get_role_matrix() as $role_slug => $definition) {
            $caps = ['read' => true];
            foreach ($definition['caps'] as $cap) {
                $caps[$cap] = true;
            }
            remove_role($role_slug);
            add_role($role_slug, $definition['label'], $caps);
        }

        // Grant all Ayuntra caps to core WordPress Administrator
        $admin_role = get_role('administrator');
        if ($admin_role) {
            foreach (self::ALL_CAPS as $cap) {
                $admin_role->add_cap($cap);
            }
        }
    }

    public static function get_user_ayuntra_caps(int $user_id): array {
        $user = get_userdata($user_id);
        if (!$user) {
            return [];
        }
        $granted = [];
        foreach (self::ALL_CAPS as $cap) {
            if ($user->has_cap($cap) || $user->has_cap('manage_options')) {
                $granted[] = $cap;
            }
        }
        return $granted;
    }

    public static function get_primary_role_slug(WP_User $user): string {
        if (in_array('administrator', $user->roles, true)) {
            return 'ayuntra_super_admin';
        }
        foreach (array_keys(self::get_role_matrix()) as $role_slug) {
            if (in_array($role_slug, $user->roles, true)) {
                return $role_slug;
            }
        }
        return $user->roles[0] ?? 'customer';
    }
}
