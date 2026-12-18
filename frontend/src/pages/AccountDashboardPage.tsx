import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, Package, Shield, User as UserIcon } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SeoHead } from '../components/ui/SeoHead';
import { Badge } from '../components/ui/Badge';
import type { OrderRecord } from '../types/commerce';

export const AccountDashboardPage: React.FC = () => {
  const { user, loading, logout, refreshUser, hasCapability } = useAuth();
  const { pushToast } = useToast();
  const qc = useQueryClient();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);

  const { data: orders = [] } = useQuery({
    queryKey: ['account-orders', user?.id],
    queryFn: async () => (await apiRequest<OrderRecord[]>('/account/orders')).data,
    enabled: Boolean(user),
  });

  if (loading) return <div className="container-page py-16">Loading account...</div>;
  if (!user) return <Navigate to="/login" replace />;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: name || user.name, phone: phone || user.phone }),
      });
      await refreshUser();
      pushToast('Profile updated');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const cancelOrder = async (orderId: number) => {
    if (!window.confirm('Cancel this order and restore items to stock?')) return;
    try {
      await apiRequest(`/account/orders/${orderId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by customer from dashboard' }),
      });
      await qc.invalidateQueries({ queryKey: ['account-orders', user.id] });
      pushToast('Order cancelled');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Cannot cancel order', 'error');
    }
  };

  return (
    <div className="container-page py-8 sm:py-12">
      <SeoHead title="Customer Dashboard | Ayuntra Nutrition" description="Manage your profile and orders." canonicalPath="/account" />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D]">Welcome, {user.name}</h1>
          <p className="text-sm text-[#4D5E57]">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasCapability('ayuntra_access_admin') && (
            <Link
              to="/admin"
              className="min-h-[42px] inline-flex items-center gap-2 rounded-full bg-[#C9933B] px-5 text-xs sm:text-sm font-bold text-[#0F241D]"
            >
              <Shield className="h-4 w-4" /> Open Admin CMS
            </Link>
          )}
          <button
            type="button"
            onClick={logout}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-full border border-[#0F241D]/25 px-5 text-xs sm:text-sm font-semibold text-[#0F241D] cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Profile */}
        <div className="lg:col-span-4">
          <form onSubmit={saveProfile} className="rounded-2xl border border-[#E2D8C4] bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#0F241D] font-display text-xl font-bold">
              <UserIcon className="h-5 w-5 text-[#C9933B]" />
              <span>Profile Details</span>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name</label>
              <input
                defaultValue={user.name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone</label>
              <input
                defaultValue={user.phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] w-full rounded-full bg-[#0F241D] text-sm font-bold text-white cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>

        {/* Orders */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-2 font-display text-xl font-bold text-[#0F241D]">
            <Package className="h-5 w-5 text-[#C9933B]" />
            <span>Your Orders ({orders.length})</span>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-2xl border border-[#E2D8C4] bg-white p-8 text-center space-y-3">
              <p className="text-sm text-[#4D5E57]">You haven’t placed any orders yet.</p>
              <Link to="/shop" className="inline-flex rounded-full bg-[#0F241D] px-6 py-2.5 text-xs font-bold text-white">
                Shop Formulations
              </Link>
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="rounded-2xl border border-[#E2D8C4] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-lg font-bold text-[#0F241D]">{ord.order_number}</div>
                    <div className="text-xs text-[#4D5E57]">
                      {new Date(ord.created_at).toLocaleDateString('en-IN')} • {ord.payment_method.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={ord.status === 'cancelled' ? 'danger' : 'success'}>{ord.status}</Badge>
                    <span className="font-bold text-base text-[#0F241D]">{formatINR(ord.grand_total)}</span>
                  </div>
                </div>

                <div className="text-xs sm:text-sm text-[#4D5E57] space-y-1">
                  {ord.items.map((it, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span>{it.name} × {it.quantity}</span>
                      <span>{formatINR(it.line_total ?? it.total ?? 0)}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-[#EFE7D8] flex flex-wrap items-center justify-between gap-2 text-xs">
                  {ord.tracking_number ? (
                    <span className="font-semibold text-[#3B6E5C]">
                      {ord.courier_name}: {ord.tracking_number}
                    </span>
                  ) : (
                    <span className="text-[#4D5E57]">Awaiting courier pickup</span>
                  )}
                  {['pending', 'processing', 'on-hold'].includes(ord.status) && (
                    <button
                      type="button"
                      onClick={() => cancelOrder(ord.id)}
                      className="text-red-700 font-semibold hover:underline cursor-pointer"
                    >
                      Cancel Order
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
