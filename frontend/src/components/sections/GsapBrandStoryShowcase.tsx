import React, { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight, Award, FlaskConical, Leaf, ShieldCheck, Sparkles } from 'lucide-react';
import type { BrandStorySlide, HomepageSectionContent, Product } from '../../types/commerce';

gsap.registerPlugin(ScrollTrigger);

interface GsapBrandStoryShowcaseProps {
  products: Product[];
  content?: HomepageSectionContent;
}

const SLIDE_ICONS = [Leaf, Sparkles, ShieldCheck, Award];

export const GsapBrandStoryShowcase: React.FC<GsapBrandStoryShowcaseProps> = ({ products, content }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const apertureRef = useRef<HTMLElement | null>(null);
  const filmstripRef = useRef<HTMLElement | null>(null);

  // CMS-editable Aperture Hero fields (with luxury defaults)
  const heroBadge = content?.story_badge || 'The Ayuntra Standard';
  const heroHeading = content?.story_heading || 'Pure Roots.';
  const heroHighlight = content?.story_highlight || 'Zero Compromise.';
  const heroDesc =
    content?.story_description ||
    'Where pharmaceutical discipline meets classical Ayurveda — verified by third-party testing before a single bottle reaches you.';
  const heroWatermark = (content?.story_watermark || 'PURITY').toUpperCase();
  const heroImageUrl = content?.story_image_url || '/images/about-ayuntra-herbs.jpg';
  const heroImageAlt = content?.story_image_alt || 'Ayuntra Nutrition pure botanical sourcing';
  const primaryLabel = content?.story_cta_primary_label || 'Our Story & Science';
  const primaryUrl = content?.story_cta_primary_url || '/about';
  const secondaryLabel = content?.story_cta_secondary_label || 'Shop All Products';
  const secondaryUrl = content?.story_cta_secondary_url || '/shop';
  const filmKicker = content?.story_film_kicker || 'Scroll Horizontally • Our Pillars';
  const filmHeading = content?.story_film_heading || 'Crafted From Soil to Capsule';

  const slides = useMemo<BrandStorySlide[]>(() => {
    if (content?.story_slides && content.story_slides.length > 0) {
      return content.story_slides;
    }

    const heroProd =
      products.find((p) => p.name.toLowerCase().includes('combo')) || products[0] || null;
    const prodImg = heroProd?.images?.[0] || '/images/prod-stack.svg';
    const prodHref = heroProd ? `/product/${heroProd.slug}` : '/shop';

    return [
      {
        id: 'botanical-origin',
        kicker: 'Single-Origin Botanicals',
        title: 'Root-Only Purity, Harvested at Peak Potency',
        caption:
          'We strictly reject leaf-and-stem dilution. Every active begins with authenticated Ayurvedic roots and botanical extracts.',
        stat: '100%',
        stat_label: 'Traceable Origin',
        image_url: '/images/about-ayuntra-herbs.jpg',
        image_alt: 'Ayuntra pure Ayurvedic herbs and capsules',
        cta_url: '/about',
        image_fit: 'cover',
      },
      {
        id: 'science-meets-ayurveda',
        kicker: 'Clinical Craft',
        title: '5,000 Years of Wisdom. Modern Bioavailability.',
        caption:
          'Classical Ayurvedic synergy formulated with clinical ratios of Green Tea, ACV, Vitamin D3, B6 & chelated Magnesium.',
        stat: '600mg',
        stat_label: 'Standardized Dose',
        image_url: '/images/about-mortar-ayurveda.jpg',
        image_alt: 'Traditional Ayurvedic mortar blending fresh botanicals',
        cta_url: '/about',
        image_fit: 'cover',
      },
      {
        id: 'pharma-grade',
        kicker: 'Backed by HK Pharmaceuticals',
        title: 'Pharmaceutical Rigor Behind Every Batch',
        caption:
          'Manufactured in ISO-22000, GMP & FSSAI certified facilities backed by HK Pharmaceuticals’ healthcare distribution legacy.',
        stat: 'NABL',
        stat_label: 'Heavy-Metal Cleared',
        image_url: '/images/about-hk-pharma.jpg',
        image_alt: 'HK Pharmaceuticals facility headquarters',
        cta_url: '/about',
        image_fit: 'cover',
      },
      {
        id: 'daily-ritual',
        kicker: 'Your Everyday Ritual',
        title: 'Designed for Consistency. Built for Results.',
        caption:
          'No fillers, no proprietary blends, no hype — just clean daily formulations crafted to fit effortlessly into Indian lifestyles.',
        stat: '28K+',
        stat_label: 'Daily Rituals',
        image_url: prodImg,
        image_alt: heroProd?.name || 'Ayuntra Wellness Kit',
        cta_url: prodHref,
        image_fit: 'contain',
      },
    ];
  }, [content?.story_slides, products]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    // ── ACT 1: Framed Editorial Portal → Full-Bleed Cinema Expand ──
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const apEl = apertureRef.current;
      if (!apEl) return;

      const frame = apEl.querySelector<HTMLElement>('.gsap-aperture-frame');
      const img = apEl.querySelector<HTMLElement>('.gsap-aperture-img');
      const watermark = apEl.querySelector<HTMLElement>('.gsap-aperture-watermark');
      const sideMeta = apEl.querySelectorAll<HTMLElement>('.gsap-aperture-meta');
      const copy = apEl.querySelector<HTMLElement>('.gsap-aperture-copy');

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: apEl,
          start: 'top top',
          end: '+=1050',
          pin: true,
          scrub: 0.7,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      if (frame) {
        tl.fromTo(
          frame,
          { scale: 0.84, borderRadius: '34px' },
          { scale: 1, borderRadius: '0px', ease: 'power2.inOut', duration: 1 },
          0,
        );
      }
      if (img) {
        tl.fromTo(img, { scale: 1.18 }, { scale: 1, ease: 'power1.out', duration: 1 }, 0);
      }
      if (watermark) {
        tl.fromTo(watermark, { opacity: 0.08, y: 0 }, { opacity: 0, y: -60, ease: 'power1.out', duration: 0.7 }, 0);
      }
      if (sideMeta.length) {
        tl.to(sideMeta, { opacity: 0, y: 14, duration: 0.35, ease: 'power1.out' }, 0.05);
      }
      if (copy) {
        tl.fromTo(copy, { y: 18, scale: 0.96 }, { y: 0, scale: 1.04, ease: 'power2.out', duration: 1 }, 0);
      }
    }, root);

    // ── ACT 1 Mobile & Tablet: Subtle Parallax Zoom (always crisp & visible!) ──
    mm.add('(max-width: 1023px) and (prefers-reduced-motion: no-preference)', () => {
      const apEl = apertureRef.current;
      if (!apEl) return;
      const img = apEl.querySelector<HTMLElement>('.gsap-aperture-img');
      if (img) {
        gsap.fromTo(
          img,
          { scale: 1.14, y: -14 },
          {
            scale: 1,
            y: 14,
            ease: 'none',
            scrollTrigger: {
              trigger: apEl,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.6,
            },
          },
        );
      }
    }, root);

    // ── ACT 2A: Desktop Pinned Horizontal Filmstrip (>= 1024px) ──
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const stripEl = filmstripRef.current;
      if (!stripEl) return;

      const track = stripEl.querySelector<HTMLElement>('.gsap-film-track');
      const progress = stripEl.querySelector<HTMLElement>('.gsap-film-progress');
      const cards = gsap.utils.toArray<HTMLElement>('.gsap-film-card', stripEl);
      if (!track) return;

      const getDistance = () => Math.max(0, track.scrollWidth - stripEl.clientWidth + 48);

      const tween = gsap.to(track, {
        x: () => -getDistance(),
        ease: 'none',
        scrollTrigger: {
          trigger: stripEl,
          start: 'top top',
          end: () => `+=${Math.max(1200, getDistance() * 1.15)}`,
          pin: true,
          scrub: 0.75,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      if (progress) {
        gsap.fromTo(
          progress,
          { scaleX: 0.05, transformOrigin: 'left center' },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: stripEl,
              start: 'top top',
              end: () => `+=${Math.max(1200, getDistance() * 1.15)}`,
              scrub: 0.75,
              invalidateOnRefresh: true,
            },
          },
        );
      }

      cards.forEach((card) => {
        const innerImg = card.querySelector<HTMLElement>('.gsap-film-img');
        if (!innerImg) return;
        gsap.fromTo(
          innerImg,
          { xPercent: -7, scale: 1.12 },
          {
            xPercent: 7,
            scale: 1.12,
            ease: 'none',
            scrollTrigger: {
              trigger: card,
              containerAnimation: tween,
              start: 'left right',
              end: 'right left',
              scrub: true,
            },
          },
        );
      });

      const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 300);
      return () => {
        window.clearTimeout(refreshTimer);
      };
    }, root);

    // ── ACT 2B: Mobile & Tablet Parallax Story Cards (< 1024px) ──
    mm.add('(max-width: 1023px) and (prefers-reduced-motion: no-preference)', () => {
      gsap.utils.toArray<HTMLElement>('.gsap-story-mob-card', root).forEach((card) => {
        const img = card.querySelector<HTMLElement>('.gsap-story-mob-img');
        gsap.from(card, {
          y: 32,
          opacity: 0,
          duration: 0.65,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: card,
            start: 'top 88%',
            once: true,
          },
        });
        if (img) {
          gsap.fromTo(
            img,
            { scale: 1.12, y: -10 },
            {
              scale: 1.02,
              y: 10,
              ease: 'none',
              scrollTrigger: {
                trigger: card,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.65,
              },
            },
          );
        }
      });
    }, root);

    return () => mm.revert();
  }, [slides]);

  return (
    <div ref={rootRef} className="relative bg-[#081611] text-white overflow-x-clip">
      {/* ══════════════ ACT 1: LUXURY FRAMED PORTAL → FULL-BLEED REVEAL ══════════════ */}
      <section
        ref={apertureRef}
        aria-label={heroBadge}
        className="relative w-full py-10 sm:py-14 lg:py-0 lg:h-[100dvh] flex items-center justify-center overflow-hidden bg-[#081611]"
      >
        {/* Ambient radial golden sanctuary glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_55%_at_50%_50%,rgba(201,147,59,0.22),rgba(15,36,29,0.2)_55%,transparent_100%)]"
        />

        {/* Giant watermark visible behind framed card before scroll */}
        <div
          aria-hidden="true"
          className="gsap-aperture-watermark pointer-events-none hidden lg:flex absolute inset-0 items-center justify-center select-none overflow-hidden"
        >
          <span className="font-display font-black text-[18vw] tracking-[0.14em] leading-none text-[#E5BA68] opacity-[0.08] whitespace-nowrap">
            {heroWatermark}
          </span>
        </div>

        {/* Desktop corner editorial metadata (fades cleanly as image expands full-bleed) */}
        <div
          aria-hidden="true"
          className="gsap-aperture-meta hidden lg:flex pointer-events-none absolute inset-x-10 bottom-7 z-20 items-center justify-between text-[11px] font-bold uppercase tracking-[0.22em] text-[#C8DCD3]"
        >
          <span>Clinical Ayurveda • NABL Verified</span>
          <span className="inline-flex items-center gap-1.5 text-[#E5BA68]">
            Scroll to Expand <ArrowDown className="h-3.5 w-3.5 animate-bounce" />
          </span>
          <span>HK Pharmaceuticals Group</span>
        </div>

        {/* Expanding Framed Image Portal (ALWAYS rich & legible before scroll!) */}
        <div className="container-page lg:max-w-none lg:px-0 w-full h-full flex items-center justify-center">
          <div className="gsap-aperture-frame relative w-full min-h-[460px] sm:min-h-[540px] lg:h-[100dvh] rounded-[28px] lg:rounded-[34px] overflow-hidden border border-[#E5BA68]/30 shadow-[0_32px_90px_rgba(0,0,0,0.6)] will-change-transform">
            <img
              src={heroImageUrl}
              alt={heroImageAlt}
              className="gsap-aperture-img absolute inset-0 h-full w-full object-cover will-change-transform"
            />
            {/* Rich dark editorial gradient overlay for razor-sharp text contrast */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#071510]/92 via-[#071510]/52 to-[#071510]/40" />

            {/* Subtle inner gold corner ticks */}
            <div aria-hidden="true" className="hidden sm:block pointer-events-none absolute top-5 left-5 h-7 w-7 border-t-2 border-l-2 border-[#E5BA68]/60 rounded-tl-lg" />
            <div aria-hidden="true" className="hidden sm:block pointer-events-none absolute top-5 right-5 h-7 w-7 border-t-2 border-r-2 border-[#E5BA68]/60 rounded-tr-lg" />
            <div aria-hidden="true" className="hidden sm:block pointer-events-none absolute bottom-5 left-5 h-7 w-7 border-b-2 border-l-2 border-[#E5BA68]/60 rounded-bl-lg" />
            <div aria-hidden="true" className="hidden sm:block pointer-events-none absolute bottom-5 right-5 h-7 w-7 border-b-2 border-r-2 border-[#E5BA68]/60 rounded-br-lg" />

            {/* ALWAYS VISIBLE Hero Typography & Actions */}
            <div className="gsap-aperture-copy relative z-10 flex h-full min-h-[460px] sm:min-h-[540px] lg:min-h-[100dvh] flex-col items-center justify-center text-center px-6 sm:px-10 py-14">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E5BA68]/50 bg-[#0F241D]/75 px-4 py-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.22em] text-[#E5BA68] backdrop-blur-md">
                <FlaskConical className="h-3.5 w-3.5 shrink-0" /> {heroBadge}
              </span>

              <h2 className="font-display text-3xl sm:text-5xl lg:text-7xl font-bold tracking-tight text-white max-w-4xl mt-5 leading-[1.06] drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)]">
                {heroHeading} <span className="text-[#E5BA68]">{heroHighlight}</span>
              </h2>

              <p className="text-sm sm:text-base lg:text-lg text-[#E4F0EA] max-w-2xl mt-4 leading-relaxed drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
                {heroDesc}
              </p>

              <div className="mt-7 flex flex-col sm:flex-row w-full sm:w-auto items-center justify-center gap-3">
                {primaryLabel && (
                  <Link
                    to={primaryUrl}
                    className="min-h-[48px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#E5BA68] px-7 text-sm font-bold text-[#0B1C16] shadow-xl hover:bg-[#F2CE84] transition-colors"
                  >
                    {primaryLabel} <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
                {secondaryLabel && (
                  <Link
                    to={secondaryUrl}
                    className="min-h-[48px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-white/40 bg-[#0F241D]/55 backdrop-blur-md px-7 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
                  >
                    {secondaryLabel}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════ ACT 2A: DESKTOP HORIZONTAL FILMSTRIP (>= 1024px) ══════════════ */}
      {slides.length > 0 && (
        <section
          ref={filmstripRef}
          aria-label={filmHeading}
          className="hidden lg:flex relative min-h-[100dvh] w-full flex-col justify-between overflow-hidden bg-[#0B1C16] py-12"
        >
          <div className="container-page flex items-end justify-between gap-6">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E5BA68]">
                {filmKicker}
              </span>
              <h3 className="font-display text-4xl xl:text-5xl font-bold text-white mt-1.5 leading-tight">
                {filmHeading}
              </h3>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 rounded-full border border-[#E5BA68]/40 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#E5BA68] hover:bg-[#E5BA68] hover:text-[#0B1C16] transition-colors shrink-0"
            >
              Explore Formulations <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="w-full overflow-hidden py-8">
            <div className="gsap-film-track flex gap-8 pl-12 pr-20 w-max will-change-transform">
              {slides.map((slide, idx) => {
                const Icon = SLIDE_ICONS[idx % SLIDE_ICONS.length];
                const num = String(idx + 1).padStart(2, '0');
                const total = String(slides.length).padStart(2, '0');
                return (
                  <Link
                    key={slide.id || idx}
                    to={slide.cta_url || '/shop'}
                    className="gsap-film-card group relative w-[430px] xl:w-[500px] h-[56vh] min-h-[400px] max-h-[500px] shrink-0 overflow-hidden rounded-[2rem] border border-white/15 bg-[#102920] shadow-[0_28px_70px_rgba(0,0,0,0.45)] flex flex-col justify-end"
                  >
                    <div className="absolute inset-0 overflow-hidden">
                      <img
                        src={slide.image_url || '/images/about-ayuntra-herbs.jpg'}
                        alt={slide.image_alt || slide.title}
                        loading="lazy"
                        className={`gsap-film-img h-full w-full ${slide.image_fit === 'contain' ? 'object-contain bg-[#FBF9F5] p-6' : 'object-cover'} will-change-transform`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#071510]/95 via-[#071510]/45 to-transparent" />
                    </div>

                    <div className="absolute top-5 left-5 right-5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F241D]/85 border border-white/20 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#E5BA68] backdrop-blur-md">
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{slide.kicker}</span>
                      </span>
                      <span className="font-mono text-sm font-bold text-white/85 bg-black/40 rounded-full px-3 py-1 backdrop-blur-xs shrink-0">
                        {num} / {total}
                      </span>
                    </div>

                    <div className="relative z-10 p-7 space-y-3">
                      <h4 className="font-display text-2xl xl:text-[28px] font-bold leading-tight text-white group-hover:text-[#E5BA68] transition-colors">
                        {slide.title}
                      </h4>
                      <p className="text-xs xl:text-sm text-[#CBE0D6] leading-relaxed line-clamp-3">
                        {slide.caption}
                      </p>
                      <div className="pt-3 border-t border-white/15 flex items-center justify-between">
                        <div>
                          <span className="font-display text-2xl font-bold text-[#E5BA68]">{slide.stat}</span>
                          <span className="ml-2 text-[11px] uppercase tracking-wider text-[#B6CFC3]">
                            {slide.stat_label}
                          </span>
                        </div>
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white group-hover:bg-[#E5BA68] group-hover:text-[#0B1C16] transition-colors">
                          <ArrowRight className="h-4 w-4" />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="container-page space-y-2.5">
            <div className="h-[3px] w-full rounded-full bg-white/12 overflow-hidden">
              <div
                className="gsap-film-progress h-full w-full rounded-full"
                style={{ background: 'linear-gradient(90deg, #3EC994 0%, #E5BA68 60%, #F4D891 100%)' }}
              />
            </div>
            <div className="flex items-center justify-between gap-4 text-[11px] uppercase tracking-[0.18em] text-[#9BB7AB] overflow-hidden">
              {slides.slice(0, 5).map((s, idx) => (
                <span key={s.id || idx} className="truncate">
                  {String(idx + 1).padStart(2, '0')} {s.kicker}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ══════════════ ACT 2B: TABLET & MOBILE PARALLAX STORY CARDS (< 1024px) ══════════════ */}
      {slides.length > 0 && (
        <section aria-label={filmHeading} className="lg:hidden py-12 sm:py-16 bg-[#0B1C16] border-t border-white/10">
          <div className="container-page space-y-8">
            <div className="text-center max-w-lg mx-auto space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E5BA68]">
                {filmKicker}
              </span>
              <h3 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
                {filmHeading}
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {slides.map((slide, idx) => {
                const Icon = SLIDE_ICONS[idx % SLIDE_ICONS.length];
                const num = String(idx + 1).padStart(2, '0');
                return (
                  <Link
                    key={`mob-${slide.id || idx}`}
                    to={slide.cta_url || '/shop'}
                    className="gsap-story-mob-card group relative overflow-hidden rounded-[1.5rem] border border-white/14 bg-[#102920] shadow-xl flex flex-col"
                  >
                    <div className="relative aspect-[16/11] w-full overflow-hidden bg-[#FBF9F5]">
                      <img
                        src={slide.image_url || '/images/about-ayuntra-herbs.jpg'}
                        alt={slide.image_alt || slide.title}
                        loading="lazy"
                        className={`gsap-story-mob-img h-full w-full ${slide.image_fit === 'contain' ? 'object-contain p-4' : 'object-cover'} will-change-transform`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#081611]/75 via-transparent to-transparent" />
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#0F241D]/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E5BA68] max-w-[75%]">
                        <Icon className="h-3 w-3 shrink-0" />
                        <span className="truncate">{slide.kicker}</span>
                      </span>
                      <span className="absolute top-3 right-3 rounded-full bg-black/50 px-2.5 py-1 font-mono text-[10px] font-bold text-white">
                        {num}
                      </span>
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <h4 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                          {slide.title}
                        </h4>
                        <p className="text-xs sm:text-sm text-[#CBE0D6] mt-2 leading-relaxed">
                          {slide.caption}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-white/12 flex items-center justify-between">
                        <div>
                          <span className="font-display text-xl font-bold text-[#E5BA68]">{slide.stat}</span>
                          <span className="ml-2 text-[10px] uppercase tracking-wider text-[#9BB7AB]">
                            {slide.stat_label}
                          </span>
                        </div>
                        <ArrowRight className="h-4 w-4 text-[#E5BA68]" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
