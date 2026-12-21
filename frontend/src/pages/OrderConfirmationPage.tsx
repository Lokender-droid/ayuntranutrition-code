import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Package, ArrowRight, Printer } from 'lucide-react';
import { SeoHead } from '../components/ui/SeoHead';

export const OrderConfirmationPage: React.FC = () => {
  const [params] = useSearchParams();
  const orderNumber = params.get('order') || 'AYU-2026-CONFIRMED';
  const contact = params.get('contact') || '';
  const method = params.get('method') === 'cod' ? 'Cash on Delivery' : 'Razorpay Online (Verified)';

  const trackHref = contact
    ? `/track-order?order=${encodeURIComponent(orderNumber)}&contact=${encodeURIComponent(contact)}`
    : `/track-order?order=${encodeURIComponent(orderNumber)}`;

  return (
    <div className="container-page py-12 sm:py-20 max-w-2xl text-center space-y-6">
      <SeoHead title="Order Confirmed | Ayuntra Nutrition" description="Thank you for your order with Ayuntra Nutrition." />
      <div className="h-16 w-16 mx-auto rounded-full bg-emerald-100 text-emerald-800 inline-flex items-center justify-center">
        <CheckCircle2 className="h-9 w-9" />
      </div>
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-widest text-[#9F5B2A]">Ritual Confirmed</span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F241D]">
          Thank you for your order!
        </h1>
        <p className="text-sm sm:text-base text-[#4D5E57]">
          Order reference <strong className="text-[#0F241D]">{orderNumber}</strong> ({method}) has been received by our Bengaluru fulfillment hub.
        </p>
      </div>

      <div className="rounded-2xl border border-[#E2D8C4] bg-white p-6 text-left space-y-3">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#0F241D]">
          <Package className="h-5 w-5 text-[#C9933B]" />
          <span>Same-day dispatch on orders before 2:00 PM IST</span>
        </div>
        <p className="text-xs sm:text-sm text-[#4D5E57]">
          You can monitor real-time courier updates from your Customer Dashboard or the public Order Tracking page.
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
