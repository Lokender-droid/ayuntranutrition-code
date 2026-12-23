import React, { Suspense, lazy, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AnnouncementBar } from './AnnouncementBar';
import { Header } from './Header';
import { Footer } from './Footer';
import { useBootstrap } from '../../hooks/useBootstrap';

const SearchOverlay = lazy(() => import('./SearchOverlay').then((m) => ({ default: m.SearchOverlay })));
const CartDrawer = lazy(() => import('./CartDrawer').then((m) => ({ default: m.CartDrawer })));

export const StoreLayout: React.FC = () => {
  const [searchOpen, setSearchOpen] = useState(false);
  const { data: bootstrap } = useBootstrap();

  return (
    <div className="min-h-dvh flex flex-col bg-[#FBF9F5]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] rounded-full bg-[#0F241D] px-4 py-2 text-xs font-bold text-white shadow-lg"
      >
        Skip to main content
      </a>
      <AnnouncementBar text={bootstrap?.settings?.announcement_text} />
      <Header onOpenSearch={() => setSearchOpen(true)} />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <Footer />
      <Suspense fallback={null}>
        {searchOpen && <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />}
        <CartDrawer />
      </Suspense>
    </div>
  );
};
