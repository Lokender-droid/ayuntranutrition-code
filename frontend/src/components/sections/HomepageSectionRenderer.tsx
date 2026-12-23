import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, CheckCircle2, Quote, Sparkles, Star } from 'lucide-react';
import type {
  Category,
  ClinicalMetricItem,
  CmsItem,
  HeroStatItem,
  HomepageSection,
  Product,
  SectionAddonBlock,
} from '../../types/commerce';
import { SplitText } from '../reactbits/SplitText';
import { MagnetButton } from '../reactbits/MagnetButton';
import { Marquee } from '../reactbits/Marquee';
import { CountUp } from '../reactbits/CountUp';
import { ProductCard } from '../ui/ProductCard';
import { Accordion } from '../ui/Accordion';
import { OptimizedImage } from '../ui/OptimizedImage';
import { MediaDisplay } from '../ui/MediaDisplay';
import { DynamicIcon } from '../../lib/icons';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

gsap.registerPlugin(ScrollTrigger);

interface RendererProps {
  sections: HomepageSection[];
  categories: Category[];
  featuredProducts: Product[];
  testimonials: CmsItem[];
  faqs: CmsItem[];
  wishlistIds: number[];
  onToggleWishlist: (id: number) => void;
}

const DEFAULT_HERO_STATS: HeroStatItem[] = [
  { value: '100%', label: 'NABL Lab Assayed' },
  { value: '4.9★', label: 'Verified Customer Trust' },
  { value: 'Zero', label: 'Proprietary Fillers' },
];

const DEFAULT_MARQUEE_ITEMS: string[] = [
  'KSM-66 Standardized Root Extract',
  'ICP-MS Heavy Metal Cleared',
  'Free Pan-India Express Shipping ≥ ₹999',
  'Cash on Delivery Available',
  'FSSAI • ISO-22000 • GMP Certified',
];

const DEFAULT_CLINICAL_METRICS: ClinicalMetricItem[] = [
  {
    icon: 'FlaskConical',
    stat: '100',
    suffix: '%',
    title: 'NABL Batch Tested',
    description: 'Every lot verified by ICP-MS for heavy metals below 0.1 ppm.',
  },
  {
    icon: 'Leaf',
    stat: '5',
    suffix: '%+',
    title: 'Standardized Actives',
    description: 'Root-only extracts assayed for active withanolides & polyphenols.',
  },
  {
    icon: 'ShieldCheck',
    stat: '19000',
    suffix: '+',
    title: 'Pin Codes Served',
    description: 'Same-day dispatch before 2 PM IST with COD & Razorpay.',
  },
  {
    icon: 'Award',
    stat: '28000',
    suffix: '+',
    title: 'Repeat Rituals',
    description: 'Trusted across India by athletes, founders, and clinicians.',
  },
];

function isDarkColor(hex?: string): boolean {
  if (!hex || !hex.startsWith('#')) return false;
  const clean = hex.slice(1);
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.slice(0, 6);
  if (full.length !== 6) return hex.startsWith('#0') || hex.startsWith('#1');
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance < 0.45;
}

function getProductGridClass(count: number): string {
  if (count <= 1) return 'grid grid-cols-1 max-w-md mx-auto gap-6';
  if (count === 2) return 'grid grid-cols-1 sm:grid-cols-2 max-w-4xl mx-auto gap-6 lg:gap-8';
  if (count === 3) return 'grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8';
  return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6';
}

function getCategoryGridClass(count: number): string {
  if (count <= 1) return 'grid grid-cols-1 max-w-xs mx-auto gap-4';
  if (count === 2) return 'grid grid-cols-2 max-w-xl mx-auto gap-4';
  if (count === 3) return 'grid grid-cols-1 sm:grid-cols-3 max-w-4xl mx-auto gap-4 sm:gap-6';
  if (count === 4) return 'grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5';
  return 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4';
}

