import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../hooks/useBootstrap';
import { useToast } from '../context/ToastContext';
import { ProductCard } from '../components/ui/ProductCard';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { SeoHead } from '../components/ui/SeoHead';
import type { Product } from '../types/commerce';

export const WishlistPage: React.FC = () => {
  const { user } = useAuth();
  const { wishlistIds, toggle } = useWishlist();
  const { pushToast } = useToast();

  const { data: allProducts = [] } = useQuery({
    queryKey: ['products-all-wishlist'],
    queryFn: async () => (await apiRequest<Product[]>('/products?per_page=100')).data,
  });

  const savedProducts = useMemo(
    () => allProducts.filter((p) => wishlistIds.includes(p.id)),
    [allProducts, wishlistIds],
  );

  return (
    <div className="container-page py-8 sm:py-12">
      <SeoHead title="Saved Wishlist | Ayuntra Nutrition" description="Your saved Ayuntra Nutrition formulations." canonicalPath="/wishlist" />
      <Breadcrumbs items={[{ label: 'Wishlist' }]} />
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D]">
          Your Wishlist {savedProducts.length > 0 ? `(${savedProducts.length})` : ''}
        </h1>
        {!user && savedProducts.length > 0 && (
          <Link
            to="/login"
            className="text-xs sm:text-sm font-semibold text-[#9F5B2A] hover:underline"
          >
            Sign in to sync across devices
          </Link>
        )}
      </div>

      {savedProducts.length === 0 ? (
        <div className="rounded-3xl border border-[#E2D8C4] bg-white p-10 sm:p-14 text-center space-y-4">
          <Heart className="h-10 w-10 mx-auto text-[#9F5B2A]/70" />
          <p className="text-sm sm:text-base text-[#4D5E57]">Your wishlist is currently empty.</p>
          <Link to="/shop" className="inline-flex rounded-full bg-[#0F241D] px-7 py-3 text-sm font-bold text-white hover:bg-[#193A2F]">
            Explore Formulations
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {savedProducts.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              isWishlisted
              onToggleWishlist={async (id) => {
                await toggle(id);
                pushToast('Removed from wishlist');
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};
