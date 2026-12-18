import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import { useBootstrap, useCategories, useWishlist } from '../hooks/useBootstrap';
import { HomepageSectionRenderer } from '../components/sections/HomepageSectionRenderer';
import { SeoHead } from '../components/ui/SeoHead';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import type { CmsItem, Product } from '../types/commerce';

export const HomePage: React.FC = () => {
  const { data: bootstrap } = useBootstrap();
  const { data: categories = [] } = useCategories();
  const { wishlistIds, toggle } = useWishlist();
  const { user } = useAuth();
  const { pushToast } = useToast();

  const { data: featuredProducts = [] } = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: async () => (await apiRequest<Product[]>('/products?featured=true&per_page=8')).data,
  });

  const { data: testimonials = [] } = useQuery({
    queryKey: ['cms', 'testimonials'],
    queryFn: async () => (await apiRequest<CmsItem[]>('/cms/testimonials')).data,
  });

  const { data: faqs = [] } = useQuery({
    queryKey: ['cms', 'faqs'],
    queryFn: async () => (await apiRequest<CmsItem[]>('/cms/faqs')).data,
  });

  const handleWishlist = async (pid: number) => {
    if (!user) {
      pushToast('Please sign in to save items to your wishlist', 'error');
      return;
    }
    await toggle(pid);
    pushToast('Updated wishlist');
  };

  return (
    <>
      <SeoHead
        title={bootstrap?.settings?.seo_default_title || 'Ayuntra Nutrition | Clinical Ayurvedic Supplements'}
        description={
          bootstrap?.settings?.seo_default_description ||
          'Lab-certified KSM-66 Ashwagandha, Himalayan Shilajit Gold, Plant Protein Isolate, and hydration formulas.'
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
