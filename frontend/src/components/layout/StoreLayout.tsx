import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AnnouncementBar } from './AnnouncementBar';
import { Header } from './Header';
import { Footer } from './Footer';
import { SearchOverlay } from './SearchOverlay';
import { CartDrawer } from './CartDrawer';
import { useBootstrap } from '../../hooks/useBootstrap';

export const StoreLayout: React.FC = () => {
  const [searchOpen, setSearchOpen] = useState(false);
  const { data: bootstrap } = useBootstrap();

  return (
    <div className="min-h-dvh flex flex-col bg-[#FBF9F5]">
      <AnnouncementBar text={bootstrap?.settings?.announcement_text} />
      <Header onOpenSearch={() => setSearchOpen(true)} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      <CartDrawer />
    </div>
  );
};
