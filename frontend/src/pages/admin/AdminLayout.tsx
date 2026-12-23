import React, { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  FileText,
  FolderTree,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  Tag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SeoHead } from '../../components/ui/SeoHead';

export const AdminLayout: React.FC = () => {
  const { user, loading, hasCapability } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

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
    { to: '/admin/categories', label: 'Categories', icon: FolderTree, cap: 'ayuntra_manage_categories' },
    { to: '/admin/orders', label: 'Orders & Refunds', icon: ShoppingCart, cap: 'ayuntra_manage_orders' },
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
          <span className="truncate">{item.label}</span>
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
              {user.role.replace('ayuntra_', '').replace('_', ' ')}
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
              Signed in as {user.name} <span className="text-xs text-[#9F5B2A]">({user.email})</span>
            </div>
          </div>
          <Link to="/account" className="text-xs font-semibold text-[#0F241D] hover:underline shrink-0">
            Account
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