const SectionAddonsGrid: React.FC<{ addons?: SectionAddonBlock[]; isDark?: boolean }> = ({ addons, isDark }) => {
  if (!addons || addons.length === 0) return null;
  const colsClass =
    addons.length === 1
      ? 'grid-cols-1 max-w-xl mx-auto'
      : addons.length === 2
        ? 'grid-cols-1 sm:grid-cols-2 max-w-4xl mx-auto'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div className={`mt-10 grid ${colsClass} gap-5`}>
      {addons.map((addon) => (
        <div
          key={addon.id}
          className={`group rounded-3xl border p-5 flex flex-col justify-between gap-4 transition-all duration-300 hover:-translate-y-0.5 ${
            isDark
              ? 'border-white/15 bg-white/8 backdrop-blur-md text-[#FBF9F5] hover:border-[#E5BA68]/50'
              : 'border-[#E6DEC8] bg-white text-[#111D18] shadow-xs hover:shadow-md hover:border-[#C9933B]/50'
          }`}
        >
          <div className="space-y-3">
            {addon.media_url && addon.media_type !== 'none' && (
              <div className="overflow-hidden rounded-2xl bg-black/5">
                <MediaDisplay
                  mediaType={addon.media_type || 'image'}
                  imageUrl={addon.media_type !== 'video' ? addon.media_url : undefined}
                  videoUrl={addon.media_type === 'video' ? addon.media_url : undefined}
                  alt={addon.title}
                  className="w-full aspect-video object-cover rounded-2xl transition-transform duration-500 group-hover:scale-105"
                />
              </div>
            )}
            <div className="flex items-center gap-3">
              {addon.icon && (
                <span className="h-9 w-9 rounded-xl bg-[#C9933B]/20 text-[#C9933B] inline-flex items-center justify-center shrink-0">
                  <DynamicIcon name={addon.icon} className="h-4 w-4" />
                </span>
              )}
              <div>
                {addon.badge && (
                  <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#C9933B]">
                    {addon.badge}
                  </span>
                )}
                <h3 className="font-display text-base sm:text-lg font-bold leading-snug">{addon.title}</h3>
              </div>
            </div>
            {addon.description && (
              <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-[#D6E4DD]' : 'text-[#4D5E57]'}`}>
                {addon.description}
              </p>
            )}
          </div>
          {addon.cta_label && (
            <Link
              to={addon.cta_url || '/shop'}
              className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                isDark ? 'text-[#E5BA68]' : 'text-[#0F241D]'
              } hover:underline`}
            >
              <span>{addon.cta_label}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      ))}
    </div>
  );
};

export const HomepageSectionRenderer: React.FC<RendererProps> = ({
  sections,
  categories,
  featuredProducts,
  testimonials,
  faqs,
  wishlistIds,
  onToggleWishlist,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const { pushToast } = useToast();

  useEffect(() => {
    if (!containerRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.gsap-reveal').forEach((el) => {
        gsap.from(el, {
          y: 24,
          opacity: 0,
          duration: 0.65,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        });
      });
    }, containerRef);
    return () => ctx.revert();
  }, [sections.length]);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      await apiRequest('/newsletter', { method: 'POST', body: JSON.stringify({ email: newsletterEmail }) });
      pushToast('Welcome! Use AYUNTRA10 for 10% off your first ritual.');
      setNewsletterEmail('');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Subscription failed', 'error');
    }
  };

  return (
    <div ref={containerRef} className="overflow-x-clip">
      {sections.map((section) => {
        const c = section.content || {};
        const bg = c.background_color || '#FBF9F5';
        const isDark = isDarkColor(bg);
        const hasMedia = c.media_type !== 'none' && Boolean(c.video_url || c.image_url);
        const mediaLeft = c.media_position === 'left';
        const mediaFitClass = c.media_fit === 'contain' ? 'object-contain bg-white/5 p-3' : 'object-cover';

        switch (section.section_key) {
          case 'hero_banner': {
            const heroStats = c.hero_stats && c.hero_stats.length > 0 ? c.hero_stats : DEFAULT_HERO_STATS;
            const marqueeItems =
              c.marquee_items && c.marquee_items.length > 0 ? c.marquee_items : DEFAULT_MARQUEE_ITEMS;

            return (
              <section
                key={section.id}
                style={{ backgroundColor: bg }}
                className="relative text-[#FBF9F5] overflow-hidden"
              >
                {/* Atmospheric radial luminance & subtle botanical rings */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-28 -right-24 h-[440px] w-[440px] rounded-full bg-[#E5BA68]/12 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-32 -left-24 h-[380px] w-[380px] rounded-full bg-emerald-300/10 blur-3xl"
                />

                <div className="container-page relative py-12 sm:py-16 lg:py-22 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                  <div
                    className={`${hasMedia ? (mediaLeft ? 'lg:col-span-6 lg:order-2' : 'lg:col-span-7') : 'lg:col-span-12 max-w-3xl'} space-y-6`}
                  >
                    {c.badge && (
                      <span className="inline-flex items-center gap-2 rounded-full border border-[#E5BA68]/45 bg-black/20 backdrop-blur-sm px-4 py-1.5 text-[11px] font-bold tracking-[0.16em] uppercase text-[#E5BA68]">
                        <DynamicIcon name={c.icon || 'Sparkles'} className="h-3.5 w-3.5" />
                        {c.badge}
                      </span>
                    )}

                    <SplitText
                      as="h1"
                      immediate
                      text={c.heading || 'Rooted in Rigor. Formulated for Daily Peak.'}
                      className="font-display text-[clamp(2.1rem,4.5vw,4rem)] font-bold leading-[1.06] tracking-tight text-white"
                    />

                    {c.description && (
                      <p className="text-sm sm:text-base lg:text-lg text-[#E4EFEA] max-w-2xl leading-relaxed">
                        {c.description}
                      </p>
                    )}

                    <div className="flex flex-col xs:flex-row flex-wrap gap-3.5 pt-1">
                      <Link to={c.cta_primary_url || '/shop'}>
                        <MagnetButton className="w-full xs:w-auto min-h-[50px] inline-flex items-center justify-center gap-2.5 rounded-full bg-[#C9933B] px-8 py-3.5 text-sm font-bold text-[#0F241D] hover:bg-[#E5BA68] shadow-[0_12px_30px_rgba(201,147,59,0.28)]">
                          <span>{c.cta_primary_label || 'Shop Formulations'}</span>
                          <ArrowRight className="h-4 w-4" />
                        </MagnetButton>
                      </Link>
                      {c.cta_secondary_label && (
                        <Link
                          to={c.cta_secondary_url || '/about'}
                          className="min-h-[50px] inline-flex items-center justify-center rounded-full border border-white/30 bg-white/5 backdrop-blur-xs px-7 py-3.5 text-sm font-semibold text-white hover:bg-white/15 transition-colors"
                        >
                          {c.cta_secondary_label}
                        </Link>
                      )}
                    </div>

                    {heroStats.length > 0 && (
                      <div
                        className={`pt-6 grid gap-4 sm:gap-8 max-w-xl border-t border-white/15`}
                        style={{ gridTemplateColumns: `repeat(${Math.min(heroStats.length, 4)}, minmax(0, 1fr))` }}
                      >
                        {heroStats.map((st, idx) => (
                          <div key={idx}>
                            <div className="font-display text-xl sm:text-2xl lg:text-[28px] font-bold text-[#E5BA68] leading-tight">
                              {st.value}
                            </div>
                            <div className="text-[11px] sm:text-xs text-[#D5E6DE] mt-0.5">{st.label}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {hasMedia && (
                    <div className={`${mediaLeft ? 'lg:col-span-6 lg:order-1' : 'lg:col-span-5'}`}>
                      <div className="relative rounded-[2rem] overflow-hidden border border-[#E5BA68]/35 bg-black/20 shadow-[0_28px_70px_rgba(0,0,0,0.32)]">
                        <MediaDisplay
                          priority
                          mediaType={c.media_type}
                          imageUrl={c.image_url || '/images/hero-clinical.svg'}
                          videoUrl={c.video_url}
                          posterUrl={c.video_poster || c.image_url}
                          autoplay={c.video_autoplay ?? true}
                          muted={c.video_muted ?? true}
                          loop={c.video_loop ?? true}
                          alt={c.heading || 'Ayuntra Clinical Formulations'}
                          className={`w-full aspect-[4/3] sm:aspect-[5/4] ${mediaFitClass}`}
                        />
                        {c.media_caption && (
                          <div className="absolute bottom-3 left-3 right-3 rounded-2xl bg-[#0F241D]/85 backdrop-blur-md border border-white/15 px-4 py-2.5 flex items-center gap-2.5 text-xs text-white shadow-lg">
                            <CheckCircle2 className="h-4 w-4 text-[#E5BA68] shrink-0" />
                            <span className="font-medium leading-snug">{c.media_caption}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {c.addons && c.addons.length > 0 && (
                  <div className="container-page pb-12">
                    <SectionAddonsGrid addons={c.addons} isDark />
                  </div>
                )}

                {marqueeItems.length > 0 && (
                  <div className="border-t border-white/12 bg-black/25 backdrop-blur-xs py-3.5 text-[#E5BA68]">
                    <Marquee items={marqueeItems} />
                  </div>
                )}
              </section>
            );
          }

          case 'featured_products': {
            const visibleProducts = featuredProducts.slice(0, 8);
            return (
              <section
                key={section.id}
                style={{ backgroundColor: bg }}
                className={`py-14 sm:py-20 lg:py-24 ${isDark ? 'text-[#FBF9F5]' : 'text-[#0F241D]'}`}
              >
                <div className="container-page gsap-reveal">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10 sm:mb-12">
                    <div className="max-w-2xl">
                      {c.badge && (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] ${
                            isDark ? 'bg-white/10 text-[#E5BA68]' : 'bg-[#EFE7D8] text-[#9F5B2A]'
                          }`}
                        >
                          {c.icon && <DynamicIcon name={c.icon} className="h-3.5 w-3.5" />}
                          {c.badge}
                        </span>
                      )}
                      <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold mt-2.5 leading-tight">
                        {c.heading || 'Signature Formulations'}
                      </h2>
                      {c.description && (
                        <p className={`text-sm sm:text-base mt-2.5 leading-relaxed ${isDark ? 'text-[#D6E4DD]' : 'text-[#4D5E57]'}`}>
                          {c.description}
                        </p>
                      )}
                    </div>
                    <Link
                      to={c.cta_primary_url || '/shop'}
                      className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full border px-6 py-2.5 text-xs sm:text-sm font-bold transition-colors shrink-0 ${
                        isDark
                          ? 'border-white/30 text-white hover:bg-white hover:text-[#0F241D]'
                          : 'border-[#0F241D]/25 text-[#0F241D] hover:bg-[#0F241D] hover:text-white'
                      }`}
                    >
                      <span>{c.cta_primary_label || 'View Full Catalog'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>

                  {hasMedia && (
                    <div className="mb-10 rounded-3xl overflow-hidden border border-[#E6DEC8]/60 shadow-md">
                      <MediaDisplay
                        mediaType={c.media_type}
                        imageUrl={c.image_url}
                        videoUrl={c.video_url}
                        posterUrl={c.video_poster || c.image_url}
                        autoplay={c.video_autoplay ?? true}
                        muted={c.video_muted ?? true}
                        loop={c.video_loop ?? true}
                        alt={c.heading || 'Signature Formulations Banner'}
                        className={`w-full max-h-[380px] ${mediaFitClass}`}
                      />
                    </div>
                  )}

                  {visibleProducts.length > 0 ? (
                    <div className={getProductGridClass(visibleProducts.length)}>
                      {visibleProducts.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          isWishlisted={wishlistIds.includes(product.id)}
                          onToggleWishlist={onToggleWishlist}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-3xl border border-dashed border-[#D4CBB8] bg-white/60 p-10 text-center text-sm text-[#4D5E57]">
                      Publish products in Admin to showcase them here.
                    </div>
                  )}

                  <SectionAddonsGrid addons={c.addons} isDark={isDark} />
                </div>
              </section>
            );
          }

          case 'category_grid':
            return (
              <section
                key={section.id}
                style={{ backgroundColor: bg }}
                className={`py-14 sm:py-20 ${isDark ? 'text-[#FBF9F5]' : 'text-[#0F241D]'}`}
              >
                <div className="container-page gsap-reveal">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
                    <div>
                      {c.badge && (
                        <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] ${isDark ? 'text-[#E5BA68]' : 'text-[#9F5B2A]'}`}>
                          {c.icon && <DynamicIcon name={c.icon} className="h-3.5 w-3.5" />}
                          {c.badge}
                        </span>
                      )}
                      <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold mt-1.5">
                        {c.heading}
                      </h2>
                      {c.description && (
                        <p className={`text-sm sm:text-base mt-2 max-w-2xl ${isDark ? 'text-[#D6E4DD]' : 'text-[#4D5E57]'}`}>
                          {c.description}
                        </p>
                      )}
                    </div>
                    <Link
                      to={c.cta_primary_url || '/shop'}
                      className={`text-sm font-bold inline-flex items-center gap-1.5 shrink-0 ${
                        isDark ? 'text-[#E5BA68] hover:text-white' : 'text-[#0F241D] hover:text-[#9F5B2A]'
                      }`}
                    >
                      {c.cta_primary_label || 'Explore All'} <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>

                  <div className={getCategoryGridClass(categories.length)}>
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/category/${cat.slug}`}
                        className="group rounded-3xl border border-[#E6DEC8] bg-white p-3.5 hover:border-[#0F241D] hover:shadow-lg transition-all flex flex-col"
                      >
                        <div className="aspect-[5/4] rounded-2xl overflow-hidden bg-[#EFE7D8]">
                          <OptimizedImage
                            src={cat.image_url || '/images/cat-adaptogens.svg'}
                            alt={cat.name}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </div>
                        <div className="mt-3.5 px-1">
                          <h3 className="font-display text-sm sm:text-base font-bold text-[#0F241D] group-hover:text-[#9F5B2A] flex items-center gap-1.5">
                            {cat.icon && <DynamicIcon name={cat.icon} className="h-3.5 w-3.5 shrink-0 text-[#9F5B2A]" />}
                            <span className="truncate">{cat.name}</span>
                          </h3>
                          <p className="text-xs text-[#4D5E57] mt-0.5">
                            {cat.count > 0 ? `${cat.count} Formulations` : 'Explore Collection'}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                  <SectionAddonsGrid addons={c.addons} isDark={isDark} />
                </div>
              </section>
            );

          case 'promo_banner':
            return (
              <section key={section.id} style={{ backgroundColor: bg }} className="py-12 sm:py-16">
                <div className="container-page gsap-reveal">
                  <div
                    className={`relative overflow-hidden rounded-[2rem] border p-6 sm:p-10 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center shadow-sm ${
                      isDark
                        ? 'border-white/15 bg-black/20 text-[#FBF9F5]'
                        : 'border-[#E2D8C4] bg-white text-[#0F241D]'
                    }`}
                  >
                    <div
                      className={`${
                        hasMedia ? (mediaLeft ? 'lg:col-span-7 lg:order-2' : 'lg:col-span-7') : 'lg:col-span-12'
                      } space-y-5`}
                    >
                      {c.badge && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#E5BA68]">
                          <DynamicIcon name={c.icon || 'Sparkles'} className="h-3.5 w-3.5" />
                          {c.badge}
                        </span>
                      )}
                      <h2 className="font-display text-2xl sm:text-4xl lg:text-[42px] font-bold leading-[1.12]">
                        {c.heading}
                      </h2>
                      {c.description && (
                        <p className={`text-sm sm:text-base max-w-xl leading-relaxed ${isDark ? 'text-[#D6E4DD]' : 'text-[#4D5E57]'}`}>
                          {c.description}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-3 pt-1">
                        {c.cta_primary_label && (
                          <Link
                            to={c.cta_primary_url || '/shop'}
                            className="min-h-[48px] inline-flex items-center gap-2 rounded-full bg-[#0F241D] px-7 py-3 text-sm font-bold text-[#FBF9F5] hover:bg-[#193A2F] shadow-md transition-colors"
                          >
                            <span>{c.cta_primary_label}</span>
                            <ArrowRight className="h-4 w-4 text-[#E5BA68]" />
                          </Link>
                        )}
                        {c.cta_secondary_label && (
                          <Link
                            to={c.cta_secondary_url || '/about'}
                            className="min-h-[48px] inline-flex items-center gap-2 rounded-full border border-[#D4CBB8] px-6 py-3 text-sm font-semibold hover:bg-[#FBF9F5] transition-colors"
                          >
                            {c.cta_secondary_label}
                          </Link>
                        )}
                      </div>
                    </div>

                    {hasMedia && (
                      <div className={`${mediaLeft ? 'lg:col-span-5 lg:order-1' : 'lg:col-span-5'}`}>
                        <div className="relative rounded-3xl overflow-hidden bg-[#F7F3EA] border border-[#E6DEC8] shadow-xl">
                          <MediaDisplay
                            mediaType={c.media_type}
                            imageUrl={c.image_url || '/images/prod-stack.svg'}
                            videoUrl={c.video_url}
                            posterUrl={c.video_poster || c.image_url}
                            autoplay={c.video_autoplay ?? true}
                            muted={c.video_muted ?? true}
                            loop={c.video_loop ?? true}
                            alt={c.heading || 'Promotional showcase'}
                            className={`w-full aspect-square ${mediaFitClass}`}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <SectionAddonsGrid addons={c.addons} isDark={isDark} />
                </div>
              </section>
            );

          case 'clinical_story': {
            const metrics = c.metrics && c.metrics.length > 0 ? c.metrics : DEFAULT_CLINICAL_METRICS;
            return (
              <section
                key={section.id}
                style={{ backgroundColor: bg }}
                className={`relative overflow-hidden py-16 sm:py-22 ${isDark ? 'text-[#FBF9F5]' : 'text-[#0F241D]'}`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-72 w-[560px] rounded-full bg-[#C9933B]/10 blur-3xl"
                />
                <div className="container-page relative gsap-reveal">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center mb-12">
                    <div
                      className={`${
                        hasMedia ? (mediaLeft ? 'lg:col-span-7 lg:order-2' : 'lg:col-span-7') : 'lg:col-span-12 max-w-3xl'
                      } space-y-4`}
                    >
                      {c.badge && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#E5BA68]">
                          <DynamicIcon name={c.icon || 'Sparkles'} className="h-3.5 w-3.5" />
                          {c.badge}
                        </span>
                      )}
                      <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold leading-tight">
                        {c.heading}
                      </h2>
                      {c.description && (
                        <p className={`text-sm sm:text-base leading-relaxed ${isDark ? 'text-[#D6E4DD]' : 'text-[#4D5E57]'}`}>
                          {c.description}
                        </p>
                      )}
                    </div>

                    {hasMedia && (
                      <div className={`${mediaLeft ? 'lg:col-span-5 lg:order-1' : 'lg:col-span-5'}`}>
                        <div className="rounded-3xl overflow-hidden border border-white/15 shadow-2xl">
                          <MediaDisplay
                            mediaType={c.media_type}
                            imageUrl={c.image_url}
                            videoUrl={c.video_url}
                            posterUrl={c.video_poster || c.image_url}
                            autoplay={c.video_autoplay ?? true}
                            muted={c.video_muted ?? true}
                            loop={c.video_loop ?? true}
                            alt={c.heading || 'Clinical Story Media'}
                            className={`w-full aspect-video ${mediaFitClass}`}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    className={`grid grid-cols-1 sm:grid-cols-2 ${
                      metrics.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
                    } gap-5`}
                  >
                    {metrics.map((card, i) => {
                      const numericStat = Number(card.stat);
                      const isNumeric = card.stat !== '' && !Number.isNaN(numericStat);
                      return (
                        <div
                          key={i}
                          className={`rounded-3xl border p-6 space-y-3 transition-all duration-300 hover:-translate-y-0.5 ${
                            isDark
                              ? 'border-white/15 bg-white/6 backdrop-blur-md hover:border-[#E5BA68]/50'
                              : 'border-[#E6DEC8] bg-white hover:border-[#C9933B]'
                          }`}
                        >
                          {card.image_url ? (
                            <img
                              src={card.image_url}
                              alt={card.title}
                              className="h-12 w-12 rounded-xl object-cover border border-white/20"
                            />
                          ) : (
                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5BA68]/15 text-[#E5BA68]">
                              <DynamicIcon name={card.icon || 'Sparkles'} className="h-5 w-5" />
                            </span>
                          )}
                          <div className={`font-display text-3xl font-bold ${isDark ? 'text-white' : 'text-[#0F241D]'}`}>
                            {isNumeric ? <CountUp to={numericStat} suffix={card.suffix || ''} /> : `${card.stat}${card.suffix || ''}`}
                          </div>
                          <h3 className="font-semibold text-base text-[#E5BA68]">{card.title}</h3>
                          <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-[#D6E4DD]' : 'text-[#4D5E57]'}`}>
                            {card.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <SectionAddonsGrid addons={c.addons} isDark={isDark} />
                </div>
              </section>
            );
          }

          case 'testimonials':
            return (
              <section
                key={section.id}
                style={{ backgroundColor: bg }}
                className={`py-14 sm:py-20 lg:py-22 ${isDark ? 'text-[#FBF9F5]' : 'text-[#0F241D]'}`}
              >
                <div className="container-page gsap-reveal">
                  <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
                    {c.badge && (
                      <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] ${isDark ? 'text-[#E5BA68]' : 'text-[#9F5B2A]'}`}>
                        {c.badge}
                      </span>
                    )}
                    <h2 className="font-display text-3xl sm:text-4xl font-bold mt-1.5">{c.heading}</h2>
                    {c.description && (
                      <p className={`text-sm sm:text-base mt-2.5 ${isDark ? 'text-[#D6E4DD]' : 'text-[#4D5E57]'}`}>
                        {c.description}
                      </p>
                    )}
                  </div>

                  {hasMedia && (
                    <div className="mb-10 max-w-4xl mx-auto rounded-3xl overflow-hidden shadow-lg">
                      <MediaDisplay
                        mediaType={c.media_type}
                        imageUrl={c.image_url}
                        videoUrl={c.video_url}
                        posterUrl={c.video_poster || c.image_url}
                        autoplay={c.video_autoplay ?? true}
                        muted={c.video_muted ?? true}
                        loop={c.video_loop ?? true}
                        alt={c.heading || 'Customer Voices'}
                        className={`w-full aspect-video ${mediaFitClass}`}
                      />
                    </div>
                  )}

                  <div className={`grid grid-cols-1 ${testimonials.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-3'} gap-6`}>
                    {testimonials.map((t) => (
                      <article
                        key={t.id}
                        className="relative rounded-3xl border border-[#E6DEC8] bg-white p-6 sm:p-7 flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <div className="flex gap-1 text-[#C9933B]">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star key={i} className="h-4 w-4 fill-current" />
                              ))}
                            </div>
                            <Quote className="h-5 w-5 text-[#E2D8C4]" />
                          </div>
                          <p className="text-sm sm:text-[15px] text-[#111D18] leading-relaxed">&ldquo;{t.body}&rdquo;</p>
                        </div>
                        <div className="mt-6 pt-4 border-t border-[#EFE7D8] flex items-center gap-3">
                          {t.media_url && (
                            <img src={t.media_url} alt={t.title} className="h-11 w-11 rounded-full object-cover bg-[#F4EFE6]" />
                          )}
                          <div>
                            <div className="font-bold text-sm text-[#0F241D]">{t.title}</div>
                            <div className="text-xs text-[#4D5E57]">{t.subtitle}</div>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                  <SectionAddonsGrid addons={c.addons} isDark={isDark} />
                </div>
              </section>
            );

          case 'faq_block':
            return (
              <section
                key={section.id}
                style={{ backgroundColor: bg }}
                className={`py-14 sm:py-20 ${isDark ? 'text-[#FBF9F5]' : 'text-[#0F241D]'}`}
              >
                <div className={`container-page ${hasMedia ? 'max-w-6xl' : 'max-w-4xl'} gsap-reveal`}>
                  <div className="text-center mb-10 sm:mb-12 max-w-2xl mx-auto">
                    {c.badge && (
                      <span className={`text-xs font-bold uppercase tracking-[0.16em] ${isDark ? 'text-[#E5BA68]' : 'text-[#9F5B2A]'}`}>
                        {c.badge}
                      </span>
                    )}
                    <h2 className="font-display text-3xl sm:text-4xl font-bold mt-1.5">{c.heading}</h2>
                    {c.description && (
                      <p className={`text-sm sm:text-base mt-2.5 ${isDark ? 'text-[#D6E4DD]' : 'text-[#4D5E57]'}`}>
                        {c.description}
                      </p>
                    )}
                  </div>

                  <div className={hasMedia ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-start' : ''}>
                    {hasMedia && (
                      <div className={`lg:col-span-5 ${mediaLeft ? '' : 'lg:order-2'}`}>
                        <div className="rounded-3xl overflow-hidden border border-[#E6DEC8] shadow-md">
                          <MediaDisplay
                            mediaType={c.media_type}
                            imageUrl={c.image_url}
                            videoUrl={c.video_url}
                            posterUrl={c.video_poster || c.image_url}
                            autoplay={c.video_autoplay ?? true}
                            muted={c.video_muted ?? true}
                            loop={c.video_loop ?? true}
                            alt={c.heading || 'FAQ Visual'}
                            className={`w-full aspect-[4/5] ${mediaFitClass}`}
                          />
                        </div>
                      </div>
                    )}
                    <div className={hasMedia ? 'lg:col-span-7' : ''}>
                      <Accordion
                        items={faqs.map((f) => ({
                          id: f.id,
                          title: f.title,
                          subtitle: f.subtitle,
                          body: f.body || '',
                        }))}
                      />
                    </div>
                  </div>
                  <SectionAddonsGrid addons={c.addons} isDark={isDark} />
                </div>
              </section>
            );

          case 'newsletter':
            return (
              <section
                key={section.id}
                style={{ backgroundColor: bg }}
                className={`py-14 sm:py-20 ${isDark ? 'text-[#FBF9F5]' : 'text-[#0F241D]'}`}
              >
                <div className="container-page max-w-4xl gsap-reveal">
                  <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-black/20 px-6 py-10 sm:px-12 sm:py-14 text-center space-y-5 shadow-xl">
                    {c.badge && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#E5BA68]">
                        <Sparkles className="h-3.5 w-3.5" />
                        {c.badge}
                      </span>
                    )}
                    <h2 className="font-display text-2xl sm:text-4xl font-bold leading-tight">{c.heading}</h2>
                    {c.description && (
                      <p className={`text-sm sm:text-base max-w-2xl mx-auto ${isDark ? 'text-[#D6E4DD]' : 'text-[#4D5E57]'}`}>
                        {c.description}
                      </p>
                    )}
                    {hasMedia && (
                      <div className="max-w-lg mx-auto rounded-2xl overflow-hidden shadow-md my-3">
                        <MediaDisplay
                          mediaType={c.media_type}
                          imageUrl={c.image_url}
                          videoUrl={c.video_url}
                          posterUrl={c.video_poster || c.image_url}
                          alt={c.heading || 'Newsletter'}
                          className={`w-full aspect-video ${mediaFitClass}`}
                        />
                      </div>
                    )}
                    <form onSubmit={handleNewsletter} className="flex flex-col sm:flex-row gap-3 max-w-lg mx-auto pt-2">
                      <input
                        type="email"
                        required
                        value={newsletterEmail}
                        onChange={(e) => setNewsletterEmail(e.target.value)}
                        placeholder="Enter your email address"
                        aria-label="Subscribe to newsletter"
                        className="min-h-[48px] flex-1 rounded-full bg-white px-5 text-sm text-[#111D18] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="min-h-[48px] rounded-full bg-[#C9933B] px-7 text-sm font-bold text-[#0F241D] hover:bg-[#E5BA68] cursor-pointer shrink-0 transition-colors"
                      >
                        {c.cta_primary_label || 'Subscribe Now'}
                      </button>
                    </form>
                  </div>
                  <SectionAddonsGrid addons={c.addons} isDark={isDark} />
                </div>
              </section>
            );

          default:
            return (
              <section key={section.id} style={{ backgroundColor: bg }} className="py-14 sm:py-20">
                <div className={`container-page gsap-reveal space-y-6 ${isDark ? 'text-white' : 'text-[#0F241D]'}`}>
                  <div className={hasMedia ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center' : 'text-center max-w-3xl mx-auto space-y-4'}>
                    <div className={`${hasMedia ? `lg:col-span-6 space-y-4 ${mediaLeft ? 'lg:order-2' : ''}` : 'space-y-4'}`}>
                      {c.badge && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#C9933B]">
                          {c.icon && <DynamicIcon name={c.icon} className="h-3.5 w-3.5" />}
                          {c.badge}
                        </span>
                      )}
                      <h2 className="font-display text-2xl sm:text-4xl font-bold leading-tight">{c.heading || section.title}</h2>
                      {c.description && <p className="text-sm sm:text-base opacity-85 leading-relaxed">{c.description}</p>}
                      <div className="flex flex-wrap gap-3 pt-1">
                        {c.cta_primary_label && (
                          <Link
                            to={c.cta_primary_url || '/shop'}
                            className="min-h-[46px] inline-flex items-center gap-2 rounded-full bg-[#C9933B] px-6 py-3 text-sm font-bold text-[#0F241D] hover:bg-[#E5BA68]"
                          >
                            {c.cta_primary_label} <ArrowRight className="h-4 w-4" />
                          </Link>
                        )}
                        {c.cta_secondary_label && (
                          <Link
                            to={c.cta_secondary_url || '/about'}
                            className="min-h-[46px] inline-flex items-center gap-2 rounded-full border border-current/25 px-6 py-3 text-sm font-semibold hover:bg-black/5"
                          >
                            {c.cta_secondary_label}
                          </Link>
                        )}
                      </div>
                    </div>
                    {hasMedia && (
                      <div className={`lg:col-span-6 ${mediaLeft ? 'lg:order-1' : ''}`}>
                        <div className="rounded-3xl overflow-hidden shadow-xl border border-black/10">
                          <MediaDisplay
                            mediaType={c.media_type}
                            imageUrl={c.image_url}
                            videoUrl={c.video_url}
                            posterUrl={c.video_poster || c.image_url}
                            autoplay={c.video_autoplay ?? true}
                            muted={c.video_muted ?? true}
                            loop={c.video_loop ?? true}
                            alt={c.heading || section.title}
                            className={`w-full aspect-video ${mediaFitClass}`}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <SectionAddonsGrid addons={c.addons} isDark={isDark} />
                </div>
              </section>
            );
        }
      })}
    </div>
  );
};
