import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  Heart,
  Menu,
  Search,
  Shield,
  ShoppingBag,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useBootstrap, useCategories, useWishlist } from '../../hooks/useBootstrap';
import { DynamicIcon } from '../../lib/icons';

interface HeaderProps {
  onOpenSearch: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSearch }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const location = useLocation();
  const { user, hasCapability } = useAuth();
  const { itemCount, setDrawerOpen } = useCart();
  const { data: bootstrap } = useBootstrap();
  const { data: categories = [] } = useCategories();
  const { wishlistIds } = useWishlist();

  useEffect(() => {
    setMobileOpen(false);
    setMegaOpen(false);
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
        { id: 1, title: 'Shop All', url: '/shop', meta: { mega: true, icon: 'ShoppingBag', show_in_desktop: true, show_in_mobile: true } },
        { id: 2, title: 'Adaptogens', url: '/category/adaptogens-stress', meta: { mega: false, icon: 'Leaf', show_in_desktop: true, show_in_mobile: true } },
        { id: 3, title: 'Shilajit & Strength', url: '/category/strength-vitality', meta: { mega: false, icon: 'Zap', show_in_desktop: true, show_in_mobile: true } },
        { id: 4, title: 'Our Science', url: '/about', meta: { mega: false, icon: 'FlaskConical', show_in_desktop: true, show_in_mobile: true } },
        { id: 5, title: 'Journal', url: '/blog', meta: { mega: false, icon: 'BookOpen', show_in_desktop: true, show_in_mobile: true } },
      ];

  const desktopNavItems = rawNavItems.filter(
    (item) => (item.meta as Record<string, unknown>)?.show_in_desktop !== false,
  );
  const mobileNavItems = rawNavItems.filter(
    (item) => (item.meta as Record<string, unknown>)?.show_in_mobile !== false,
  );
  const menuCategories = categories.filter(
    (c) => c.show_in_menu !== false && c.show_in_menu !== 0,
  );

  const canAccessAdmin = hasCapability('ayuntra_access_admin');
  const settings = bootstrap?.settings;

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
                <div className="flex items-center gap-2 min-w-0">
                  {settings?.logo_url ? (
                    <img src={settings.logo_url} alt={settings.brand_name} className="h-8 w-8 rounded-lg object-cover" />
                  ) : (
                    <span className="h-8 w-8 rounded-lg bg-[#0F241D] text-[#E5BA68] font-display font-bold inline-flex items-center justify-center">
                      {settings?.brand_icon ? <DynamicIcon name={settings.brand_icon} className="h-4 w-4" /> : 'A'}
                    </span>
                  )}
                  <span className="font-display text-lg font-bold text-[#0F241D] truncate">
                    {settings?.brand_name || 'Ayuntra'}
                  </span>
                </div>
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

              {menuCategories.length > 0 && (
                <div className="mt-5 pt-4 border-t border-[#E2D8C4]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#9F5B2A] mb-2 px-1">
                    Shop by Category
                  </div>
                  <div className="space-y-1">
                    {menuCategories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/category/${cat.slug}`}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-[#4D5E57] hover:bg-[#EFE7D8] hover:text-[#0F241D]"
                      >
                        <span className="inline-flex items-center gap-2">
                          {cat.icon && <DynamicIcon name={cat.icon} className="h-3.5 w-3.5 text-[#3B6E5C]" />}
                          <span>{cat.name}</span>
                        </span>
                        <span className="text-[11px] opacity-70">{cat.count}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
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
              {settings?.logo_url ? (
                <img
                  src={settings.logo_url}
                  alt={settings.brand_name || 'Ayuntra'}
                  className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-xl object-cover border border-[#E2D8C4]"
                />
              ) : (
                <span className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-xl bg-[#0F241D] text-[#E5BA68] font-display font-bold text-base sm:text-lg inline-flex items-center justify-center shadow-xs">
                  {settings?.brand_icon ? <DynamicIcon name={settings.brand_icon} className="h-4 w-4 sm:h-5 sm:w-5" /> : 'A'}
                </span>
              )}
              <div className="leading-none min-w-0">
                <span className="font-display text-base sm:text-xl font-bold tracking-tight text-[#0F241D] block">
                  <span className="sm:hidden">Ayuntra</span>
                  <span className="hidden sm:inline">{settings?.brand_name || 'Ayuntra Nutrition'}</span>
                </span>
                <span className="text-[10px] uppercase tracking-[0.18em] text-[#9F5B2A] font-semibold hidden sm:block">
                  {settings?.tagline ? settings.tagline.slice(0, 28) : 'Clinical Nutrition'}
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Nav + Mega Menu */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-5">
            {desktopNavItems.map((item) => {
              const meta = (item.meta || {}) as Record<string, unknown>;
              const isMega = Boolean(meta.mega) || item.title === 'Shop All';
              const iconName = meta.icon as string | undefined;

              if (isMega) {
                return (
                  <div
                    key={item.id}
                    className="relative"
                    onMouseEnter={() => setMegaOpen(true)}
                    onMouseLeave={() => setMegaOpen(false)}
                  >
                    <Link
                      to={item.url || '/shop'}
                      onFocus={() => setMegaOpen(true)}
                      className="inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-[#111D18] hover:text-[#9F5B2A] transition-colors"
                    >
                      {iconName && <DynamicIcon name={iconName} className="h-4 w-4 text-[#9F5B2A]" />}
                      <span>{item.title}</span>
                      <ChevronDown className={`h-4 w-4 transition-transform ${megaOpen ? 'rotate-180' : ''}`} />
                    </Link>

                    <AnimatePresence>
                      {megaOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 8 }}
                          transition={{ duration: 0.18 }}
                          className="absolute left-0 top-full w-[640px] rounded-2xl border border-[#E2D8C4] bg-white p-6 shadow-2xl grid grid-cols-12 gap-5"
                        >
                          <div className="col-span-7 grid grid-cols-2 gap-3">
                            {menuCategories.map((cat) => (
                              <Link
                                key={cat.id}
                                to={`/category/${cat.slug}`}
                                onClick={() => setMegaOpen(false)}
                                className="group rounded-xl p-2.5 hover:bg-[#FBF9F5] border border-transparent hover:border-[#E2D8C4] transition-colors flex items-start gap-2.5"
                              >
                                {cat.icon && <DynamicIcon name={cat.icon} className="h-4 w-4 text-[#9F5B2A] mt-0.5 shrink-0" />}
                                <div>
                                  <div className="text-sm font-semibold text-[#0F241D] group-hover:text-[#9F5B2A]">
                                    {cat.name}
                                  </div>
                                  <div className="text-xs text-[#4D5E57] mt-0.5">{cat.count} formulations</div>
                                </div>
                              </Link>
                            ))}
                          </div>
                          <div className="col-span-5 rounded-xl bg-[#0F241D] p-4 text-[#FBF9F5] flex flex-col justify-between">
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-widest text-[#E5BA68]">
                                Featured Protocol
                              </span>
                              <h4 className="font-display text-lg font-semibold mt-1">
                                AM-to-PM Peak Recovery Stack
                              </h4>
                              <p className="text-xs text-[#BFD4CB] mt-1.5 leading-relaxed">
                                Shilajit Gold + ElectraVeda + KSM-66 Ashwagandha. Save 20% monthly.
                              </p>
                            </div>
                            <Link
                              to="/product/am-to-pm-peak-recovery-stack"
                              onClick={() => setMegaOpen(false)}
                              className="mt-4 inline-flex items-center justify-center rounded-full bg-[#C9933B] px-4 py-2 text-xs font-bold text-[#0F241D] hover:bg-[#E5BA68]"
                            >
                              View Bundle
                            </Link>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              }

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
