import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BellRing,
  Check,
  CheckCircle2,
  FileCheck2,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { apiRequest, formatINR, organizeDescriptionHtml, parseShortDescriptionList } from '../lib/api';
import { DynamicIcon } from '../lib/icons';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../hooks/useBootstrap';
import { useToast } from '../context/ToastContext';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { SeoHead } from '../components/ui/SeoHead';
import { OptimizedImage } from '../components/ui/OptimizedImage';
import { MediaDisplay } from '../components/ui/MediaDisplay';
import { ProductCard } from '../components/ui/ProductCard';
import type { Product, ProductReview } from '../types/commerce';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams();
  const { addItem, loading: cartBusy } = useCart();
  const { user } = useAuth();
  const { wishlistIds, toggle } = useWishlist();
  const { pushToast } = useToast();
  const qc = useQueryClient();

  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [reviewBusy, setReviewBusy] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [scienceTabIdx, setScienceTabIdx] = useState<Record<string, number>>({});

  const { data: product, isLoading } = useQuery({
    queryKey: ['product', slug],
    queryFn: async () => (await apiRequest<Product>(`/products/${slug}`)).data,
  });

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('ayuntra-scroll-reset'));
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [slug]);

  useEffect(() => {
    if (product?.variants?.length) {
      const firstInStock = product.variants.find((v) => v.in_stock && v.stock_qty > 0);
      setSelectedVariantId((firstInStock || product.variants[0]).id);
    } else {
      setSelectedVariantId(null);
    }
    setSelectedAddonIds([]);
    setActiveImg(0);
    setQty(1);
    setOpenFaqId(product?.faqs?.[0]?.id ?? null);
  }, [product]);

  useEffect(() => {
    if (user?.email && !notifyEmail) {
      setNotifyEmail(user.email);
    }
  }, [user, notifyEmail]);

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
  const galleryImages = Array.from(
    new Set([
      ...(product.images || []),
      ...((product.variants || []).map((v) => v.image_url).filter(Boolean) as string[]),
    ]),
  );
  if (galleryImages.length === 0) {
    galleryImages.push('/images/prod-ashwagandha.svg');
  }
  const activeStockQty = activeVariant ? Math.min(product.stock_quantity, activeVariant.stock_qty) : product.stock_quantity;
  const maxSelectableQty = Math.max(1, Math.min(10, activeStockQty || 1));
  const isAvailable = activeVariant
    ? product.in_stock && activeVariant.in_stock && activeVariant.stock_qty > 0
    : product.in_stock && product.stock_quantity > 0;
  const activeAddons = (product.addons || []).filter((a) => a.is_active !== false);
  const addonsUnitExtra = activeAddons
    .filter((a) => selectedAddonIds.includes(String(a.id)))
    .reduce((sum, a) => sum + Number(a.price || 0), 0);
  const activePrice = (activeVariant ? activeVariant.price : product.price) + addonsUnitExtra;
  const activeRegular = (activeVariant ? activeVariant.regular_price : product.regular_price) + addonsUnitExtra;
  const isWishlisted = wishlistIds.includes(product.id);
  const reviews: ProductReview[] = product.reviews || [];
  const shortBullets = parseShortDescriptionList(product.short_description);
  const productFaqs = product.faqs || [];
  const detailSections = product.detail_sections || [];

  const handleNotifyStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotifyBusy(true);
    try {
      await apiRequest(`/products/${product.id}/notify-stock`, {
        method: 'POST',
        body: JSON.stringify({ email: notifyEmail, variant_id: activeVariant?.id }),
      });
      pushToast('We will email you as soon as this batch is restocked.');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Subscription failed', 'error');
    } finally {
      setNotifyBusy(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewBusy(true);
    try {
      await apiRequest(`/products/${product.slug}/reviews`, {
        method: 'POST',
        body: JSON.stringify(reviewForm),
      });
      setReviewForm({ rating: 5, title: '', comment: '' });
      await qc.invalidateQueries({ queryKey: ['product', slug] });
      pushToast('Thank you! Your review has been published.');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Could not publish review', 'error');
    } finally {
      setReviewBusy(false);
    }
  };

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleWishlist = async () => {
    const saved = await toggle(product.id);
    pushToast(saved ? 'Saved to wishlist' : 'Removed from wishlist');
  };

  return (
    <div className="container-page py-8 sm:py-12 pb-24 lg:pb-12">
      <SeoHead
        title={product.seo_title || `${product.name} | Ayuntra Nutrition`}
        description={product.seo_description || product.short_description}
        canonicalPath={`/product/${product.slug}`}
        image={galleryImages[0]}
        ogType="product"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          image: galleryImages,
          description: product.short_description,
          sku: activeVariant?.sku || product.sku,
          brand: {
            '@type': 'Brand',
            name: 'Ayuntra Nutrition',
          },
          ...(product.review_count > 0
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: Number(product.rating.toFixed(1)),
                  reviewCount: product.review_count,
                },
              }
            : {}),
          offers: {
            '@type': 'Offer',
            url: typeof window !== 'undefined' ? `${window.location.origin}/product/${product.slug}` : undefined,
            priceCurrency: 'INR',
            price: String(activePrice),
            availability: isAvailable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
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
              src={galleryImages[activeImg] || galleryImages[0]}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          </div>
          {galleryImages.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
              {galleryImages.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImg(i)}
                  className={`aspect-square rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${i === activeImg ? 'border-[#0F241D] ring-1 ring-[#0F241D]' : 'border-[#E2D8C4] opacity-75 hover:opacity-100'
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

          {shortBullets.length > 0 && (
            <ul className="space-y-2 pt-1">
              {shortBullets.map((line, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm sm:text-base text-[#4D5E57] leading-relaxed">
                  <span className="mt-0.5 h-5 w-5 rounded-full bg-emerald-100 text-[#0F241D] inline-flex items-center justify-center shrink-0">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          )}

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
                {product.variants.map((v) => {
                  const variantOos = !v.in_stock || v.stock_qty <= 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={variantOos}
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setQty((prev) => Math.min(prev, Math.max(1, Math.min(10, v.stock_qty))));
                        if (v.image_url) {
                          const vIdx = galleryImages.indexOf(v.image_url);
                          setActiveImg(vIdx >= 0 ? vIdx : 0);
                        } else {
                          setActiveImg(0);
                        }
                      }}
                      className={`min-h-[44px] rounded-xl border px-4 py-2 text-left text-xs sm:text-sm font-semibold transition-all ${variantOos
                        ? 'border-[#E2D8C4] bg-[#F4EFE6] text-[#4D5E57]/60 opacity-60 cursor-not-allowed line-through'
                        : selectedVariantId === v.id
                          ? 'border-[#0F241D] bg-[#0F241D] text-white cursor-pointer'
                          : 'border-[#D4CBB8] bg-white text-[#111D18] hover:border-[#0F241D] cursor-pointer'
                        }`}
                    >
                      <div>{v.label}</div>
                      <div className="text-[11px] opacity-80">
                        {variantOos ? 'Out of Stock' : formatINR(v.price)}
                      </div>
                    </button>
                  );
                })}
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
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 cursor-pointer transition-all ${checked ? 'border-[#0F241D] bg-[#0F241D]/5' : 'border-[#D4CBB8] bg-white hover:border-[#0F241D]/50'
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
                disabled={!isAvailable || qty >= maxSelectableQty}
                onClick={() => setQty((q) => Math.min(maxSelectableQty, q + 1))}
                aria-label="Increase quantity"
                className="min-h-[46px] w-11 inline-flex items-center justify-center rounded-r-full hover:bg-[#EFE7D8] cursor-pointer disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!isAvailable || cartBusy}
              onClick={() => addItem(product.id, selectedVariantId, qty, selectedAddonIds)}
              className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#0F241D] px-6 text-sm font-bold text-[#FBF9F5] hover:bg-[#18352B] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-[#E5BA68]" />
              <span>{isAvailable ? (cartBusy ? 'Updating Bag...' : `Add to Bag — ${formatINR(activePrice * qty)}`) : 'Out of Stock'}</span>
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

          {!isAvailable ? (
            <form onSubmit={handleNotifyStock} className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900">
                <BellRing className="h-4 w-4" /> Notify Me When Restocked
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="flex-1 min-h-[42px] rounded-full border border-amber-300 bg-white px-4 text-sm"
                />
                <button
                  type="submit"
                  disabled={notifyBusy}
                  className="min-h-[42px] rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white cursor-pointer"
                >
                  {notifyBusy ? 'Saving...' : 'Notify Me'}
                </button>
              </div>
            </form>
          ) : (
            activeStockQty > 0 && activeStockQty <= 8 && (
              <p className="text-xs font-semibold text-[#9F5B2A]">
                Low batch stock: only {activeStockQty} units left in this batch.
              </p>
            )
          )}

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
          {(product.ingredients || product.dosage || (product.supplement_facts && product.supplement_facts.length > 0) || product.lab_report_url) && (
            <div className="rounded-2xl border border-[#E2D8C4] bg-white p-5 space-y-4">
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
          )}
        </div>
      </div>

      {/* Full Product Description (Auto-organized headings, bold, italic, links & lists) */}
      {product.description && product.description.trim() !== '' && (
        <section className="mt-12 rounded-3xl border border-[#E2D8C4] bg-white p-6 sm:p-8 space-y-4">
          <span className="text-xs font-bold uppercase tracking-widest text-[#9F5B2A]">Full Product Description</span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">
            About {product.name}
          </h2>
          <div
            className="prose prose-sm sm:prose-base max-w-none text-[#4D5E57] leading-relaxed space-y-3 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-[#0F241D] [&_h2]:pt-2 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-[#0F241D] [&_h3]:pt-1 [&_strong]:font-bold [&_strong]:text-[#0F241D] [&_em]:italic [&_a]:text-[#9F5B2A] [&_a]:font-semibold [&_a]:underline [&_a]:hover:text-[#0F241D] [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5"
            dangerouslySetInnerHTML={{ __html: organizeDescriptionHtml(product.description) }}
          />
        </section>
      )}

      {/* Modular Clinical & A+ Product Showcase Sections (Screenshot Layouts) */}
      {detailSections.length > 0 && (
        <div className="mt-12 space-y-12">
          {detailSections.map((sec) => {
            if (sec.layout === 'science_stats') {
              const tabs = sec.tabs || [];
              const activeIdx = scienceTabIdx[sec.id] ?? 0;
              const activeTab = tabs[activeIdx] || tabs[0];
              return (
                <section key={sec.id} className="rounded-3xl border border-[#E2D8C4] bg-white p-6 sm:p-10 space-y-6">
                  {tabs.length > 1 && (
                    <div className="flex flex-wrap justify-center gap-2">
                      {tabs.map((t, tIdx) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setScienceTabIdx((prev) => ({ ...prev, [sec.id]: tIdx }))}
                          className={`min-h-[34px] rounded-full px-4 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${tIdx === activeIdx
                            ? 'bg-[#0F241D] text-white'
                            : 'border border-[#D4CBB8] bg-white text-[#0F241D] hover:bg-[#EFE7D8]'
                            }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="text-center space-y-1.5">
                    <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D]">{sec.title}</h2>
                    {sec.subtitle && <p className="text-sm text-[#4D5E57] max-w-2xl mx-auto">{sec.subtitle}</p>}
                  </div>

                  {activeTab && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-6 rounded-2xl border border-[#E2D8C4] bg-[#F4F8F6] p-4 flex items-center justify-center overflow-hidden">
                        {activeTab.chart_image_url ? (
                          <img src={activeTab.chart_image_url} alt={activeTab.label || sec.title} className="w-full h-full max-h-[340px] object-contain rounded-xl" />
                        ) : sec.media_url ? (
                          <MediaDisplay
                            mediaType={sec.media_type || 'image'}
                            imageUrl={sec.media_url}
                            videoUrl={sec.media_url}
                            alt={sec.title}
                            className="w-full max-h-[340px] object-contain rounded-xl"
                          />
                        ) : (
                          <div className="text-xs text-[#4D5E57] py-16">Upload chart or clinical proof visual in Admin</div>
                        )}
                      </div>
                      <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {(activeTab.stats || []).map((st, sIdx) => {
                          const isDark = st.highlight || sIdx === 0;
                          return (
                            <div
                              key={sIdx}
                              className={`rounded-2xl p-5 flex flex-col justify-between min-h-[140px] ${isDark
                                ? 'bg-[#0F241D] text-white'
                                : 'bg-[#F4EFE6]/70 border border-[#E2D8C4] text-[#0F241D]'
                                }`}
                            >
                              <div className="font-display text-3xl sm:text-4xl font-bold">{st.value}</div>
                              <p className={`text-xs sm:text-sm mt-3 leading-snug ${isDark ? 'text-[#E2EAE6]' : 'text-[#4D5E57]'}`}>
                                {st.label}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              );
            }

            // split_media & ingredient_spotlight layouts
            const mediaLeft = sec.media_position === 'left';
            return (
              <section key={sec.id} className="rounded-3xl border border-[#E2D8C4] bg-white p-6 sm:p-10">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className={`lg:col-span-6 space-y-4 ${mediaLeft ? 'lg:order-2' : ''}`}>
                    <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] leading-tight">
                      {sec.title}
                    </h2>
                    {sec.pill_text && (
                      <span className="inline-flex rounded-full bg-[#0F241D] px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white">
                        {sec.pill_text}
                      </span>
                    )}
                    {sec.body && (
                      <div className="space-y-3 text-sm sm:text-base text-[#4D5E57] leading-relaxed whitespace-pre-line">
                        {sec.body}
                      </div>
                    )}
                  </div>
                  <div className={`lg:col-span-6 ${mediaLeft ? 'lg:order-1' : ''}`}>
                    {sec.media_url && (
                      <div className="overflow-hidden rounded-3xl border border-[#E2D8C4] bg-[#F4EFE6]">
                        <MediaDisplay
                          mediaType={sec.media_type === 'video' ? 'video' : 'image'}
                          imageUrl={sec.media_url}
                          videoUrl={sec.media_url}
                          alt={sec.title}
                          autoplay={false}
                          muted={false}
                          className="w-full aspect-[4/3] object-cover"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Per-Product Animated FAQs */}
      {productFaqs.length > 0 && (
        <section className="mt-14 pt-6">
          <div className="relative overflow-hidden rounded-[2rem] border border-[#E2D8C4] bg-gradient-to-br from-[#FBF9F5] via-white to-[#F4ECE0] p-5 sm:p-10 shadow-sm">
            <div className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-[#C9933B]/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-[#3B6E5C]/10 blur-3xl" />

            <div className="relative max-w-4xl mx-auto space-y-7">
              <motion.h2
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] text-center tracking-tight"
              >
                Frequently Asked Questions
              </motion.h2>

              <div className="space-y-3.5">
                {productFaqs.map((faq, idx) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <motion.div
                      key={faq.id}
                      layout
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ duration: 0.4, delay: Math.min(idx * 0.06, 0.3) }}
                      whileHover={isOpen ? undefined : { y: -2 }}
                      className={`group rounded-2xl border backdrop-blur-xs transition-all duration-300 ${isOpen
                        ? 'border-[#0F241D] bg-white shadow-[0_14px_34px_-14px_rgba(15,36,29,0.22)] ring-1 ring-[#0F241D]/10'
                        : 'border-[#E2D8C4] bg-white/80 hover:bg-white hover:border-[#C9933B]/70 hover:shadow-md'
                        }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        className="w-full flex items-center justify-between gap-4 p-4 sm:p-6 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                          <span
                            className={`h-9 w-9 rounded-xl text-xs font-bold inline-flex items-center justify-center shrink-0 transition-all duration-300 ${isOpen
                              ? 'bg-[#0F241D] text-[#E5BA68] shadow-xs scale-105'
                              : 'bg-[#EFE7D8] text-[#0F241D] group-hover:bg-[#E5BA68]/25'
                              }`}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span
                            className={`font-display text-sm sm:text-lg font-semibold leading-snug transition-colors ${isOpen ? 'text-[#0F241D]' : 'text-[#111D18] group-hover:text-[#0F241D]'
                              }`}
                          >
                            {faq.question}
                          </span>
                        </div>
                        <motion.span
                          animate={{ rotate: isOpen ? 45 : 0 }}
                          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                          className={`h-9 w-9 rounded-full inline-flex items-center justify-center shrink-0 transition-colors duration-300 ${isOpen
                            ? 'bg-[#C9933B] text-[#0F241D] shadow-xs'
                            : 'bg-[#FBF9F5] border border-[#D4CBB8] text-[#0F241D] group-hover:border-[#0F241D]'
                            }`}
                        >
                          <Plus className="h-4 w-4" />
                        </motion.span>
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                            className="overflow-hidden"
                          >
                            <motion.div
                              initial={{ y: -6, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              exit={{ y: -4, opacity: 0 }}
                              transition={{ duration: 0.25 }}
                              className="px-4 sm:px-6 pb-6 pt-0 pl-[62px] sm:pl-[76px]"
                            >
                              <div className="rounded-xl bg-[#FBF9F5] border-l-3 border-[#C9933B] px-4 py-3 text-xs sm:text-sm text-[#4D5E57] leading-relaxed whitespace-pre-line">
                                {faq.answer}
                              </div>
                            </motion.div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Verified Customer Reviews (EC-03) */}
      <section className="mt-14 pt-10 border-t border-[#E2D8C4] grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-[#0F241D]">
              Customer Reviews ({reviews.length})
            </h2>
            <span className="inline-flex items-center gap-1 text-sm font-bold text-[#0F241D]">
              <Star className="h-4 w-4 fill-[#C9933B] text-[#C9933B]" />
              {product.rating.toFixed(1)} / 5.0
            </span>
          </div>

          {reviews.length === 0 ? (
            <div className="rounded-2xl border border-[#E2D8C4] bg-white p-6 text-sm text-[#4D5E57]">
              No reviews yet. Be the first customer to review {product.name}.
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <article key={rev.id} className="rounded-2xl border border-[#E2D8C4] bg-white p-4 sm:p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#0F241D]">{rev.author_name}</span>
                      {Boolean(rev.verified_purchase) && (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 text-[#C9933B]">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                  </div>
                  {rev.title && <h3 className="text-sm font-bold text-[#111D18]">{rev.title}</h3>}
                  <p className="text-xs sm:text-sm text-[#4D5E57] leading-relaxed">{rev.comment}</p>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#E2D8C4] bg-white p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#0F241D]">Write a Review</h3>
            {!user ? (
              <div className="space-y-3 text-sm text-[#4D5E57]">
                <p>Sign in with your customer account to share your experience with this batch.</p>
                <Link
                  to="/login"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white"
                >
                  Sign In to Review
                </Link>
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111D18] mb-1">Rating</label>
                  <select
                    value={reviewForm.rating}
                    onChange={(e) => setReviewForm((f) => ({ ...f, rating: Number(e.target.value) }))}
                    className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm bg-white"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Stars
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Headline (e.g. Clean sleep recovery)"
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
                  placeholder="Share dosage timing, mixability, or results..."
                  className="w-full rounded-xl border border-[#D4CBB8] p-3 text-sm"
                />
                <button
                  type="submit"
                  disabled={reviewBusy}
                  className="min-h-[44px] w-full rounded-full bg-[#0F241D] text-xs font-bold text-white cursor-pointer"
                >
                  {reviewBusy ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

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
                  const saved = await toggle(id);
                  pushToast(saved ? 'Saved to wishlist' : 'Removed from wishlist');
                }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile Add-to-Bag Bar (EC-04) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#E2D8C4] bg-white/95 backdrop-blur-md px-4 py-3 shadow-lg flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-[#4D5E57] truncate">{activeVariant?.label || product.name}</div>
          <div className="font-display text-lg font-bold text-[#0F241D]">{formatINR(activePrice * qty)}</div>
        </div>
        <button
          type="button"
          disabled={!isAvailable || cartBusy}
          onClick={() => addItem(product.id, selectedVariantId, qty, selectedAddonIds)}
          className="min-h-[44px] shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
        >
          <ShoppingBag className="h-4 w-4 text-[#E5BA68]" />
          <span>{isAvailable ? (cartBusy ? 'Adding...' : 'Add to Bag') : 'Out of Stock'}</span>
        </button>
      </div>
    </div>
  );
};
