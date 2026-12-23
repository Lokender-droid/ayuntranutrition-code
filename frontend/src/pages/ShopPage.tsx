import React, { useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { apiRequest, formatApiError } from '../lib/api';
import { useCategories, useWishlist } from '../hooks/useBootstrap';
import { useToast } from '../context/ToastContext';
import { ProductCard } from '../components/ui/ProductCard';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { SeoHead } from '../components/ui/SeoHead';
import type { Product } from '../types/commerce';

export const ShopPage: React.FC = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('q') || '';
  const sort = searchParams.get('sort') || 'newest';
  const inStockOnly = searchParams.get('in_stock') === 'true';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';
  const page = Math.max(1, Number(searchParams.get('page') || 1));

  const { data: categories = [] } = useCategories();
  const { wishlistIds, toggle } = useWishlist();
  const { pushToast } = useToast();

  const activeCategory = slug || '';

  const updateFilterParams = (patch: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    if (resetPage) next.delete('page');
    setSearchParams(next);
  };

  const selectCategory = (nextSlug: string) => {
    const next = new URLSearchParams(searchParams);
    next.delete('page');
    const qs = next.toString();
    navigate(nextSlug ? `/category/${nextSlug}${qs ? `?${qs}` : ''}` : `/shop${qs ? `?${qs}` : ''}`);
    window.dispatchEvent(new CustomEvent('ayuntra-scroll-top'));
  };

  const clearAllFilters = () => {
    navigate(activeCategory ? `/category/${activeCategory}` : '/shop');
  };

  const { data: res, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['shop-products', activeCategory, search, sort, inStockOnly, minPrice, maxPrice, page],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        per_page: '12',
        sort,
      });
      if (activeCategory) qs.set('category', activeCategory);
      if (search.trim()) qs.set('search', search.trim());
      if (inStockOnly) qs.set('in_stock', 'true');
      if (minPrice.trim()) qs.set('min_price', minPrice.trim());
      if (maxPrice.trim()) qs.set('max_price', maxPrice.trim());
      return apiRequest<Product[]>(`/products?${qs.toString()}`);
    },
  });

  const activeCatObj = useMemo(
    () => categories.find((c) => c.slug === activeCategory),
    [categories, activeCategory],
  );

  const handleWishlist = async (pid: number) => {
    const saved = await toggle(pid);
    pushToast(saved ? 'Saved to wishlist' : 'Removed from wishlist');
  };

  const hasActiveFilters = Boolean(search || inStockOnly || minPrice || maxPrice || sort !== 'newest');
  const title = activeCatObj ? `${activeCatObj.name} | Ayuntra Nutrition` : 'Shop Clinical Formulations | Ayuntra Nutrition';
  const canonicalPath = slug ? `/category/${slug}` : '/shop';

  return (
    <div className="container-page py-8 sm:py-12">
      <SeoHead
        title={title}
        description={
          activeCatObj?.description ||
          'Browse lab-tested Ayurvedic adaptogens, Himalayan Shilajit, fermented plant protein, and hydration salts.'
        }
        canonicalPath={canonicalPath}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: activeCatObj ? activeCatObj.name : 'All Formulations',
          url: typeof window !== 'undefined' ? `${window.location.origin}${canonicalPath}` : undefined,
        }}
      />

      <Breadcrumbs
        items={
          activeCatObj
            ? [{ label: 'Shop', to: '/shop' }, { label: activeCatObj.name }]
            : [{ label: 'Shop All Formulations' }]
        }
      />

      <div className="rounded-3xl bg-[#0F241D] text-[#FBF9F5] p-6 sm:p-10 mb-8">
        <span className="text-xs font-bold uppercase tracking-widest text-[#E5BA68]">
          {activeCatObj ? 'Category Protocol' : 'Full Clinical Catalog'}
        </span>
        <h1 className="font-display text-2xl sm:text-4xl font-bold mt-1">
          {activeCatObj ? activeCatObj.name : 'All Formulations'}
        </h1>
        <p className="text-sm sm:text-base text-[#BFD4CB] mt-2 max-w-2xl">
          {activeCatObj?.description ||
            'Standardized active extracts, heavy-metal screened, with full-disclosure supplement facts.'}
        </p>
      </div>

      {/* Filters Bar (Synchronized with URL) */}
      <div className="flex flex-col gap-4 mb-6 rounded-2xl border border-[#E2D8C4] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => selectCategory('')}
            className={`min-h-[40px] rounded-full px-4 text-xs font-semibold cursor-pointer transition-colors ${
              !activeCategory ? 'bg-[#0F241D] text-white' : 'bg-[#EFE7D8] text-[#111D18] hover:bg-[#E2D8C4]'
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => selectCategory(cat.slug)}
              className={`min-h-[40px] rounded-full px-4 text-xs font-semibold cursor-pointer transition-colors ${
                activeCategory === cat.slug
                  ? 'bg-[#0F241D] text-white'
                  : 'bg-[#EFE7D8] text-[#111D18] hover:bg-[#E2D8C4]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-[#EFE7D8]">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="h-4 w-4 text-[#4D5E57] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => updateFilterParams({ q: e.target.value })}
                placeholder="Filter formulations..."
                aria-label="Filter formulations"
                className="min-h-[42px] w-full sm:w-56 rounded-full border border-[#D4CBB8] pl-9 pr-3 text-xs sm:text-sm focus:border-[#0F241D] focus:outline-none"
              />
            </div>

            <div className="inline-flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={minPrice}
                onChange={(e) => updateFilterParams({ min_price: e.target.value })}
                placeholder="Min ₹"
                aria-label="Minimum price"
                className="min-h-[42px] w-24 rounded-full border border-[#D4CBB8] px-3 text-xs focus:border-[#0F241D] focus:outline-none"
              />
              <span className="text-xs text-[#4D5E57]">-</span>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={maxPrice}
                onChange={(e) => updateFilterParams({ max_price: e.target.value })}
                placeholder="Max ₹"
                aria-label="Maximum price"
                className="min-h-[42px] w-24 rounded-full border border-[#D4CBB8] px-3 text-xs focus:border-[#0F241D] focus:outline-none"
              />
            </div>

            <label className="inline-flex items-center gap-2 min-h-[42px] text-xs font-semibold text-[#111D18] cursor-pointer px-2">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => updateFilterParams({ in_stock: e.target.checked ? 'true' : null })}
                className="h-4 w-4 accent-[#0F241D]"
              />
              In Stock Only
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="min-h-[38px] inline-flex items-center gap-1 rounded-full border border-[#D4CBB8] px-3.5 text-xs font-semibold text-[#9F5B2A] hover:bg-[#FAF6ED] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" /> Reset Filters
              </button>
            )}
            <div className="inline-flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#4D5E57] shrink-0" />
              <select
                value={sort}
                onChange={(e) => updateFilterParams({ sort: e.target.value === 'newest' ? null : e.target.value })}
                aria-label="Sort products"
                className="min-h-[42px] rounded-full border border-[#D4CBB8] bg-white px-3.5 text-xs sm:text-sm font-medium focus:border-[#0F241D] focus:outline-none"
              >
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Product Grid / Error / Empty State */}
      {isError ? (
        <div role="alert" className="rounded-3xl border border-red-200 bg-red-50 p-10 text-center space-y-3">
          <p className="font-display text-lg font-bold text-red-900">
            {formatApiError(error, 'Failed to load formulations')}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="min-h-[42px] rounded-full bg-[#0F241D] px-6 text-xs font-bold text-white cursor-pointer"
          >
            Retry Loading
          </button>
        </div>
      ) : isLoading ? (
        <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-80 rounded-2xl bg-[#EFE7D8] animate-pulse" />
          ))}
        </div>
      ) : (res?.data || []).length === 0 ? (
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-12 text-center space-y-3">
          <p className="font-display text-xl text-[#0F241D]">No formulations match your filters</p>
          <button
            type="button"
            onClick={() => {
              clearAllFilters();
              selectCategory('');
            }}
            className="min-h-[42px] rounded-full bg-[#0F241D] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {(res?.data || []).map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onToggleWishlist={handleWishlist}
            />
          ))}
        </div>
      )}

      {/* Pagination (Preserves URL Filters) */}
      {res?.meta && res.meta.total_pages > 1 && (
        <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-2">
          {Array.from({ length: res.meta.total_pages }).map((_, idx) => {
            const p = idx + 1;
            return (
              <button
                key={p}
                type="button"
                aria-current={p === page ? 'page' : undefined}
                onClick={() => {
                  updateFilterParams({ page: p === 1 ? null : String(p) }, false);
                  window.dispatchEvent(new CustomEvent('ayuntra-scroll-top'));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`min-h-[42px] min-w-[42px] rounded-full text-sm font-bold cursor-pointer ${
                  p === page ? 'bg-[#0F241D] text-white' : 'bg-white border border-[#E2D8C4] text-[#111D18]'
                }`}
              >
                {p}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};
