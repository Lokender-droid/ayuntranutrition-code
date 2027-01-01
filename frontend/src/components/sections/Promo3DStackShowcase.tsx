import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Moon,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { formatINR } from '../../lib/api';
import { DynamicIcon } from '../../lib/icons';
import type { HomepageSectionContent, Product } from '../../types/commerce';

gsap.registerPlugin(ScrollTrigger);

interface Promo3DStackShowcaseProps {
  sectionId: number;
  content: HomepageSectionContent;
  products: Product[];
}

interface OrbitItem {
  id: string;
  phaseShort: string;
  phaseTime: string;
  tag: string;
  title: string;
  shortDesc: string;
  price: number | null;
  comparePrice: number | null;
  imageUrl: string;
  href: string;
  accentHex: string;
  badgeText: string;
  highlights: string[];
  Icon: React.ComponentType<{ className?: string }>;
}

const LEGACY_BROKEN_SLUGS = ['am-to-pm-peak-recovery-stack'];
const AUTO_INTERVAL_MS = 5200;

function pickProduct(products: Product[], keywords: string[], fallbackIdx: number): Product | null {
  const found = products.find((p) => {
    const hay = `${p.name} ${p.slug}`.toLowerCase();
    return keywords.some((kw) => hay.includes(kw));
  });
  return found || products[fallbackIdx] || null;
}

function getEffectivePrice(p: Product | null): number | null {
  if (!p) return null;
  const sale = Number(p.sale_price);
  const reg = Number(p.regular_price);
  const val = Number.isFinite(sale) && sale > 0 && sale < reg ? sale : reg;
  return Number.isFinite(val) && val > 0 ? val : null;
}

function getComparePrice(p: Product | null): number | null {
  if (!p) return null;
  const sale = Number(p.sale_price);
  const reg = Number(p.regular_price);
  if (Number.isFinite(sale) && sale > 0 && sale < reg) return reg;
  return null;
}

