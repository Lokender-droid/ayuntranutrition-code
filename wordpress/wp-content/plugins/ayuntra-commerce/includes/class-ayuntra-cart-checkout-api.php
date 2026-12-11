<?php
/**
 * Persistent Cart, Server-Side Pricing/GST/Coupon/Shipping Calculator,
 * Razorpay + COD Checkout, Payment Verification, Webhooks, Tracking & Order Admin.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

final class Ayuntra_Cart_Checkout_API extends Ayuntra_REST_Controller {
    public function register_routes(): void {
        // Cart
        register_rest_route($this->namespace, '/cart', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'get_cart'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/cart/items', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'add_cart_item'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/cart/items/(?P<item_key>[a-zA-Z0-9_\-:]+)', [
            [
                'methods'             => WP_REST_Server::EDITABLE,
                'callback'            => [$this, 'update_cart_item'],
                'permission_callback' => '__return_true',
            ],
            [
                'methods'             => WP_REST_Server::DELETABLE,
                'callback'            => [$this, 'remove_cart_item'],
                'permission_callback' => '__return_true',
            ],
        ]);
        register_rest_route($this->namespace, '/cart/coupon', [
            [
                'methods'             => WP_REST_Server::CREATABLE,
                'callback'            => [$this, 'apply_coupon'],
                'permission_callback' => '__return_true',
            ],
            [
                'methods'             => WP_REST_Server::DELETABLE,
                'callback'            => [$this, 'remove_coupon'],
                'permission_callback' => '__return_true',
            ],
        ]);

        // Checkout & Razorpay
        register_rest_route($this->namespace, '/checkout/quote', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'checkout_quote'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/checkout/create-order', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'create_order'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/checkout/verify-razorpay', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'verify_razorpay'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/webhooks/razorpay', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'handle_razorpay_webhook'],
            'permission_callback' => '__return_true',
        ]);

        // Order Tracking & Customer Orders
        register_rest_route($this->namespace, '/orders/track', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'track_order'],
            'permission_callback' => '__return_true',
        ]);
        register_rest_route($this->namespace, '/account/orders', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'customer_orders'],
            'permission_callback' => fn() => $this->require_logged_in(),
        ]);
        register_rest_route($this->namespace, '/account/orders/(?P<id>\d+)/cancel', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'cancel_customer_order'],
            'permission_callback' => fn() => $this->require_logged_in(),
        ]);

        // Admin Order Management
        register_rest_route($this->namespace, '/admin/orders', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'admin_list_orders'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_orders'),
        ]);
        register_rest_route($this->namespace, '/admin/orders/(?P<id>\d+)', [
            'methods'             => WP_REST_Server::READABLE,
            'callback'            => [$this, 'admin_get_order'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_orders'),
        ]);
        register_rest_route($this->namespace, '/admin/orders/(?P<id>\d+)/status', [
            'methods'             => WP_REST_Server::EDITABLE,
            'callback'            => [$this, 'admin_update_order_status'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_manage_orders'),
        ]);
        register_rest_route($this->namespace, '/admin/orders/(?P<id>\d+)/refund', [
            'methods'             => WP_REST_Server::CREATABLE,
            'callback'            => [$this, 'admin_refund_order'],
            'permission_callback' => fn() => $this->require_capability('ayuntra_process_refunds'),
        ]);
    }

    public function get_cart(WP_REST_Request $request): WP_REST_Response {
        $cart = $this->load_or_init_cart($request);
        return $this->ok($this->calculate_cart_totals($cart));
    }

    public function add_cart_item(WP_REST_Request $request): WP_REST_Response {
        $body = (array) $request->get_json_params();
        $product_id = (int) ($body['product_id'] ?? 0);
        $variant_id = !empty($body['variant_id']) ? (int) $body['variant_id'] : null;
        $qty        = max(1, min(20, (int) ($body['quantity'] ?? 1)));

        $wc_target = function_exists('wc_get_product') ? wc_get_product($variant_id ?: $product_id) : null;
        if (!$wc_target || !$wc_target->is_in_stock()) {
            return $this->fail('out_of_stock', 'Requested product or variant is currently out of stock.', 409);
        }

        $cart = $this->load_or_init_cart($request);
        $items = $cart['items'];
        $key = $product_id . ':' . ($variant_id ?? 0);

        $new_qty = ($items[$key]['quantity'] ?? 0) + $qty;
        $stock_qty = $wc_target->managing_stock() ? (int) $wc_target->get_stock_quantity() : 99;
        if ($new_qty > $stock_qty) {
            return $this->fail('insufficient_stock', "Only {$stock_qty} units available in stock.", 409);
        }

        $items[$key] = [
            'item_key'   => $key,
            'product_id' => $product_id,
            'variant_id' => $variant_id,
            'quantity'   => $new_qty,
        ];

        $cart['items'] = $items;
        $this->persist_cart($cart);

        return $this->ok($this->calculate_cart_totals($cart));
    }

    public function update_cart_item(WP_REST_Request $request): WP_REST_Response {
        $key  = sanitize_text_field((string) $request->get_param('item_key'));
        $body = (array) $request->get_json_params();
        $qty  = (int) ($body['quantity'] ?? 1);

        $cart = $this->load_or_init_cart($request);
        if (!isset($cart['items'][$key])) {
            return $this->fail('item_not_found', 'Cart item not found.', 404);
        }

        if ($qty <= 0) {
            unset($cart['items'][$key]);
        } else {
            $cart['items'][$key]['quantity'] = min(20, $qty);
        }

        $this->persist_cart($cart);
        return $this->ok($this->calculate_cart_totals($cart));
    }

    public function remove_cart_item(WP_REST_Request $request): WP_REST_Response {
        $key = sanitize_text_field((string) $request->get_param('item_key'));
        $cart = $this->load_or_init_cart($request);
        unset($cart['items'][$key]);
        $this->persist_cart($cart);
        return $this->ok($this->calculate_cart_totals($cart));
    }

    public function apply_coupon(WP_REST_Request $request): WP_REST_Response {
        $body = (array) $request->get_json_params();
        $code = strtoupper(sanitize_text_field((string) ($body['code'] ?? '')));
        if ($code === '') {
            return $this->fail('invalid_coupon', 'Please enter a coupon code.', 422);
        }

        $coupon = class_exists('WC_Coupon') ? new WC_Coupon($code) : null;
        if (!$coupon || $coupon->get_id() === 0) {
            return $this->fail('coupon_not_found', 'Coupon code is invalid or expired.', 404);
        }

        $cart = $this->load_or_init_cart($request);
        $cart['coupon_code'] = $code;
        $computed = $this->calculate_cart_totals($cart);
        if (!empty($computed['coupon_error'])) {
            return $this->fail('coupon_ineligible', $computed['coupon_error'], 422);
        }

        $this->persist_cart($cart);
        return $this->ok($computed);
    }

    public function remove_coupon(WP_REST_Request $request): WP_REST_Response {
        $cart = $this->load_or_init_cart($request);
        $cart['coupon_code'] = null;
        $this->persist_cart($cart);
        return $this->ok($this->calculate_cart_totals($cart));
    }

    public function checkout_quote(WP_REST_Request $request): WP_REST_Response {
        $body = (array) $request->get_json_params();
        $state = sanitize_text_field((string) ($body['state'] ?? ''));
        $method = sanitize_key((string) ($body['payment_method'] ?? 'razorpay'));
        $cart = $this->load_or_init_cart($request);
        return $this->ok($this->calculate_cart_totals($cart, $state, $method));
    }

    public function create_order(WP_REST_Request $request): WP_REST_Response {
        if (!Ayuntra_Security::check_rate_limit('checkout_create', 15, 60)) {
            return $this->fail('rate_limited', 'Too many checkout attempts. Please wait a moment.', 429);
        }
        if (!function_exists('wc_create_order')) {
            return $this->fail('woocommerce_missing', 'WooCommerce is not active.', 503);
        }

        $body = (array) $request->get_json_params();
        $address = Ayuntra_Security::sanitize_recursive((array) ($body['shipping_address'] ?? []));
        $payment_method = sanitize_key((string) ($body['payment_method'] ?? 'razorpay'));
        if (!in_array($payment_method, ['razorpay', 'cod'], true)) {
            return $this->fail('invalid_payment_method', 'Unsupported payment method.', 422);
        }

        $cart = $this->load_or_init_cart($request);
        if (empty($cart['items'])) {
            return $this->fail('empty_cart', 'Your cart is empty.', 400);
        }

        $totals = $this->calculate_cart_totals($cart, (string) ($address['state'] ?? ''), $payment_method);

        $order = wc_create_order(['customer_id' => get_current_user_id()]);
        foreach ($totals['items'] as $line) {
            $product = wc_get_product($line['variant_id'] ?: $line['product_id']);
            if (!$product || !$product->is_in_stock()) {
                $order->delete(true);
                return $this->fail('stock_conflict', "{$line['name']} is out of stock.", 409);
            }
            $order->add_product($product, (int) $line['quantity']);
        }

        $order->set_address([
            'first_name' => $address['first_name'] ?? '',
            'last_name'  => $address['last_name'] ?? '',
            'email'      => $address['email'] ?? '',
            'phone'      => $address['phone'] ?? '',
            'address_1'  => $address['address_1'] ?? '',
            'city'       => $address['city'] ?? '',
            'state'      => $address['state'] ?? '',
            'postcode'   => $address['postcode'] ?? '',
            'country'    => 'IN',
        ], 'billing');
        $order->set_address($order->get_address('billing'), 'shipping');
        $order->set_payment_method($payment_method);
        $order->set_payment_method_title($payment_method === 'razorpay' ? 'Razorpay (UPI / Cards / NetBanking)' : 'Cash on Delivery');

        $order->update_meta_data('_ayuntra_tax_amount', $totals['tax_total']);
        $order->update_meta_data('_ayuntra_shipping_amount', $totals['shipping_total']);
        $order->update_meta_data('_ayuntra_cod_fee', $totals['cod_fee']);
        $order->update_meta_data('_ayuntra_discount_amount', $totals['discount_total']);
        $order->set_total($totals['grand_total']);

        if ($payment_method === 'cod') {
            $order->set_status('processing', 'COD order confirmed via Ayuntra Checkout.');
            $order->save();
            wc_reduce_stock_levels($order->get_id());
            $this->record_order_history($order->get_id(), 'new', 'processing', 'Cash on Delivery order placed.');
            $this->clear_cart($cart['cart_token']);

            return $this->ok([
                'order_id'       => $order->get_id(),
                'order_number'   => $order->get_order_number(),
                'payment_method' => 'cod',
                'status'         => 'processing',
                'grand_total'    => $totals['grand_total'],
            ], [], 201);
        }

        // Razorpay Order creation (server-side secret never leaves PHP)
        $secrets = (array) get_option('ayuntra_razorpay_secrets', []);
        $settings = (array) get_option('ayuntra_store_settings', []);
        $key_id = (string) ($settings['razorpay_key_id'] ?? '');
        $key_secret = (string) ($secrets['key_secret'] ?? '');

        if ($key_id === '' || $key_secret === '') {
            $order->delete(true);
            return $this->fail('razorpay_unconfigured', 'Razorpay credentials are not configured in Admin Settings.', 503);
        }

        $amount_paise = (int) round($totals['grand_total'] * 100);
        $rzp_resp = wp_remote_post('https://api.razorpay.com/v1/orders', [
            'headers' => [
                'Authorization' => 'Basic ' . base64_encode($key_id . ':' . $key_secret),
                'Content-Type'  => 'application/json',
            ],
            'body'    => wp_json_encode([
                'amount'   => $amount_paise,
                'currency' => 'INR',
                'receipt'  => 'ayuntra_' . $order->get_id(),
                'notes'    => ['wp_order_id' => (string) $order->get_id()],
            ]),
            'timeout' => 15,
        ]);

        if (is_wp_error($rzp_resp) || wp_remote_retrieve_response_code($rzp_resp) >= 400) {
            $order->delete(true);
            return $this->fail('razorpay_order_failed', 'Could not initiate Razorpay order.', 502);
        }

        $rzp_data = json_decode(wp_remote_retrieve_body($rzp_resp), true);
        $rzp_order_id = (string) ($rzp_data['id'] ?? '');
        $order->update_meta_data('_razorpay_order_id', $rzp_order_id);
        $order->set_status('pending', 'Awaiting Razorpay payment confirmation.');
        $order->save();
        $this->record_order_history($order->get_id(), 'new', 'pending', "Initiated Razorpay order {$rzp_order_id}");

        return $this->ok([
            'order_id'          => $order->get_id(),
            'order_number'      => $order->get_order_number(),
            'payment_method'    => 'razorpay',
            'razorpay_order_id' => $rzp_order_id,
            'razorpay_key_id'   => $key_id,
            'amount_paise'      => $amount_paise,
            'currency'          => 'INR',
        ], [], 201);
    }

    public function verify_razorpay(WP_REST_Request $request): WP_REST_Response {
        $body = (array) $request->get_json_params();
        $order_id   = (int) ($body['order_id'] ?? 0);
        $rzp_oid    = sanitize_text_field((string) ($body['razorpay_order_id'] ?? ''));
        $rzp_pid    = sanitize_text_field((string) ($body['razorpay_payment_id'] ?? ''));
        $rzp_sig    = sanitize_text_field((string) ($body['razorpay_signature'] ?? ''));

        if (!Ayuntra_Security::verify_razorpay_payment_signature($rzp_oid, $rzp_pid, $rzp_sig)) {
            return $this->fail('invalid_signature', 'Razorpay payment signature verification failed.', 400);
        }

        $order = wc_get_order($order_id);
        if (!$order || $order->get_meta('_razorpay_order_id') !== $rzp_oid) {
            return $this->fail('order_mismatch', 'Order does not match Razorpay reference.', 404);
        }

        if (!$order->is_paid()) {
            $order->payment_complete($rzp_pid);
            $order->update_meta_data('_razorpay_payment_id', $rzp_pid);
            $order->update_meta_data('_razorpay_signature', $rzp_sig);
            $order->save();
            $this->record_order_history($order->get_id(), 'pending', 'processing', "Razorpay payment verified ({$rzp_pid}).");
        }

        $cart = $this->load_or_init_cart($request);
        $this->clear_cart($cart['cart_token']);

        return $this->ok([
            'verified'     => true,
            'order_id'     => $order->get_id(),
            'order_number' => $order->get_order_number(),
            'status'       => $order->get_status(),
        ]);
    }

    public function handle_razorpay_webhook(WP_REST_Request $request): WP_REST_Response {
        $raw_body = $request->get_body();
        $sig      = (string) $request->get_header('x_razorpay_signature');

        if (!Ayuntra_Security::verify_razorpay_webhook_signature($raw_body, $sig)) {
            return $this->fail('invalid_webhook_signature', 'Webhook signature mismatch.', 401);
        }

        $payload = json_decode($raw_body, true);
        $event = (string) ($payload['event'] ?? '');
        $entity = $payload['payload']['payment']['entity'] ?? [];
        $wp_order_id = (int) ($entity['notes']['wp_order_id'] ?? 0);

        if ($wp_order_id && function_exists('wc_get_order')) {
            $order = wc_get_order($wp_order_id);
            if ($order) {
                if ($event === 'payment.captured' && !$order->is_paid()) {
                    $order->payment_complete((string) ($entity['id'] ?? ''));
                    $this->record_order_history($wp_order_id, $order->get_status(), 'processing', 'Payment captured via Razorpay webhook.');
                } elseif ($event === 'payment.failed') {
                    $order->update_status('failed', 'Payment failed via Razorpay webhook.');
                    $this->record_order_history($wp_order_id, $order->get_status(), 'failed', 'Payment failed via Razorpay webhook.');
                }
            }
        }

        return $this->ok(['received' => true, 'event' => $event]);
    }

    public function track_order(WP_REST_Request $request): WP_REST_Response {
        if (!Ayuntra_Security::check_rate_limit('track_order', 20, 60)) {
            return $this->fail('rate_limited', 'Too many lookup requests.', 429);
        }
        $body = (array) $request->get_json_params();
        $order_id = (int) preg_replace('/\D/', '', (string) ($body['order_number'] ?? ''));
        $contact  = strtolower(trim(sanitize_text_field((string) ($body['contact'] ?? ''))));

        $order = function_exists('wc_get_order') ? wc_get_order($order_id) : null;
        if (!$order) {
            return $this->fail('order_not_found', 'No matching order found.', 404);
        }

        $email = strtolower($order->get_billing_email());
        $phone = preg_replace('/\D/', '', $order->get_billing_phone());
        if ($contact !== $email && $contact !== $phone) {
            return $this->fail('verification_failed', 'Order details do not match provided email or phone.', 403);
        }

        return $this->ok($this->serialize_order($order));
    }

    public function customer_orders(): WP_REST_Response {
        $orders = wc_get_orders([
            'customer_id' => get_current_user_id(),
            'limit'       => 50,
            'orderby'     => 'date',
            'order'       => 'DESC',
        ]);
        return $this->ok(array_map([$this, 'serialize_order'], $orders));
    }

    public function cancel_customer_order(WP_REST_Request $request): WP_REST_Response {
        $id = (int) $request->get_param('id');
        $order = wc_get_order($id);
        if (!$order || (int) $order->get_customer_id() !== get_current_user_id()) {
            return $this->fail('order_not_found', 'Order not found.', 404);
        }
        if (!in_array($order->get_status(), ['pending', 'processing', 'on-hold'], true)) {
            return $this->fail('cannot_cancel', 'Shipped or completed orders cannot be self-cancelled.', 409);
        }
        $body = (array) $request->get_json_params();
        $reason = sanitize_text_field((string) ($body['reason'] ?? 'Customer requested cancellation'));
        $prev = $order->get_status();
        $order->update_status('cancelled', $reason);
        wc_increase_stock_levels($order->get_id());
        $this->record_order_history($id, $prev, 'cancelled', $reason);
        return $this->ok($this->serialize_order($order));
    }

    public function admin_list_orders(WP_REST_Request $request): WP_REST_Response {
        $pg = $this->get_pagination_params($request);
        $orders = wc_get_orders([
            'limit'   => $pg['per_page'],
            'page'    => $pg['page'],
            'orderby' => 'date',
            'order'   => 'DESC',
        ]);
        return $this->ok(array_map([$this, 'serialize_order'], $orders));
    }

    public function admin_get_order(WP_REST_Request $request): WP_REST_Response {
        $order = wc_get_order((int) $request->get_param('id'));
        if (!$order) {
            return $this->fail('order_not_found', 'Order not found.', 404);
        }
        return $this->ok($this->serialize_order($order));
    }

    public function admin_update_order_status(WP_REST_Request $request): WP_REST_Response {
        $id = (int) $request->get_param('id');
        $order = wc_get_order($id);
        if (!$order) {
            return $this->fail('order_not_found', 'Order not found.', 404);
        }
        $body = (array) $request->get_json_params();
        $to_status = sanitize_key((string) ($body['status'] ?? ''));
        $note = sanitize_text_field((string) ($body['note'] ?? ''));
        $prev = $order->get_status();

        if (isset($body['tracking_number'])) {
            $order->update_meta_data('_ayuntra_tracking_number', sanitize_text_field((string) $body['tracking_number']));
        }
        if (isset($body['courier_name'])) {
            $order->update_meta_data('_ayuntra_courier_name', sanitize_text_field((string) $body['courier_name']));
        }
        $order->update_status($to_status, $note);
        $order->save();

        $this->record_order_history($id, $prev, $to_status, $note);
        Ayuntra_Security::log_activity('status_change', 'order', (string) $id, "Order #{$id} moved {$prev} -> {$to_status}");
        return $this->ok($this->serialize_order($order));
    }

    public function admin_refund_order(WP_REST_Request $request): WP_REST_Response {
        $id = (int) $request->get_param('id');
        $order = wc_get_order($id);
        if (!$order) {
            return $this->fail('order_not_found', 'Order not found.', 404);
        }
        $body = (array) $request->get_json_params();
        $amount = (float) ($body['amount'] ?? $order->get_total());
        $reason = sanitize_text_field((string) ($body['reason'] ?? 'Admin refund'));

        $refund = wc_create_refund([
            'amount'   => $amount,
            'reason'   => $reason,
            'order_id' => $id,
        ]);
        if (is_wp_error($refund)) {
            return $this->fail('refund_failed', $refund->get_error_message(), 400);
        }

        $this->record_order_history($id, $order->get_status(), 'refunded', "Refunded ₹{$amount}: {$reason}");
        Ayuntra_Security::log_activity('refund', 'order', (string) $id, "Refunded ₹{$amount} on order #{$id}");
        return $this->ok(['refund_id' => $refund->get_id(), 'amount' => $amount]);
    }

    private function load_or_init_cart(WP_REST_Request $request): array {
        global $wpdb;
        $table = "{$wpdb->prefix}ayuntra_carts";
        $token = sanitize_text_field((string) ($request->get_header('x_ayuntra_cart_token') ?: ($_COOKIE['ayuntra_cart_token'] ?? '')));
        if ($token === '') {
            $token = wp_generate_password(32, false);
        }

        $row = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$table} WHERE cart_token = %s", $token), ARRAY_A);
        if (!$row) {
            return [
                'cart_token'  => $token,
                'user_id'     => get_current_user_id() ?: null,
                'items'       => [],
                'coupon_code' => null,
            ];
        }

        return [
            'cart_token'  => $token,
            'user_id'     => get_current_user_id() ?: ($row['user_id'] ? (int) $row['user_id'] : null),
            'items'       => json_decode((string) $row['items_json'], true) ?: [],
            'coupon_code' => $row['coupon_code'],
        ];
    }

    private function persist_cart(array $cart): void {
        global $wpdb;
        $table = "{$wpdb->prefix}ayuntra_carts";
        $wpdb->replace($table, [
            'cart_token'  => $cart['cart_token'],
            'user_id'     => $cart['user_id'],
            'items_json'  => wp_json_encode($cart['items']),
            'coupon_code' => $cart['coupon_code'],
            'expires_at'  => gmdate('Y-m-d H:i:s', time() + 14 * DAY_IN_SECONDS),
            'updated_at'  => current_time('mysql'),
        ]);
    }

    private function clear_cart(string $token): void {
        global $wpdb;
        $wpdb->delete("{$wpdb->prefix}ayuntra_carts", ['cart_token' => $token]);
    }

    private function calculate_cart_totals(array $cart, string $state = '', string $payment_method = 'razorpay'): array {
        global $wpdb;
        $line_items = [];
        $subtotal = 0.0;
        $tax_total = 0.0;

        foreach ($cart['items'] as $entry) {
            $product = function_exists('wc_get_product') ? wc_get_product($entry['variant_id'] ?: $entry['product_id']) : null;
            if (!$product) {
                continue;
            }
            $qty = (int) $entry['quantity'];
            $price = (float) $product->get_price();
            $line_sub = round($price * $qty, 2);
            $tax_rate = (float) ($product->get_meta('_ayuntra_tax_rate_percent') ?: 18);
            $line_tax = round($line_sub * ($tax_rate / 100), 2);
            $subtotal += $line_sub;
            $tax_total += $line_tax;

            $line_items[] = [
                'item_key'   => $entry['item_key'],
                'product_id' => (int) $entry['product_id'],
                'variant_id' => $entry['variant_id'],
                'name'       => $product->get_name(),
                'slug'       => $product->get_slug(),
                'price'      => $price,
                'quantity'   => $qty,
                'line_total' => $line_sub,
                'image_url'  => wp_get_attachment_image_url((int) $product->get_image_id(), 'medium') ?: '',
            ];
        }

        $discount_total = 0.0;
        $coupon_error = null;
        if (!empty($cart['coupon_code']) && class_exists('WC_Coupon')) {
            $coupon = new WC_Coupon($cart['coupon_code']);
            if ($coupon->get_id() > 0) {
                $min = (float) $coupon->get_minimum_amount();
                if ($min > 0 && $subtotal < $min) {
                    $coupon_error = "Minimum order of ₹{$min} required for {$cart['coupon_code']}.";
                } elseif ($coupon->get_discount_type() === 'percent') {
                    $discount_total = round($subtotal * ((float) $coupon->get_amount() / 100), 2);
                } else {
                    $discount_total = min($subtotal, (float) $coupon->get_amount());
                }
            }
        }

        $rule = $wpdb->get_row("SELECT * FROM {$wpdb->prefix}ayuntra_shipping_rules WHERE is_active = 1 AND deleted_at IS NULL ORDER BY id ASC LIMIT 1", ARRAY_A);
        $shipping_total = 0.0;
        $cod_fee = 0.0;
        if ($rule && $subtotal > 0) {
            $threshold = $rule['free_shipping_threshold'] !== null ? (float) $rule['free_shipping_threshold'] : null;
            $shipping_total = ($threshold !== null && $subtotal >= $threshold) ? 0.0 : (float) $rule['flat_rate'];
            if ($payment_method === 'cod' && (int) $rule['cod_available'] === 1) {
                $cod_fee = (float) $rule['cod_fee'];
            }
        }

        $grand_total = max(0.0, round($subtotal - $discount_total + $tax_total + $shipping_total + $cod_fee, 2));

        return [
            'cart_token'     => $cart['cart_token'],
            'items'          => $line_items,
            'coupon_code'    => $cart['coupon_code'],
            'coupon_error'   => $coupon_error,
            'subtotal'       => round($subtotal, 2),
            'discount_total' => round($discount_total, 2),
            'tax_total'      => round($tax_total, 2),
            'shipping_total' => round($shipping_total, 2),
            'cod_fee'        => round($cod_fee, 2),
            'grand_total'    => $grand_total,
        ];
    }

    private function record_order_history(int $order_id, string $from, string $to, string $note): void {
        global $wpdb;
        $user = wp_get_current_user();
        $wpdb->insert("{$wpdb->prefix}ayuntra_order_status_history", [
            'order_id'    => $order_id,
            'from_status' => $from,
            'to_status'   => $to,
            'note'        => $note,
            'actor_id'    => $user->ID ?: null,
            'actor_name'  => $user->display_name ?: 'System',
            'created_at'  => current_time('mysql'),
        ]);
    }

    private function serialize_order(WC_Order $order): array {
        global $wpdb;
        $history = $wpdb->get_results(
            $wpdb->prepare("SELECT * FROM {$wpdb->prefix}ayuntra_order_status_history WHERE order_id = %d ORDER BY id ASC", $order->get_id()),
            ARRAY_A
        );
        $items = [];
        foreach ($order->get_items() as $item) {
            $items[] = [
                'name'     => $item->get_name(),
                'quantity' => $item->get_quantity(),
                'total'    => (float) $item->get_total(),
            ];
        }
        return [
            'id'              => $order->get_id(),
            'order_number'    => $order->get_order_number(),
            'status'          => $order->get_status(),
            'payment_method'  => $order->get_payment_method(),
            'grand_total'     => (float) $order->get_total(),
            'tracking_number' => (string) $order->get_meta('_ayuntra_tracking_number'),
            'courier_name'    => (string) $order->get_meta('_ayuntra_courier_name'),
            'billing'         => $order->get_address('billing'),
            'items'           => $items,
            'history'         => $history ?: [],
            'created_at'      => $order->get_date_created()?->date('c'),
        ];
    }
}
