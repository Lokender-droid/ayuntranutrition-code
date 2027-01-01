import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeft,
  Bell,
  CheckCheck,
  FileText,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest, formatINR } from '../../lib/api';
import { SeoHead } from '../../components/ui/SeoHead';
import type { OrderNotificationsPayload } from '../../types/commerce';

function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.08, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.36);
    });
  } catch {
    // Autoplay blocked or Web Audio unavailable — toast & badge still appear
  }
}

function formatPaymentBadge(paymentStatus: string, method: string) {
  if (paymentStatus === 'paid') return { label: 'Paid', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  if (paymentStatus === 'cod_pending' || method === 'cod') return { label: 'COD', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
  if (paymentStatus === 'upi_timeout' || paymentStatus === 'failed') return { label: paymentStatus.replace('_', ' '), cls: 'bg-red-50 text-red-700 border-red-200' };
  if (paymentStatus === 'refunded') return { label: 'Refunded', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
  return { label: 'Pending', cls: 'bg-sky-50 text-sky-800 border-sky-200' };
}

export const AdminLayout: React.FC = () => {
  const { user, loading, hasCapability } = useAuth();
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [markingSeen, setMarkingSeen] = useState(false);
  const prevLatestOrderIdRef = useRef<number | null>(null);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();

  const canAccessAdmin = Boolean(user && hasCapability('ayuntra_access_admin'));

  const { data: notifData } = useQuery({
    queryKey: ['admin-order-notifications'],
    queryFn: async () => (await apiRequest<OrderNotificationsPayload>('/admin/order-notifications')).data,
    enabled: canAccessAdmin,
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
    staleTime: 5_000,
  });

  const unseenCount = notifData?.unseen_count || 0;

  // Trigger live toast, chime, and cache refresh when a newer order arrives
  useEffect(() => {
    if (!notifData) return;
    const latestId = notifData.latest_order_id || 0;
    if (prevLatestOrderIdRef.current === null) {
      prevLatestOrderIdRef.current = latestId;
      return;
    }
    if (latestId > prevLatestOrderIdRef.current) {
      const freshOrder = notifData.recent_orders.find((o) => o.id === latestId) || notifData.recent_orders[0];
      prevLatestOrderIdRef.current = latestId;
      qc.invalidateQueries({ queryKey: ['admin-orders'] });
      qc.invalidateQueries({ queryKey: ['admin-analytics'] });
      if (freshOrder) {
        pushToast(
          `New order ${freshOrder.order_number} (${formatINR(freshOrder.grand_total)}) by ${freshOrder.customer_name} — ${freshOrder.items_summary}`,
        );
      }
      playOrderChime();
    }
  }, [notifData, pushToast, qc]);

  // Close notification dropdown on outside click or Escape
  useEffect(() => {
    if (!notifOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen]);

  const markAllSeen = async () => {
    if (markingSeen) return;
    setMarkingSeen(true);
    try {
      await apiRequest('/admin/order-notifications/mark-seen', {
        method: 'POST',
        body: JSON.stringify({ last_order_id: notifData?.latest_order_id || 0 }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-order-notifications'] });
      await qc.invalidateQueries({ queryKey: ['admin-analytics'] });
      await qc.invalidateQueries({ queryKey: ['admin-orders'] });
    } catch {
      pushToast('Could not mark notifications as seen', 'error');
    } finally {
      setMarkingSeen(false);
    }
  };

  if (loading) return <div className="p-10 text-center">Loading workspace...</div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (!hasCapability('ayuntra_access_admin')) {
    return (
      <div className="container-page py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#0F241D]">403 — Access Restricted</h1>
        <p className="text-sm text-[#4D5E57]">Your account ({user.role}) does not have Admin CMS permissions.</p>
        <Link to="/" className="inline-flex rounded-full bg-[#0F241D] px-6 py-2.5 text-sm font-bold text-white">
          Return to Storefront
        </Link>
      </div>
    );
  }

  const navLinks = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, cap: 'ayuntra_access_admin', end: true },
    { to: '/admin/homepage-builder', label: 'Homepage Builder', icon: Layers, cap: 'ayuntra_manage_cms' },
    { to: '/admin/products', label: 'Products', icon: Package, cap: 'ayuntra_manage_products' },
    { to: '/admin/orders', label: 'Orders & Refunds', icon: ShoppingCart, cap: 'ayuntra_manage_orders', badge: unseenCount },
    { to: '/admin/coupons', label: 'Coupons', icon: Tag, cap: 'ayuntra_manage_marketing' },
    { to: '/admin/shipping', label: 'Shipping Rules', icon: Truck, cap: 'ayuntra_manage_shipping' },
    { to: '/admin/cms', label: 'CMS Content', icon: FileText, cap: 'ayuntra_manage_cms' },
    { to: '/admin/media', label: 'Media Library', icon: ImageIcon, cap: 'ayuntra_manage_media' },
    { to: '/admin/users', label: 'Users & Roles', icon: Users, cap: 'ayuntra_manage_users' },
    { to: '/admin/settings', label: 'Settings', icon: Settings, cap: 'ayuntra_manage_settings' },
    { to: '/admin/logs', label: 'Activity Logs', icon: Activity, cap: 'ayuntra_view_logs' },
  ].filter((item) => hasCapability(item.cap));

  const renderLinks = (onClick?: () => void) => (
    <nav className="space-y-1">
      {navLinks.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onClick}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
              isActive
                ? 'bg-[#C9933B] text-[#0F241D]'
                : 'text-[#BFD4CB] hover:bg-[#18352B] hover:text-white'
            }`
          }
        >
          <item.icon className="h-4 w-4 shrink-0" />
          <span className="truncate flex-1">{item.label}</span>
          {item.badge && item.badge > 0 ? (
            <span
              className="inline-flex min-w-[20px] h-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white shadow-sm"
              aria-label={`${item.badge} new orders`}
            >
              {item.badge > 99 ? '99+' : item.badge}
            </span>
          ) : null}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-dvh flex bg-[#F5F2EB]">
      <SeoHead title="Admin CMS | Ayuntra Commerce" description="Ayuntra Nutrition Storefront Management" robots="noindex, nofollow" />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between bg-[#0F241D] text-white p-5 border-r border-[#1F3D32]">
        <div className="space-y-6">
          <div>
            <div className="font-display text-xl font-bold text-[#E5BA68]">Ayuntra CMS</div>
            <div className="text-[11px] uppercase tracking-wider text-[#95B2A6] mt-0.5">
              {user.role_name || user.role.replace(/^ayuntra_/, '').replace(/_/g, ' ')}
            </div>
          </div>
          {renderLinks()}
        </div>

        <Link
          to="/"
          className="mt-6 flex items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-[#FBF9F5] hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Storefront
        </Link>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-[90] lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="fixed inset-y-0 left-0 z-10 w-72 bg-[#0F241D] text-white p-5 overflow-y-auto flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-bold text-[#E5BA68]">Ayuntra CMS</span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close admin menu"
                  className="p-2 rounded-full hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderLinks(() => setSidebarOpen(false))}
            </div>
            <Link
              to="/"
              className="mt-6 flex items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-[#FBF9F5]"
            >
              <ArrowLeft className="h-4 w-4" /> Storefront
            </Link>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2D8C4] px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-[#E2D8C4]"
            >
              <Menu className="h-5 w-5 text-[#0F241D]" />
            </button>
            <div className="truncate text-sm font-semibold text-[#0F241D]">
              Signed in as {user.name} <span className="hidden sm:inline text-xs text-[#9F5B2A]">({user.email})</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Live Order Notifications Bell */}
            <div className="relative" ref={notifContainerRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={`Order notifications${unseenCount > 0 ? `, ${unseenCount} new` : ''}`}
                aria-expanded={notifOpen}
                className="relative min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full border border-[#E2D8C4] bg-[#FBF9F5] text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer transition-colors"
              >
                <Bell className="h-4 w-4" />
                {unseenCount > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex min-w-[19px] h-[19px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white animate-pulse">
                    {unseenCount > 99 ? '99+' : unseenCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="Recent order notifications"
                  className="absolute right-0 mt-2 w-[320px] sm:w-[380px] max-w-[92vw] rounded-2xl border border-[#E2D8C4] bg-white shadow-xl overflow-hidden z-50"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#EFE7D8] bg-[#FBF9F5]">
                    <div>
                      <div className="text-sm font-bold text-[#0F241D]">Purchase Alerts</div>
                      <div className="text-[11px] text-[#4D5E57]">
                        {unseenCount > 0 ? `${unseenCount} new order(s) waiting` : 'All caught up • live every 10s'}
                      </div>
                    </div>
                    {unseenCount > 0 && (
                      <button
                        type="button"
                        disabled={markingSeen}
                        onClick={markAllSeen}
                        className="inline-flex items-center gap-1 rounded-full bg-[#0F241D] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1A3B2F] cursor-pointer disabled:opacity-50"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Mark seen
                      </button>
                    )}
                  </div>

                  <div className="max-h-[360px] overflow-y-auto divide-y divide-[#EFE7D8]">
                    {(notifData?.recent_orders || []).length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#4D5E57]">
                        <ShoppingBag className="h-6 w-6 mx-auto mb-2 text-[#C9933B] opacity-70" />
                        No orders yet. New purchases will appear here automatically.
                      </div>
                    ) : (
                      (notifData?.recent_orders || []).map((ord) => {
                        const payBadge = formatPaymentBadge(ord.payment_status, ord.payment_method);
                        return (
                          <button
                            key={ord.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              navigate(`/admin/orders?order=${ord.id}`);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-[#FBF9F5] transition-colors cursor-pointer ${
                              ord.is_new ? 'bg-amber-50/60' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-[#0F241D]">{ord.order_number}</span>
                                  {ord.is_new && (
                                    <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                                      New
                                    </span>
                                  )}
                                  <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${payBadge.cls}`}>
                                    {payBadge.label}
                                  </span>
                                </div>
                                <div className="text-xs font-semibold text-[#111D18] mt-0.5 truncate">
                                  {ord.customer_name}
                                </div>
                                <div className="text-[11px] text-[#4D5E57] truncate">
                                  {ord.items_summary}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-xs font-bold text-[#0F241D]">{formatINR(ord.grand_total)}</div>
                                <div className="text-[10px] text-[#4D5E57] mt-0.5">
                                  {new Date(ord.created_at).toLocaleString('en-IN', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="border-t border-[#EFE7D8] bg-[#FBF9F5] px-4 py-2.5 text-center">
                    <Link
                      to="/admin/orders"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-bold text-[#0F241D] hover:underline"
                    >
                      View all orders →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link to="/account" className="text-xs font-semibold text-[#0F241D] hover:underline shrink-0">
              Account
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
