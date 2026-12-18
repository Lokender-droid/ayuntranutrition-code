import React from 'react';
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
    enabled: Boolean(user),
  });

  const savedProducts = allProducts.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="container-page py-8 sm:py-12">
      <SeoHead title="Saved Wishlist | Ayuntra Nutrition" description="Your saved Ayuntra Nutrition formulations." canonicalPath="/wishlist" />
      <Breadcrumbs items={[{ label: 'Wishlist' }]} />
      <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] mb-6">Your Wishlist</h1>

      {!user ? (
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-10 text-center space-y-3">
          <Heart className="h-10 w-10 mx-auto text-[#9F5B2A]" />
          <p className="text-sm sm:text-base text-[#4D5E57]">Sign in to sync your saved formulations across devices.</p>
          <Link to="/login" className="inline-flex rounded-full bg-[#0F241D] px-6 py-2.5 text-sm font-bold text-white">
            Sign In
          </Link>
        </div>
      ) : savedProducts.length === 0 ? (
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-10 text-center space-y-3">
          <p className="text-sm sm:text-base text-[#4D5E57]">Your wishlist is empty.</p>
          <Link to="/shop" className="inline-flex rounded-full bg-[#0F241D] px-6 py-2.5 text-sm font-bold text-white">
            Explore Formulations
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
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
