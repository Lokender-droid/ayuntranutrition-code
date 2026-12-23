import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import { useBootstrap, useCategories, useWishlist } from '../hooks/useBootstrap';
import { HomepageSectionRenderer } from '../components/sections/HomepageSectionRenderer';
import { SeoHead } from '../components/ui/SeoHead';
import { useToast } from '../context/ToastContext';
import type { CmsItem, Product } from '../types/commerce';

export const HomePage: React.FC = () => {
  const { data: bootstrap } = useBootstrap();
  const { data: categories = [] } = useCategories();
  const { wishlistIds, toggle } = useWishlist();
  const { pushToast } = useToast();

  const { data: allProducts = [] } = useQuery({
    queryKey: ['products', 'home-showcase'],
    queryFn: async () => (await apiRequest<Product[]>('/products?per_page=12')).data,
  });

  const featuredProducts = useMemo(() => {
    const flagged = allProducts.filter((p) => p.featured);
    if (flagged.length >= 3 || flagged.length === allProducts.length) {
      return flagged.slice(0, 8);
    }
    const rest = allProducts.filter((p) => !p.featured);
    return [...flagged, ...rest].slice(0, 8);
  }, [allProducts]);

  const { data: testimonials = [] } = useQuery({
    queryKey: ['cms', 'testimonials'],
    queryFn: async () => (await apiRequest<CmsItem[]>('/cms/testimonials')).data,
  });

  const { data: faqs = [] } = useQuery({
    queryKey: ['cms', 'faqs'],
    queryFn: async () => (await apiRequest<CmsItem[]>('/cms/faqs')).data,
  });

  const handleWishlist = async (pid: number) => {
    const saved = await toggle(pid);
    pushToast(saved ? 'Saved to wishlist' : 'Removed from wishlist');
  };

  return (
    <>
      <SeoHead
        title={bootstrap?.settings?.seo_default_title || 'Ayuntra Nutrition | Clinical Ayurvedic Supplements'}
        description={
          bootstrap?.settings?.seo_default_description ||
          'Lab-certified KSM-66 Ashwagandha, Weight Loss Effervescent Tablets, and daily wellness formulas.'
        }
        canonicalPath="/"
      />
      <HomepageSectionRenderer
        sections={bootstrap?.sections || []}
        categories={categories}
        featuredProducts={featuredProducts}
        testimonials={testimonials}
        faqs={faqs}
        wishlistIds={wishlistIds}
        onToggleWishlist={handleWishlist}
      />
    </>
  );
};
