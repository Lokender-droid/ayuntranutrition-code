import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, FileText, KeyRound, LogOut, MapPin, Package, Printer, Shield, User as UserIcon } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SeoHead } from '../components/ui/SeoHead';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import type { OrderRecord } from '../types/commerce';

export const AccountDashboardPage: React.FC = () => {
  const { user, loading, logout, refreshUser, hasCapability } = useAuth();
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const location = useLocation();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState({
    address_1: user?.address?.address_1 || '',
    city: user?.address?.city || '',
    state: user?.address?.state || '',
    postcode: user?.address?.postcode || '',
  });
  const [saving, setSaving] = useState(false);
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);
  const [retrySession, setRetrySession] = useState<{
    order_id: number;
    order_number: string;
    razorpay_order_id: string;
    amount_paise: number;
  } | null>(null);
  const [retryBusy, setRetryBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setAddress({
        address_1: user.address?.address_1 || '',
        city: user.address?.city || '',
        state: user.address?.state || '',
        postcode: user.address?.postcode || '',
      });
    }
  }, [user]);

  const { data: orders = [] } = useQuery({
    queryKey: ['account-orders', user?.id],
    queryFn: async () => (await apiRequest<OrderRecord[]>('/account/orders')).data,
    enabled: Boolean(user),
  });

  if (loading) return <div className="container-page py-16">Loading account...</div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name || user.name,
          phone: phone || user.phone,
          address,
        }),
      });
      await refreshUser();
      pushToast('Profile & saved address updated');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwBusy(true);
    try {
      await apiRequest('/account/change-password', {
        method: 'POST',
        body: JSON.stringify(pwForm),
      });
      setPwForm({ current_password: '', new_password: '' });
      pushToast('Password changed successfully');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Password change failed', 'error');
    } finally {
      setPwBusy(false);
    }
  };

  const startRetryPayment = async (orderId: number) => {
    setRetryBusy(true);
    try {
      const { data } = await apiRequest<{
        order_id: number;
        order_number: string;
        razorpay_order_id: string;
        amount_paise: number;
      }>(`/account/orders/${orderId}/retry-payment`, { method: 'POST' });
      setRetrySession(data);
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Could not initiate retry payment', 'error');
    } finally {
      setRetryBusy(false);
    }
  };

  const confirmRetryPayment = async () => {
    if (!retrySession) return;
    setRetryBusy(true);
    try {
      const { data: cb } = await apiRequest<{
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }>('/checkout/simulate-razorpay-callback', {
        method: 'POST',
        body: JSON.stringify({ razorpay_order_id: retrySession.razorpay_order_id }),
      });
      await apiRequest('/checkout/verify-razorpay', {
        method: 'POST',
        body: JSON.stringify({ order_id: retrySession.order_id, ...cb }),
      });
      setRetrySession(null);
      await qc.invalidateQueries({ queryKey: ['account-orders', user.id] });
      pushToast('Payment verified! Order moved to Processing.');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Verification failed', 'error');
    } finally {
      setRetryBusy(false);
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
      <SeoHead title="Customer Dashboard | Ayuntra Nutrition" description="Manage your profile and orders." canonicalPath="/account" robots="noindex, nofollow" />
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
        {/* Profile, Address Book & Security */}
        <div className="lg:col-span-4 space-y-5">
          <form onSubmit={saveProfile} className="rounded-2xl border border-[#E2D8C4] bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#0F241D] font-display text-xl font-bold">
              <UserIcon className="h-5 w-5 text-[#C9933B]" />
              <span>Profile & Saved Address</span>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
            </div>
            <div className="pt-2 border-t border-[#EFE7D8] space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">
                <MapPin className="h-3.5 w-3.5" /> Default Shipping Address
              </div>
              <input
                placeholder="Street Address"
                value={address.address_1}
                onChange={(e) => setAddress((a) => ({ ...a, address_1: e.target.value }))}
                className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="City"
                  value={address.city}
                  onChange={(e) => setAddress((a) => ({ ...a, city: e.target.value }))}
                  className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
                <input
                  placeholder="State"
                  value={address.state}
                  onChange={(e) => setAddress((a) => ({ ...a, state: e.target.value }))}
                  className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <input
                placeholder="PIN Code"
                value={address.postcode}
                onChange={(e) => setAddress((a) => ({ ...a, postcode: e.target.value }))}
                className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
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

          <form onSubmit={changePassword} className="rounded-2xl border border-[#E2D8C4] bg-white p-6 space-y-3">
            <div className="flex items-center gap-2 text-[#0F241D] font-display text-lg font-bold">
              <KeyRound className="h-4 w-4 text-[#C9933B]" />
              <span>Change Password</span>
            </div>
            <input
              type="password"
              required
              placeholder="Current Password"
              value={pwForm.current_password}
              onChange={(e) => setPwForm((p) => ({ ...p, current_password: e.target.value }))}
              className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="New Password (8+ chars)"
              value={pwForm.new_password}
              onChange={(e) => setPwForm((p) => ({ ...p, new_password: e.target.value }))}
              className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
            />
            <button
              type="submit"
              disabled={pwBusy}
              className="min-h-[42px] w-full rounded-full border border-[#0F241D] text-xs font-bold text-[#0F241D] hover:bg-[#0F241D] hover:text-white cursor-pointer transition-colors"
            >
              {pwBusy ? 'Updating...' : 'Update Password'}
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
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone={ord.status === 'cancelled' || ord.status === 'refunded' || ord.status === 'failed' ? 'danger' : ord.status === 'pending' ? 'gold' : 'success'}>
                      {ord.status}
                    </Badge>
                    {ord.payment_status && (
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
                    )}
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
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to={`/track-order?order=${encodeURIComponent(ord.order_number)}&contact=${encodeURIComponent(ord.billing?.email || user?.email || '')}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#3B6E5C] hover:underline"
                    >
                      Track Order
                    </Link>
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(ord)}
                      className="inline-flex items-center gap-1 font-semibold text-[#0F241D] hover:underline cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" /> Tax Invoice
                    </button>
                    {ord.status === 'pending' && ord.payment_method === 'razorpay' && (
                      <button
                        type="button"
                        disabled={retryBusy}
                        onClick={() => startRetryPayment(ord.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#C9933B] px-3 py-1 font-bold text-[#0F241D] cursor-pointer"
                      >
                        <CreditCard className="h-3.5 w-3.5" /> Pay Now
                      </button>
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
              </div>
            ))
          )}
        </div>
      </div>

      {/* Printable GST Tax Invoice Modal (EC-12) */}
      <Modal
        open={Boolean(invoiceOrder)}
        onClose={() => setInvoiceOrder(null)}
        title={`GST Tax Invoice — ${invoiceOrder?.order_number || ''}`}
      >
        {invoiceOrder && (
          <div className="space-y-4 text-xs sm:text-sm">
            <div className="flex flex-wrap justify-between gap-2 border-b border-[#EFE7D8] pb-3">
              <div>
                <div className="font-display font-bold text-base text-[#0F241D]">AYUNTRA NUTRITION</div>
                <div className="text-xs text-[#4D5E57]">GSTIN: 29AABCA4921M1Z5 • Bengaluru, KA</div>
              </div>
              <div className="text-right text-xs text-[#4D5E57]">
                <div>Invoice #: INV-{invoiceOrder.order_number}</div>
                <div>Date: {new Date(invoiceOrder.created_at).toLocaleDateString('en-IN')}</div>
              </div>
            </div>
            <div className="text-xs text-[#4D5E57]">
              <strong className="text-[#0F241D]">Billed To:</strong>{' '}
              {invoiceOrder.billing?.first_name} {invoiceOrder.billing?.last_name},{' '}
              {invoiceOrder.billing?.address_1}, {invoiceOrder.billing?.city}, {invoiceOrder.billing?.state} -{' '}
              {invoiceOrder.billing?.postcode}
            </div>
            <div className="rounded-xl border border-[#EFE7D8] overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FBF9F5] text-[#0F241D]">
                  <tr>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2 text-center">Qty</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE7D8]">
                  {invoiceOrder.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2">{it.name}</td>
                      <td className="px-3 py-2 text-center">{it.quantity}</td>
                      <td className="px-3 py-2 text-right font-semibold">{formatINR(it.line_total ?? it.total ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-1 text-xs border-t border-[#EFE7D8] pt-3">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(invoiceOrder.subtotal)}</span></div>
              {invoiceOrder.discount_total > 0 && (
                <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatINR(invoiceOrder.discount_total)}</span></div>
              )}
              <div className="flex justify-between"><span>GST (CGST + SGST / IGST)</span><span>{formatINR(invoiceOrder.tax_total)}</span></div>
              <div className="flex justify-between"><span>Shipping & COD</span><span>{formatINR(invoiceOrder.shipping_total + (invoiceOrder.cod_fee || 0))}</span></div>
              <div className="flex justify-between font-bold text-sm text-[#0F241D] pt-1 border-t border-[#EFE7D8]">
                <span>Grand Total</span>
                <span>{formatINR(invoiceOrder.grand_total)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[42px] w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0F241D] text-xs font-bold text-white cursor-pointer"
            >
              <Printer className="h-4 w-4" /> Print / Save as PDF
            </button>
          </div>
        )}
      </Modal>

      {/* Pending Razorpay Retry Modal (EC-10) */}
      <Modal
        open={Boolean(retrySession)}
        onClose={() => setRetrySession(null)}
        title={`Complete Payment — ${retrySession?.order_number || ''}`}
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-[#0F241D] text-white p-4 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#E5BA68]">AYUNTRA SECURE</span>
            <span className="font-display text-xl font-bold">{formatINR((retrySession?.amount_paise || 0) / 100)}</span>
          </div>
          <button
            type="button"
            disabled={retryBusy}
            onClick={confirmRetryPayment}
            className="min-h-[46px] w-full rounded-full bg-[#C9933B] text-xs font-bold text-[#0F241D] cursor-pointer"
          >
            {retryBusy ? 'Verifying Signature...' : 'Authorize & Verify Payment'}
          </button>
        </div>
      </Modal>
    </div>
  );
};
