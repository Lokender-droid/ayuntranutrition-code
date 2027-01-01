<?php
/**
 * Plugin Name: Ayuntra Commerce
 * Plugin URI: https://ayuntranutrition.com
 * Description: Production-ready headless-hybrid e-commerce engine, Visual Homepage Builder, RBAC Admin CMS, Razorpay + COD checkout, and SEO layer for Ayuntra Nutrition on WordPress + WooCommerce.
 * Version: 1.0.0
 * Requires at least: 6.5
 * Requires PHP: 8.2
 * WC requires at least: 8.5
 * WC tested up to: 9.6
 * Author: Ayuntra Engineering
 * License: GPL-2.0-or-later
 * Text Domain: ayuntra-commerce
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

define('AYUNTRA_COMMERCE_VERSION', '1.0.0');
define('AYUNTRA_COMMERCE_FILE', __FILE__);
define('AYUNTRA_COMMERCE_PATH', plugin_dir_path(__FILE__));
define('AYUNTRA_COMMERCE_URL', plugin_dir_url(__FILE__));

require_once AYUNTRA_COMMERCE_PATH . 'includes/class-ayuntra-roles.php';
require_once AYUNTRA_COMMERCE_PATH . 'includes/class-ayuntra-security.php';
require_once AYUNTRA_COMMERCE_PATH . 'includes/class-ayuntra-importer.php';
require_once AYUNTRA_COMMERCE_PATH . 'includes/class-ayuntra-activator.php';
require_once AYUNTRA_COMMERCE_PATH . 'includes/class-ayuntra-rest-controller.php';
require_once AYUNTRA_COMMERCE_PATH . 'includes/class-ayuntra-catalog-api.php';
require_once AYUNTRA_COMMERCE_PATH . 'includes/class-ayuntra-cart-checkout-api.php';
require_once AYUNTRA_COMMERCE_PATH . 'includes/class-ayuntra-cms-api.php';
require_once AYUNTRA_COMMERCE_PATH . 'includes/class-ayuntra-seo.php';

final class Ayuntra_Commerce {
    private static ?self $instance = null;

    public static function instance(): self {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    private function __construct() {
        register_activation_hook(AYUNTRA_COMMERCE_FILE, [Ayuntra_Activator::class, 'activate']);
        register_deactivation_hook(AYUNTRA_COMMERCE_FILE, [$this, 'deactivate']);

        add_action('init', [$this, 'register_spa_rewrites']);
        add_filter('query_vars', [$this, 'register_query_vars']);
        add_action('rest_api_init', [$this, 'register_rest_routes']);
        add_filter('template_include', [$this, 'intercept_spa_template'], 99);
        add_filter('robots_txt', [Ayuntra_SEO::class, 'filter_robots_txt'], 10, 2);

        // Declare WooCommerce HPOS compatibility
        add_action('before_woocommerce_init', static function (): void {
            if (class_exists(\Automattic\WooCommerce\Utilities\FeaturesUtil::class)) {
                \Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility('custom_order_tables', AYUNTRA_COMMERCE_FILE, true);
            }
        });
    }

    public function deactivate(): void {
        flush_rewrite_rules();
    }

    public function register_query_vars(array $vars): array {
        $vars[] = 'ayuntra_spa';
        $vars[] = 'ayuntra_sitemap';
        return $vars;
    }

    public function register_spa_rewrites(): void {
        add_rewrite_rule('^ayuntra-sitemap\.xml$', 'index.php?ayuntra_sitemap=1', 'top');

        $spa_prefixes = [
            '^shop/?$',
            '^product/([^/]+)/?$',
            '^category/([^/]+)/?$',
            '^search/?$',
            '^cart/?$',
            '^checkout/?$',
            '^order-confirmation/?$',
            '^login/?$',
            '^register/?$',
            '^account(/.*)?$',
            '^wishlist/?$',
            '^track-order/?$',
            '^about/?$',
            '^contact/?$',
            '^faqs/?$',
            '^blog(/.*)?$',
            '^privacy-policy/?$',
            '^terms/?$',
            '^shipping-policy/?$',
            '^refund-policy/?$',
            '^cancellation-policy/?$',
            '^policies/([^/]+)/?$',
            '^admin(/.*)?$',
        ];

        foreach ($spa_prefixes as $pattern) {
            add_rewrite_rule($pattern, 'index.php?ayuntra_spa=1', 'top');
        }
    }

    public function register_rest_routes(): void {
        (new Ayuntra_Catalog_API())->register_routes();
        (new Ayuntra_Cart_Checkout_API())->register_routes();
        (new Ayuntra_CMS_API())->register_routes();
    }

    public function intercept_spa_template(string $template): string {
        if ((int) get_query_var('ayuntra_sitemap', 0) === 1) {
            Ayuntra_SEO::render_sitemap_xml();
            exit;
        }

        if (is_admin() || wp_doing_ajax() || (defined('REST_REQUEST') && REST_REQUEST)) {
            return $template;
        }

        $serve_spa = (int) get_query_var('ayuntra_spa', 0) === 1 || is_front_page() || is_home();
        if ($serve_spa) {
            $spa_shell = AYUNTRA_COMMERCE_PATH . 'templates/spa-shell.php';
            if (file_exists($spa_shell)) {
                return $spa_shell;
            }
        }

        return $template;
    }
}

Ayuntra_Commerce::instance();
