import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, FileCheck2, Heart, Minus, Plus, ShieldCheck, ShoppingBag, Star, Truck } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { DynamicIcon } from '../lib/icons';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../hooks/useBootstrap';
import { useToast } from '../context/ToastContext';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { SeoHead } from '../components/ui/SeoHead';
import { OptimizedImage } from '../components/ui/OptimizedImage';
import { ProductCard } from '../components/ui/ProductCard';
import type { Product } from '../types/commerce';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams();
  const { addItem } = useCart();
  const { user } = useAuth();
  const { wishlistIds, toggle } = useWishlist();
  const { pushToast } = useToast();

  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);

  const { data: product, isLoading } = useQuery({
    queryKey: ['product', slug],
    queryFn: async () => (await apiRequest<Product>(`/products/${slug}`)).data,
  });

  useEffect(() => {
    if (product?.variants?.length) {
      setSelectedVariantId(product.variants[0].id);
    } else {
      setSelectedVariantId(null);
    }
    setSelectedAddonIds([]);
    setActiveImg(0);
    setQty(1);
  }, [product]);

  if (isLoading) {
    return (
      <div className="container-page py-12 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="aspect-square rounded-3xl bg-[#EFE7D8] animate-pulse" />
        <div className="space-y-4">
          <div className="h-8 w-3/4 bg-[#EFE7D8] rounded-xl animate-pulse" />
          <div className="h-24 w-full bg-[#EFE7D8] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-[#0F241D]">Formulation Not Found</h1>
      </div>
    );
  }

  const activeVariant = product.variants?.find((v) => v.id === selectedVariantId) || null;
  const activeAddons = (product.addons || []).filter((a) => a.is_active !== false);
  const addonsUnitExtra = activeAddons
    .filter((a) => selectedAddonIds.includes(String(a.id)))
    .reduce((sum, a) => sum + Number(a.price || 0), 0);
  const activePrice = (activeVariant ? activeVariant.price : product.price) + addonsUnitExtra;
  const activeRegular = (activeVariant ? activeVariant.regular_price : product.regular_price) + addonsUnitExtra;
  const isWishlisted = wishlistIds.includes(product.id);

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleWishlist = async () => {
    if (!user) {
      pushToast('Sign in to save to wishlist', 'error');
      return;
    }
    await toggle(product.id);
    pushToast(isWishlisted ? 'Removed from wishlist' : 'Saved to wishlist');
  };

  return (
    <div className="container-page py-8 sm:py-12 pb-24 lg:pb-12">
      <SeoHead
        title={product.seo_title || `${product.name} | Ayuntra Nutrition`}
        description={product.seo_description || product.short_description}
        canonicalPath={`/product/${product.slug}`}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.short_description,
          sku: activeVariant?.sku || product.sku,
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: String(activePrice),
            availability: product.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          },
        }}
      />

      <Breadcrumbs
        items={[
          { label: 'Shop', to: '/shop' },
          ...(product.categories[0]
            ? [{ label: product.categories[0].name, to: `/category/${product.categories[0].slug}` }]
            : []),
          { label: product.name },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-square overflow-hidden rounded-3xl border border-[#E2D8C4] bg-[#F4EFE6]">
            <OptimizedImage
              priority
              src={product.images[activeImg] || '/images/prod-ashwagandha.svg'}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImg(i)}
                  className={`h-20 w-20 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                    i === activeImg ? 'border-[#0F241D]' : 'border-[#E2D8C4] opacity-75'
                  }`}
                >
                  <img src={img} alt={`${product.name} view ${i + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="lg:col-span-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-widest text-[#9F5B2A]">
              {product.categories.map((c) => c.name).join(' • ')}
            </span>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F241D]">
              <Star className="h-4 w-4 fill-[#C9933B] text-[#C9933B]" />
              {product.rating.toFixed(1)} ({product.review_count} verified reviews)
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] leading-tight">
            {product.name}
          </h1>

          <p className="text-sm sm:text-base text-[#4D5E57] leading-relaxed">{product.short_description}</p>

          <div className="flex items-baseline gap-3">
            <span className="font-display text-3xl font-bold text-[#0F241D]">{formatINR(activePrice)}</span>
            {activeRegular > activePrice && (
              <>
                <span className="text-base text-[#4D5E57] line-through">{formatINR(activeRegular)}</span>
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  Save {Math.round(((activeRegular - activePrice) / activeRegular) * 100)}%
                </span>
              </>
            )}
          </div>

          {/* Variants */}
          {product.variants && product.variants.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#111D18]">Select Pack Size</div>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`min-h-[44px] rounded-xl border px-4 py-2 text-left text-xs sm:text-sm font-semibold cursor-pointer transition-all ${
                      selectedVariantId === v.id
                        ? 'border-[#0F241D] bg-[#0F241D] text-white'
                        : 'border-[#D4CBB8] bg-white text-[#111D18] hover:border-[#0F241D]'
                    }`}
                  >
                    <div>{v.label}</div>
                    <div className="text-[11px] opacity-80">{formatINR(v.price)}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Product Add-ons */}
          {activeAddons.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#111D18]">Optional Add-ons</div>
              <div className="space-y-2">
                {activeAddons.map((addon) => {
                  const checked = selectedAddonIds.includes(String(addon.id));
                  return (
                    <label
                      key={addon.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 cursor-pointer transition-all ${
                        checked ? 'border-[#0F241D] bg-[#0F241D]/5' : 'border-[#D4CBB8] bg-white hover:border-[#0F241D]/50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAddon(String(addon.id))}
                          className="h-4 w-4 accent-[#0F241D]"
                        />
                        {addon.image_url ? (
                          <img src={addon.image_url} alt={addon.title} className="h-9 w-9 rounded-lg object-cover bg-[#F4EFE6]" />
                        ) : addon.icon ? (
                          <span className="h-9 w-9 rounded-lg bg-[#EFE7D8] inline-flex items-center justify-center text-[#0F241D]">
                            <DynamicIcon name={addon.icon} className="h-4 w-4" />
                          </span>
                        ) : null}
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-[#0F241D]">{addon.title}</div>
                          {addon.description && <div className="text-[11px] text-[#4D5E57] truncate">{addon.description}</div>}
                        </div>
                      </div>
                      <span className="text-xs sm:text-sm font-bold text-[#9F5B2A] shrink-0">
                        +{formatINR(addon.price)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Qty & Add to Bag */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center rounded-full border border-[#D4CBB8] bg-white">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="min-h-[46px] w-11 inline-flex items-center justify-center rounded-l-full hover:bg-[#EFE7D8] cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="px-4 text-sm font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(10, q + 1))}
                aria-label="Increase quantity"
                className="min-h-[46px] w-11 inline-flex items-center justify-center rounded-r-full hover:bg-[#EFE7D8] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!product.in_stock}
              onClick={() => addItem(product.id, selectedVariantId, qty, selectedAddonIds)}
              className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#0F241D] px-6 text-sm font-bold text-[#FBF9F5] hover:bg-[#18352B] disabled:opacity-40 cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-[#E5BA68]" />
              <span>{product.in_stock ? `Add to Bag — ${formatINR(activePrice * qty)}` : 'Out of Stock'}</span>
            </button>

            <button
              type="button"
              onClick={handleWishlist}
              aria-label="Toggle wishlist"
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-full border border-[#D4CBB8] bg-white hover:bg-[#EFE7D8] cursor-pointer"
            >
              <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-[#9F5B2A] text-[#9F5B2A]' : 'text-[#0F241D]'}`} />
            </button>
          </div>

          {/* Trust Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-xl bg-[#EFE7D8]/70 p-3 text-xs flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0F241D] shrink-0" />
              <span>NABL Heavy-Metal Cleared</span>
            </div>
            <div className="rounded-xl bg-[#EFE7D8]/70 p-3 text-xs flex items-center gap-2">
              <Truck className="h-4 w-4 text-[#0F241D] shrink-0" />
              <span>Free Shipping ≥ ₹999</span>
            </div>
            <div className="rounded-xl bg-[#EFE7D8]/70 p-3 text-xs flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#0F241D] shrink-0" />
              <span>COD & Razorpay Accepted</span>
            </div>
          </div>

          {/* Clinical Details */}
          <div className="rounded-2xl border border-[#E2D8C4] bg-white p-5 space-y-4">
            {product.description && (
              <div className="text-sm text-[#111D18] leading-relaxed" dangerouslySetInnerHTML={{ __html: product.description }} />
            )}
            {product.ingredients && (
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">Active Ingredients</h2>
                <p className="text-sm text-[#4D5E57] mt-1">{product.ingredients}</p>
              </div>
            )}
            {product.dosage && (
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">Suggested Protocol</h2>
                <p className="text-sm text-[#4D5E57] mt-1">{product.dosage}</p>
              </div>
            )}
            {product.supplement_facts && product.supplement_facts.length > 0 && (
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A] mb-2">Supplement Facts</h2>
                <div className="rounded-xl border border-[#EFE7D8] overflow-hidden">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#FBF9F5] text-[#0F241D]">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Active Compound</th>
                        <th className="px-3 py-2 font-semibold text-right">Per Serving</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE7D8]">
                      {product.supplement_facts.map((f, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2 text-[#111D18]">{f.nutrient}</td>
                          <td className="px-3 py-2 text-right font-semibold text-[#0F241D]">{f.amount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {product.lab_report_url && (
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#3B6E5C]">
                <FileCheck2 className="h-4 w-4" />
                <span>Batch COA Reference: {product.sku}-COA-2026</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related Products */}
      {product.related && product.related.length > 0 && (
        <section className="mt-16 pt-10 border-t border-[#E2D8C4]">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D] mb-6">
            Pair With Your Protocol
          </h2>
          <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {product.related.map((rel) => (
              <ProductCard
                key={rel.id}
                product={rel}
                isWishlisted={wishlistIds.includes(rel.id)}
                onToggleWishlist={async (id) => {
                  if (!user) return pushToast('Sign in to save to wishlist', 'error');
                  await toggle(id);
                }}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
