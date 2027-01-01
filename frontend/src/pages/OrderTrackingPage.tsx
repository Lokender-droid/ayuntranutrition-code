import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, MapPin, Package, RefreshCw, Search, Truck } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { SeoHead } from '../components/ui/SeoHead';
import { Badge } from '../components/ui/Badge';
import type { OrderRecord } from '../types/commerce';

const STEPS = ['pending', 'processing', 'shipped', 'delivered'];

export const OrderTrackingPage: React.FC = () => {
  const [params] = useSearchParams();
  const savedLast = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('ayuntra_last_order') || 'null');
    } catch {
      return null;
    }
  })();

  const [orderNumber, setOrderNumber] = useState(
    params.get('order') || savedLast?.order || '',
  );
  const [contact, setContact] = useState(
    params.get('contact') || savedLast?.contact || '',
  );
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const performLookup = useCallback(async (num: string, contactVal: string) => {
    if (!num.trim() || !contactVal.trim()) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await apiRequest<OrderRecord>('/orders/track', {
        method: 'POST',
        body: JSON.stringify({ order_number: num.trim(), contact: contactVal.trim() }),
      });
      setOrder(data);
    } catch (err: unknown) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Unable to locate order');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialOrder = params.get('order') || savedLast?.order || '';
    const initialContact = params.get('contact') || savedLast?.contact || '';
    if (initialOrder && initialContact) {
      performLookup(initialOrder, initialContact);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLookup(orderNumber, contact);
  };

  const normalizedStatus = order?.status === 'on-hold' ? 'pending' : order?.status === 'completed' ? 'delivered' : order?.status;
  const activeStepIdx = order
    ? Math.max(0, STEPS.indexOf(normalizedStatus || 'pending'))
    : -1;
  const isTerminalCancel = order?.status === 'cancelled' || order?.status === 'refunded' || order?.status === 'failed';

  return (
    <div className="container-page py-8 sm:py-12 max-w-4xl">
      <SeoHead title="Track Order | Ayuntra Nutrition" description="Live order and courier tracking." canonicalPath="/track-order" />
      <Breadcrumbs items={[{ label: 'Track Order' }]} />

      <div className="rounded-3xl border border-[#E2D8C4] bg-white p-5 sm:p-8 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-2xl bg-[#0F241D] text-[#E5BA68] inline-flex items-center justify-center shrink-0">
              <Truck className="h-6 w-6" />
            </span>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Track Your Order</h1>
              <p className="text-xs sm:text-sm text-[#4D5E57]">Enter your order ID and billing email or 10-digit phone number</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleLookup} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Order # (e.g. AYU-2026-1234)"
            aria-label="Order Number"
            className="sm:col-span-5 min-h-[46px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm"
            required
          />
          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Email or 10-digit phone"
            aria-label="Billing email or phone"
            className="sm:col-span-5 min-h-[46px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm"
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-2 min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F241D] text-sm font-bold text-white hover:bg-[#18352B] cursor-pointer disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            <span>{loading ? '...' : 'Track'}</span>
          </button>
        </form>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 font-medium">
            {error}
          </div>
        )}

        {order && (
          <div className="pt-5 border-t border-[#EFE7D8] space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-display text-xl sm:text-2xl font-bold text-[#0F241D]">
                    {order.order_number}
                  </span>
                  <Badge tone={isTerminalCancel ? 'danger' : normalizedStatus === 'pending' ? 'gold' : 'success'}>
                    {order.status}
                  </Badge>
                  {order.payment_status && (
                    <Badge
                      tone={
                        order.payment_status === 'paid'
                          ? 'success'
                          : order.payment_status === 'failed' || order.payment_status === 'upi_timeout' || order.payment_status === 'refunded'
                            ? 'danger'
                            : 'gold'
                      }
                    >
                      Payment: {order.payment_status === 'cod_pending' ? 'COD' : order.payment_status.replace('_', ' ')}
                    </Badge>
                  )}
                </div>
                <div className="text-xs sm:text-sm text-[#4D5E57] mt-1">
                  Total: <strong className="text-[#0F241D]">{formatINR(order.grand_total)}</strong> •{' '}
                  {order.payment_method.toUpperCase()} •{' '}
                  {order.courier_name || 'Standard Express'}{' '}
                  {order.tracking_number ? `(AWB: ${order.tracking_number})` : ''}
                </div>
              </div>

              <button
                type="button"
                onClick={() => performLookup(order.order_number, contact)}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#D4CBB8] px-3.5 text-xs font-semibold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh Status
              </button>
            </div>

            {/* Visual Milestone Stepper */}
            {!isTerminalCancel && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                {[
                  { key: 'pending', label: 'Order Placed' },
                  { key: 'processing', label: 'Packed & Verified' },
                  { key: 'shipped', label: 'In Transit' },
                  { key: 'delivered', label: 'Delivered' },
                ].map((step, idx) => {
                  const done = idx <= activeStepIdx;
                  return (
                    <div
                      key={step.key}
                      className={`rounded-xl border p-3 flex items-center gap-2.5 ${
                        done ? 'border-[#3B6E5C] bg-emerald-50/70 text-[#0F241D]' : 'border-[#E2D8C4] bg-[#FBF9F5] text-[#4D5E57]'
                      }`}
                    >
                      <CheckCircle2 className={`h-4 w-4 shrink-0 ${done ? 'text-[#3B6E5C]' : 'opacity-30'}`} />
                      <span className="text-xs font-bold">{step.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Items & Shipping */}
              <div className="rounded-2xl bg-[#FBF9F5] border border-[#E2D8C4] p-4 space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9F5B2A] mb-2">
                    <Package className="h-3.5 w-3.5" /> Items Ordered
                  </div>
                  <div className="space-y-2 text-xs sm:text-sm">
                    {order.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[#0F241D]">
                            {it.name} × {it.quantity}
                          </div>
                          {it.variant_label && <div className="text-[11px] text-[#4D5E57]">{it.variant_label}</div>}
                          {it.addons && it.addons.length > 0 && (
                            <div className="text-[11px] text-[#9F5B2A]">
                              + {it.addons.map((a) => a.title).join(', ')}
                            </div>
                          )}
                        </div>
                        <span className="font-bold text-[#0F241D] shrink-0">
                          {formatINR(it.line_total ?? it.total ?? 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E2D8C4]">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9F5B2A] mb-1">
                    <MapPin className="h-3.5 w-3.5" /> Delivery Destination
                  </div>
                  <p className="text-xs text-[#4D5E57] leading-relaxed">
                    {order.billing.first_name} {order.billing.last_name}
                    <br />
                    {order.billing.address_1}, {order.billing.city}, {order.billing.state} {order.billing.postcode}
                  </p>
                </div>
              </div>

              {/* Status Timeline */}
              <div className="rounded-2xl bg-[#FBF9F5] border border-[#E2D8C4] p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">Status Timeline</div>
                <ol className="space-y-3 border-l-2 border-[#C9933B] pl-4">
                  {(order.history || []).length === 0 ? (
                    <li className="text-xs text-[#4D5E57]">Order received — tracking updates will appear here.</li>
                  ) : (
                    order.history.map((h) => (
                      <li key={h.id} className="text-sm">
                        <div className="font-semibold text-[#0F241D] capitalize">{h.to_status}</div>
                        <div className="text-xs text-[#4D5E57]">{h.note}</div>
                        <div className="text-[11px] text-[#4D5E57]/80 mt-0.5">
                          {new Date(h.created_at).toLocaleString('en-IN')}
                        </div>
                      </li>
                    ))
                  )}
                </ol>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
