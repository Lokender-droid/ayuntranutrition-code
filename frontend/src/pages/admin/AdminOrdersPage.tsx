import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, Eye, RefreshCw, Search } from 'lucide-react';
import { apiRequest, formatApiError, formatINR } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import type { OrderNotificationsPayload, OrderRecord } from '../../types/commerce';

export const AdminOrdersPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusVal, setStatusVal] = useState('processing');
  const [tracking, setTracking] = useState('');
  const [courier, setCourier] = useState('BlueDart Express');
  const [note, setNote] = useState('');
  const [isPublicNote, setIsPublicNote] = useState(true);
  const [orderBusy, setOrderBusy] = useState(false);

  const { data: orders = [], isLoading: ordersLoading, isError: ordersError, error: ordersErrObj, refetch: refetchOrders } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: async () => (await apiRequest<OrderRecord[]>('/admin/orders')).data,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const { data: notifData } = useQuery({
    queryKey: ['admin-order-notifications'],
    queryFn: async () => (await apiRequest<OrderNotificationsPayload>('/admin/order-notifications')).data,
    staleTime: 5_000,
  });

  const lastSeenOrderId = notifData?.last_seen_order_id ?? Infinity;
  const unseenCount = notifData?.unseen_count || 0;

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      const fullName = `${o.billing?.first_name || ''} ${o.billing?.last_name || ''}`.toLowerCase();
      const itemNames = (o.items || []).map((i) => i.name.toLowerCase()).join(' ');
      return (
        o.order_number.toLowerCase().includes(q) ||
        fullName.includes(q) ||
        itemNames.includes(q) ||
        (o.billing?.email || '').toLowerCase().includes(q) ||
        (o.billing?.phone || '').toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, searchQuery]);

  const openOrder = (ord: OrderRecord) => {
    setActiveOrder(ord);
    setStatusVal(ord.status);
    setTracking(ord.tracking_number || '');
    setCourier(ord.courier_name || 'BlueDart Express');
    setNote('');
    setIsPublicNote(true);
  };

  // Auto-open order modal when navigated from notification bell (?order=<id>)
  useEffect(() => {
    const orderParam = searchParams.get('order');
    if (!orderParam || orders.length === 0) return;
    const target = orders.find((o) => String(o.id) === orderParam);
    if (target) {
      openOrder(target);
      const next = new URLSearchParams(searchParams);
      next.delete('order');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, orders, setSearchParams]);

  const markAllSeen = async () => {
    try {
      await apiRequest('/admin/order-notifications/mark-seen', {
        method: 'POST',
        body: JSON.stringify({ last_order_id: notifData?.latest_order_id || 0 }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-order-notifications'] });
      await qc.invalidateQueries({ queryKey: ['admin-analytics'] });
      pushToast('All orders marked as seen');
    } catch {
      pushToast('Could not mark orders as seen', 'error');
    }
  };

  const updateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder || orderBusy) return;
    setOrderBusy(true);
    try {
      await apiRequest(`/admin/orders/${activeOrder.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: statusVal,
          tracking_number: tracking,
          courier_name: courier,
          note: note || undefined,
          is_public: isPublicNote,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-orders'] });
      await qc.invalidateQueries({ queryKey: ['account-orders'] });
      await qc.invalidateQueries({ queryKey: ['admin-order-notifications'] });
      pushToast(`Order ${activeOrder.order_number} updated to ${statusVal}`);
      setActiveOrder(null);
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Could not update order'), 'error');
    } finally {
      setOrderBusy(false);
    }
  };

  const processRefund = async (ord: OrderRecord) => {
    if (orderBusy || !window.confirm(`Issue full refund of ${formatINR(ord.grand_total)} for ${ord.order_number}?`)) return;
    setOrderBusy(true);
    try {
      await apiRequest(`/admin/orders/${ord.id}/refund`, {
        method: 'POST',
        body: JSON.stringify({ amount: ord.grand_total, reason: 'Admin issued refund' }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-orders'] });
      await qc.invalidateQueries({ queryKey: ['account-orders'] });
      await qc.invalidateQueries({ queryKey: ['admin-order-notifications'] });
      pushToast('Refund recorded');
      setActiveOrder(null);
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Refund failed'), 'error');
    } finally {
      setOrderBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Order Management</h1>
          <p className="text-xs sm:text-sm text-[#4D5E57]">Manage fulfillment, AWB tracking numbers, status history, and refunds. Auto-refreshes every 15s.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {unseenCount > 0 && (
            <button
              type="button"
              onClick={markAllSeen}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-4 text-xs font-bold text-amber-900 hover:bg-amber-200 cursor-pointer shrink-0"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark {unseenCount} new seen
            </button>
          )}
          <div className="relative flex-1 sm:flex-none sm:w-64">
            <Search className="h-4 w-4 text-[#4D5E57] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order #, product, phone..."
              className="w-full min-h-[40px] rounded-full border border-[#D4CBB8] bg-white pl-9 pr-3 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Status Filter Tabs (EC-20) */}
      <div className="flex flex-wrap gap-2">
        {['all', 'pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold capitalize cursor-pointer ${
              statusFilter === st ? 'bg-[#0F241D] text-white' : 'bg-[#EFE7D8] text-[#111D18] hover:bg-[#E2D8C4]'
            }`}
          >
            {st} ({st === 'all' ? orders.length : orders.filter((o) => o.status === st).length})
          </button>
        ))}
      </div>

      {ordersError ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-red-900">{formatApiError(ordersErrObj, 'Failed to load orders')}</p>
          <button type="button" onClick={() => refetchOrders()} className="min-h-[38px] rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white cursor-pointer">
            Retry
          </button>
        </div>
      ) : ordersLoading ? (
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-8 text-center text-sm text-[#4D5E57]">
          Loading orders...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-10 text-center text-sm text-[#4D5E57]">
          No orders found matching this filter.
        </div>
      ) : (
      <div className="rounded-2xl border border-[#E2D8C4] bg-white overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[820px]">
          <thead className="bg-[#FBF9F5] border-b border-[#E2D8C4] text-xs uppercase text-[#4D5E57]">
            <tr>
              <th className="p-3.5">Order #</th>
              <th className="p-3.5">Customer</th>
              <th className="p-3.5">Products Purchased</th>
              <th className="p-3.5">Payment</th>
              <th className="p-3.5">Total</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE7D8]">
            {filteredOrders.map((o) => {
              const isNew = Number(o.id) > lastSeenOrderId;
              const items = o.items || [];
              const firstName = items[0]?.name || '—';
              const itemSummary =
                items.length > 1
                  ? `${firstName} + ${items.length - 1} more`
                  : items[0]
                    ? `${firstName}${items[0].quantity > 1 ? ` × ${items[0].quantity}` : ''}`
                    : '—';
              return (
                <tr key={o.id} className={isNew ? 'bg-amber-50/50' : ''}>
                  <td className="p-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[#0F241D]">{o.order_number}</span>
                      {isNew && (
                        <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          New
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#4D5E57]">
                      {new Date(o.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </td>
                  <td className="p-3.5 text-xs sm:text-sm">
                    <div className="font-medium text-[#111D18]">{o.billing.first_name} {o.billing.last_name}</div>
                    <div className="text-xs text-[#4D5E57]">{o.billing.phone || o.billing.email}</div>
                  </td>
                  <td className="p-3.5 text-xs max-w-[220px]">
                    <div className="truncate font-medium text-[#111D18]" title={items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}>
                      {itemSummary}
                    </div>
                  </td>
                  <td className="p-3.5 text-xs">
                    <div className="uppercase font-semibold text-[#0F241D]">{o.payment_method}</div>
                    <div className={`text-[11px] font-semibold capitalize ${
                      o.payment_status === 'paid' ? 'text-emerald-700' : o.payment_status === 'failed' || o.payment_status === 'upi_timeout' ? 'text-red-600' : 'text-amber-700'
                    }`}>
                      {(o.payment_status || 'pending').replace('_', ' ')}
                    </div>
                  </td>
                  <td className="p-3.5 font-bold">{formatINR(o.grand_total)}</td>
                  <td className="p-3.5">
                    <Badge tone={o.status === 'cancelled' || o.status === 'refunded' ? 'danger' : o.status === 'pending' ? 'gold' : 'success'}>
                      {o.status}
                    </Badge>
                  </td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => openOrder(o)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3.5 py-1.5 text-xs font-bold text-[#0F241D] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" /> Inspect
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      )}

      <Modal open={Boolean(activeOrder)} onClose={() => setActiveOrder(null)} title={`Order ${activeOrder?.order_number || ''}`} maxWidth="max-w-xl">
        {activeOrder && (
          <div className="space-y-4">
            {/* Purchased Products & Shipping Info */}
            <div className="rounded-xl border border-[#E2D8C4] bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-[#0F241D]">
                    {activeOrder.billing.first_name} {activeOrder.billing.last_name}
                  </div>
                  <div className="text-[#4D5E57]">
                    {activeOrder.billing.phone} • {activeOrder.billing.email}
                  </div>
                  <div className="text-[#4D5E57] mt-0.5">
                    {[activeOrder.billing.address_1, activeOrder.billing.city, activeOrder.billing.state, activeOrder.billing.postcode].filter(Boolean).join(', ')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-[#0F241D]">{formatINR(activeOrder.grand_total)}</div>
                  <div className="text-[11px] uppercase font-semibold text-[#4D5E57]">
                    {activeOrder.payment_method} • {(activeOrder.payment_status || 'pending').replace('_', ' ')}
                  </div>
                </div>
              </div>

              <div className="border-t border-[#EFE7D8] pt-2.5 space-y-1.5">
                <div className="text-[11px] font-bold uppercase text-[#9F5B2A]">Items Purchased</div>
                {(activeOrder.items || []).map((item, idx) => (
                  <div key={idx} className="flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-[#111D18]">{item.name}</span>
                      {item.variant_label ? <span className="text-[#4D5E57]"> ({item.variant_label})</span> : null}
                      <span className="text-[#4D5E57]"> × {item.quantity}</span>
                      {item.addons && item.addons.length > 0 && (
                        <div className="text-[11px] text-[#4D5E57]">
                          Add-ons: {item.addons.map((a) => a.title).join(', ')}
                        </div>
                      )}
                    </div>
                    <span className="font-semibold text-[#0F241D] shrink-0">
                      {formatINR(item.line_total ?? item.total ?? (item.price || 0) * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={updateStatus} className="space-y-3 rounded-xl bg-[#FBF9F5] border border-[#E2D8C4] p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Status</label>
                  <select value={statusVal} onChange={(e) => setStatusVal(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm bg-white">
                    {['pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Courier</label>
                  <input value={courier} onChange={(e) => setCourier(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Tracking Number (AWB)</label>
                  <input value={tracking} onChange={(e) => setTracking(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Activity Note</label>
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional shipment or internal handoff note..."
                    className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                  />
                  <label className="mt-2 inline-flex items-center gap-2 text-xs text-[#4D5E57] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPublicNote}
                      onChange={(e) => setIsPublicNote(e.target.checked)}
                      className="h-4 w-4 accent-[#0F241D]"
                    />
                    Visible to customer on Order Tracking (uncheck for internal staff note)
                  </label>
                </div>
              </div>
              <div className="flex flex-wrap justify-between gap-2 pt-2">
                {activeOrder.status !== 'refunded' && (
                  <button
                    type="button"
                    disabled={orderBusy}
                    onClick={() => processRefund(activeOrder)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-4 text-xs font-bold text-red-700 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Issue Refund
                  </button>
                )}
                <button
                  type="submit"
                  disabled={orderBusy}
                  className="min-h-[40px] rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white cursor-pointer ml-auto disabled:opacity-50"
                >
                  {orderBusy ? 'Updating...' : 'Update Order'}
                </button>
              </div>
            </form>

            <div>
              <div className="text-xs font-bold uppercase text-[#9F5B2A] mb-2">History Log</div>
              <ul className="space-y-1.5 text-xs text-[#4D5E57]">
                {activeOrder.history.map((h) => (
                  <li key={h.id}>
                    <strong className="text-[#0F241D]">{h.to_status}</strong> — {h.note} ({new Date(h.created_at).toLocaleString('en-IN')})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
