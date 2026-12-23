<?php
/**
 * Security utilities: rate limiting, nonce/auth checks, XSS sanitization,
 * upload validation, Razorpay HMAC-SHA256 verification, and audit logging.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

final class Ayuntra_Security {
    public static function get_client_ip(): string {
        $candidates = [
            $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '',
            $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0',
        ];
        foreach ($candidates as $ip) {
            $clean = filter_var(trim((string) $ip), FILTER_VALIDATE_IP);
            if ($clean !== false) {
                return $clean;
            }
        }
        return '0.0.0.0';
    }

    public static function check_rate_limit(string $bucket, int $max_requests = 30, int $window_seconds = 60): bool {
        $ip  = self::get_client_ip();
        $key = 'ayuntra_rl_' . md5($bucket . '|' . $ip);
        $entry = get_transient($key);

        if (!is_array($entry)) {
            set_transient($key, ['count' => 1, 'started' => time()], $window_seconds);
            return true;
        }

        if ((int) $entry['count'] >= $max_requests) {
            return false;
        }

        $entry['count'] = (int) $entry['count'] + 1;
        $ttl = max(1, $window_seconds - (time() - (int) $entry['started']));
        set_transient($key, $entry, $ttl);
        return true;
    }

    public static function sanitize_recursive(mixed $value): mixed {
        if (is_array($value)) {
            $clean = [];
            foreach ($value as $k => $v) {
                $clean_key = is_string($k) ? sanitize_key($k) : $k;
                $clean[$clean_key] = self::sanitize_recursive($v);
            }
            return $clean;
        }
        if (is_string($value)) {
            return sanitize_text_field($value);
        }
        return $value;
    }

    public static function sanitize_rich_html(string $html): string {
        return wp_kses_post($html);
    }

    public static function verify_razorpay_payment_signature(string $order_id, string $payment_id, string $signature): bool {
        $secrets = get_option('ayuntra_razorpay_secrets', []);
        $key_secret = is_array($secrets) ? (string) ($secrets['key_secret'] ?? '') : '';
        if ($key_secret === '' || $order_id === '' || $payment_id === '' || $signature === '') {
            return false;
        }
        $expected = hash_hmac('sha256', $order_id . '|' . $payment_id, $key_secret);
        return hash_equals($expected, $signature);
    }

    public static function verify_razorpay_webhook_signature(string $raw_body, string $header_signature): bool {
        $secrets = get_option('ayuntra_razorpay_secrets', []);
        $webhook_secret = is_array($secrets) ? (string) ($secrets['webhook_secret'] ?? '') : '';
        if ($webhook_secret === '' || $raw_body === '' || $header_signature === '') {
            return false;
        }
        $expected = hash_hmac('sha256', $raw_body, $webhook_secret);
        return hash_equals($expected, $header_signature);
    }

    public static function validate_image_upload(array $file): array {
        if (empty($file['tmp_name']) || !is_uploaded_file($file['tmp_name'])) {
            return ['valid' => false, 'message' => 'No valid uploaded file received.'];
        }
        $max_bytes = 25 * 1024 * 1024;
        if ((int) ($file['size'] ?? 0) > $max_bytes) {
            return ['valid' => false, 'message' => 'File exceeds maximum 25 MB limit.'];
        }

        $orig_name = strtolower((string) ($file['name'] ?? ''));
        foreach (['.php', '.phtml', '.phar', '.js', '.mjs', '.html', '.htm', '.exe', '.sh'] as $bad_ext) {
            if (str_ends_with($orig_name, $bad_ext) || str_contains($orig_name, $bad_ext . '.')) {
                return ['valid' => false, 'message' => 'Executable or script files are strictly forbidden.'];
            }
        }

        $allowed_mimes = [
            'jpg|jpeg|jpe' => 'image/jpeg',
            'png'          => 'image/png',
            'webp'         => 'image/webp',
            'avif'         => 'image/avif',
            'svg'          => 'image/svg+xml',
            'mp4'          => 'video/mp4',
            'webm'         => 'video/webm',
            'ogv|ogg'      => 'video/ogg',
        ];
        $checked = wp_check_filetype_and_ext($file['tmp_name'], $file['name'] ?? '', $allowed_mimes);
        if (empty($checked['ext']) || empty($checked['type'])) {
            return ['valid' => false, 'message' => 'Unsupported file format. Allowed: JPG, PNG, WebP, AVIF, SVG, MP4, WebM, OGG.'];
        }

        if ($checked['ext'] === 'svg' || $checked['type'] === 'image/svg+xml') {
            $svg = @file_get_contents($file['tmp_name']);
            if ($svg !== false) {
                $clean = preg_replace('/<script[\s\S]*?>[\s\S]*?<\/script>/i', '', $svg);
                $clean = preg_replace('/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/i', '', (string) $clean);
                $clean = preg_replace('/\son\w+\s*=\s*(["\']).*?\1/i', '', (string) $clean);
                $clean = preg_replace('/javascript:/i', '', (string) $clean);
                @file_put_contents($file['tmp_name'], (string) $clean);
            }
        }

        if (function_exists('finfo_open')) {
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            if ($finfo !== false) {
                $detected = (string) finfo_file($finfo, $file['tmp_name']);
                finfo_close($finfo);
                if (!in_array($detected, array_values($allowed_mimes), true)) {
                    return ['valid' => false, 'message' => 'File MIME signature mismatch detected.'];
                }
            }
        }

        return ['valid' => true, 'ext' => $checked['ext'], 'mime' => $checked['type']];
    }

    public static function log_activity(
        string $action,
        string $entity_type,
        string $entity_id,
        string $summary,
        array $diff = []
    ): void {
        global $wpdb;
        $user = wp_get_current_user();
        $table = "{$wpdb->prefix}ayuntra_activity_logs";

        $wpdb->insert(
            $table,
            [
                'actor_id'    => $user->ID ?: 0,
                'actor_email' => $user->user_email ?: 'system',
                'actor_role'  => $user->ID ? Ayuntra_Roles::get_primary_role_slug($user) : 'system',
                'action'      => sanitize_key($action),
                'entity_type' => sanitize_key($entity_type),
                'entity_id'   => sanitize_text_field($entity_id),
                'summary'     => sanitize_text_field($summary),
                'diff_json'   => !empty($diff) ? wp_json_encode($diff) : null,
                'ip_address'  => self::get_client_ip(),
                'created_at'  => current_time('mysql'),
            ],
            ['%d', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s']
        );
    }
}
