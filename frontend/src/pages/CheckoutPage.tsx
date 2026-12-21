import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CreditCard, Lock, ShieldCheck, Truck } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useBootstrap } from '../hooks/useBootstrap';
import { useToast } from '../context/ToastContext';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { SeoHead } from '../components/ui/SeoHead';
import { Modal } from '../components/ui/Modal';
import type { CartState } from '../types/commerce';

const checkoutSchema = z.object({
  first_name: z.string().min(2, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().regex(/^\+?[0-9\s]{10,14}$/, 'Enter a valid 10-digit mobile number'),
  address_1: z.string().min(5, 'Street address is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  postcode: z.string().regex(/^[1-9][0-9]{5}$/, 'Valid 6-digit Indian PIN code required'),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export const CheckoutPage: React.FC = () => {
  const { cart, refreshCart } = useCart();
  const { user } = useAuth();
  const { data: bootstrap } = useBootstrap();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [quote, setQuote] = useState<CartState>(cart);
  const [submitting, setSubmitting] = useState(false);
  const [rzpSession, setRzpSession] = useState<{
    order_id: number;
    order_number: string;
    razorpay_order_id: string;
    amount_paise: number;
    contact_email?: string;
  } | null>(null);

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
        if (active) setQuote(data);
      } catch {
        setQuote(cart);
      }
    })();
    return () => {
      active = false;
    };
  }, [watchedState, paymentMethod, cart]);

  const onSubmit = async (values: CheckoutFormValues) => {
    setSubmitting(true);
    try {
      const { data } = await apiRequest<{
        order_id: number;
        order_number: string;
        payment_method: 'razorpay' | 'cod';
        razorpay_order_id?: string;
        amount_paise?: number;
        grand_total?: number;
      }>('/checkout/create-order', {
        method: 'POST',
        body: JSON.stringify({
          shipping_address: values,
          payment_method: paymentMethod,
        }),
      });

      if (data.payment_method === 'cod') {
        await refreshCart();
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
        });
      }
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Checkout failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const completeRazorpayPayment = async () => {
    if (!rzpSession) return;
    setSubmitting(true);
    try {
      // Simulate Razorpay checkout callback payload and verify HMAC-SHA256 on backend
      const { data: callbackPayload } = await apiRequest<{
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }>('/checkout/simulate-razorpay-callback', {
        method: 'POST',
        body: JSON.stringify({ razorpay_order_id: rzpSession.razorpay_order_id }),
      });

      const { data: verified } = await apiRequest<{ verified: boolean; order_number: string }>(
        '/checkout/verify-razorpay',
        {
          method: 'POST',
          body: JSON.stringify({
            order_id: rzpSession.order_id,
            ...callbackPayload,
          }),
        },
      );

      if (verified.verified) {
        const contactEmail = rzpSession.contact_email || '';
        setRzpSession(null);
        await refreshCart();
        if (contactEmail) {
          sessionStorage.setItem('ayuntra_last_order', JSON.stringify({ order: verified.order_number, contact: contactEmail }));
        }
        pushToast(`Payment verified! Order ${verified.order_number} confirmed.`);
        navigate(`/order-confirmation?order=${encodeURIComponent(verified.order_number)}&method=razorpay&contact=${encodeURIComponent(contactEmail)}`);
      }
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Payment verification failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.items.length === 0) {
    return (
      <div className="container-page py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#0F241D]">Your bag is empty</h1>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="rounded-full bg-[#0F241D] px-6 py-3 text-sm font-bold text-white cursor-pointer"
        >
          Return to Shop
        </button>
      </div>
    );
  }

  return (
    <div className="container-page py-8 sm:py-12">
      <SeoHead title="Secure Checkout | Ayuntra Nutrition" description="Complete your order via Razorpay UPI/Cards or Cash on Delivery." canonicalPath="/checkout" />
      <Breadcrumbs items={[{ label: 'Bag', to: '/cart' }, { label: 'Checkout' }]} />

      <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] mb-8">Secure Checkout</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {/* Shipping Details */}
          <section className="rounded-2xl border border-[#E2D8C4] bg-white p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#0F241D]">1. Shipping Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#111D18] mb-1">First Name *</label>
                <input {...register('first_name')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.first_name && <p className="text-xs text-red-700 mt-1">{errors.first_name.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111D18] mb-1">Last Name *</label>
                <input {...register('last_name')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.last_name && <p className="text-xs text-red-700 mt-1">{errors.last_name.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111D18] mb-1">Email Address *</label>
                <input type="email" {...register('email')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.email && <p className="text-xs text-red-700 mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111D18] mb-1">Mobile Number *</label>
                <input {...register('phone')} placeholder="9845012345" className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.phone && <p className="text-xs text-red-700 mt-1">{errors.phone.message}</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#111D18] mb-1">Street Address *</label>
                <input {...register('address_1')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.address_1 && <p className="text-xs text-red-700 mt-1">{errors.address_1.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111D18] mb-1">City *</label>
                <input {...register('city')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.city && <p className="text-xs text-red-700 mt-1">{errors.city.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111D18] mb-1">State *</label>
                <input {...register('state')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
                {errors.state && <p className="text-xs text-red-700 mt-1">{errors.state.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111D18] mb-1">PIN Code *</label>
                <input {...register('postcode')} placeholder="560038" className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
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
          <div className="rounded-2xl border border-[#E2D8C4] bg-white p-6 space-y-4 sticky top-24">
            <h2 className="font-display text-xl font-bold text-[#0F241D]">Order Review</h2>
            <div className="divide-y divide-[#EFE7D8] max-h-60 overflow-y-auto">
              {quote.items.map((item) => (
                <div key={item.item_key} className="py-2.5 flex justify-between gap-2 text-sm">
                  <div>
                    <div className="font-semibold text-[#111D18]">{item.name}</div>
                    <div className="text-xs text-[#4D5E57]">Qty: {item.quantity}</div>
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
              disabled={submitting}
              className="min-h-[50px] w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0F241D] text-sm font-bold text-white hover:bg-[#18352B] cursor-pointer disabled:opacity-50"
            >
              <Lock className="h-4 w-4 text-[#E5BA68]" />
              <span>
                {submitting
                  ? 'Processing...'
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
        open={Boolean(rzpSession)}
        onClose={() => setRzpSession(null)}
        title="Razorpay Checkout Gateway"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-[#0F241D] text-[#FBF9F5] p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#E5BA68] font-semibold">AYUNTRA NUTRITION</div>
              <div className="text-sm font-medium mt-0.5">Order {rzpSession?.order_number}</div>
            </div>
            <div className="font-display text-2xl font-bold">
              {formatINR((rzpSession?.amount_paise || 0) / 100)}
            </div>
          </div>
          <p className="text-xs text-[#4D5E57] leading-relaxed">
            Completing this step triggers a signed Razorpay callback (`razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`) verified via HMAC-SHA256 on the backend before inventory deduction.
          </p>
          <button
            type="button"
            disabled={submitting}
            onClick={completeRazorpayPayment}
            className="min-h-[48px] w-full rounded-full bg-[#C9933B] text-sm font-bold text-[#0F241D] hover:bg-[#E5BA68] cursor-pointer"
          >
            {submitting ? 'Verifying Signature...' : 'Authorize & Verify Payment'}
          </button>
        </div>
      </Modal>
    </div>
  );
};
