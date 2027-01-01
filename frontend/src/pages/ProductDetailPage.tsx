import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  BellRing,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { apiRequest, formatINR, parseShortDescriptionList } from '../lib/api';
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
import { ProductDescriptionShowcase } from '../components/product/ProductDescriptionShowcase';
import type { Product, ProductReview } from '../types/commerce';

gsap.registerPlugin(ScrollTrigger);

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams();
  const { addItem, loading: cartBusy } = useCart();
  const { user } = useAuth();
  const { wishlistIds, toggle } = useWishlist();
  const { pushToast } = useToast();
  const qc = useQueryClient();

  const pageRef = useRef<HTMLDivElement | null>(null);
  const mainImgWrapRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const prevImgIdxRef = useRef<number>(0);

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
    prevImgIdxRef.current = 0;
    setQty(1);
    setOpenFaqId(product?.faqs?.[0]?.id ?? null);
  }, [product]);

  useEffect(() => {
    if (user?.email && !notifyEmail) {
      setNotifyEmail(user.email);
    }
  }, [user, notifyEmail]);

  // Subtle GSAP transition whenever user switches gallery image or variant image
  useEffect(() => {
    if (prevImgIdxRef.current === activeImg) return;
    prevImgIdxRef.current = activeImg;
    const el = mainImgWrapRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      el,
      { scale: 1.04, opacity: 0.72 },
      { scale: 1, opacity: 1, duration: 0.42, ease: 'power2.out', clearProps: 'transform,opacity' },
    );
  }, [activeImg]);

  // Master GSAP + ScrollTrigger choreography for every product page
  useEffect(() => {
    if (!product || !pageRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const root = pageRef.current;
    const mm = gsap.matchMedia();

    const ctx = gsap.context(() => {
      // 1. Top reading progress bar (scrubbed across whole PDP)
      if (progressBarRef.current) {
        gsap.fromTo(
          progressBarRef.current,
          { scaleX: 0, transformOrigin: 'left center' },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: root,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.25,
            },
          },
        );
      }

      // 2. Hero Entrance Timeline (immediate on mount for crisp LCP & luxury polish)
      const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      heroTl
        .from('.pdp-breadcrumb', { y: -10, opacity: 0, duration: 0.4, clearProps: 'transform,opacity' })
        .from(
          '.pdp-hero-media',
          {
            y: 26,
            scale: 0.96,
            opacity: 0,
            duration: 0.72,
            clearProps: 'transform,opacity',
          },
          '-=0.22',
        )
        .from(
          '.pdp-thumb-item',
          {
            y: 14,
            scale: 0.9,
            opacity: 0,
            duration: 0.42,
            stagger: { amount: 0.28, from: 'start' },
            clearProps: 'transform,opacity',
          },
          '-=0.38',
        )
        .from(
          '.pdp-info-stagger',
          {
            y: 20,
            opacity: 0,
            duration: 0.56,
            stagger: 0.065,
            clearProps: 'transform,opacity',
          },
          '-=0.58',
        );

      // 3. Trust badge cards gentle pop
      gsap.from('.pdp-trust-pill', {
        y: 16,
        opacity: 0,
        duration: 0.48,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.pdp-trust-grid',
          start: 'top 90%',
          once: true,
        },
      });

      // 4. Clinical details box + table rows stagger
      const clinicalBox = root.querySelector<HTMLElement>('.pdp-clinical-box');
      if (clinicalBox) {
        gsap.from(clinicalBox, {
          y: 28,
          opacity: 0,
          duration: 0.62,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: clinicalBox,
            start: 'top 88%',
            once: true,
          },
        });
        const factRows = clinicalBox.querySelectorAll<HTMLElement>('.pdp-fact-row');
        if (factRows.length > 0) {
          gsap.from(factRows, {
            x: -14,
            opacity: 0,
            duration: 0.38,
            stagger: 0.05,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: clinicalBox,
              start: 'top 82%',
              once: true,
            },
          });
        }
      }

      // 5. Full description editorial reveal
      const descSec = root.querySelector<HTMLElement>('.pdp-desc-section');
      if (descSec) {
        gsap.from(descSec, {
          y: 34,
          opacity: 0,
          duration: 0.72,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: descSec,
            start: 'top 86%',
            once: true,
          },
        });
      }

      // 6. A+ Showcase Sections (split_media, ingredient_spotlight, science_stats)
      gsap.utils.toArray<HTMLElement>('.pdp-showcase-sec', root).forEach((sec) => {
        const mediaMask = sec.querySelector<HTMLElement>('.pdp-showcase-media-mask');
        const mediaInner = sec.querySelector<HTMLElement>('.pdp-showcase-media-inner');
        const copyCol = sec.querySelector<HTMLElement>('.pdp-showcase-copy');
        const statCards = sec.querySelectorAll<HTMLElement>('.pdp-stat-card');
        const isLeftMedia = sec.dataset.mediaLeft === 'true';

        if (copyCol) {
          gsap.from(copyCol, {
            x: isLeftMedia ? 26 : -26,
            y: 16,
            opacity: 0,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: sec,
              start: 'top 84%',
              once: true,
            },
          });
        }

        if (mediaMask) {
          gsap.fromTo(
            mediaMask,
            { clipPath: 'inset(10% 4% 10% 4% round 24px)', opacity: 0.5 },
            {
              clipPath: 'inset(0% 0% 0% 0% round 24px)',
              opacity: 1,
              duration: 0.85,
              ease: 'power3.out',
              clearProps: 'clipPath,opacity',
              scrollTrigger: {
                trigger: sec,
                start: 'top 84%',
                once: true,
              },
            },
          );
        }

        if (mediaInner) {
          gsap.fromTo(
            mediaInner,
            { scale: 1.1 },
            {
              scale: 1,
              duration: 0.95,
              ease: 'power2.out',
              clearProps: 'transform',
              scrollTrigger: {
                trigger: sec,
                start: 'top 86%',
                once: true,
              },
            },
          );
        }

        if (statCards.length > 0) {
          gsap.from(statCards, {
            y: 26,
            scale: 0.94,
            opacity: 0,
            duration: 0.56,
            stagger: 0.09,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: sec,
              start: 'top 80%',
              once: true,
            },
          });
        }

        // General reveal for science_stats container
        if (!copyCol && !mediaMask) {
          gsap.from(sec, {
            y: 30,
            opacity: 0,
            duration: 0.7,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: sec,
              start: 'top 86%',
              once: true,
            },
          });
        }
      });

      // 7. FAQ Section Card Reveal
      const faqWrap = root.querySelector<HTMLElement>('.pdp-faq-wrap');
      if (faqWrap) {
        gsap.from(faqWrap, {
          y: 32,
          opacity: 0,
          duration: 0.72,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: faqWrap,
            start: 'top 86%',
            once: true,
          },
        });
      }

      // 8. Customer Reviews Stagger + Write Review Panel
      const reviewCards = root.querySelectorAll<HTMLElement>('.pdp-review-card');
      if (reviewCards.length > 0) {
        gsap.from(reviewCards, {
          y: 22,
          opacity: 0,
          duration: 0.5,
          stagger: 0.075,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.pdp-reviews-section',
            start: 'top 84%',
            once: true,
          },
        });
      }
      const reviewFormCard = root.querySelector<HTMLElement>('.pdp-review-form-card');
      if (reviewFormCard) {
        gsap.from(reviewFormCard, {
          y: 26,
          opacity: 0,
          duration: 0.65,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: reviewFormCard,
            start: 'top 88%',
            once: true,
          },
        });
      }

      // 9. Related Products Stagger Reveal
      const relCards = root.querySelectorAll<HTMLElement>('.pdp-related-card');
      if (relCards.length > 0) {
        gsap.from(relCards, {
          y: 30,
          scale: 0.96,
          opacity: 0,
          duration: 0.58,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '.pdp-related-section',
            start: 'top 85%',
            once: true,
          },
        });
      }
    }, root);

    // Desktop-only continuous parallax depth on A+ media frames
    mm.add('(min-width: 1024px)', () => {
      const parallaxMedia = gsap.utils.toArray<HTMLElement>('.pdp-desktop-parallax', root);
      parallaxMedia.forEach((el) => {
        gsap.fromTo(
          el,
          { y: -16 },
          {
            y: 16,
            ease: 'none',
            scrollTrigger: {
              trigger: el.closest('.pdp-showcase-sec') || el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.6,
            },
          },
        );
      });
    }, root);

    const refreshTimer = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 350);

    return () => {
      window.clearTimeout(refreshTimer);
      mm.revert();
      ctx.revert();
    };
  }, [product?.id, product?.slug]);

  if (isLoading) {
    return (
      <div className="container-page py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-square rounded-3xl bg-[#EFE7D8] animate-pulse" />
          <div className="grid grid-cols-5 gap-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="aspect-square rounded-xl bg-[#EFE7D8] animate-pulse" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-6 space-y-4">
          <div className="h-5 w-32 bg-[#EFE7D8] rounded-full animate-pulse" />
          <div className="h-10 w-5/6 bg-[#EFE7D8] rounded-xl animate-pulse" />
          <div className="h-24 w-full bg-[#EFE7D8] rounded-2xl animate-pulse" />
          <div className="h-12 w-48 bg-[#EFE7D8] rounded-xl animate-pulse" />
          <div className="h-14 w-full bg-[#EFE7D8] rounded-full animate-pulse" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container-page py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#0F241D]">Formulation Not Found</h1>
        <Link
          to="/shop"
          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#0F241D] px-6 text-sm font-bold text-white"
        >
          Explore All Products
        </Link>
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
  const discountPct = activeRegular > activePrice ? Math.round(((activeRegular - activePrice) / activeRegular) * 100) : 0;
  const isWishlisted = wishlistIds.includes(product.id);
  const reviews: ProductReview[] = product.reviews || [];
  const shortBullets = parseShortDescriptionList(product.short_description);
  const productFaqs = product.faqs || [];
  const detailSections = product.detail_sections || [];

  const goPrevImg = () => setActiveImg((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  const goNextImg = () => setActiveImg((prev) => (prev + 1) % galleryImages.length);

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
    <div ref={pageRef} className="relative overflow-x-clip">
      {/* Scroll-scrubbed Golden Reading Progress Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 inset-x-0 z-[60] h-[3px] bg-transparent"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full scale-x-0 origin-left"
          style={{ background: 'linear-gradient(90deg, #0F241D 0%, #3B6E5C 40%, #C9933B 75%, #E5BA68 100%)' }}
        />
      </div>

      <div className="container-page py-6 sm:py-10 lg:py-12 pb-28 lg:pb-16">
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

        <div className="pdp-breadcrumb">
          <Breadcrumbs
            items={[
              { label: 'Shop', to: '/shop' },
              { label: product.name },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-9 lg:gap-12 items-start">
          {/* Sticky Desktop Gallery Column */}
          <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3 sm:space-y-4">
            <div className="pdp-hero-media group relative aspect-square overflow-hidden rounded-[1.75rem] sm:rounded-3xl border border-[#E2D8C4] bg-gradient-to-br from-[#FBF9F5] to-[#EFE7D8]/70 shadow-[0_24px_60px_-28px_rgba(15,36,29,0.22)]">
              <div ref={mainImgWrapRef} className="h-full w-full will-change-transform">
                <OptimizedImage
                  priority
                  src={galleryImages[activeImg] || galleryImages[0]}
                  alt={product.name}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </div>

              {/* Top Badges Overlay */}
              <div className="pointer-events-none absolute top-3.5 left-3.5 flex flex-wrap gap-2">
                {discountPct > 0 && (
                  <span className="rounded-full bg-[#0F241D]/92 backdrop-blur-xs px-3 py-1 text-[11px] font-bold tracking-wide text-[#E5BA68] shadow-sm">
                    Save {discountPct}%
                  </span>
                )}
                {product.featured && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#C9933B] px-3 py-1 text-[11px] font-bold text-[#0F241D] shadow-sm">
                    <Sparkles className="h-3 w-3" /> Bestseller
                  </span>
                )}
              </div>

              {/* Image Counter */}
              {galleryImages.length > 1 && (
                <div className="pointer-events-none absolute bottom-3.5 right-3.5 rounded-full bg-[#0F241D]/80 backdrop-blur-xs px-3 py-1 text-[11px] font-bold text-white">
                  {activeImg + 1} / {galleryImages.length}
                </div>
              )}

              {/* Prev / Next Gallery Arrows */}
              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrevImg}
                    aria-label="Previous product image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full bg-white/90 text-[#0F241D] shadow-md backdrop-blur-xs hover:bg-white lg:opacity-0 lg:group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextImg}
                    aria-label="Next product image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full bg-white/90 text-[#0F241D] shadow-md backdrop-blur-xs hover:bg-white lg:opacity-0 lg:group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {/* Thumbnail Strip — Smooth horizontal scroll-snap on mobile, clean grid on tablet/desktop */}
            {galleryImages.length > 1 && (
              <div className="flex sm:grid sm:grid-cols-5 md:grid-cols-6 gap-2.5 overflow-x-auto sm:overflow-visible snap-x snap-mandatory pb-1 sm:pb-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {galleryImages.map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() => setActiveImg(i)}
                    aria-label={`View image ${i + 1}`}
                    aria-current={i === activeImg ? 'true' : undefined}
                    className={`pdp-thumb-item snap-start shrink-0 w-[68px] sm:w-auto aspect-square rounded-xl overflow-hidden border-2 cursor-pointer transition-all duration-200 ${
                      i === activeImg
                        ? 'border-[#0F241D] ring-2 ring-[#C9933B]/45 opacity-100 shadow-sm'
                        : 'border-[#E2D8C4] opacity-70 hover:opacity-100 hover:border-[#C9933B]'
                    }`}
                  >
                    <img src={img} alt={`${product.name} view ${i + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info Column */}
          <div className="lg:col-span-6 space-y-5 min-w-0">
            <div className="pdp-info-stagger flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFE7D8] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#9F5B2A]">
                Clinical Formula
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0F241D]">
                <Star className="h-4 w-4 fill-[#C9933B] text-[#C9933B]" />
                {product.rating.toFixed(1)}
                <span className="text-[#4D5E57] font-normal">({product.review_count} verified reviews)</span>
              </span>
            </div>

            <h1 className="pdp-info-stagger font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F241D] leading-[1.15] tracking-tight">
              {product.name}
            </h1>

            {shortBullets.length > 0 && (
              <ul className="pdp-info-stagger space-y-2.5 pt-1">
                {shortBullets.map((line, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm sm:text-[15px] text-[#4D5E57] leading-relaxed">
                    <span className="mt-0.5 h-5 w-5 rounded-full bg-emerald-100 text-[#0F241D] inline-flex items-center justify-center shrink-0">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="pdp-info-stagger flex flex-wrap items-baseline gap-3 pt-1">
              <span className="font-display text-3xl sm:text-4xl font-bold text-[#0F241D]">
                {formatINR(activePrice)}
              </span>
              {activeRegular > activePrice && (
                <>
                  <span className="text-base text-[#4D5E57] line-through">{formatINR(activeRegular)}</span>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    Save {discountPct}%
                  </span>
                </>
              )}
              <span className="w-full sm:w-auto text-[11px] font-medium text-[#4D5E57]">
                Inclusive of all taxes • SKU: {activeVariant?.sku || product.sku}
              </span>
            </div>

            {/* Variants */}
            {product.variants && product.variants.length > 0 && (
              <div className="pdp-info-stagger space-y-2.5 pt-1">
                <div className="text-xs font-bold uppercase tracking-wider text-[#111D18]">Select Pack Size</div>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5">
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
                        className={`min-h-[48px] rounded-xl border px-3.5 sm:px-4 py-2 text-left text-xs sm:text-sm font-semibold transition-all ${
                          variantOos
                            ? 'border-[#E2D8C4] bg-[#F4EFE6] text-[#4D5E57]/60 opacity-60 cursor-not-allowed line-through'
                            : selectedVariantId === v.id
                              ? 'border-[#0F241D] bg-[#0F241D] text-white shadow-sm cursor-pointer'
                              : 'border-[#D4CBB8] bg-white text-[#111D18] hover:border-[#0F241D] cursor-pointer'
                        }`}
                      >
                        <div className="truncate">{v.label}</div>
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
              <div className="pdp-info-stagger space-y-2.5 pt-1">
                <div className="text-xs font-bold uppercase tracking-wider text-[#111D18]">Optional Add-ons</div>
                <div className="space-y-2">
                  {activeAddons.map((addon) => {
                    const checked = selectedAddonIds.includes(String(addon.id));
                    return (
                      <label
                        key={addon.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3 cursor-pointer transition-all ${
                          checked
                            ? 'border-[#0F241D] bg-[#0F241D]/5 shadow-xs'
                            : 'border-[#D4CBB8] bg-white hover:border-[#0F241D]/50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAddon(String(addon.id))}
                            className="h-4 w-4 accent-[#0F241D] shrink-0"
                          />
                          {addon.image_url ? (
                            <img src={addon.image_url} alt={addon.title} className="h-10 w-10 rounded-lg object-cover bg-[#F4EFE6] shrink-0" />
                          ) : addon.icon ? (
                            <span className="h-10 w-10 rounded-lg bg-[#EFE7D8] inline-flex items-center justify-center text-[#0F241D] shrink-0">
                              <DynamicIcon name={addon.icon} className="h-4 w-4" />
                            </span>
                          ) : null}
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold text-[#0F241D] truncate">{addon.title}</div>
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

            {/* Qty & Add to Bag — balanced across 320px phones to desktop */}
            <div className="pdp-info-stagger flex flex-wrap items-center gap-3 pt-2">
              <div className="inline-flex items-center rounded-full border border-[#D4CBB8] bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="min-h-[46px] w-11 inline-flex items-center justify-center rounded-l-full hover:bg-[#EFE7D8] cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="px-3.5 text-sm font-bold min-w-[32px] text-center">{qty}</span>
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
                onClick={handleWishlist}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className="sm:order-3 min-h-[48px] min-w-[48px] shrink-0 inline-flex items-center justify-center rounded-full border border-[#D4CBB8] bg-white hover:bg-[#EFE7D8] cursor-pointer transition-transform hover:scale-105"
              >
                <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-[#9F5B2A] text-[#9F5B2A]' : 'text-[#0F241D]'}`} />
              </button>

              <button
                type="button"
                disabled={!isAvailable || cartBusy}
                onClick={() => addItem(product.id, selectedVariantId, qty, selectedAddonIds)}
                className="sm:order-2 min-h-[50px] w-full sm:w-auto sm:flex-1 sm:min-w-[220px] inline-flex items-center justify-center gap-2 rounded-full bg-[#0F241D] px-6 text-sm font-bold text-[#FBF9F5] shadow-md hover:bg-[#18352B] hover:shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4 text-[#E5BA68] shrink-0" />
                <span>{isAvailable ? (cartBusy ? 'Updating Bag...' : `Add to Bag — ${formatINR(activePrice * qty)}`) : 'Out of Stock'}</span>
              </button>
            </div>

            {!isAvailable ? (
              <form onSubmit={handleNotifyStock} className="pdp-info-stagger rounded-2xl border border-amber-300 bg-amber-50/80 p-4 space-y-2.5">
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
                <p className="pdp-info-stagger text-xs font-semibold text-[#9F5B2A]">
                  Low batch stock: only {activeStockQty} units left in this batch.
                </p>
              )
            )}

            {/* Trust Highlights */}
            <div className="pdp-trust-grid grid grid-cols-1 xs:grid-cols-3 gap-2.5 sm:gap-3 pt-2">
              <div className="pdp-trust-pill rounded-2xl border border-[#E2D8C4]/80 bg-[#EFE7D8]/65 p-3 text-xs font-medium flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#0F241D] shrink-0" />
                <span>NABL Heavy-Metal Cleared</span>
              </div>
              <div className="pdp-trust-pill rounded-2xl border border-[#E2D8C4]/80 bg-[#EFE7D8]/65 p-3 text-xs font-medium flex items-center gap-2.5">
                <Truck className="h-4 w-4 text-[#0F241D] shrink-0" />
                <span>Free Shipping ≥ ₹999</span>
              </div>
              <div className="pdp-trust-pill rounded-2xl border border-[#E2D8C4]/80 bg-[#EFE7D8]/65 p-3 text-xs font-medium flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#0F241D] shrink-0" />
                <span>COD & Razorpay Accepted</span>
              </div>
            </div>

            {/* Clinical Details */}
            {(product.ingredients || product.dosage || (product.supplement_facts && product.supplement_facts.length > 0) || product.lab_report_url) && (
              <div className="pdp-clinical-box rounded-2xl sm:rounded-3xl border border-[#E2D8C4] bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                {product.ingredients && (
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">Active Ingredients</h2>
                    <p className="text-sm text-[#4D5E57] mt-1 leading-relaxed">{product.ingredients}</p>
                  </div>
                )}
                {product.dosage && (
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">Suggested Protocol</h2>
                    <p className="text-sm text-[#4D5E57] mt-1 leading-relaxed">{product.dosage}</p>
                  </div>
                )}
                {product.supplement_facts && product.supplement_facts.length > 0 && (
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A] mb-2">Supplement Facts</h2>
                    <div className="rounded-xl border border-[#EFE7D8] overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm min-w-[260px]">
                        <thead className="bg-[#FBF9F5] text-[#0F241D]">
                          <tr>
                            <th className="px-3.5 py-2.5 font-semibold">Active Compound</th>
                            <th className="px-3.5 py-2.5 font-semibold text-right">Per Serving</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE7D8]">
                          {product.supplement_facts.map((f, i) => (
                            <tr key={i} className="pdp-fact-row">
                              <td className="px-3.5 py-2.5 text-[#111D18]">{f.nutrient}</td>
                              <td className="px-3.5 py-2.5 text-right font-semibold text-[#0F241D] whitespace-nowrap">{f.amount}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                {product.lab_report_url && (
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#3B6E5C]">
                    <FileCheck2 className="h-4 w-4 shrink-0" />
                    <span>Batch COA Reference: {product.sku}-COA-2026</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Full Product Description — Smart Responsive Structured Showcase */}
        {product.description && product.description.trim() !== '' && (
          <ProductDescriptionShowcase description={product.description} productName={product.name} />
        )}

        {/* Modular Clinical & A+ Product Showcase Sections */}
        {detailSections.length > 0 && (
          <div className="mt-12 sm:mt-16 space-y-8 sm:space-y-12">
            {detailSections.map((sec) => {
              if (sec.layout === 'science_stats') {
                const tabs = sec.tabs || [];
                const activeIdx = scienceTabIdx[sec.id] ?? 0;
                const activeTab = tabs[activeIdx] || tabs[0];
                return (
                  <section
                    key={sec.id}
                    className="pdp-showcase-sec rounded-3xl border border-[#E2D8C4] bg-white p-5 sm:p-8 lg:p-10 space-y-6 shadow-xs"
                  >
                    {tabs.length > 1 && (
                      <div className="flex flex-wrap justify-center gap-2">
                        {tabs.map((t, tIdx) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setScienceTabIdx((prev) => ({ ...prev, [sec.id]: tIdx }))}
                            className={`min-h-[36px] rounded-full px-4 text-xs font-bold uppercase tracking-wider cursor-pointer transition-all ${
                              tIdx === activeIdx
                                ? 'bg-[#0F241D] text-white shadow-sm'
                                : 'border border-[#D4CBB8] bg-white text-[#0F241D] hover:bg-[#EFE7D8]'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="text-center space-y-2">
                      <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F241D] leading-tight">
                        {sec.title}
                      </h2>
                      {sec.subtitle && (
                        <p className="text-sm sm:text-base text-[#4D5E57] max-w-2xl mx-auto leading-relaxed">
                          {sec.subtitle}
                        </p>
                      )}
                    </div>

                    {activeTab && (
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={`${sec.id}-${activeTab.id}`}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                          className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch"
                        >
                          <div className="lg:col-span-6 rounded-2xl border border-[#E2D8C4] bg-[#F4F8F6] p-4 flex items-center justify-center overflow-hidden min-h-[220px] sm:min-h-[300px]">
                            {activeTab.chart_image_url ? (
                              <img
                                src={activeTab.chart_image_url}
                                alt={activeTab.label || sec.title}
                                loading="lazy"
                                className="w-full h-full max-h-[340px] object-contain rounded-xl"
                              />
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
                          <div className="lg:col-span-6 grid grid-cols-1 xs:grid-cols-2 gap-3.5 sm:gap-4">
                            {(activeTab.stats || []).map((st, sIdx) => {
                              const isDark = st.highlight || sIdx === 0;
                              return (
                                <div
                                  key={sIdx}
                                  className={`pdp-stat-card rounded-2xl p-5 flex flex-col justify-between min-h-[124px] sm:min-h-[144px] transition-transform duration-300 hover:-translate-y-1 ${
                                    isDark
                                      ? 'bg-[#0F241D] text-white shadow-md'
                                      : 'bg-[#F4EFE6]/75 border border-[#E2D8C4] text-[#0F241D]'
                                  }`}
                                >
                                  <div className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                                    {st.value}
                                  </div>
                                  <p className={`text-xs sm:text-sm mt-3 leading-snug ${isDark ? 'text-[#E2EAE6]' : 'text-[#4D5E57]'}`}>
                                    {st.label}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </motion.div>
                      </AnimatePresence>
                    )}
                  </section>
                );
              }

              // split_media & ingredient_spotlight layouts
              const mediaLeft = sec.media_position === 'left';
              return (
                <section
                  key={sec.id}
                  data-media-left={mediaLeft ? 'true' : 'false'}
                  className="pdp-showcase-sec rounded-3xl border border-[#E2D8C4] bg-white p-5 sm:p-8 lg:p-10 shadow-xs overflow-hidden"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-center">
                    <div className={`pdp-showcase-copy lg:col-span-6 space-y-4 ${mediaLeft ? 'lg:order-2' : ''}`}>
                      <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F241D] leading-tight">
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
                        <div className="pdp-showcase-media-mask pdp-desktop-parallax overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E2D8C4] bg-[#F4EFE6] shadow-md will-change-transform">
                          <div className="pdp-showcase-media-inner will-change-transform">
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
          <section className="pdp-faq-wrap mt-12 sm:mt-16 pt-4">
            <div className="relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[#E2D8C4] bg-gradient-to-br from-[#FBF9F5] via-white to-[#F4ECE0] p-4 sm:p-8 lg:p-10 shadow-sm">
              <div className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-[#C9933B]/10 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-[#3B6E5C]/10 blur-3xl" />

              <div className="relative max-w-4xl mx-auto space-y-6 sm:space-y-7">
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F241D] text-center tracking-tight">
                  Frequently Asked Questions
                </h2>

                <div className="space-y-3 sm:space-y-3.5">
                  {productFaqs.map((faq, idx) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <motion.div
                        key={faq.id}
                        layout
                        whileHover={isOpen ? undefined : { y: -2 }}
                        className={`group rounded-2xl border backdrop-blur-xs transition-all duration-300 ${
                          isOpen
                            ? 'border-[#0F241D] bg-white shadow-[0_14px_34px_-14px_rgba(15,36,29,0.22)] ring-1 ring-[#0F241D]/10'
                            : 'border-[#E2D8C4] bg-white/85 hover:bg-white hover:border-[#C9933B]/70 hover:shadow-md'
                        }`}
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                          className="w-full flex items-center justify-between gap-3 sm:gap-4 p-4 sm:p-6 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                            <span
                              className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center justify-center shrink-0 transition-all duration-300 ${
                                isOpen
                                  ? 'bg-[#0F241D] text-[#E5BA68] shadow-xs scale-105'
                                  : 'bg-[#EFE7D8] text-[#0F241D] group-hover:bg-[#E5BA68]/25'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span
                              className={`font-display text-sm sm:text-lg font-semibold leading-snug transition-colors ${
                                isOpen ? 'text-[#0F241D]' : 'text-[#111D18] group-hover:text-[#0F241D]'
                              }`}
                            >
                              {faq.question}
                            </span>
                          </div>
                          <motion.span
                            animate={{ rotate: isOpen ? 45 : 0 }}
                            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                            className={`h-8 w-8 sm:h-9 sm:w-9 rounded-full inline-flex items-center justify-center shrink-0 transition-colors duration-300 ${
                              isOpen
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
                              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                              className="overflow-hidden"
                            >
                              <motion.div
                                initial={{ y: -6, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                exit={{ y: -4, opacity: 0 }}
                                transition={{ duration: 0.24 }}
                                className="px-4 sm:px-6 pb-5 sm:pb-6 pt-0 sm:pl-[76px]"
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

        {/* Verified Customer Reviews */}
        <section className="pdp-reviews-section mt-14 pt-10 border-t border-[#E2D8C4] grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">
                Customer Reviews ({reviews.length})
              </h2>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F241D]">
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
                  <article key={rev.id} className="pdp-review-card rounded-2xl border border-[#E2D8C4] bg-white p-4 sm:p-5 space-y-2 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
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

          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="pdp-review-form-card rounded-2xl sm:rounded-3xl border border-[#E2D8C4] bg-white p-5 sm:p-6 space-y-4 shadow-xs">
              <h3 className="font-display text-xl font-bold text-[#0F241D]">Write a Review</h3>
              {!user ? (
                <div className="space-y-3 text-sm text-[#4D5E57]">
                  <p>Sign in with your customer account to share your experience with this batch.</p>
                  <Link
                    to="/login"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#0F241D] px-6 text-xs font-bold text-white hover:bg-[#18352B]"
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
                    className="min-h-[44px] w-full rounded-full bg-[#0F241D] text-xs font-bold text-white hover:bg-[#18352B] cursor-pointer disabled:opacity-50"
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
          <section className="pdp-related-section mt-16 pt-10 border-t border-[#E2D8C4]">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D] mb-6">
              Pair With Your Protocol
            </h2>
            <div
              className={
                product.related.length === 1
                  ? 'grid grid-cols-1 max-w-sm gap-5 sm:gap-6'
                  : product.related.length === 2
                    ? 'grid grid-cols-1 sm:grid-cols-2 max-w-3xl gap-5 sm:gap-6'
                    : product.related.length === 3
                      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6'
                      : 'grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6'
              }
            >
              {product.related.map((rel) => (
                <div key={rel.id} className="pdp-related-card">
                  <ProductCard
                    product={rel}
                    isWishlisted={wishlistIds.includes(rel.id)}
                    onToggleWishlist={async (id) => {
                      const saved = await toggle(id);
                      pushToast(saved ? 'Saved to wishlist' : 'Removed from wishlist');
                    }}
                  />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Sticky Mobile Add-to-Bag Bar with safe-area support */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#E2D8C4] bg-white/95 backdrop-blur-md px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,36,29,0.08)] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-[#4D5E57] truncate">
            {activeVariant?.label || product.name}
          </div>
          <div className="font-display text-lg font-bold text-[#0F241D]">{formatINR(activePrice * qty)}</div>
        </div>
        <button
          type="button"
          disabled={!isAvailable || cartBusy}
          onClick={() => addItem(product.id, selectedVariantId, qty, selectedAddonIds)}
          className="min-h-[44px] shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white shadow-sm disabled:opacity-40 cursor-pointer"
        >
          <ShoppingBag className="h-4 w-4 text-[#E5BA68] shrink-0" />
          <span>{isAvailable ? (cartBusy ? 'Adding...' : 'Add to Bag') : 'Out of Stock'}</span>
        </button>
      </div>
    </div>
  );
};
