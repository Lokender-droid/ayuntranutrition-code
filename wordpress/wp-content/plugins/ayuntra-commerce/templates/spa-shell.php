<?php
/**
 * WordPress SPA Shell Template: renders crawlable SEO tags, injects secure
 * bootstrap state (no secrets), and loads the static Vite React 19 bundle.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

$seo = Ayuntra_SEO::get_head_context();
$manifest_path = AYUNTRA_COMMERCE_PATH . 'public/.vite/manifest.json';
$manifest = file_exists($manifest_path) ? json_decode((string) file_get_contents($manifest_path), true) : null;
$entry = is_array($manifest) ? ($manifest['index.html'] ?? reset($manifest)) : null;

$settings = (array) get_option('ayuntra_store_settings', []);
unset($settings['razorpay_key_secret']);

$current_user = is_user_logged_in() ? wp_get_current_user() : null;
$bootstrap = [
    'restUrl'    => esc_url_raw(rest_url('ayuntra/v1')),
    'siteUrl'    => esc_url_raw(home_url('/')),
    'nonce'      => wp_create_nonce('wp_rest'),
    'settings'   => $settings,
    'user'       => $current_user ? [
        'id'           => $current_user->ID,
        'name'         => $current_user->display_name,
        'email'        => $current_user->user_email,
        'role'         => Ayuntra_Roles::get_primary_role_slug($current_user),
        'role_name'    => Ayuntra_Roles::get_role_display_name(Ayuntra_Roles::get_primary_role_slug($current_user)),
        'capabilities' => Ayuntra_Roles::get_user_ayuntra_caps($current_user->ID),
    ] : null,
];
$favicon_url = !empty($settings['favicon_url']) ? (string) $settings['favicon_url'] : (AYUNTRA_COMMERCE_URL . 'public/favicon.svg');
?><!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="icon" href="<?php echo esc_url($favicon_url); ?>" />
  <title><?php echo esc_html($seo['title']); ?></title>
  <meta name="description" content="<?php echo esc_attr($seo['desc']); ?>" />
  <link rel="canonical" href="<?php echo esc_url($seo['canonical']); ?>" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="<?php echo esc_attr($seo['title']); ?>" />
  <meta property="og:description" content="<?php echo esc_attr($seo['desc']); ?>" />
  <meta property="og:url" content="<?php echo esc_url($seo['canonical']); ?>" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json"><?php echo wp_json_encode($seo['json_ld'], JSON_UNESCAPED_SLASHES); ?></script>
  <script>window.__AYUNTRA_BOOTSTRAP__ = <?php echo wp_json_encode($bootstrap, JSON_UNESCAPED_SLASHES); ?>;</script>
  <?php if (is_array($entry) && !empty($entry['css'])): ?>
    <?php foreach ($entry['css'] as $css_file): ?>
      <link rel="stylesheet" href="<?php echo esc_url(AYUNTRA_COMMERCE_URL . 'public/' . ltrim((string) $css_file, '/')); ?>" />
    <?php endforeach; ?>
  <?php endif; ?>
</head>
<body class="bg-[#FBF9F5] text-[#111D18] antialiased">
  <div id="root"></div>
  <?php if (is_array($entry) && !empty($entry['file'])): ?>
    <script type="module" src="<?php echo esc_url(AYUNTRA_COMMERCE_URL . 'public/' . ltrim((string) $entry['file'], '/')); ?>"></script>
  <?php else: ?>
    <main style="padding:2rem;font-family:system-ui,sans-serif;max-width:680px;margin:4rem auto;">
      <h1>Ayuntra Commerce</h1>
      <p>Static Vite frontend bundle not found at <code>public/.vite/manifest.json</code>. Run <code>npm run build:wp</code> before deploying.</p>
    </main>
  <?php endif; ?>
</body>
</html>
