import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, RefreshCw } from 'lucide-react';
import { apiRequest, formatINR } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import type { OrderRecord } from '../../types/commerce';

export const AdminOrdersPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [statusVal, setStatusVal] = useState('processing');
  const [tracking, setTracking] = useState('');
  const [courier, setCourier] = useState('BlueDart Express');

  const { data: orders = [] } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: async () => (await apiRequest<OrderRecord[]>('/admin/orders')).data,
  });

  const openOrder = (ord: OrderRecord) => {
    setActiveOrder(ord);
    setStatusVal(ord.status);
    setTracking(ord.tracking_number || '');
    setCourier(ord.courier_name || 'BlueDart Express');
  };

  const updateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    await apiRequest(`/admin/orders/${activeOrder.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: statusVal, tracking_number: tracking, courier_name: courier }),
    });
    await qc.invalidateQueries({ queryKey: ['admin-orders'] });
    pushToast(`Order ${activeOrder.order_number} updated to ${statusVal}`);
    setActiveOrder(null);
  };

  const processRefund = async (ord: OrderRecord) => {
    if (!window.confirm(`Issue full refund of ${formatINR(ord.grand_total)} for ${ord.order_number}?`)) return;
    await apiRequest(`/admin/orders/${ord.id}/refund`, {
      method: 'POST',
      body: JSON.stringify({ amount: ord.grand_total, reason: 'Admin issued refund' }),
    });
    await qc.invalidateQueries({ queryKey: ['admin-orders'] });
    pushToast('Refund recorded');
    setActiveOrder(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Order Management</h1>
        <p className="text-xs sm:text-sm text-[#4D5E57]">Manage fulfillment, AWB tracking numbers, status history, and refunds.</p>
      </div>

      <div className="rounded-2xl border border-[#E2D8C4] bg-white overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[680px]">
          <thead className="bg-[#FBF9F5] border-b border-[#E2D8C4] text-xs uppercase text-[#4D5E57]">
            <tr>
              <th className="p-3.5">Order #</th>
              <th className="p-3.5">Customer</th>
              <th className="p-3.5">Payment</th>
              <th className="p-3.5">Total</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE7D8]">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="p-3.5 font-bold text-[#0F241D]">{o.order_number}</td>
                <td className="p-3.5 text-xs sm:text-sm">
                  <div>{o.billing.first_name} {o.billing.last_name}</div>
                  <div className="text-xs text-[#4D5E57]">{o.billing.email}</div>
                </td>
                <td className="p-3.5 uppercase text-xs font-semibold">{o.payment_method}</td>
                <td className="p-3.5 font-bold">{formatINR(o.grand_total)}</td>
                <td className="p-3.5">
                  <Badge tone={o.status === 'cancelled' || o.status === 'refunded' ? 'danger' : 'success'}>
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
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={Boolean(activeOrder)} onClose={() => setActiveOrder(null)} title={`Order ${activeOrder?.order_number || ''}`} maxWidth="max-w-xl">
        {activeOrder && (
          <div className="space-y-4">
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
              </div>
              <div className="flex flex-wrap justify-between gap-2 pt-2">
                {activeOrder.status !== 'refunded' && (
                  <button
                    type="button"
                    onClick={() => processRefund(activeOrder)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-4 text-xs font-bold text-red-700 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Issue Refund
                  </button>
                )}
                <button type="submit" className="min-h-[40px] rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white cursor-pointer ml-auto">
                  Update Order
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
