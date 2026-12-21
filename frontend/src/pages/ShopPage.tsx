import React, { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, SlidersHorizontal } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useCategories, useWishlist } from '../hooks/useBootstrap';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ProductCard } from '../components/ui/ProductCard';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { SeoHead } from '../components/ui/SeoHead';
import type { Product } from '../types/commerce';

export const ShopPage: React.FC = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const [search, setSearch] = useState(initialQ);
  const [sort, setSort] = useState('newest');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [page, setPage] = useState(1);

  const { data: categories = [] } = useCategories();
  const { wishlistIds, toggle } = useWishlist();
  const { user } = useAuth();
  const { pushToast } = useToast();

  const activeCategory = slug || '';

  const selectCategory = (nextSlug: string) => {
    setPage(1);
    const qsStr = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
    navigate(nextSlug ? `/category/${nextSlug}${qsStr}` : `/shop${qsStr}`);
  };

  const { data: res, isLoading } = useQuery({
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
    if (!user) {
      pushToast('Sign in to save formulations to your wishlist', 'error');
      return;
    }
    await toggle(pid);
    pushToast('Wishlist updated');
  };

  const title = activeCatObj ? `${activeCatObj.name} | Ayuntra Nutrition` : 'Shop Clinical Formulations | Ayuntra Nutrition';

  return (
    <div className="container-page py-8 sm:py-12">
      <SeoHead
        title={title}
        description={activeCatObj?.description || 'Browse lab-tested Ayurvedic adaptogens, Himalayan Shilajit, fermented plant protein, and hydration salts.'}
        canonicalPath={slug ? `/category/${slug}` : '/shop'}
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

      {/* Filters Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 rounded-2xl border border-[#E2D8C4] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => selectCategory('')}
            className={`min-h-[38px] rounded-full px-4 text-xs font-semibold cursor-pointer transition-colors ${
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
              className={`min-h-[38px] rounded-full px-4 text-xs font-semibold cursor-pointer transition-colors ${
                activeCategory === cat.slug
                  ? 'bg-[#0F241D] text-white'
                  : 'bg-[#EFE7D8] text-[#111D18] hover:bg-[#E2D8C4]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-[#4D5E57] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setSearchParams(e.target.value ? { q: e.target.value } : {});
                setPage(1);
              }}
              placeholder="Filter formulations..."
              aria-label="Filter formulations"
              className="min-h-[40px] w-full sm:w-56 rounded-full border border-[#D4CBB8] pl-9 pr-3 text-xs sm:text-sm focus:border-[#0F241D] focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value);
                setPage(1);
              }}
              placeholder="Min ₹"
              aria-label="Minimum price"
              className="min-h-[40px] w-20 rounded-full border border-[#D4CBB8] px-3 text-xs focus:border-[#0F241D] focus:outline-none"
            />
            <span className="text-xs text-[#4D5E57]">-</span>
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              placeholder="Max ₹"
              aria-label="Maximum price"
              className="min-h-[40px] w-20 rounded-full border border-[#D4CBB8] px-3 text-xs focus:border-[#0F241D] focus:outline-none"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111D18] cursor-pointer px-2">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="h-4 w-4 accent-[#0F241D]"
            />
            In Stock Only
          </label>

          <div className="inline-flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#4D5E57] shrink-0" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort products"
              className="min-h-[40px] rounded-full border border-[#D4CBB8] bg-white px-3 text-xs sm:text-sm font-medium focus:border-[#0F241D] focus:outline-none"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {isLoading ? (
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
              setSearch('');
              setInStockOnly(false);
              setMinPrice('');
              setMaxPrice('');
              selectCategory('');
            }}
            className="rounded-full bg-[#0F241D] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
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

      {/* Pagination */}
      {res?.meta && res.meta.total_pages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-2">
          {Array.from({ length: res.meta.total_pages }).map((_, idx) => {
            const p = idx + 1;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                className={`h-10 w-10 rounded-full text-sm font-bold cursor-pointer ${
                  p === page ? 'bg-[#0F241D] text-white' : 'bg-white border border-[#E2D8C4] text-[#111D18]'
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
