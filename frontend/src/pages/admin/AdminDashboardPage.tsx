import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BellRing, Download, IndianRupee, Package, ShoppingCart, Users } from 'lucide-react';
import { apiRequest, formatINR, getAuthToken } from '../../lib/api';
import { Badge } from '../../components/ui/Badge';
import type { OrderNotificationItem } from '../../types/commerce';

interface AnalyticsPayload {
  total_revenue: number;
  total_orders: number;
  unseen_orders_count?: number;
  pending_orders_count?: number;
  processing_orders_count?: number;
  total_products: number;
  total_customers: number;
  low_stock_products: Array<{ id: number; name: string; stock_quantity: number }>;
  recent_orders?: OrderNotificationItem[];
  recent_logs: Array<{ id: number; actor_email: string; action: string; summary: string; created_at: string }>;
}

export const AdminDashboardPage: React.FC = () => {
  const { data } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: async () => (await apiRequest<AnalyticsPayload>('/admin/analytics')).data,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const downloadCsv = async (entity: 'products' | 'orders' | 'customers') => {
    const restBase = window.__AYUNTRA_BOOTSTRAP__?.restUrl?.replace(/\/$/, '') || '/wp-json/ayuntra/v1';
    const headers: Record<string, string> = {};
    const token = getAuthToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (window.__AYUNTRA_BOOTSTRAP__?.nonce) headers['X-WP-Nonce'] = window.__AYUNTRA_BOOTSTRAP__.nonce;
    const res = await fetch(`${restBase}/admin/export/${entity}`, {
      headers,
      credentials: 'include',
    });
    const text = await res.text();
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ayuntra-${entity}.csv`;
    a.click();
  };

  const unseenOrdersCount = data?.unseen_orders_count || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Operations Overview</h1>
          <p className="text-xs sm:text-sm text-[#4D5E57]">Real-time WooCommerce & Ayuntra CMS telemetry</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['products', 'orders', 'customers'] as const).map((entity) => (
            <button
              key={entity}
              type="button"
              onClick={() => downloadCsv(entity)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#D4CBB8] bg-white px-4 text-xs font-semibold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer capitalize"
            >
              <Download className="h-3.5 w-3.5" /> Export {entity}
            </button>
          ))}
        </div>
      </div>

      {/* Live New Orders Alert Banner */}
      {unseenOrdersCount > 0 && (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0">
              <BellRing className="h-5 w-5 text-amber-800" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#0F241D]">
                {unseenOrdersCount} new purchase{unseenOrdersCount > 1 ? 's' : ''} received!
              </div>
              <div className="text-xs text-[#4D5E57]">
                Check customer details, payment status, and dispatch orders from Order Management.
              </div>
            </div>
          </div>
          <Link
            to="/admin/orders"
            className="inline-flex items-center justify-center min-h-[38px] rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white hover:bg-[#193A2E] shrink-0"
          >
            View New Orders →
          </Link>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Net Revenue', value: formatINR(data?.total_revenue || 0), icon: IndianRupee },
          { label: 'Total Orders', value: String(data?.total_orders || 0), icon: ShoppingCart },
          { label: 'Active Formulations', value: String(data?.total_products || 0), icon: Package },
          { label: 'Registered Customers', value: String(data?.total_customers || 0), icon: Users },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-[#E2D8C4] bg-white p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#4D5E57]">
              <span>{kpi.label}</span>
              <kpi.icon className="h-4 w-4 text-[#C9933B]" />
            </div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Recent Purchases Table */}
      <div className="rounded-2xl border border-[#E2D8C4] bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-[#0F241D]">
            <ShoppingCart className="h-5 w-5 text-[#C9933B]" />
            <span>Recent Purchases</span>
          </div>
          <Link to="/admin/orders" className="text-xs font-bold text-[#0F241D] hover:underline">
            Open Orders →
          </Link>
        </div>

        {(data?.recent_orders || []).length === 0 ? (
          <p className="text-xs text-[#4D5E57] py-4">No orders placed yet. As soon as a customer purchases, it will appear here automatically.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm min-w-[640px]">
              <thead className="border-b border-[#EFE7D8] text-[11px] uppercase text-[#4D5E57]">
                <tr>
                  <th className="py-2 pr-3">Order</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Products</th>
                  <th className="py-2 pr-3">Payment</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7D8]">
                {(data?.recent_orders || []).map((ord) => (
                  <tr key={ord.id} className={ord.is_new ? 'bg-amber-50/50' : ''}>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[#0F241D]">{ord.order_number}</span>
                        {ord.is_new && (
                          <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                            New
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#4D5E57]">
                        {new Date(ord.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#111D18]">{ord.customer_name}</div>
                      <div className="text-[11px] text-[#4D5E57]">{ord.customer_phone || ord.customer_email}</div>
                    </td>
                    <td className="py-2.5 pr-3 max-w-[220px] truncate text-[#111D18]">{ord.items_summary}</td>
                    <td className="py-2.5 pr-3">
                      <Badge
                        tone={
                          ord.payment_status === 'paid'
                            ? 'success'
                            : ord.payment_status === 'failed' || ord.payment_status === 'upi_timeout' || ord.payment_status === 'refunded'
                              ? 'danger'
                              : 'gold'
                        }
                      >
                        {ord.payment_status === 'cod_pending' ? 'COD' : ord.payment_status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-[#0F241D]">{formatINR(ord.grand_total)}</td>
                    <td className="py-2.5 text-right">
                      <Link
                        to={`/admin/orders?order=${ord.id}`}
                        className="inline-flex rounded-full bg-[#EFE7D8] px-3 py-1 text-xs font-bold text-[#0F241D] hover:bg-[#E2D8C4]"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-5 space-y-3">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-[#0F241D]">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <span>Low Stock Watch (&lt; 60 units)</span>
          </div>
          <div className="divide-y divide-[#EFE7D8] text-sm">
            {(data?.low_stock_products || []).map((p) => (
              <div key={p.id} className="py-2.5 flex justify-between items-center">
                <span className="font-medium text-[#111D18]">{p.name}</span>
                <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                  {p.stock_quantity} left
                </span>
              </div>
            ))}
            {(!data?.low_stock_products || data.low_stock_products.length === 0) && (
              <p className="text-xs text-[#4D5E57] py-4">All formulations are well-stocked.</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#0F241D]">Recent Audit Activity</h2>
          <div className="divide-y divide-[#EFE7D8] text-xs sm:text-sm">
            {(data?.recent_logs || []).map((log) => (
              <div key={log.id} className="py-2.5 flex justify-between gap-3">
                <div>
                  <div className="font-semibold text-[#111D18]">{log.summary}</div>
                  <div className="text-xs text-[#4D5E57]">{log.actor_email} • {log.action}</div>
                </div>
                <span className="text-[11px] text-[#4D5E57] shrink-0">
                  {new Date(log.created_at).toLocaleTimeString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
