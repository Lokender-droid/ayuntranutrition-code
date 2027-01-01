import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Heart,
  Menu,
  Search,
  Shield,
  ShoppingBag,
  Truck,
  User as UserIcon,
  X,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useBootstrap, useWishlist } from '../../hooks/useBootstrap';
import { DynamicIcon } from '../../lib/icons';

interface HeaderProps {
  onOpenSearch: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSearch }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { user, hasCapability } = useAuth();
  const { itemCount, setDrawerOpen } = useCart();
  const { data: bootstrap } = useBootstrap();
  const { wishlistIds } = useWishlist();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  const rawNavItems = bootstrap?.nav_items?.length
    ? bootstrap.nav_items
    : [
        { id: 0, title: 'Home', url: '/', meta: { mega: false, show_in_desktop: true, show_in_mobile: true } },
        { id: 1, title: 'Shop All', url: '/shop', meta: { mega: false, show_in_desktop: true, show_in_mobile: true } },
        { id: 2, title: 'About Us', url: '/about', meta: { mega: false, show_in_desktop: true, show_in_mobile: true } },
        { id: 3, title: "Blog's", url: '/blog', meta: { mega: false, show_in_desktop: true, show_in_mobile: true } },
      ];

  const filteredNavItems = rawNavItems.filter(
    (item) => !String(item.url || '').startsWith('/category/'),
  );
  const desktopNavItems = filteredNavItems.filter(
    (item) => (item.meta as Record<string, unknown>)?.show_in_desktop !== false,
  );
  const mobileNavItems = filteredNavItems.filter(
    (item) => (item.meta as Record<string, unknown>)?.show_in_mobile !== false,
  );

  const canAccessAdmin = hasCapability('ayuntra_access_admin');
  const settings = bootstrap?.settings;
  const logoUrl = (settings?.logo_url || '').trim();
  const brandName = settings ? (settings.brand_name || '').trim() : 'Ayuntra Nutrition';
  const tagline = settings ? (settings.tagline || '').trim() : 'Clinical Nutrition';

  const mobileDrawer = (
    <AnimatePresence>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[100] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-[#0F241D]/65 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed inset-y-0 left-0 z-10 w-[86vw] max-w-xs h-dvh bg-[#FBF9F5] p-5 shadow-2xl overflow-y-auto flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#E2D8C4]">
                <Link to="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 min-w-0">
                  {logoUrl ? (
                    <img src={logoUrl} alt={brandName || 'Website Logo'} className="h-9 w-auto max-w-[160px] object-contain" />
                  ) : brandName ? (
                    <span className="font-display text-lg font-bold text-[#0F241D] truncate">
                      {brandName}
                    </span>
                  ) : null}
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-full hover:bg-[#EFE7D8] text-[#0F241D] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenSearch();
                }}
                className="mt-4 w-full min-h-[42px] flex items-center gap-2.5 rounded-full border border-[#D4CBB8] bg-white px-4 text-xs font-medium text-[#4D5E57] cursor-pointer"
              >
                <Search className="h-4 w-4 text-[#0F241D]" />
                <span>Search formulations...</span>
              </button>

              <div className="mt-4 space-y-1">
                {mobileNavItems.map((item) => {
                  const iconName = (item.meta as Record<string, unknown>)?.icon as string | undefined;
                  return (
                    <Link
                      key={item.id}
                      to={item.url || '/shop'}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold text-[#111D18] hover:bg-[#EFE7D8]"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        {iconName && <DynamicIcon name={iconName} className="h-4 w-4 text-[#9F5B2A]" />}
                        <span>{item.title}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 text-[#4D5E57]" />
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#E2D8C4] space-y-2">
              <Link
                to="/wishlist"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0F241D] bg-[#EFE7D8]"
              >
                <Heart className="h-4 w-4 text-[#9F5B2A]" /> Wishlist ({wishlistIds.length})
              </Link>
              <Link
                to="/track-order"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0F241D] hover:bg-[#EFE7D8]"
              >
                <Truck className="h-4 w-4 text-[#3B6E5C]" /> Track Order
              </Link>
              <Link
                to={user ? '/account' : '/login'}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0F241D] hover:bg-[#EFE7D8]"
              >
                <UserIcon className="h-4 w-4 text-[#0F241D]" /> {user ? 'My Account' : 'Sign In / Register'}
              </Link>
              {canAccessAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold bg-[#0F241D] text-[#E5BA68]"
                >
                  <Shield className="h-4 w-4" /> Admin CMS Dashboard
                </Link>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <header className="sticky top-0 z-50 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#E2D8C4]">
        <div className="container-page flex h-16 lg:h-[74px] items-center justify-between gap-3">
          {/* Mobile Menu Trigger + Brand */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 lg:flex-initial">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-h-[40px] min-w-[40px] shrink-0 inline-flex items-center justify-center rounded-full hover:bg-[#EFE7D8] text-[#0F241D] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link to="/" className="flex items-center gap-2 min-w-0">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={brandName || 'Website Logo'}
                  className="h-9 sm:h-11 w-auto max-w-[180px] shrink-0 object-contain"
                />
              ) : (brandName || tagline) ? (
                <div className="leading-none min-w-0">
                  {brandName && (
                    <span className="font-display text-base sm:text-xl font-bold tracking-tight text-[#0F241D] block truncate">
                      {brandName}
                    </span>
                  )}
                  {tagline && (
                    <span className="text-[10px] uppercase tracking-[0.18em] text-[#9F5B2A] font-semibold hidden sm:block truncate">
                      {tagline.slice(0, 34)}
                    </span>
                  )}
                </div>
              ) : null}
            </Link>
          </div>

          {/* Desktop Nav + Mega Menu */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-5">
            {desktopNavItems.map((item) => {
              const meta = (item.meta || {}) as Record<string, unknown>;
              const iconName = meta.icon as string | undefined;

              return (
                <NavLink
                  key={item.id}
                  to={item.url || '/shop'}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 text-sm font-semibold transition-colors ${
                      isActive ? 'text-[#9F5B2A]' : 'text-[#111D18] hover:text-[#9F5B2A]'
                    }`
                  }
                >
                  {iconName && <DynamicIcon name={iconName} className="h-3.5 w-3.5 opacity-80" />}
                  <span>{item.title}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Action Icons */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {canAccessAdmin && (
              <Link
                to="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#EFE7D8] px-3 py-1.5 text-xs font-semibold text-[#0F241D] hover:bg-[#E2D8C4]"
              >
                <Shield className="h-3.5 w-3.5 text-[#9F5B2A]" />
                <span>Admin CMS</span>
              </Link>
            )}

            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search products"
              className="min-h-[38px] min-w-[38px] sm:min-h-[42px] sm:min-w-[42px] inline-flex items-center justify-center rounded-full hover:bg-[#EFE7D8] text-[#0F241D] cursor-pointer"
            >
              <Search className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="relative min-h-[42px] min-w-[42px] hidden sm:inline-flex items-center justify-center rounded-full hover:bg-[#EFE7D8] text-[#0F241D]"
            >
              <Heart className="h-5 w-5" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1.5 right-1.5 h-4 min-w-[16px] rounded-full bg-[#C9933B] px-1 text-[10px] font-bold text-[#0F241D] inline-flex items-center justify-center">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              to={user ? '/account' : '/login'}
              aria-label={user ? 'Customer account' : 'Log in'}
              className="min-h-[38px] min-w-[38px] sm:min-h-[42px] sm:min-w-[42px] inline-flex items-center justify-center rounded-full hover:bg-[#EFE7D8] text-[#0F241D]"
            >
              <UserIcon className="h-4 w-4 sm:h-5 sm:w-5" />
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open shopping bag"
              className="relative min-h-[38px] sm:min-h-[42px] inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-2.5 sm:px-4 text-xs sm:text-sm font-semibold text-[#FBF9F5] hover:bg-[#18352B] cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-[#E5BA68]" />
              <span className="hidden xs:inline">Bag</span>
              <span className="rounded-full bg-[#C9933B] px-1.5 py-0.5 text-[11px] font-bold text-[#0F241D]">
                {itemCount}
              </span>
            </button>
          </div>
        </div>
      </header>
      {typeof document !== 'undefined' ? createPortal(mobileDrawer, document.body) : null}
    </>
  );
};
