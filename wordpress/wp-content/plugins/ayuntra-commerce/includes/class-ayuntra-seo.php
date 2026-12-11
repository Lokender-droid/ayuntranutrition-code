<?php
/**
 * WordPress-rendered SEO metadata, OpenGraph/Twitter tags, Canonical URLs,
 * JSON-LD structured data, XML sitemap, and robots.txt integration.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

final class Ayuntra_SEO {
    public static function get_head_context(): array {
        $settings = (array) get_option('ayuntra_store_settings', []);
        $brand    = (string) ($settings['brand_name'] ?? 'Ayuntra Nutrition');
        $title    = (string) ($settings['seo_default_title'] ?? $brand);
        $desc     = (string) ($settings['seo_default_description'] ?? '');
        $path     = trim((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH), '/');
        $canonical = home_url('/' . $path);

        $json_ld = [
            '@context' => 'https://schema.org',
            '@type'    => 'Organization',
            'name'     => $brand,
            'url'      => home_url('/'),
        ];

        if (str_starts_with($path, 'product/') && function_exists('wc_get_product')) {
            $slug = sanitize_title(substr($path, 8));
            $post = get_page_by_path($slug, OBJECT, 'product');
            if ($post) {
                $product = wc_get_product($post->ID);
                if ($product) {
                    $title = ($product->get_meta('_ayuntra_seo_title') ?: $product->get_name()) . " | {$brand}";
                    $desc  = $product->get_meta('_ayuntra_seo_description') ?: wp_strip_all_tags($product->get_short_description());
                    $json_ld = [
                        '@context'    => 'https://schema.org',
                        '@type'       => 'Product',
                        'name'        => $product->get_name(),
                        'description' => $desc,
                        'sku'         => $product->get_sku(),
                        'brand'       => ['@type' => 'Brand', 'name' => $brand],
                        'offers'      => [
                            '@type'         => 'Offer',
                            'priceCurrency' => 'INR',
                            'price'         => (string) $product->get_price(),
                            'availability'  => $product->is_in_stock() ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
                            'url'           => $canonical,
                        ],
                    ];
                }
            }
        }

        return compact('title', 'desc', 'canonical', 'json_ld', 'brand');
    }

    public static function render_sitemap_xml(): void {
        header('Content-Type: application/xml; charset=utf-8');
        echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
        echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";

        $static_paths = ['', 'shop', 'about', 'contact', 'faqs', 'blog', 'track-order', 'privacy-policy', 'terms', 'shipping-policy', 'refund-policy', 'cancellation-policy'];
        foreach ($static_paths as $p) {
            echo '<url><loc>' . esc_url(home_url('/' . $p)) . '</loc><changefreq>weekly</changefreq></url>' . "\n";
        }

        if (function_exists('wc_get_products')) {
            foreach (wc_get_products(['status' => 'publish', 'limit' => 500]) as $prod) {
                echo '<url><loc>' . esc_url(home_url('/product/' . $prod->get_slug())) . '</loc><changefreq>daily</changefreq></url>' . "\n";
            }
        }

        echo '</urlset>';
    }

    public static function filter_robots_txt(string $output, bool $public): string {
        $output .= "\nDisallow: /admin\nDisallow: /checkout\nDisallow: /cart\nSitemap: " . esc_url(home_url('/ayuntra-sitemap.xml')) . "\n";
        return $output;
    }
}