function useCompactViewport() {
  const [compact, setCompact] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setCompact(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return compact;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}

export const Promo3DStackShowcase: React.FC<Promo3DStackShowcaseProps> = ({
  sectionId,
  content,
  products,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const monolithRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const watermarkRef = useRef<HTMLDivElement | null>(null);
  const pointerStartX = useRef<number | null>(null);

  const isCompact = useCompactViewport();
  const reducedMotion = usePrefersReducedMotion();

  const [activeIdx, setActiveIdx] = useState(1); // Center Combo Kit by default
  const [paused, setPaused] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [glare, setGlare] = useState({ x: 50, y: 35, active: false });
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  // Smooth spring-damped 3D gyroscope tilt values
  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);
  const tiltX = useSpring(rawTiltX, { stiffness: 150, damping: 20, mass: 0.6 });
  const tiltY = useSpring(rawTiltY, { stiffness: 150, damping: 20, mass: 0.6 });
  const ringShiftX = useTransform(tiltY, [-12, 12], [-18, 18]);
  const ringShiftY = useTransform(tiltX, [-10, 10], [-10, 10]);

  const items = useMemo<OrbitItem[]>(() => {
    const fizz = pickProduct(products, ['effervescent', 'weight loss', 'green apple', 'metabolism'], 1);
    const combo = pickProduct(products, ['combo', 'wellness kit', 'kit', 'stack'], 0);
    const ashwa = pickProduct(products, ['ashwagandha', 'ksm-66', 'ksm66', 'stress'], 2);

    const resolveImg = (p: Product | null, fallback: string) =>
      (p?.images || []).find((url) => Boolean(url && url.trim())) || fallback;

    const customCmsImage =
      content.image_url && !content.image_url.endsWith('prod-stack.svg') ? content.image_url : null;

    return [
      {
        id: 'am-fizz',
        phaseShort: 'AM Ignite',
        phaseTime: '07:00 AM',
        tag: 'Metabolic Reset',
        title: 'Weight Loss Effervescent',
        shortDesc: 'Crisp Green Apple fizz with Green Tea, ACV, Garcinia & L-Carnitine for jitter-free metabolism.',
        price: getEffectivePrice(fizz) ?? 599,
        comparePrice: getComparePrice(fizz),
        imageUrl: resolveImg(fizz, '/images/prod-hydration.svg'),
        href: fizz ? `/product/${fizz.slug}` : '/shop',
        accentHex: '#3EC994',
        badgeText: '15 Fizz Tabs',
        highlights: ['Green Tea + ACV', 'Zero Sugar', 'Fast Absorption'],
        Icon: Sun,
      },
      {
        id: 'full-combo',
        phaseShort: '24H Stack',
        phaseTime: 'AM → PM',
        tag: 'Complete Protocol',
        title: 'Wellness Kit Combo',
        shortDesc: 'Pair Weight Loss Effervescent Tablets & KSM-66 Ashwagandha in one cohesive daily transformation kit.',
        price: getEffectivePrice(combo) ?? 2197,
        comparePrice: getComparePrice(combo),
        imageUrl: customCmsImage || resolveImg(combo, '/images/hero-clinical.svg'),
        href: combo ? `/product/${combo.slug}` : '/shop',
        accentHex: '#E5BA68',
        badgeText: 'Best Value Kit',
        highlights: ['Full 2-Step Ritual', 'NABL Tested', 'Free Express Shipping'],
        Icon: Sparkles,
      },
      {
        id: 'pm-ashwa',
        phaseShort: 'PM Restore',
        phaseTime: '09:00 PM',
        tag: 'Clinical KSM-66®',
        title: 'KSM-66 Ashwagandha',
        shortDesc: 'Root-only extract enriched with Vitamin D3, B6 & Magnesium for deep calm, energy & immunity.',
        price: getEffectivePrice(ashwa) ?? 999,
        comparePrice: getComparePrice(ashwa),
        imageUrl: resolveImg(ashwa, '/images/prod-ashwagandha.svg'),
        href: ashwa ? `/product/${ashwa.slug}` : '/shop',
        accentHex: '#E09A60',
        badgeText: '60 Veg Caps',
        highlights: ['Root-Only 600mg', 'D3 + B6 + Mg', 'Stress & Sleep'],
        Icon: Moon,
      },
    ];
  }, [products, content.image_url]);

  const activeItem = items[activeIdx] || items[1];
  const comboItem = items[1];

  const isLegacyBrokenContent = useMemo(() => {
    const url = content.cta_primary_url || '';
    return LEGACY_BROKEN_SLUGS.some((slug) => url.includes(slug));
  }, [content.cta_primary_url]);

  const displayBadge = isLegacyBrokenContent
    ? 'COMPLETE AM-TO-PM RITUAL'
    : content.badge || 'COMPLETE AM-TO-PM RITUAL';

  const displayHeading = isLegacyBrokenContent
    ? 'The 24-Hour Wellness Stack'
    : content.heading || 'The 24-Hour Wellness Stack';

  const displayDescription = isLegacyBrokenContent
    ? 'Synergize Morning Metabolism Fizz with Evening KSM-66 Ashwagandha recovery in one interactive 3D daily protocol — lab-assayed for daily consistency.'
    : content.description || '';

  const primaryCtaHref = isLegacyBrokenContent
    ? comboItem.href
    : content.cta_primary_url || comboItem.href;

  const primaryCtaLabel = isLegacyBrokenContent
    ? `Explore Combo${comboItem.price ? ` — ${formatINR(comboItem.price)}` : ''}`
    : content.cta_primary_label || `Explore Bundle`;

  const stepNext = useCallback(() => {
    setActiveIdx((prev) => (prev + 1) % items.length);
  }, [items.length]);

  const stepPrev = useCallback(() => {
    setActiveIdx((prev) => (prev - 1 + items.length) % items.length);
  }, [items.length]);

  // Smooth auto-orbit (paused when hovering, focused, or reduced motion)
  useEffect(() => {
    if (paused || hovering || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % items.length);
    }, AUTO_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, hovering, reducedMotion, items.length]);

  // GSAP ScrollTrigger 3D entrance lift + depth parallax
  useEffect(() => {
    if (!sectionRef.current || !monolithRef.current || reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.from(monolithRef.current, {
        y: 44,
        scale: 0.96,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 84%',
          once: true,
        },
      });

      if (watermarkRef.current) {
        gsap.fromTo(
          watermarkRef.current,
          { xPercent: -6 },
          {
            xPercent: 6,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1.1,
            },
          },
        );
      }

      gsap.from('.promo3d-stagger', {
        y: 22,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 78%',
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || isCompact || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width; // 0..1
    const ny = (e.clientY - rect.top) / rect.height; // 0..1
    rawTiltY.set((nx - 0.5) * 20);
    rawTiltX.set(-(ny - 0.5) * 14);
    setGlare({ x: Math.round(nx * 100), y: Math.round(ny * 100), active: true });
  };

  const handleStageMouseLeave = () => {
    rawTiltX.set(0);
    rawTiltY.set(0);
    setGlare((g) => ({ ...g, active: false }));
    setHovering(false);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null) return;
    const delta = e.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(delta) > 38) {
      if (delta < 0) stepNext();
      else stepPrev();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepPrev();
    }
  };

  const bg = content.background_color || '#EFE7D8';

  return (
    <section
      key={sectionId}
      ref={sectionRef}
      style={{ backgroundColor: bg }}
      className="py-12 sm:py-16 lg:py-22 overflow-x-clip"
      aria-label={displayHeading}
    >
      <div className="container-page">
        <div
          ref={monolithRef}
          className="relative overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] border border-[#C9933B]/35 bg-[linear-gradient(135deg,#081A14_0%,#0F2920_48%,#071510_100%)] text-[#FBF9F5] shadow-[0_32px_90px_-24px_rgba(7,21,16,0.58)]"
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={handleStageMouseLeave}
          onKeyDown={handleKeyDown}
          tabIndex={0}
        >
          {/* Ambient dynamic accent aura synced to active 3D product */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 right-[-6%] h-[420px] w-[420px] sm:h-[540px] sm:w-[540px] rounded-full blur-[110px] transition-colors duration-700"
            style={{ backgroundColor: `${activeItem.accentHex}2E` }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 left-[-6%] h-[340px] w-[340px] rounded-full bg-[#C9933B]/15 blur-[95px]"
          />

          {/* Subtle architectural dot grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage: 'radial-gradient(#E5BA68 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />

          {/* Huge horizontal parallax watermark */}
          <div
            ref={watermarkRef}
            aria-hidden="true"
            className="pointer-events-none select-none absolute bottom-[-6%] left-1/2 -translate-x-1/2 whitespace-nowrap font-display text-[clamp(5.5rem,17vw,14rem)] font-bold tracking-[0.14em] text-white/[0.03] leading-none"
          >
            24H STACK
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center p-6 sm:p-10 lg:p-14">
            {/* LEFT CONTENT PANEL */}
            <div className="lg:col-span-5 space-y-6">
              <div className="promo3d-stagger flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5BA68]/45 bg-[#E5BA68]/12 px-4 py-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5BA68]">
                  <DynamicIcon name={content.icon || 'Sparkles'} className="h-3.5 w-3.5" />
                  {displayBadge}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/8 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#CFE2D9]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3EC994]" />
                  Interactive 3D
                </span>
              </div>

              <div className="promo3d-stagger space-y-3">
                <h2 className="font-display text-[clamp(1.9rem,3.6vw,3.15rem)] font-bold leading-[1.08] tracking-tight text-white">
                  {displayHeading}
                </h2>
                {displayDescription && (
                  <p className="text-sm sm:text-[15px] text-[#CBE0D6] leading-relaxed max-w-lg">
                    {displayDescription}
                  </p>
                )}
              </div>

              {/* 3-Step Interactive Ritual Switcher */}
              <div
                className="promo3d-stagger inline-flex flex-wrap gap-1.5 rounded-2xl border border-white/12 bg-black/25 p-1.5 backdrop-blur-md"
                role="tablist"
                aria-label="Select product in 3D stack"
              >
                {items.map((item, idx) => {
                  const selected = idx === activeIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveIdx(idx)}
                      className={`relative min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                        selected ? 'text-[#0F241D]' : 'text-[#D6E6DF] hover:text-white'
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId={`promo-orbit-pill-${sectionId}`}
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-xl shadow-md"
                          style={{ backgroundColor: item.accentHex }}
                        />
                      )}
                      <item.Icon className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10 whitespace-nowrap">{item.phaseShort}</span>
                    </button>
                  );
                })}
              </div>

              {/* Live Focused Item Detail Card */}
              <motion.div
                key={activeItem.id}
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                className="promo3d-stagger rounded-2xl border border-white/12 bg-white/[0.06] backdrop-blur-md p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div
                      className="text-[10px] font-bold uppercase tracking-[0.18em]"
                      style={{ color: activeItem.accentHex }}
                    >
                      {activeItem.phaseTime} • {activeItem.tag}
                    </div>
                    <div className="font-display text-lg font-bold text-white leading-snug mt-0.5">
                      {activeItem.title}
                    </div>
                  </div>
                  {activeItem.price !== null && (
                    <div className="text-right shrink-0">
                      <div className="font-display text-xl font-bold text-white">
                        {formatINR(activeItem.price)}
                      </div>
                      {activeItem.comparePrice && (
                        <div className="text-[11px] text-[#A7C0B5] line-through">
                          {formatINR(activeItem.comparePrice)}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <p className="text-xs text-[#D1E3DA] leading-relaxed">{activeItem.shortDesc}</p>
                <div className="flex flex-wrap gap-1.5">
                  {activeItem.highlights.map((chip) => (
                    <span
                      key={chip}
                      className="rounded-full border border-white/15 bg-black/20 px-2.5 py-1 text-[10px] font-semibold text-[#EAF3EF]"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </motion.div>

              {/* CTAs */}
              <div className="promo3d-stagger flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={primaryCtaHref}
                  className="group min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#C9933B] px-7 py-3 text-sm font-bold text-[#0F241D] hover:bg-[#E5BA68] shadow-[0_14px_34px_rgba(201,147,59,0.28)] transition-all"
                >
                  <span>{primaryCtaLabel}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  to={activeItem.href !== primaryCtaHref ? activeItem.href : content.cta_secondary_url || '/shop'}
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-full border border-white/25 bg-white/5 px-6 py-3 text-sm font-semibold text-white hover:bg-white/14 transition-colors"
                >
                  {activeItem.href !== primaryCtaHref
                    ? `View ${activeItem.phaseShort}`
                    : content.cta_secondary_label || 'Shop All Products'}
                </Link>
              </div>
            </div>

            {/* RIGHT 3D ORBITAL STAGE */}
            <div className="lg:col-span-7 flex flex-col items-center">
              <div
                ref={stageRef}
                onMouseMove={handleStageMouseMove}
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
                style={{ perspective: isCompact ? '950px' : '1400px' }}
                className="relative w-full h-[380px] sm:h-[470px] lg:h-[520px] flex items-center justify-center select-none touch-pan-y cursor-grab active:cursor-grabbing"
              >
                {/* Floating ambient depth motes */}
                {!reducedMotion && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                    {[
                      { top: '14%', left: '12%', size: 6, delay: '0s', color: '#E5BA68' },
                      { top: '24%', right: '14%', size: 5, delay: '1.1s', color: '#3EC994' },
                      { bottom: '20%', left: '18%', size: 4, delay: '2.2s', color: '#E5BA68' },
                      { bottom: '28%', right: '11%', size: 7, delay: '0.6s', color: '#E09A60' },
                      { top: '48%', left: '6%', size: 3, delay: '1.7s', color: '#FFFFFF' },
                      { top: '12%', left: '54%', size: 4, delay: '2.8s', color: '#E5BA68' },
                    ].map((m, i) => (
                      <span
                        key={i}
                        className="ayuntra-mote-drift absolute rounded-full blur-[0.5px]"
                        style={{
                          top: m.top,
                          left: m.left,
                          right: m.right,
                          bottom: m.bottom,
                          width: m.size,
                          height: m.size,
                          backgroundColor: m.color,
                          animationDelay: m.delay,
                          boxShadow: `0 0 12px ${m.color}`,
                        }}
                      />
                    ))}
                  </div>
                )}

                {/* Tilted 3D gyroscopic wrapper */}
                <motion.div
                  style={{
                    rotateX: reducedMotion ? 0 : tiltX,
                    rotateY: reducedMotion ? 0 : tiltY,
                    transformStyle: 'preserve-3d',
                  }}
                  className="relative w-full h-full flex items-center justify-center"
                >
                  {/* Concentric 3D Orbital Brass Rings */}
                  <motion.div
                    aria-hidden="true"
                    style={{
                      x: reducedMotion ? 0 : ringShiftX,
                      y: reducedMotion ? 0 : ringShiftY,
                      transformStyle: 'preserve-3d',
                    }}
                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  >
                    <div
                      className={`${reducedMotion ? '' : 'ayuntra-orbit-ring'} w-[290px] h-[290px] sm:w-[440px] sm:h-[440px] lg:w-[500px] lg:h-[500px] rounded-full border border-[#E5BA68]/30 shadow-[0_0_40px_rgba(229,186,104,0.12)]`}
                    >
                      <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-[#E5BA68] shadow-[0_0_16px_#E5BA68]" />
                      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-2 w-2 rounded-full bg-[#3EC994] shadow-[0_0_12px_#3EC994]" />
                    </div>
                    <div
                      className={`${reducedMotion ? '' : 'ayuntra-orbit-ring-inner'} absolute w-[225px] h-[225px] sm:w-[340px] sm:h-[340px] lg:w-[390px] lg:h-[390px] rounded-full border border-dashed border-white/20`}
                    />
                  </motion.div>

                  {/* Grounded Pedestal Shadow Floor */}
                  <div
                    aria-hidden="true"
                    className={`${reducedMotion ? '' : 'ayuntra-shadow-pulse'} pointer-events-none absolute bottom-[6%] sm:bottom-[5%] left-1/2 h-10 w-[56%] sm:w-[46%] rounded-full blur-2xl`}
                    style={{
                      background: `radial-gradient(ellipse at center, ${activeItem.accentHex}55 0%, rgba(0,0,0,0.75) 55%, transparent 80%)`,
                    }}
                  />

                  {/* 3D Orbital Cards */}
                  <div
                    className="relative w-full h-full flex items-center justify-center"
                    style={{ transformStyle: 'preserve-3d' }}
                  >
                    {items.map((item, idx) => {
                      let offset = idx - activeIdx;
                      if (offset > 1) offset -= items.length;
                      if (offset < -1) offset += items.length;

                      const isCenter = offset === 0;
                      const xSpread = isCompact ? 46 : 64;
                      const targetX = offset * xSpread;
                      const targetY = isCenter ? -6 : isCompact ? 16 : 20;
                      const targetZ = isCenter ? 80 : isCompact ? -80 : -65;
                      const targetRotateY = offset === 0 ? 0 : offset < 0 ? 28 : -28;
                      const targetRotateZ = offset === 0 ? 0 : offset < 0 ? -3.5 : 3.5;
                      const targetScale = isCenter ? 1 : isCompact ? 0.72 : 0.8;
                      const targetOpacity = isCenter ? 1 : 0.76;

                      const imgSrc = imgErrors[item.id] ? '/images/hero-clinical.svg' : item.imageUrl;

                      return (
                        <motion.div
                          key={item.id}
                          initial={false}
                          animate={{
                            x: `${targetX}%`,
                            y: targetY,
                            z: targetZ,
                            rotateY: targetRotateY,
                            rotateZ: targetRotateZ,
                            scale: targetScale,
                            opacity: targetOpacity,
                          }}
                          transition={{
                            type: 'spring',
                            stiffness: 170,
                            damping: 24,
                            mass: 0.9,
                          }}
                          style={{
                            zIndex: isCenter ? 30 : 10,
                            transformStyle: 'preserve-3d',
                          }}
                          className="absolute w-[225px] sm:w-[290px] lg:w-[318px]"
                        >
                          <div
                            className={isCenter && !reducedMotion ? 'ayuntra-float-3d' : ''}
                            style={{ transformStyle: 'preserve-3d' }}
                          >
                            <div
                              onClick={() => {
                                if (!isCenter) setActiveIdx(idx);
                              }}
                              role={isCenter ? undefined : 'button'}
                              tabIndex={isCenter ? -1 : 0}
                              aria-label={isCenter ? undefined : `Focus ${item.title}`}
                              onKeyDown={(e) => {
                                if (!isCenter && (e.key === 'Enter' || e.key === ' ')) {
                                  e.preventDefault();
                                  setActiveIdx(idx);
                                }
                              }}
                              className={`group relative rounded-[1.75rem] border p-3 sm:p-3.5 transition-shadow duration-500 ${
                                isCenter
                                  ? 'border-[#E5BA68]/70 bg-[linear-gradient(160deg,rgba(255,255,255,0.16)_0%,rgba(12,32,25,0.88)_50%,rgba(8,21,16,0.96)_100%)] shadow-[0_32px_70px_-15px_rgba(0,0,0,0.72),0_0_40px_rgba(229,186,104,0.18)]'
                                  : 'border-white/20 bg-[#0B2019]/80 hover:border-[#E5BA68]/50 cursor-pointer shadow-[0_18px_40px_rgba(0,0,0,0.5)]'
                              }`}
                              style={{ transformStyle: 'preserve-3d' }}
                            >
                              {/* Real Product Visual Frame */}
                              <div className="relative overflow-hidden rounded-[1.35rem] bg-[#F7F3EA] aspect-[4/4.25]">
                                <img
                                  src={imgSrc}
                                  alt={item.title}
                                  loading="lazy"
                                  onError={() => setImgErrors((prev) => ({ ...prev, [item.id]: true }))}
                                  className={`h-full w-full object-cover transition-transform duration-700 ${
                                    isCenter ? 'group-hover:scale-105' : 'brightness-90'
                                  }`}
                                />

                                {/* Dynamic cursor-following specular glass sheen */}
                                {isCenter && (
                                  <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                                    style={{
                                      opacity: glare.active ? 0.55 : 0.18,
                                      background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0.1) 34%, transparent 65%)`,
                                    }}
                                  />
                                )}

                                {/* Subtle inner dark vignette at base */}
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#081712]/70 via-[#081712]/20 to-transparent"
                                />

                                {/* Top corner phase chip popped forward in 3D space */}
                                <div
                                  style={{
                                    transform: 'translateZ(26px)',
                                    borderColor: `${item.accentHex}88`,
                                  }}
                                  className="absolute top-2.5 left-2.5 rounded-full border bg-[#0A1E17]/88 backdrop-blur-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-lg flex items-center gap-1"
                                >
                                  <item.Icon className="h-3 w-3" />
                                  {item.phaseTime}
                                </div>

                                {/* Bottom floating badge */}
                                <div
                                  style={{ transform: 'translateZ(20px)' }}
                                  className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2"
                                >
                                  <span
                                    className="rounded-full px-2.5 py-1 text-[10px] font-bold text-[#0F241D] shadow-md"
                                    style={{ backgroundColor: item.accentHex }}
                                  >
                                    {item.badgeText}
                                  </span>
                                  {!isCenter && (
                                    <span className="rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-semibold text-white">
                                      Tap to View
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* 3D Floating Card Caption Strip */}
                              <div className="pt-3 px-1 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-display text-sm sm:text-base font-bold text-white truncate">
                                    {item.title}
                                  </div>
                                  <div className="text-[11px] text-[#BDD3C9] truncate">{item.tag}</div>
                                </div>
                                {isCenter ? (
                                  <Link
                                    to={item.href}
                                    aria-label={`Open ${item.title}`}
                                    className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-full text-[#0F241D] shadow-md transition-transform hover:scale-110"
                                    style={{ backgroundColor: item.accentHex }}
                                  >
                                    <ArrowRight className="h-4 w-4" />
                                  </Link>
                                ) : (
                                  <span className="shrink-0 text-xs font-bold text-[#E5BA68]">
                                    {item.price ? formatINR(item.price) : ''}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Floating 3D Satellite Price Chip (Front center only, desktop/tablet) */}
                            {isCenter && (
                              <div
                                style={{ transform: 'translateZ(48px)' }}
                                className="hidden sm:flex absolute -right-8 lg:-right-12 top-10 items-center gap-2 rounded-2xl border border-[#E5BA68]/50 bg-[#0C241B]/90 backdrop-blur-lg px-3.5 py-2 shadow-[0_18px_36px_rgba(0,0,0,0.55)]"
                              >
                                <span
                                  className="h-2.5 w-2.5 rounded-full animate-pulse"
                                  style={{ backgroundColor: item.accentHex }}
                                />
                                <div>
                                  <div className="text-[9px] uppercase tracking-widest text-[#B9D0C6]">
                                    Live Price
                                  </div>
                                  <div className="font-display text-sm font-bold text-white leading-none">
                                    {item.price ? formatINR(item.price) : 'View'}
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Floating 3D Satellite Trust Chip (Front center only, desktop/tablet) */}
                            {isCenter && (
                              <div
                                style={{ transform: 'translateZ(42px)' }}
                                className="hidden sm:flex absolute -left-8 lg:-left-11 bottom-20 items-center gap-2 rounded-2xl border border-white/20 bg-[#0C241B]/90 backdrop-blur-lg px-3 py-2 shadow-[0_18px_36px_rgba(0,0,0,0.55)]"
                              >
                                <ShieldCheck className="h-4 w-4 text-[#3EC994] shrink-0" />
                                <div className="text-[10px] font-bold text-white whitespace-nowrap">
                                  NABL Certified
                                </div>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.div>
              </div>

              {/* Orbit Controls Bar */}
              <div className="mt-2 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={stepPrev}
                  aria-label="Previous product in 3D stack"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/8 text-white hover:bg-white/18 hover:border-[#E5BA68]/60 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="flex items-center gap-2 rounded-full border border-white/12 bg-black/25 px-3.5 py-2">
                  {items.map((item, idx) => {
                    const active = idx === activeIdx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveIdx(idx)}
                        aria-label={`Orbit to ${item.title}`}
                        className="relative h-2 rounded-full overflow-hidden transition-all duration-300 cursor-pointer"
                        style={{
                          width: active ? 28 : 8,
                          backgroundColor: active ? `${item.accentHex}45` : 'rgba(255,255,255,0.28)',
                        }}
                      >
                        {active && (
                          <motion.span
                            key={`${item.id}-${paused ? 'p' : 'r'}-${hovering ? 'h' : 'a'}`}
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: paused || hovering || reducedMotion ? 1 : 1 }}
                            transition={{
                              duration: paused || hovering || reducedMotion ? 0.2 : AUTO_INTERVAL_MS / 1000,
                              ease: 'linear',
                            }}
                            style={{
                              transformOrigin: 'left center',
                              backgroundColor: item.accentHex,
                            }}
                            className="absolute inset-0 block rounded-full"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={stepNext}
                  aria-label="Next product in 3D stack"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/8 text-white hover:bg-white/18 hover:border-[#E5BA68]/60 transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                {!reducedMotion && (
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    aria-label={paused ? 'Resume auto rotation' : 'Pause auto rotation'}
                    title={paused ? 'Resume orbit' : 'Pause orbit'}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/18 bg-white/5 text-[#E5BA68] hover:bg-white/14 transition-colors cursor-pointer"
                  >
                    {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
