import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, CheckCircle2, Flame, Moon, ShieldCheck, Sparkles, Sun, Zap } from 'lucide-react';
import { formatINR } from '../../lib/api';
import type { Product } from '../../types/commerce';

gsap.registerPlugin(ScrollTrigger);

interface RitualChapter {
  id: string;
  num: string;
  phase: string;
  watermark: string;
  badge: string;
  title: string;
  subtitle: string;
  accentHex: string;
  glowClass: string;
  Icon: React.ComponentType<{ className?: string }>;
  pills: string[];
  metrics: Array<{ value: string; label: string }>;
  product: Product | null;
  gallery: string[];
  fallbackImage: string;
  fallbackHref: string;
  ctaLabel: string;
}

interface GalleryTile {
  key: string;
  src: string;
  alt: string;
  label: string;
  href: string;
}

interface GsapRitualShowcaseProps {
  products: Product[];
}

function pickProduct(products: Product[], keywords: string[], fallbackIdx: number): Product | null {
  const found = products.find((p) => {
    const haystack = `${p.name} ${p.slug}`.toLowerCase();
    return keywords.some((kw) => haystack.includes(kw));
  });
  return found || products[fallbackIdx] || products[0] || null;
}

function shortProductTag(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('combo') || lower.includes('wellness kit')) return 'Wellness Kit Combo';
  if (lower.includes('effervescent') || lower.includes('weight loss')) return 'Weight Loss Fizz';
  if (lower.includes('ashwagandha') || lower.includes('ksm')) return 'KSM-66 Ashwagandha';
  return name.split(/[–|—-]/)[0].trim().slice(0, 24);
}

