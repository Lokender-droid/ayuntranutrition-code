<?php
/**
 * Uninstall cleanup for Ayuntra Commerce.
 * Only drops custom tables when explicitly opted in via option `ayuntra_delete_data_on_uninstall`.
 */

declare(strict_types=1);

if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

if (get_option('ayuntra_delete_data_on_uninstall', false)) {
    global $wpdb;
    $tables = [
        "{$wpdb->prefix}ayuntra_homepage_sections",
        "{$wpdb->prefix}ayuntra_cms_items",
        "{$wpdb->prefix}ayuntra_shipping_rules",
        "{$wpdb->prefix}ayuntra_carts",
        "{$wpdb->prefix}ayuntra_wishlist",
        "{$wpdb->prefix}ayuntra_order_status_history",
        "{$wpdb->prefix}ayuntra_activity_logs",
        "{$wpdb->prefix}ayuntra_media_assets",
        "{$wpdb->prefix}ayuntra_stock_alerts",
        "{$wpdb->prefix}ayuntra_roles",
    ];
    foreach ($tables as $table) {
        $wpdb->query("DROP TABLE IF EXISTS {$table}");
    }
    delete_option('ayuntra_store_settings');
    delete_option('ayuntra_razorpay_secrets');
}
