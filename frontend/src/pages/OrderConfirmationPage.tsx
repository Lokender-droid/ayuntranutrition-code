import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, Package, ArrowRight, Printer } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { SeoHead } from '../components/ui/SeoHead';

export const OrderConfirmationPage: React.FC = () => {
  const [params] = useSearchParams();
  const orderNumber = params.get('order') || '';
  const contact = params.get('contact') || '';

  const { data: backendStatus, isLoading } = useQuery({
    queryKey: ['checkout-order-status', orderNumber],
    queryFn: async () =>
      (
        await apiRequest<{
          order_number: string;
          status: string;
          payment_status: string;
          payment_method: string;
          grand_total: number;
        }>(`/checkout/order-status?order=${encodeURIComponent(orderNumber)}`)
      ).data,
    enabled: Boolean(orderNumber),
  });

  const displayOrder = backendStatus?.order_number || orderNumber || 'AYU-2026-CONFIRMED';
  const payStatus = backendStatus?.payment_status;
  const isPaidOrCod = !payStatus || payStatus === 'paid' || payStatus === 'cod_pending';
  const methodLabel =
    (backendStatus?.payment_method || params.get('method')) === 'cod'
      ? 'Cash on Delivery'
      : payStatus === 'paid'
        ? 'Razorpay Online (Backend Verified)'
        : payStatus
          ? `Razorpay (${payStatus.replace('_', ' ')})`
          : 'Razorpay Online';

  const trackHref = contact
    ? `/track-order?order=${encodeURIComponent(displayOrder)}&contact=${encodeURIComponent(contact)}`
    : `/track-order?order=${encodeURIComponent(displayOrder)}`;

  return (
    <div className="container-page py-12 sm:py-20 max-w-2xl text-center space-y-6">
      <SeoHead
        title="Order Confirmed | Ayuntra Nutrition"
        description="Thank you for your order with Ayuntra Nutrition."
        canonicalPath="/order-confirmation"
        robots="noindex, nofollow"
      />
      <div
        className={`h-16 w-16 mx-auto rounded-full inline-flex items-center justify-center ${
          isPaidOrCod ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
        }`}
      >
        {isPaidOrCod ? <CheckCircle2 className="h-9 w-9" /> : <Clock className="h-9 w-9" />}
      </div>
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-widest text-[#9F5B2A]">
          {isPaidOrCod ? 'Order Confirmed' : 'Payment Pending Verification'}
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F241D]">
          {isPaidOrCod ? 'Thank you for your order!' : 'Awaiting Payment Confirmation'}
        </h1>
        <p className="text-sm sm:text-base text-[#4D5E57]">
          Order reference <strong className="text-[#0F241D]">{displayOrder}</strong> ({isLoading ? 'verifying...' : methodLabel}
          {backendStatus?.grand_total ? ` • ${formatINR(backendStatus.grand_total)}` : ''}).
        </p>
      </div>

      <div className="rounded-2xl border border-[#E2D8C4] bg-white p-6 text-left space-y-3">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#0F241D]">
          <Package className="h-5 w-5 text-[#C9933B]" />
          <span>
            Current Backend Order Status:{' '}
            <span className="uppercase text-[#9F5B2A]">{backendStatus?.status || 'confirmed'}</span>
          </span>
        </div>
        <p className="text-xs sm:text-sm text-[#4D5E57]">
          Same-day dispatch on confirmed orders before 2:00 PM IST. Monitor real-time updates from your Customer Dashboard or Order Tracking page.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          to={trackHref}
          className="min-h-[46px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#0F241D] px-6 text-sm font-bold text-white"
        >
          Track Order <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          to="/shop"
          className="min-h-[46px] w-full sm:w-auto inline-flex items-center justify-center rounded-full border border-[#0F241D]/25 px-6 text-sm font-semibold text-[#0F241D]"
        >
          Continue Shopping
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[46px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-[#D4CBB8] bg-white px-5 text-sm font-semibold text-[#0F241D] cursor-pointer"
        >
          <Printer className="h-4 w-4" /> Print Receipt
        </button>
      </div>
    </div>
  );
};
