<?php
/**
 * Base REST controller with unified JSON envelope, pagination, and RBAC permission helpers.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

abstract class Ayuntra_REST_Controller extends WP_REST_Controller {
    protected $namespace = 'ayuntra/v1';

    protected function ok(mixed $data, array $meta = [], int $status = 200): WP_REST_Response {
        $payload = [
            'success' => true,
            'data'    => $data,
        ];
        if (!empty($meta)) {
            $payload['meta'] = $meta;
        }
        return new WP_REST_Response($payload, $status);
    }

    protected function fail(string $code, string $message, int $status = 400, array $details = []): WP_REST_Response {
        $error = [
            'code'    => $code,
            'message' => $message,
        ];
        if (!empty($details)) {
            $error['details'] = $details;
        }
        return new WP_REST_Response([
            'success' => false,
            'error'   => $error,
        ], $status);
    }

    protected function require_capability(string $capability): bool|WP_Error {
        if (!is_user_logged_in()) {
            return new WP_Error('ayuntra_unauthorized', 'Authentication required.', ['status' => 401]);
        }
        if (current_user_can($capability) || current_user_can('manage_options')) {
            return true;
        }
        return new WP_Error('ayuntra_forbidden', 'Insufficient permissions for this action.', ['status' => 403]);
    }

    protected function require_logged_in(): bool|WP_Error {
        if (!is_user_logged_in()) {
            return new WP_Error('ayuntra_unauthorized', 'Please log in to continue.', ['status' => 401]);
        }
        return true;
    }

    protected function get_pagination_params(WP_REST_Request $request): array {
        $page     = max(1, (int) ($request->get_param('page') ?? 1));
        $per_page = min(100, max(1, (int) ($request->get_param('per_page') ?? 12)));
        $search   = sanitize_text_field((string) ($request->get_param('search') ?? ''));
        $sort     = sanitize_key((string) ($request->get_param('sort') ?? 'newest'));
        return compact('page', 'per_page', 'search', 'sort');
    }
}