export const GsapRitualShowcase: React.FC<GsapRitualShowcaseProps> = ({ products }) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const pinSectionRef = useRef<HTMLElement | null>(null);
  const reelSectionRef = useRef<HTMLElement | null>(null);
  const triggerRef = useRef<ScrollTrigger | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const chapters = useMemo<RitualChapter[]>(() => {
    const fizz = pickProduct(products, ['effervescent', 'weight loss', 'green apple', 'metabolism'], 1);
    const ashwa = pickProduct(products, ['ashwagandha', 'ksm-66', 'ksm66', 'stress'], 2);
    const combo = pickProduct(products, ['combo', 'wellness kit', 'kit', 'stack'], 0);

    const resolveGallery = (p: Product | null, fallback: string): string[] => {
      const list = (p?.images || []).filter(Boolean);
      if (list.length >= 3) return list;
      if (list.length === 2) return [list[0], list[1], list[0]];
      if (list.length === 1) return [list[0], list[0], list[0]];
      return [fallback, fallback, fallback];
    };

    return [
      {
        id: 'morning-ignite',
        num: '01',
        phase: '07:00 AM • Morning Ritual',
        watermark: 'IGNITE',
        badge: 'METABOLIC RESET',
        title: 'Clean Energy That Sparks Metabolism',
        subtitle:
          'Drop one crisp Green Apple effervescent tablet into cold water. Fast-absorbing Green Tea, ACV, Garcinia Cambogia & L-Carnitine awaken fat metabolism without caffeine jitters.',
        accentHex: '#3EC994',
        glowClass: 'from-[#1D7A58]/55 via-[#0F4130]/35 to-transparent',
        Icon: Sun,
        pills: ['Green Tea Extract', 'Apple Cider Vinegar', 'Garcinia + L-Carnitine', 'Fast Absorption'],
        metrics: [
          { value: '15', label: 'Effervescent Tabs' },
          { value: '0g', label: 'Added Sugar' },
          { value: '100%', label: 'Vegetarian' },
        ],
        product: fizz,
        gallery: resolveGallery(fizz, '/images/prod-hydration.svg'),
        fallbackImage: '/images/prod-hydration.svg',
        fallbackHref: '/shop',
        ctaLabel: 'Explore Weight Loss Fizz',
      },
      {
        id: 'evening-restore',
        num: '02',
        phase: '09:00 PM • Calm & Recovery',
        watermark: 'RESTORE',
        badge: 'CLINICAL KSM-66®',
        title: 'Deep Calm. Stronger Tomorrow.',
        subtitle:
          'Root-only KSM-66 Ashwagandha paired with Vitamin D3, B6 & Magnesium helps lower everyday cortisol, sharpen calm focus, and rebuild restful sleep night after night.',
        accentHex: '#E5BA68',
        glowClass: 'from-[#C9933B]/45 via-[#6C4A19]/25 to-transparent',
        Icon: Moon,
        pills: ['Root-Only KSM-66®', 'Vitamin D3 + B6', 'Chelated Magnesium', '60 Veg Capsules'],
        metrics: [
          { value: '600mg', label: 'Clinical Potency' },
          { value: '5%+', label: 'Withanolides' },
          { value: 'NABL', label: 'Batch Assayed' },
        ],
        product: ashwa,
        gallery: resolveGallery(ashwa, '/images/prod-ashwagandha.svg'),
        fallbackImage: '/images/prod-ashwagandha.svg',
        fallbackHref: '/shop',
        ctaLabel: 'Explore Ashwagandha',
      },
      {
        id: 'complete-synergy',
        num: '03',
        phase: '24-HOUR • Complete Synergy',
        watermark: 'SYNERGY',
        badge: 'BEST VALUE PROTOCOL',
        title: 'One Cohesive System. AM to PM.',
        subtitle:
          'Combine morning metabolic activation with evening adaptogenic recovery in one lab-verified wellness kit — engineered by Ayuntra Nutrition & backed by HK Pharmaceuticals.',
        accentHex: '#F0CC7B',
        glowClass: 'from-[#2A8A65]/45 via-[#C9933B]/30 to-transparent',
        Icon: Sparkles,
        pills: ['Complete Dual Ritual', 'Save on Combo Pack', 'GMP & ISO Certified', 'Express Dispatch'],
        metrics: [
          { value: '2-in-1', label: 'Synergy Kit' },
          { value: '28K+', label: 'Daily Rituals' },
          { value: 'COD', label: 'Available' },
        ],
        product: combo,
        gallery: resolveGallery(combo, '/images/prod-stack.svg'),
        fallbackImage: '/images/prod-stack.svg',
        fallbackHref: '/shop',
        ctaLabel: 'Shop Wellness Combo',
      },
    ];
  }, [products]);

  // Build two rich opposing image ribbons from ALL real uploaded product images
  const { rowOneTiles, rowTwoTiles } = useMemo(() => {
    const allTiles: GalleryTile[] = [];
    products.forEach((p) => {
      const label = shortProductTag(p.name);
      const href = `/product/${p.slug}`;
      (p.images || []).forEach((src, idx) => {
        if (!src) return;
        allTiles.push({
          key: `${p.id}-${idx}`,
          src,
          alt: `${label} — view ${idx + 1}`,
          label,
          href,
        });
      });
    });

    if (allTiles.length === 0) {
      return { rowOneTiles: [] as GalleryTile[], rowTwoTiles: [] as GalleryTile[] };
    }

    // Interleave images from different products so the reel looks visually diverse
    const grouped: Record<string, GalleryTile[]> = {};
    allTiles.forEach((t) => {
      grouped[t.label] = grouped[t.label] || [];
      grouped[t.label].push(t);
    });
    const keys = Object.keys(grouped);
    const mixed: GalleryTile[] = [];
    const maxLen = Math.max(...keys.map((k) => grouped[k].length));
    for (let i = 0; i < maxLen; i++) {
      for (const k of keys) {
        if (grouped[k][i]) mixed.push(grouped[k][i]);
      }
    }

    // Include brand editorial story photography (sourcing, Ayurveda, pharma lab)
    const editorialTiles: GalleryTile[] = [
      { key: 'ed-herbs', src: '/images/about-ayuntra-herbs.jpg', alt: 'Ayuntra pure Ayurvedic herbs', label: 'Pure Botanical Sourcing', href: '/about' },
      { key: 'ed-mortar', src: '/images/about-mortar-ayurveda.jpg', alt: 'Ayurvedic formulation craft', label: 'Science Meets Ayurveda', href: '/about' },
      { key: 'ed-pharma', src: '/images/about-hk-pharma.jpg', alt: 'HK Pharmaceuticals backing', label: 'HK Pharma Quality', href: '/about' },
    ];
    const mixedWithEditorial: GalleryTile[] = [...editorialTiles, ...mixed];

    const evens = mixedWithEditorial.filter((_, i) => i % 2 === 0);
    const odds = mixedWithEditorial.filter((_, i) => i % 2 === 1);
    const padToMin = (arr: GalleryTile[], min = 9): GalleryTile[] => {
      if (arr.length === 0) return mixedWithEditorial.slice(0, min);
      const out = [...arr];
      let c = 0;
      while (out.length < min) {
        out.push({ ...arr[c % arr.length], key: `${arr[c % arr.length].key}-dup-${c}` });
        c++;
      }
      return out;
    };

    return {
      rowOneTiles: padToMin(evens, 9),
      rowTwoTiles: padToMin(odds.length ? odds : evens, 9),
    };
  }, [products]);

  const jumpToChapter = (index: number) => {
    const st = triggerRef.current;
    if (!st) {
      setActiveIndex(index);
      return;
    }
    const targets = [0.02, 0.5, 0.96];
    const progress = targets[index] ?? 0;
    const scrollPos = st.start + (st.end - st.start) * progress;
    window.scrollTo({ top: scrollPos, behavior: 'smooth' });
  };

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', () => {
      setActiveIndex(0);
    });

    // ── DESKTOP PINNED MULTI-IMAGE PARALLAX STAGE (>= 1024px) ──
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const pinEl = pinSectionRef.current;
      if (!pinEl) return;

      const panels = gsap.utils.toArray<HTMLElement>('.gsap-ritual-panel', pinEl);
      const visuals = gsap.utils.toArray<HTMLElement>('.gsap-ritual-visual', pinEl);
      const watermarks = gsap.utils.toArray<HTMLElement>('.gsap-ritual-watermark', pinEl);
      const glows = gsap.utils.toArray<HTMLElement>('.gsap-ritual-glow', pinEl);
      const orbitOuter = pinEl.querySelector<HTMLElement>('.gsap-orbit-outer');
      const orbitInner = pinEl.querySelector<HTMLElement>('.gsap-orbit-inner');
      const progressBar = pinEl.querySelector<HTMLElement>('.gsap-ritual-progress');

      // Initial deterministic state for chapter 0
      gsap.set(panels, { autoAlpha: 0, y: 46, pointerEvents: 'none' });
      gsap.set(visuals, { autoAlpha: 0, scale: 0.86, y: 44, rotationY: -12, transformPerspective: 1200 });
      gsap.set(watermarks, { autoAlpha: 0, xPercent: 10 });
      gsap.set(glows, { autoAlpha: 0, scale: 0.9 });

      gsap.set(panels[0], { autoAlpha: 1, y: 0, pointerEvents: 'auto' });
      gsap.set(visuals[0], { autoAlpha: 1, scale: 1, y: 0, rotationY: 0 });
      gsap.set(watermarks[0], { autoAlpha: 0.06, xPercent: -4 });
      gsap.set(glows[0], { autoAlpha: 1, scale: 1 });
      if (progressBar) gsap.set(progressBar, { scaleX: 0.08, transformOrigin: 'left center' });

      const mainClip0 = visuals[0]?.querySelector<HTMLElement>('.gsap-main-photo-mask');
      if (mainClip0) gsap.set(mainClip0, { clipPath: 'inset(0% 0% 0% 0% round 24px)' });

      // Continuous subtle ambient levitation on active cards
      const floatTween = gsap.to('.gsap-visual-float', {
        y: -10,
        duration: 3.1,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
      });

      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: pinEl,
          start: 'top top',
          end: '+=2600',
          pin: true,
          scrub: 0.75,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const p = self.progress;
            const nextIdx = p < 0.34 ? 0 : p < 0.69 ? 1 : 2;
            setActiveIndex((prev) => (prev === nextIdx ? prev : nextIdx));
          },
        },
      });

      triggerRef.current = tl.scrollTrigger || null;

      if (orbitOuter) tl.to(orbitOuter, { rotation: 210, ease: 'none', duration: 2 }, 0);
      if (orbitInner) tl.to(orbitInner, { rotation: -160, ease: 'none', duration: 2 }, 0);
      if (progressBar) tl.to(progressBar, { scaleX: 1, ease: 'none', duration: 2 }, 0);

      // Helper to choreograph multi-plane satellite photo cards per chapter
      const animateChapterTransition = (fromIdx: number, toIdx: number, startAt: number) => {
        const fromVis = visuals[fromIdx];
        const toVis = visuals[toIdx];
        const toMask = toVis?.querySelector<HTMLElement>('.gsap-main-photo-mask');
        const toHeroImg = toVis?.querySelector<HTMLElement>('.gsap-main-photo-img');
        const toSatTop = toVis?.querySelector<HTMLElement>('.gsap-sat-top');
        const toSatBot = toVis?.querySelector<HTMLElement>('.gsap-sat-bottom');
        const fromSatTop = fromVis?.querySelector<HTMLElement>('.gsap-sat-top');
        const fromSatBot = fromVis?.querySelector<HTMLElement>('.gsap-sat-bottom');

        // Exit previous chapter
        tl.to(panels[fromIdx], { autoAlpha: 0, y: -42, pointerEvents: 'none', duration: 0.44 }, startAt)
          .to(fromVis, { autoAlpha: 0, scale: 0.88, y: -36, rotationY: 14, duration: 0.5 }, startAt)
          .to(watermarks[fromIdx], { autoAlpha: 0, xPercent: -18, duration: 0.5 }, startAt)
          .to(glows[fromIdx], { autoAlpha: 0, scale: 0.85, duration: 0.5 }, startAt);

        if (fromSatTop) tl.to(fromSatTop, { x: 40, y: -36, rotation: 10, duration: 0.48 }, startAt);
        if (fromSatBot) tl.to(fromSatBot, { x: -40, y: 36, rotation: -10, duration: 0.48 }, startAt);

        // Enter next chapter with clip-path wipe + Ken Burns photo scale + orbiting satellite photos
        tl.fromTo(
          panels[toIdx],
          { autoAlpha: 0, y: 46, pointerEvents: 'none' },
          { autoAlpha: 1, y: 0, pointerEvents: 'auto', duration: 0.5 },
          startAt + 0.16,
        )
          .fromTo(
            toVis,
            { autoAlpha: 0, scale: 0.84, y: 48, rotationY: -15 },
            { autoAlpha: 1, scale: 1, y: 0, rotationY: 0, duration: 0.55 },
            startAt + 0.12,
          )
          .fromTo(watermarks[toIdx], { autoAlpha: 0, xPercent: 14 }, { autoAlpha: 0.065, xPercent: -4, duration: 0.6 }, startAt + 0.12)
          .fromTo(glows[toIdx], { autoAlpha: 0, scale: 0.86 }, { autoAlpha: 1, scale: 1.05, duration: 0.55 }, startAt + 0.12);

        if (toMask) {
          tl.fromTo(
            toMask,
            { clipPath: 'inset(14% 6% 14% 6% round 24px)' },
            { clipPath: 'inset(0% 0% 0% 0% round 24px)', duration: 0.52 },
            startAt + 0.14,
          );
        }
        if (toHeroImg) {
          tl.fromTo(toHeroImg, { scale: 1.15 }, { scale: 1, duration: 0.65 }, startAt + 0.12);
        }
        if (toSatTop) {
          tl.fromTo(
            toSatTop,
            { autoAlpha: 0, x: 52, y: 26, rotation: 12, scale: 0.78 },
            { autoAlpha: 1, x: 0, y: 0, rotation: 4, scale: 1, duration: 0.58 },
            startAt + 0.2,
          );
        }
        if (toSatBot) {
          tl.fromTo(
            toSatBot,
            { autoAlpha: 0, x: -52, y: -22, rotation: -12, scale: 0.78 },
            { autoAlpha: 1, x: 0, y: 0, rotation: -5, scale: 1, duration: 0.58 },
            startAt + 0.22,
          );
        }
      };

      // Subtle scroll drift for chapter 0 satellite photos before transition
      const satTop0 = visuals[0]?.querySelector<HTMLElement>('.gsap-sat-top');
      const satBot0 = visuals[0]?.querySelector<HTMLElement>('.gsap-sat-bottom');
      if (satTop0) tl.to(satTop0, { y: -20, x: 10, rotation: 6, duration: 0.38, ease: 'none' }, 0);
      if (satBot0) tl.to(satBot0, { y: 18, x: -10, rotation: -7, duration: 0.38, ease: 'none' }, 0);

      animateChapterTransition(0, 1, 0.38);
      animateChapterTransition(1, 2, 1.24);

      // Refresh after images finish settling
      const refreshTimer = window.setTimeout(() => {
        ScrollTrigger.refresh();
      }, 320);

      return () => {
        window.clearTimeout(refreshTimer);
        floatTween.kill();
        triggerRef.current = null;
      };
    }, wrapper);

    // ── DUAL OPPOSING IMAGE GALLERY REEL (ALL VIEWPORTS!) ──
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const reelEl = reelSectionRef.current;
      if (!reelEl) return;

      const row1 = reelEl.querySelector<HTMLElement>('.gsap-reel-row-1');
      const row2 = reelEl.querySelector<HTMLElement>('.gsap-reel-row-2');
      const reelHeader = reelEl.querySelector<HTMLElement>('.gsap-reel-header');

      if (reelHeader) {
        gsap.from(reelHeader, {
          y: 26,
          opacity: 0,
          duration: 0.7,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: reelEl,
            start: 'top 86%',
            once: true,
          },
        });
      }

      if (row1) {
        gsap.fromTo(
          row1,
          { xPercent: 0 },
          {
            xPercent: -24,
            ease: 'none',
            scrollTrigger: {
              trigger: reelEl,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.65,
              invalidateOnRefresh: true,
            },
          },
        );
      }

      if (row2) {
        gsap.fromTo(
          row2,
          { xPercent: -24 },
          {
            xPercent: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: reelEl,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.65,
              invalidateOnRefresh: true,
            },
          },
        );
      }
    }, wrapper);

    // ── MOBILE & TABLET STACKED IMAGE CARDS (< 1024px) ──
    mm.add('(max-width: 1023px) and (prefers-reduced-motion: no-preference)', () => {
      gsap.utils.toArray<HTMLElement>('.gsap-mobile-card', wrapper).forEach((card) => {
        const img = card.querySelector<HTMLElement>('.gsap-mobile-parallax');
        const satL = card.querySelector<HTMLElement>('.gsap-mob-sat-left');
        const satR = card.querySelector<HTMLElement>('.gsap-mob-sat-right');

        gsap.from(card, {
          y: 36,
          opacity: 0,
          scale: 0.96,
          duration: 0.72,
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
            { scale: 1.08, y: 12 },
            {
              scale: 1,
              y: -12,
              ease: 'none',
              scrollTrigger: {
                trigger: card,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.6,
              },
            },
          );
        }
        if (satL) {
          gsap.fromTo(
            satL,
            { x: 18, rotation: -2 },
            {
              x: -10,
              rotation: -10,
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
        if (satR) {
          gsap.fromTo(
            satR,
            { x: -18, rotation: 2 },
            {
              x: 10,
              rotation: 10,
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
    }, wrapper);

    return () => {
      mm.revert();
    };
  }, [chapters, rowOneTiles.length]);

  const activeChapter = chapters[activeIndex] || chapters[0];

  return (
    <div ref={wrapperRef} className="relative bg-[#081611] text-white overflow-x-clip">
      {/* Subtle architectural botanical grid texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(229,186,104,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(229,186,104,0.6) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
        }}
      />

      {/* ══════════════ DESKTOP PINNED MULTI-IMAGE STAGE (>= 1024px) ══════════════ */}
      <section
        ref={pinSectionRef}
        aria-label="The 24-Hour Ayuntra Ritual"
        className="hidden lg:flex relative min-h-[100dvh] w-full flex-col justify-between overflow-hidden"
      >
        {chapters.map((ch) => (
          <div
            key={`glow-${ch.id}`}
            aria-hidden="true"
            className={`gsap-ritual-glow pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_58%_at_72%_52%,var(--tw-gradient-stops))] ${ch.glowClass}`}
          />
        ))}

        {/* Giant Kinetic Watermarks */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none">
          {chapters.map((ch) => (
            <span
              key={`wm-${ch.id}`}
              className="gsap-ritual-watermark absolute font-display font-black tracking-[0.14em] text-[15vw] leading-none text-white whitespace-nowrap"
            >
              {ch.watermark}
            </span>
          ))}
        </div>

        {/* Top Header Bar */}
        <div className="relative z-20 container-page pt-9 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E5BA68]/40 bg-[#E5BA68]/10 text-[#E5BA68]">
              <Zap className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E5BA68]">
                The 24-Hour Visual Protocol
              </p>
              <p className="text-xs text-[#BFD4CB]">Scroll to explore every formulation in motion</p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 p-1.5 backdrop-blur-md">
            {chapters.map((ch, idx) => {
              const isAct = idx === activeIndex;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => jumpToChapter(idx)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                    isAct
                      ? 'bg-[#E5BA68] text-[#0B1C16] shadow-lg shadow-[#E5BA68]/20'
                      : 'text-[#C8DCD3] hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-80">{ch.num}</span>
                  <span>{ch.watermark}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center Main Stage */}
        <div className="relative z-10 container-page flex-1 grid grid-cols-12 gap-12 items-center py-4">
          {/* Left Narrative Stack */}
          <div className="col-span-6 relative min-h-[430px] flex items-center">
            {chapters.map((ch) => {
              const href = ch.product ? `/product/${ch.product.slug}` : ch.fallbackHref;
              const price = ch.product ? (ch.product.sale_price ?? ch.product.regular_price) : null;
              return (
                <div key={`panel-${ch.id}`} className="gsap-ritual-panel absolute inset-x-0 space-y-5">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5BA68] backdrop-blur-sm">
                    <ch.Icon className="h-3.5 w-3.5" />
                    <span>{ch.phase}</span>
                  </div>

                  <h2 className="font-display text-4xl xl:text-[52px] font-bold leading-[1.06] tracking-tight text-white">
                    {ch.title}
                  </h2>

                  <p className="text-base xl:text-[17px] text-[#CBE0D6] leading-relaxed max-w-xl">
                    {ch.subtitle}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {ch.pills.map((pill) => (
                      <span
                        key={pill}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#112A21]/80 px-3.5 py-1.5 text-xs font-semibold text-[#F4EFE6]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: ch.accentHex }} />
                        {pill}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-4 max-w-lg pt-3 border-t border-white/12">
                    {ch.metrics.map((m) => (
                      <div key={m.label}>
                        <div className="font-display text-2xl xl:text-3xl font-bold" style={{ color: ch.accentHex }}>
                          {m.value}
                        </div>
                        <div className="text-[11px] uppercase tracking-wider text-[#9BB7AB] mt-0.5">{m.label}</div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-3">
                    <Link
                      to={href}
                      className="group min-h-[50px] inline-flex items-center gap-2.5 rounded-full bg-[#E5BA68] px-7 text-sm font-bold text-[#0B1C16] shadow-xl shadow-black/30 hover:bg-[#F2CE84] transition-all"
                    >
                      <span>{ch.ctaLabel}</span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                    {price !== null && (
                      <div className="flex flex-col leading-tight">
                        <span className="text-[10px] uppercase tracking-widest text-[#9BB7AB]">Formulation Price</span>
                        <span className="font-display text-xl font-bold text-white">{formatINR(price)}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Multi-Plane Parallax Image Stage */}
          <div className="col-span-6 relative h-[510px] xl:h-[560px] flex items-center justify-center">
            <div
              aria-hidden="true"
              className="gsap-orbit-outer absolute h-[440px] w-[440px] xl:h-[500px] xl:w-[500px] rounded-full border border-dashed border-[#E5BA68]/30"
            >
              <span className="absolute -top-2 left-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-[#E5BA68] shadow-[0_0_20px_rgba(229,186,104,0.9)]" />
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-[#3EC994] shadow-[0_0_16px_rgba(62,201,148,0.8)]" />
            </div>
            <div
              aria-hidden="true"
              className="gsap-orbit-inner absolute h-[345px] w-[345px] xl:h-[395px] xl:w-[395px] rounded-full border border-white/12"
            />

            {chapters.map((ch) => {
              const mainImg = ch.gallery[0] || ch.fallbackImage;
              const satTopImg = ch.gallery[1] || mainImg;
              const satBotImg = ch.gallery[2] || mainImg;
              const altText = ch.product?.name || ch.title;

              return (
                <div key={`vis-${ch.id}`} className="gsap-ritual-visual absolute inset-0 flex items-center justify-center">
                  <div className="gsap-visual-float relative w-[315px] xl:w-[365px] aspect-square">
                    {/* Floating Satellite Image — Top Right */}
                    <div className="gsap-sat-top absolute -top-9 -right-14 xl:-right-20 z-20 w-[124px] xl:w-[144px] aspect-square rounded-2xl border-2 border-white/30 bg-[#FBF9F5] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] rotate-[4deg] overflow-hidden">
                      <img src={satTopImg} alt={`${altText} detail`} loading="lazy" className="h-full w-full rounded-xl object-cover" />
                    </div>

                    {/* Floating Satellite Image — Bottom Left */}
                    <div className="gsap-sat-bottom absolute -bottom-8 -left-14 xl:-left-20 z-20 w-[118px] xl:w-[138px] aspect-square rounded-2xl border-2 border-[#E5BA68]/45 bg-[#FBF9F5] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] -rotate-[5deg] overflow-hidden">
                      <img src={satBotImg} alt={`${altText} angle`} loading="lazy" className="h-full w-full rounded-xl object-cover" />
                    </div>

                    {/* Main Hero Photo Frame with Clip-Path Wipe & Ken Burns Zoom */}
                    <div className="relative z-10 h-full w-full rounded-[2.1rem] border border-white/22 bg-gradient-to-br from-white/15 via-white/5 to-black/30 p-3.5 shadow-[0_36px_96px_rgba(0,0,0,0.6)] backdrop-blur-md">
                      <div className="gsap-main-photo-mask relative h-full w-full overflow-hidden rounded-[1.5rem] bg-[#FBF9F5]">
                        <img
                          src={mainImg}
                          alt={altText}
                          loading="lazy"
                          className="gsap-main-photo-img h-full w-full object-contain p-2.5 will-change-transform"
                        />
                      </div>
                    </div>

                    {/* Floating Top-Left Badge */}
                    <div className="absolute -top-4 -left-7 z-30 rounded-2xl border border-white/20 bg-[#0F241D]/92 px-3.5 py-2 shadow-xl backdrop-blur-md flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: ch.accentHex }} />
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-white">{ch.badge}</div>
                        <div className="text-[10px] text-[#B7CEC4]">Lab Verified</div>
                      </div>
                    </div>

                    {/* Floating Bottom-Right Badge */}
                    <div className="absolute -bottom-4 -right-6 z-30 rounded-2xl border border-[#E5BA68]/35 bg-[#0F241D]/95 px-4 py-2 shadow-xl backdrop-blur-md">
                      <div className="text-[10px] uppercase tracking-widest text-[#E5BA68] font-bold">Chapter {ch.num} / 03</div>
                      <div className="text-xs font-bold text-white mt-0.5">{ch.watermark}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Progress Rail */}
        <div className="relative z-20 border-t border-white/10 bg-black/20 backdrop-blur-sm">
          <div className="h-[3px] w-full bg-white/10">
            <div
              className="gsap-ritual-progress h-full w-full"
              style={{ background: 'linear-gradient(90deg, #3EC994 0%, #E5BA68 55%, #F0CC7B 100%)' }}
            />
          </div>
          <div className="container-page py-3.5 flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-[#A8C2B6]">
            <div className="flex items-center gap-2">
              <Flame className="h-3.5 w-3.5 text-[#E5BA68]" />
              <span>Active Stage: {activeChapter.num} — {activeChapter.watermark}</span>
            </div>
            <div className="flex items-center gap-6">
              <span>NABL Tested</span>
              <span>•</span>
              <span>Zero Fillers</span>
              <span>•</span>
              <span>FSSAI & GMP</span>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════ TABLET & MOBILE MULTI-IMAGE STORY CARDS (< 1024px) ══════════════ */}
      <section aria-label="The 24-Hour Ayuntra Ritual" className="lg:hidden relative py-14 sm:py-20">
        <div className="container-page space-y-10">
          <div className="text-center max-w-xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5BA68]/35 bg-[#E5BA68]/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#E5BA68]">
              <Zap className="h-3.5 w-3.5" /> The 24-Hour Visual Protocol
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-white">
              Morning Ignite to Evening Calm
            </h2>
            <p className="text-sm sm:text-base text-[#C2D8CE] leading-relaxed">
              Swipe through your daily Ayuntra formulations designed to move in rhythm with you.
            </p>
          </div>

          <div className="space-y-8">
            {chapters.map((ch) => {
              const mainImg = ch.gallery[0] || ch.fallbackImage;
              const satL = ch.gallery[1] || mainImg;
              const satR = ch.gallery[2] || mainImg;
              const href = ch.product ? `/product/${ch.product.slug}` : ch.fallbackHref;
              const price = ch.product ? (ch.product.sale_price ?? ch.product.regular_price) : null;

              return (
                <article
                  key={`mob-${ch.id}`}
                  className="gsap-mobile-card relative overflow-hidden rounded-[1.75rem] border border-white/14 bg-gradient-to-br from-[#102920] via-[#0B1E17] to-[#081510] p-5 sm:p-7 shadow-2xl"
                >
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -top-20 -right-20 h-60 w-60 rounded-full blur-3xl opacity-35 bg-gradient-to-br ${ch.glowClass}`}
                  />

                  <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                    {/* Multi-Image Fan Deck */}
                    <div className="md:col-span-5 py-3">
                      <div className="relative mx-auto max-w-[260px] sm:max-w-[300px] aspect-square flex items-center justify-center">
                        <div className="gsap-mob-sat-left absolute left-0 bottom-3 w-[42%] aspect-square rounded-xl border border-white/25 bg-[#FBF9F5] p-1 shadow-xl overflow-hidden">
                          <img src={satL} alt={`${ch.title} view 2`} loading="lazy" className="h-full w-full rounded-lg object-cover" />
                        </div>
                        <div className="gsap-mob-sat-right absolute right-0 top-3 w-[42%] aspect-square rounded-xl border border-[#E5BA68]/35 bg-[#FBF9F5] p-1 shadow-xl overflow-hidden">
                          <img src={satR} alt={`${ch.title} view 3`} loading="lazy" className="h-full w-full rounded-lg object-cover" />
                        </div>
                        <div className="relative z-10 w-[82%] aspect-square rounded-2xl border-2 border-white/25 bg-[#FBF9F5] p-2.5 overflow-hidden shadow-2xl">
                          <img
                            src={mainImg}
                            alt={ch.product?.name || ch.title}
                            loading="lazy"
                            className="gsap-mobile-parallax h-full w-full object-contain"
                          />
                          <span className="absolute top-2.5 left-2.5 rounded-full bg-[#0F241D]/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#E5BA68]">
                            {ch.num} / 03
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="md:col-span-7 space-y-4">
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em] text-[#E5BA68]">
                        <ch.Icon className="h-3.5 w-3.5" />
                        <span>{ch.phase}</span>
                      </div>

                      <h3 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-white">
                        {ch.title}
                      </h3>

                      <p className="text-sm text-[#CBE0D6] leading-relaxed">{ch.subtitle}</p>

                      <div className="flex flex-wrap gap-1.5">
                        {ch.pills.map((pill) => (
                          <span
                            key={pill}
                            className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[#EFECE5]"
                          >
                            <CheckCircle2 className="h-3 w-3 shrink-0" style={{ color: ch.accentHex }} />
                            {pill}
                          </span>
                        ))}
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/12">
                        {ch.metrics.map((m) => (
                          <div key={m.label}>
                            <div className="font-display text-lg sm:text-xl font-bold" style={{ color: ch.accentHex }}>
                              {m.value}
                            </div>
                            <div className="text-[10px] uppercase tracking-wider text-[#9BB7AB]">{m.label}</div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <Link
                          to={href}
                          className="min-h-[46px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-full bg-[#E5BA68] px-6 text-sm font-bold text-[#0B1C16] hover:bg-[#F2CE84]"
                        >
                          <span>{ch.ctaLabel}</span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                        {price !== null && (
                          <span className="font-display text-lg font-bold text-white shrink-0">
                            {formatINR(price)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ══════════════ SCROLL-SCRUBBED DUAL OPPOSING IMAGE REEL (ALL DEVICES) ══════════════ */}
      {rowOneTiles.length > 0 && (
        <section
          ref={reelSectionRef}
          aria-label="Inside Our Formulations Gallery"
          className="relative border-t border-white/10 bg-[#06110D] py-12 sm:py-16 lg:py-20 overflow-x-clip"
        >
          <div className="gsap-reel-header container-page mb-8 sm:mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E5BA68]">
                Formulation Gallery • Scroll Motion
              </span>
              <h3 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white mt-1">
                Every Angle. Zero Hype.
              </h3>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#E5BA68] hover:text-white transition-colors shrink-0"
            >
              View All Products <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="space-y-4 sm:space-y-5 overflow-hidden">
            {/* Row 1 — Scrubs Left */}
            <div className="gsap-reel-row-1 flex gap-3.5 sm:gap-5 w-max px-4 will-change-transform">
              {rowOneTiles.map((tile) => (
                <Link
                  key={`r1-${tile.key}`}
                  to={tile.href}
                  className="group relative block w-[155px] sm:w-[205px] lg:w-[245px] aspect-[4/5] shrink-0 overflow-hidden rounded-2xl sm:rounded-3xl border border-white/15 bg-[#FBF9F5] shadow-xl"
                >
                  <img
                    src={tile.src}
                    alt={tile.alt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#081611]/90 via-[#081611]/40 to-transparent p-3 sm:p-4">
                    <span className="text-[10px] sm:text-xs font-bold text-[#F6E9CE] line-clamp-1">
                      {tile.label}
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            {/* Row 2 — Scrubs Right */}
            <div className="gsap-reel-row-2 flex gap-3.5 sm:gap-5 w-max px-4 will-change-transform">
              {rowTwoTiles.map((tile) => (
                <Link
                  key={`r2-${tile.key}`}
                  to={tile.href}
                  className="group relative block w-[155px] sm:w-[205px] lg:w-[245px] aspect-[4/5] shrink-0 overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E5BA68]/20 bg-[#FBF9F5] shadow-xl"
                >
                  <img
                    src={tile.src}
                    alt={tile.alt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#081611]/90 via-[#081611]/40 to-transparent p-3 sm:p-4">
                    <span className="text-[10px] sm:text-xs font-bold text-[#E5BA68] line-clamp-1">
                      {tile.label}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
