import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, Clock, CreditCard, Lock, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import { apiRequest, formatApiError, formatINR } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useBootstrap } from '../hooks/useBootstrap';
import { useToast } from '../context/ToastContext';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { SeoHead } from '../components/ui/SeoHead';
import { Modal } from '../components/ui/Modal';
import type { CartState } from '../types/commerce';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const checkoutSchema = z.object({
  first_name: z.string().trim().min(2, 'First name must be at least 2 characters'),
  last_name: z.string().trim().min(1, 'Last name is required'),
  email: z.string().trim().email('Valid email address is required'),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => /^(?:\+91[\s-]?)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, '')),
      'Enter a valid 10-digit Indian mobile number',
    ),
  address_1: z.string().trim().min(5, 'Complete street address is required'),
  city: z.string().trim().min(2, 'City is required'),
  state: z.string().trim().min(2, 'State is required'),
  postcode: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Valid 6-digit Indian PIN code required'),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

type GatewayState = 'awaiting_payment' | 'processing' | 'upi_timeout' | 'failed';

export const CheckoutPage: React.FC = () => {
  const { cart, loading: cartBusy, refreshCart } = useCart();
  const { user } = useAuth();
  const { data: bootstrap } = useBootstrap();
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [quote, setQuote] = useState<CartState>(cart);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const clientRequestId = useMemo(
    () =>
      `chk_${cart.cart_token || 'guest'}_${cart.items.map((i) => `${i.item_key}x${i.quantity}`).join('_')}`,
    [cart.cart_token, cart.items],
  );

  const [rzpSession, setRzpSession] = useState<{
    order_id: number;
    order_number: string;
    razorpay_order_id: string;
    amount_paise: number;
    contact_email?: string;
    gatewayState: GatewayState;
    backendStatus: string;
    errorMessage?: string;
  } | null>(null);
  const [rzpModalOpen, setRzpModalOpen] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      first_name: user?.name?.split(' ')[0] || '',
      last_name: user?.name?.split(' ').slice(1).join(' ') || '',
      email: user?.email || '',
      phone: user?.phone || '',
      address_1: user?.address?.address_1 || '',
      city: user?.address?.city || '',
      state: user?.address?.state || 'Karnataka',
      postcode: user?.address?.postcode || '',
    },
  });

  const watchedState = watch('state');

  const razorpayEnabled = bootstrap?.settings?.razorpay_enabled !== false;
  const codEnabledSetting = bootstrap?.settings?.cod_enabled !== false;
  const codZoneAvailable = quote.cod_available !== false;
  const canUseCod = codEnabledSetting && codZoneAvailable;

  useEffect(() => {
    if (paymentMethod === 'cod' && !canUseCod && razorpayEnabled) {
      setPaymentMethod('razorpay');
    } else if (paymentMethod === 'razorpay' && !razorpayEnabled && canUseCod) {
      setPaymentMethod('cod');
    }
  }, [paymentMethod, canUseCod, razorpayEnabled]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await apiRequest<CartState>('/checkout/quote', {
          method: 'POST',
          body: JSON.stringify({ state: watchedState, payment_method: paymentMethod }),
        });
        if (active) {
          setQuote(data);
          setQuoteError(null);
        }
      } catch (err: unknown) {
        if (active) {
          setQuoteError(formatApiError(err, 'Could not refresh live shipping & tax quote'));
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [watchedState, paymentMethod, cart]);

  const invalidateOrderCaches = async () => {
    await qc.invalidateQueries({ queryKey: ['account-orders'] });
    await qc.invalidateQueries({ queryKey: ['admin-orders'] });
  };

  const onSubmit = async (values: CheckoutFormValues) => {
    if (submittingRef.current || cartBusy) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const { data } = await apiRequest<{
        order_id: number;
        order_number: string;
        payment_method: 'razorpay' | 'cod';
        payment_status?: string;
        razorpay_order_id?: string;
        amount_paise?: number;
        grand_total?: number;
      }>('/checkout/create-order', {
        method: 'POST',
        body: JSON.stringify({
          shipping_address: values,
          payment_method: paymentMethod,
          client_request_id: clientRequestId,
        }),
      });

      if (data.payment_method === 'cod') {
        await refreshCart();
        await invalidateOrderCaches();
        sessionStorage.setItem('ayuntra_last_order', JSON.stringify({ order: data.order_number, contact: values.email }));
        pushToast(`Order ${data.order_number} confirmed!`);
        navigate(`/order-confirmation?order=${encodeURIComponent(data.order_number)}&method=cod&contact=${encodeURIComponent(values.email)}`);
        return;
      }

      if (data.razorpay_order_id) {
        setRzpSession({
          order_id: data.order_id,
          order_number: data.order_number,
          razorpay_order_id: data.razorpay_order_id,
          amount_paise: data.amount_paise || 0,
          contact_email: values.email,
          gatewayState: 'awaiting_payment',
          backendStatus: data.payment_status || 'awaiting_payment',
        });
        setRzpModalOpen(true);
      }
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Checkout failed'), 'error');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const completeRazorpayPayment = async () => {
    if (!rzpSession || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setRzpSession((prev) => (prev ? { ...prev, gatewayState: 'processing', errorMessage: undefined } : prev));
    try {
      const { data: callbackPayload } = await apiRequest<{
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }>('/checkout/simulate-razorpay-callback', {
        method: 'POST',
        body: JSON.stringify({ razorpay_order_id: rzpSession.razorpay_order_id }),
      });

      const { data: verified } = await apiRequest<{
        verified: boolean;
        order_number: string;
        payment_status?: string;
      }>('/checkout/verify-razorpay', {
        method: 'POST',
        body: JSON.stringify({
          order_id: rzpSession.order_id,
          ...callbackPayload,
        }),
      });

      if (verified.verified) {
        const contactEmail = rzpSession.contact_email || '';
        setRzpModalOpen(false);
        setRzpSession(null);
        await refreshCart();
        await invalidateOrderCaches();
        if (contactEmail) {
          sessionStorage.setItem('ayuntra_last_order', JSON.stringify({ order: verified.order_number, contact: contactEmail }));
        }
        pushToast(`Payment verified (${verified.payment_status || 'paid'})! Order ${verified.order_number} confirmed.`);
        navigate(`/order-confirmation?order=${encodeURIComponent(verified.order_number)}&method=razorpay&contact=${encodeURIComponent(contactEmail)}`);
      }
    } catch (err: unknown) {
      const msg = formatApiError(err, 'Payment verification failed');
      setRzpSession((prev) => (prev ? { ...prev, gatewayState: 'failed', errorMessage: msg } : prev));
      pushToast(msg, 'error');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleUpiTimeoutOrFailure = async (isTimeout: boolean) => {
    if (!rzpSession || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const { data } = await apiRequest<{ payment_status: string }>('/checkout/payment-failed', {
        method: 'POST',
        body: JSON.stringify({
          order_id: rzpSession.order_id,
          razorpay_order_id: rzpSession.razorpay_order_id,
          timeout: isTimeout,
          reason: isTimeout ? 'UPI approval window timed out.' : 'Payment authorization declined.',
        }),
      });
      await invalidateOrderCaches();
      setRzpSession((prev) =>
        prev
          ? {
              ...prev,
              gatewayState: isTimeout ? 'upi_timeout' : 'failed',
              backendStatus: data.payment_status,
              errorMessage: isTimeout
                ? 'UPI request timed out before bank confirmation. No amount was captured.'
                : 'Payment was not authorized. You may retry or switch payment methods.',
            }
          : prev,
      );
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Could not record payment status'), 'error');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleCloseGatewayModal = async () => {
    if (submitting) return;
    setRzpModalOpen(false);
    if (!rzpSession) return;
    try {
      const { data } = await apiRequest<{ payment_status: string }>('/checkout/payment-failed', {
        method: 'POST',
        body: JSON.stringify({
          order_id: rzpSession.order_id,
          razorpay_order_id: rzpSession.razorpay_order_id,
          abandoned: true,
          reason: 'Customer closed Razorpay gateway before completing payment.',
        }),
      });
      await invalidateOrderCaches();
      setRzpSession((prev) =>
        prev ? { ...prev, backendStatus: data.payment_status } : prev,
      );
      pushToast('Payment window closed — your order is saved so you can resume anytime.');
    } catch {
      // non-fatal banner remains visible
    }
  };

  if (cart.items.length === 0) {
    return (
      <div className="container-page py-16 text-center space-y-4">
        <SeoHead title="Checkout | Ayuntra Nutrition" description="Complete your order securely." canonicalPath="/checkout" robots="noindex, nofollow" />
        <h1 className="font-display text-3xl font-bold text-[#0F241D]">Your bag is empty</h1>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="min-h-[44px] rounded-full bg-[#0F241D] px-6 py-3 text-sm font-bold text-white cursor-pointer"
        >
          Return to Shop
        </button>
      </div>
    );
  }

  return (
    <div className="container-page py-8 sm:py-12">
      <SeoHead
        title="Secure Checkout | Ayuntra Nutrition"
        description="Complete your order via Razorpay UPI/Cards or Cash on Delivery."
        canonicalPath="/checkout"
        robots="noindex, nofollow"
      />
      <Breadcrumbs items={[{ label: 'Bag', to: '/cart' }, { label: 'Checkout' }]} />

      <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] mb-6">Secure Checkout</h1>

      {/* Resumable Pending / Abandoned Razorpay Banner */}
      {rzpSession && !rzpModalOpen && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900">
              <Clock className="h-4 w-4" /> Pending Payment ({rzpSession.backendStatus.replace('_', ' ')})
            </div>
            <p className="text-xs sm:text-sm text-[#111D18]">
              Order <strong>{rzpSession.order_number}</strong> ({formatINR(rzpSession.amount_paise / 100)}) is awaiting
              Razorpay verification. Resume payment without creating a duplicate order.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setRzpSession((prev) => (prev ? { ...prev, gatewayState: 'awaiting_payment', errorMessage: undefined } : prev));
                setRzpModalOpen(true);
              }}
              className="min-h-[40px] rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white cursor-pointer"
            >
              Resume Payment
            </button>
            <button
              type="button"
              onClick={() => setRzpSession(null)}
              className="min-h-[40px] rounded-full border border-[#D4CBB8] bg-white px-4 text-xs font-semibold text-[#111D18] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 lg:grid-cols-12 gap-8" noValidate>
        <div className="lg:col-span-7 space-y-6">
          {/* Shipping Details */}
          <section className="rounded-2xl border border-[#E2D8C4] bg-white p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#0F241D]">1. Shipping Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-fname" className="block text-xs font-semibold text-[#111D18] mb-1">First Name *</label>
                <input id="chk-fname" autoComplete="given-name" {...register('first_name')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.first_name && <p className="text-xs text-red-700 mt-1">{errors.first_name.message}</p>}
              </div>
              <div>
                <label htmlFor="chk-lname" className="block text-xs font-semibold text-[#111D18] mb-1">Last Name *</label>
                <input id="chk-lname" autoComplete="family-name" {...register('last_name')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.last_name && <p className="text-xs text-red-700 mt-1">{errors.last_name.message}</p>}
              </div>
              <div>
                <label htmlFor="chk-email" className="block text-xs font-semibold text-[#111D18] mb-1">Email Address *</label>
                <input id="chk-email" type="email" autoComplete="email" {...register('email')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.email && <p className="text-xs text-red-700 mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <label htmlFor="chk-phone" className="block text-xs font-semibold text-[#111D18] mb-1">Mobile Number *</label>
                <input id="chk-phone" type="tel" inputMode="numeric" autoComplete="tel" {...register('phone')} placeholder="9845012345" className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.phone && <p className="text-xs text-red-700 mt-1">{errors.phone.message}</p>}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="chk-addr" className="block text-xs font-semibold text-[#111D18] mb-1">Street Address *</label>
                <input id="chk-addr" autoComplete="street-address" {...register('address_1')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.address_1 && <p className="text-xs text-red-700 mt-1">{errors.address_1.message}</p>}
              </div>
              <div>
                <label htmlFor="chk-city" className="block text-xs font-semibold text-[#111D18] mb-1">City *</label>
                <input id="chk-city" autoComplete="address-level2" {...register('city')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.city && <p className="text-xs text-red-700 mt-1">{errors.city.message}</p>}
              </div>
              <div>
                <label htmlFor="chk-state" className="block text-xs font-semibold text-[#111D18] mb-1">State *</label>
                <input id="chk-state" list="ayuntra-states-list" autoComplete="address-level1" {...register('state')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                <datalist id="ayuntra-states-list">
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st} />
                  ))}
                </datalist>
                {errors.state && <p className="text-xs text-red-700 mt-1">{errors.state.message}</p>}
              </div>
              <div>
                <label htmlFor="chk-pin" className="block text-xs font-semibold text-[#111D18] mb-1">PIN Code *</label>
                <input id="chk-pin" inputMode="numeric" maxLength={6} autoComplete="postal-code" {...register('postcode')} placeholder="560038" className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.postcode && <p className="text-xs text-red-700 mt-1">{errors.postcode.message}</p>}
              </div>
            </div>
          </section>

          {/* Payment Method */}
          <section className="rounded-2xl border border-[#E2D8C4] bg-white p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#0F241D]">2. Payment Method</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!razorpayEnabled}
                onClick={() => setPaymentMethod('razorpay')}
                className={`rounded-2xl border p-4 text-left transition-all ${
                  !razorpayEnabled
                    ? 'border-[#E2D8C4] opacity-50 cursor-not-allowed bg-[#F4EFE6]'
                    : paymentMethod === 'razorpay'
                      ? 'border-[#0F241D] bg-[#0F241D]/5 ring-2 ring-[#0F241D] cursor-pointer'
                      : 'border-[#D4CBB8] cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#0F241D]">Razorpay Secure</span>
                  <CreditCard className="h-5 w-5 text-[#9F5B2A]" />
                </div>
                <p className="text-xs text-[#4D5E57] mt-1">
                  {razorpayEnabled
                    ? 'UPI, Credit/Debit Cards, NetBanking • Zero extra fee'
                    : 'Currently disabled by store administrator'}
                </p>
              </button>

              <button
                type="button"
                disabled={!canUseCod}
                onClick={() => setPaymentMethod('cod')}
                className={`rounded-2xl border p-4 text-left transition-all ${
                  !canUseCod
                    ? 'border-[#E2D8C4] opacity-50 cursor-not-allowed bg-[#F4EFE6]'
                    : paymentMethod === 'cod'
                      ? 'border-[#0F241D] bg-[#0F241D]/5 ring-2 ring-[#0F241D] cursor-pointer'
                      : 'border-[#D4CBB8] cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#0F241D]">Cash on Delivery</span>
                  <Truck className="h-5 w-5 text-[#9F5B2A]" />
                </div>
                <p className="text-xs text-[#4D5E57] mt-1">
                  {!codEnabledSetting
                    ? 'COD is currently disabled in Store Settings'
                    : !codZoneAvailable
                      ? 'Not serviceable for the selected shipping state'
                      : 'Pay via Cash or UPI at doorstep (+₹49 COD handling)'}
                </p>
              </button>
            </div>
          </section>
        </div>

        {/* Summary */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#E2D8C4] bg-white p-6 space-y-4 lg:sticky lg:top-24">
            <h2 className="font-display text-xl font-bold text-[#0F241D]">Order Review</h2>
            {quoteError && (
              <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {quoteError}
              </div>
            )}
            <div className="divide-y divide-[#EFE7D8] max-h-60 overflow-y-auto">
              {quote.items.map((item) => (
                <div key={item.item_key} className="py-2.5 flex justify-between gap-2 text-sm">
                  <div>
                    <div className="font-semibold text-[#111D18]">{item.name}</div>
                    <div className="text-xs text-[#4D5E57]">
                      {item.variant_label ? `${item.variant_label} • ` : ''}Qty: {item.quantity}
                    </div>
                  </div>
                  <span className="font-bold text-[#0F241D]">{formatINR(item.line_total)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-3 border-t border-[#EFE7D8] text-sm text-[#4D5E57]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatINR(quote.subtotal)}</span>
              </div>
              {quote.discount_total > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({quote.coupon_code})</span>
                  <span>-{formatINR(quote.discount_total)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>GST (Server-Verified)</span>
                <span>{formatINR(quote.tax_total)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping ({quote.estimated_days || '2-4 days'})</span>
                <span>{quote.shipping_total === 0 ? 'FREE' : formatINR(quote.shipping_total)}</span>
              </div>
              {quote.cod_fee > 0 && (
                <div className="flex justify-between">
                  <span>COD Verification Fee</span>
                  <span>{formatINR(quote.cod_fee)}</span>
                </div>
              )}
              <div className="flex justify-between pt-3 border-t border-[#EFE7D8] text-lg font-bold text-[#0F241D]">
                <span>Payable Total</span>
                <span>{formatINR(quote.grand_total)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || cartBusy}
              className="min-h-[50px] w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0F241D] text-sm font-bold text-white hover:bg-[#18352B] cursor-pointer disabled:opacity-50"
            >
              <Lock className="h-4 w-4 text-[#E5BA68]" />
              <span>
                {submitting
                  ? 'Processing Order...'
                  : paymentMethod === 'razorpay'
                    ? `Pay ${formatINR(quote.grand_total)} via Razorpay`
                    : `Place COD Order (${formatINR(quote.grand_total)})`}
              </span>
            </button>

            <p className="text-[11px] text-center text-[#4D5E57] inline-flex items-center justify-center gap-1.5 w-full">
              <ShieldCheck className="h-4 w-4 text-[#3B6E5C]" />
              All prices, GST, coupons, and payment signatures are verified server-side.
            </p>
          </div>
        </div>
      </form>

      {/* Razorpay Payment Verification Modal */}
      <Modal
        open={Boolean(rzpSession && rzpModalOpen)}
        onClose={handleCloseGatewayModal}
        title="Razorpay Checkout Gateway"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-[#0F241D] text-[#FBF9F5] p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#E5BA68] font-semibold">AYUNTRA NUTRITION</div>
              <div className="text-sm font-medium mt-0.5">Order {rzpSession?.order_number}</div>
              <div className="text-[11px] text-[#BFD4CB] uppercase mt-0.5">
                Backend Status: {rzpSession?.backendStatus?.replace('_', ' ')}
              </div>
            </div>
            <div className="font-display text-2xl font-bold">
              {formatINR((rzpSession?.amount_paise || 0) / 100)}
            </div>
          </div>

          {rzpSession?.errorMessage && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
              <span>{rzpSession.errorMessage}</span>
            </div>
          )}

          <p className="text-xs text-[#4D5E57] leading-relaxed">
            Authorizing completes a signed Razorpay callback (`razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`) verified via HMAC-SHA256 on the backend before deducting stock.
          </p>

          <button
            type="button"
            disabled={submitting}
            onClick={completeRazorpayPayment}
            className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#C9933B] text-sm font-bold text-[#0F241D] hover:bg-[#E5BA68] cursor-pointer disabled:opacity-50"
          >
            {rzpSession?.gatewayState === 'failed' || rzpSession?.gatewayState === 'upi_timeout' ? (
              <>
                <RefreshCw className="h-4 w-4" />
                <span>{submitting ? 'Verifying Signature...' : 'Retry Authorization'}</span>
              </>
            ) : (
              <span>{submitting ? 'Verifying Signature...' : 'Authorize & Verify Payment'}</span>
            )}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#EFE7D8]">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleUpiTimeoutOrFailure(true)}
              className="text-xs font-semibold text-[#9F5B2A] hover:underline cursor-pointer disabled:opacity-50"
            >
              Simulate UPI Timeout
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleCloseGatewayModal}
              className="text-xs font-semibold text-[#4D5E57] hover:underline cursor-pointer disabled:opacity-50"
            >
              Cancel &amp; Save for Later
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
