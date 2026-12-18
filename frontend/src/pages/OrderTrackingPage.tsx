import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Truck } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { SeoHead } from '../components/ui/SeoHead';
import { Badge } from '../components/ui/Badge';
import type { OrderRecord } from '../types/commerce';

export const OrderTrackingPage: React.FC = () => {
  const [params] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(params.get('order') || 'AYU-2026-1001');
  const [contact, setContact] = useState('customer@ayuntranutrition.com');
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await apiRequest<OrderRecord>('/orders/track', {
        method: 'POST',
        body: JSON.stringify({ order_number: orderNumber, contact }),
      });
      setOrder(data);
    } catch (err: unknown) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Unable to locate order');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container-page py-8 sm:py-12 max-w-3xl">
      <SeoHead title="Track Order | Ayuntra Nutrition" description="Live order and courier tracking." canonicalPath="/track-order" />
      <Breadcrumbs items={[{ label: 'Track Order' }]} />

      <div className="rounded-3xl border border-[#E2D8C4] bg-white p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <Truck className="h-7 w-7 text-[#C9933B]" />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Track Your Order</h1>
            <p className="text-xs sm:text-sm text-[#4D5E57]">Enter your order ID and billing email or phone number</p>
          </div>
        </div>

        <form onSubmit={handleLookup} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Order # (e.g. AYU-2026-1001)"
            className="sm:col-span-5 min-h-[46px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm"
            required
          />
          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Email or 10-digit phone"
            className="sm:col-span-5 min-h-[46px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm"
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-2 min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F241D] text-sm font-bold text-white cursor-pointer"
          >
            <Search className="h-4 w-4" /> Track
          </button>
        </form>

        {error && <p className="text-sm text-red-700 font-medium">{error}</p>}

        {order && (
          <div className="pt-4 border-t border-[#EFE7D8] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-display text-xl font-bold text-[#0F241D]">{order.order_number}</div>
                <div className="text-xs text-[#4D5E57]">
                  Total: {formatINR(order.grand_total)} • {order.courier_name || 'Standard Courier'} {order.tracking_number ? `(${order.tracking_number})` : ''}
                </div>
              </div>
              <Badge tone="success">{order.status}</Badge>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">Status Timeline</div>
              <ol className="space-y-3 border-l-2 border-[#C9933B] pl-4">
                {order.history.map((h) => (
                  <li key={h.id} className="text-sm">
                    <div className="font-semibold text-[#0F241D] capitalize">{h.to_status}</div>
                    <div className="text-xs text-[#4D5E57]">{h.note}</div>
                    <div className="text-[11px] text-[#4D5E57]/80 mt-0.5">
                      {new Date(h.created_at).toLocaleString('en-IN')}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
