import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Download, IndianRupee, Package, ShoppingCart, Users } from 'lucide-react';
import { apiRequest, formatINR, getAuthToken } from '../../lib/api';

interface AnalyticsPayload {
  total_revenue: number;
  total_orders: number;
  total_products: number;
  total_customers: number;
  low_stock_products: Array<{ id: number; name: string; stock_quantity: number }>;
  recent_logs: Array<{ id: number; actor_email: string; action: string; summary: string; created_at: string }>;
}

export const AdminDashboardPage: React.FC = () => {
  const { data } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: async () => (await apiRequest<AnalyticsPayload>('/admin/analytics')).data,
  });

  const downloadCsv = async (entity: 'products' | 'orders' | 'customers') => {
    const res = await fetch(`/wp-json/ayuntra/v1/admin/export/${entity}`, {
      headers: { Authorization: `Bearer ${getAuthToken() || ''}` },
    });
    const text = await res.text();
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ayuntra-${entity}.csv`;
    a.click();
  };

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
