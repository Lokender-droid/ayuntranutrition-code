import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  Compass,
  Eye,
  FlaskConical,
  Gem,
  Leaf,
  MapPin,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  UserCheck,
} from 'lucide-react';
import { SeoHead } from '../components/ui/SeoHead';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { CountUp } from '../components/reactbits/CountUp';
import { SplitText } from '../components/reactbits/SplitText';
import { MagnetButton } from '../components/reactbits/MagnetButton';

gsap.registerPlugin(ScrollTrigger);

const PILLARS = [
  {
    num: '01',
    icon: Leaf,
    title: 'Thoughtfully Crafted',
    body: 'Every Product is Created with purpose and attention to details.',
  },
  {
    num: '02',
    icon: Gem,
    title: 'Quality First',
    body: 'We Focus on Quality Ingredients, Materials and Processes.',
  },
  {
    num: '03',
    icon: UserCheck,
    title: 'Made For Everyday Life',
    body: 'Simple Product Designed to fit naturally into your daily routine.',
  },
  {
    num: '04',
    icon: Sun,
    title: 'Conscious Wellness',
    body: 'A mindful approach to product, packaging and the experience we create.',
  },
];

const PHILOSOPHY_POINTS = [
  {
    title: 'Purity and quality ingredients',
    detail: 'Carefully vetted botanicals and bioavailable nutrients sourced for efficacy.',
  },
  {
    title: 'Scientifically backed formulations',
    detail: 'Evidence-aligned blends bridging classical Ayurveda and modern nutritional science.',
  },
  {
    title: 'Safety and compliance standards',
    detail: 'Stringent pharmaceutical-grade oversight and transparent labeling.',
  },
  {
    title: 'Customer trust and satisfaction',
    detail: 'Consistent potency engineered for real daily routines across India.',
  },
];

export const AboutPage: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !rootRef.current) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.about-reveal').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 28, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 87%',
              once: true,
            },
          },
        );
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="overflow-x-clip bg-[#FBF9F5]">
      <SeoHead
        title="About Ayuntra Nutrition | Backed by HK Pharmaceuticals"
        description="Ayuntra Nutrition blends Ayurveda with modern science, backed by HK Pharmaceuticals in Faridabad, Haryana."
        canonicalPath="/about"
      />

      {/* Section 1: Atmospheric Editorial Hero Banner — WHO WE ARE */}
      <section className="relative overflow-hidden bg-[#0F241D] text-[#FBF9F5]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-[#C9933B]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-emerald-400/10 blur-3xl"
        />

        <div className="container-page relative pt-6 pb-14 sm:pb-20">
          <div className="[&_nav]:text-[#BFD4CB] [&_a]:text-[#BFD4CB] [&_a:hover]:text-white [&_span.text-\[\#0F241D\]]:text-white">
            <Breadcrumbs items={[{ label: 'About Us' }]} />
          </div>

          <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65 }}
              className="lg:col-span-7 space-y-6"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E5BA68]/40 bg-white/8 backdrop-blur-xs px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#E5BA68]">
                <Sparkles className="h-3.5 w-3.5" /> WHO WE ARE
              </span>

              <SplitText
                as="h1"
                immediate
                text="About Ayuntra Nutrition"
                className="font-display text-3xl sm:text-5xl lg:text-[54px] font-bold leading-[1.07] text-white"
              />

              <div className="space-y-4 text-sm sm:text-base lg:text-[17px] text-[#DCE8E2] leading-relaxed max-w-2xl">
                <p>
                  Ayuntra Nutrition is a modern nutraceutical and wellness brand committed to delivering high-quality,
                  science-backed supplements inspired by the synergy of Ayurveda and modern nutrition. The brand focuses
                  on promoting overall well-being, energy, immunity, and a balanced lifestyle through carefully
                  formulated products.
                </p>
                <p>
                  Ayuntra Nutrition is proudly backed by its parent company,{' '}
                  <strong className="text-[#E5BA68] font-semibold">HK Pharmaceuticals</strong>, a trusted name in the
                  healthcare and pharmaceutical industry based in Faridabad, Haryana.
                </p>
              </div>

              <div className="grid grid-cols-1 xs:grid-cols-3 gap-3 pt-2 max-w-2xl">
                {[
                  { icon: Building2, label: 'Parent Legacy', val: 'HK Pharmaceuticals' },
                  { icon: MapPin, label: 'Headquarters', val: 'Faridabad, Haryana' },
                  { icon: FlaskConical, label: 'Philosophy', val: 'Ayurveda + Science' },
                ].map((badge) => (
                  <div
                    key={badge.label}
                    className="rounded-2xl border border-white/15 bg-white/6 backdrop-blur-sm px-4 py-3 flex items-center gap-3"
                  >
                    <span className="h-9 w-9 rounded-xl bg-[#E5BA68]/15 text-[#E5BA68] inline-flex items-center justify-center shrink-0">
                      <badge.icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-[#A9C2B7]">{badge.label}</div>
                      <div className="text-xs font-bold text-white truncate">{badge.val}</div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="lg:col-span-5 relative flex justify-center"
            >
              <div className="relative w-full max-w-md aspect-[4/4.3] rounded-[2.25rem] overflow-hidden border border-[#E5BA68]/35 shadow-[0_28px_70px_rgba(0,0,0,0.42)] bg-[#17352B]">
                <img
                  src="/images/about-ayuntra-herbs.jpg"
                  alt="Ayuntra Nutrition herbal capsules and botanical leaf"
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                />
                <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/20 bg-[#0F241D]/85 backdrop-blur-md px-4 py-3 flex items-center gap-3">
                  <span className="h-9 w-9 rounded-full bg-[#C9933B] text-[#0F241D] inline-flex items-center justify-center shrink-0">
                    <Leaf className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-xs font-bold text-white">Modern Nutraceutical Craft</div>
                    <div className="text-[11px] text-[#CBE0D6]">Rooted in Ayurveda • Backed by Pharma Rigor</div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Section 2: OUR PARENT COMPANY — HK Pharmaceuticals */}
      <section className="about-reveal bg-[#EFE7D8]/55 border-b border-[#E2D8C4] py-14 sm:py-20">
        <div className="container-page grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F241D]/8 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#9F5B2A]">
                OUR PARENT COMPANY
              </span>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#0F241D] mt-3 leading-tight">
                HK Pharmaceuticals
              </h2>
            </div>

            <div className="space-y-4 text-sm sm:text-base text-[#4D5E57] leading-relaxed">
              <p>
                HK Pharmaceuticals is a growing pharmaceutical enterprise engaged in the distribution, supply, and trade
                of high-quality healthcare products across India. The company operates as a wholesaler, trader, importer,
                and exporter, serving hospitals, clinics, pharmacies, and wellness businesses.
              </p>
              <p>
                The company has strong expertise in life-saving medicines, oncology products, pharmaceutical injections,
                tablets, nutraceuticals, and personal care products, sourced from reputed manufacturers worldwide.
              </p>
              <p>
                With a focus on quality assurance, regulatory compliance, and efficient supply chain management, HK
                Pharmaceuticals has built a reputation for reliability, timely delivery, and ethical business practices.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
              {[
                { title: 'Hospital & Clinic Supply', sub: 'Pan-India Healthcare Network' },
                { title: 'Global Sourcing', sub: 'Reputed Manufacturers' },
                { title: 'Regulatory Rigor', sub: 'Quality & Compliance' },
              ].map((hkp) => (
                <div key={hkp.title} className="rounded-2xl border border-[#DFD5C0] bg-white/85 p-3.5">
                  <div className="text-xs font-bold text-[#0F241D]">{hkp.title}</div>
                  <div className="text-[11px] text-[#4D5E57] mt-0.5">{hkp.sub}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="relative rounded-[2.25rem] overflow-hidden border border-[#E2D8C4] bg-white shadow-2xl">
              <img
                src="/images/about-hk-pharma.jpg"
                alt="HK Pharmaceuticals Corporate Healthcare Headquarters"
                className="w-full aspect-[4/3] object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>

            <div className="flex flex-wrap gap-3 mt-4 sm:mt-0">
              <motion.div
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                className="sm:absolute sm:top-5 sm:-left-4 inline-flex items-center gap-2.5 rounded-2xl border border-[#E2D8C4] bg-white/95 backdrop-blur-md px-4 py-2.5 shadow-xl"
              >
                <span className="h-9 w-9 rounded-xl bg-[#0F241D] text-[#E5BA68] inline-flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span className="text-xs font-bold text-[#0F241D] leading-tight">
                  Trusted Healthcare
                  <br />
                  Partner
                </span>
              </motion.div>

              <motion.div
                animate={{ y: [0, 5, 0] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                className="sm:absolute sm:bottom-5 sm:-right-3 inline-flex items-center gap-2.5 rounded-2xl border border-[#E2D8C4] bg-white/95 backdrop-blur-md px-4 py-2.5 shadow-xl"
              >
                <span className="h-9 w-9 rounded-xl bg-emerald-50 text-[#1E5631] inline-flex items-center justify-center shrink-0">
                  <Compass className="h-4 w-4" />
                </span>
                <span className="text-xs font-bold text-[#0F241D] leading-tight">
                  Serving Across
                  <br />
                  India
                </span>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: OUR PHILOSOPHY — Where Science Meets Nature */}
      <section className="about-reveal container-page py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-[2.25rem] border border-[#E2D8C4] bg-[#F4EFE6] shadow-2xl">
              <img
                src="/images/about-mortar-ayurveda.jpg"
                alt="Ayurvedic herbs in stone mortar and pestle"
                className="w-full aspect-square object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#9F5B2A]">OUR PHILOSOPHY</span>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#0F241D] mt-2 leading-tight">
                Where Science Meets Nature
              </h2>
              <p className="text-sm sm:text-base text-[#4D5E57] leading-relaxed mt-3 max-w-2xl">
                We combine the scientific strength of HK Pharmaceuticals with the natural wisdom of Ayurveda to create
                premium wellness solutions. Every product is developed with a commitment to:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {PHILOSOPHY_POINTS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#E6DEC8] bg-white p-4 sm:p-5 shadow-xs hover:border-[#C9933B]/60 hover:shadow-md transition-all space-y-1.5"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-[#1E5631] shrink-0" />
                    <h3 className="font-semibold text-sm sm:text-base text-[#0F241D]">{item.title}</h3>
                  </div>
                  <p className="text-xs text-[#4D5E57] leading-relaxed pl-7">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: 4 Value Pillars Grid */}
      <section className="about-reveal container-page py-8 sm:py-12">
        <div className="text-center max-w-xl mx-auto mb-8">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#9F5B2A]">CORE PRINCIPLES</span>
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] mt-1.5">
            What Guides Every Formulation
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PILLARS.map((pillar) => (
            <motion.div
              key={pillar.title}
              whileHover={{ y: -5 }}
              transition={{ duration: 0.25 }}
              className="group relative overflow-hidden rounded-3xl border border-[#E6DEC8] bg-white p-6 sm:p-7 flex flex-col justify-between space-y-4 shadow-xs hover:shadow-xl hover:border-[#C9933B]/60 transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="h-12 w-12 rounded-2xl bg-[#F4EFE6] text-[#0F241D] inline-flex items-center justify-center group-hover:bg-[#0F241D] group-hover:text-[#E5BA68] transition-colors">
                  <pillar.icon className="h-5 w-5" />
                </span>
                <span className="font-display text-2xl font-bold text-[#E2D8C4] group-hover:text-[#C9933B] transition-colors">
                  {pillar.num}
                </span>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#0F241D]">{pillar.title}</h3>
                <p className="text-xs sm:text-sm text-[#4D5E57] leading-relaxed">{pillar.body}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Section 5: OUR MISSION & OUR VISION */}
      <section className="about-reveal container-page py-10 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          <motion.div
            whileHover={{ y: -4 }}
            className="relative overflow-hidden rounded-[2rem] border border-[#CFE0D5] bg-gradient-to-br from-[#F3F8F5] to-[#E4EFE8] p-8 sm:p-10 space-y-4 shadow-sm"
          >
            <div className="inline-flex items-center gap-3">
              <span className="h-11 w-11 rounded-2xl bg-[#0F241D] text-[#E5BA68] inline-flex items-center justify-center shadow-xs">
                <Target className="h-5 w-5" />
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Our Mission</h3>
            </div>
            <p className="text-sm sm:text-base text-[#2D4038] leading-relaxed">
              To provide effective, natural, and affordable health solutions that empower individuals to live healthier
              and more balanced lives.
            </p>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className="relative overflow-hidden rounded-[2rem] border border-[#E5D7B9] bg-gradient-to-br from-[#FAF5EA] to-[#F1E6CE] p-8 sm:p-10 space-y-4 shadow-sm"
          >
            <div className="inline-flex items-center gap-3">
              <span className="h-11 w-11 rounded-2xl bg-[#9F5B2A] text-white inline-flex items-center justify-center shadow-xs">
                <Eye className="h-5 w-5" />
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Our Vision</h3>
            </div>
            <p className="text-sm sm:text-base text-[#4D4537] leading-relaxed">
              To become a leading wellness brand by blending pharmaceutical expertise with holistic nutrition, delivering
              products that truly make a difference.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Section 6: Wellness Beyond Numbers + Storefront CTA */}
      <section className="about-reveal bg-[#0F241D] text-[#FBF9F5] py-14 sm:py-18 mt-4 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-0 h-72 w-72 rounded-full bg-[#C9933B]/10 blur-3xl"
        />
        <div className="container-page relative space-y-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 items-center">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#E5BA68]">
                <Award className="h-4 w-4" /> Clinical Trust
              </div>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight text-white">
                Wellness Beyond
                <br />
                Numbers
              </h2>
            </div>

            <div className="rounded-2xl border border-white/12 bg-white/5 p-5">
              <div className="font-display text-3xl sm:text-4xl font-bold text-[#E5BA68]">
                <CountUp to={10000} suffix="+" />
              </div>
              <div className="text-xs sm:text-sm text-[#DCE8E2] mt-1">Happy Customers</div>
            </div>

            <div className="rounded-2xl border border-white/12 bg-white/5 p-5">
              <div className="font-display text-3xl sm:text-4xl font-bold text-[#E5BA68]">
                <CountUp to={100} suffix="+" />
              </div>
              <div className="text-xs sm:text-sm text-[#DCE8E2] mt-1">Quality Commitment</div>
            </div>

            <div className="rounded-2xl border border-white/12 bg-white/5 p-5">
              <div className="font-display text-3xl sm:text-4xl font-bold text-[#E5BA68]">4.5K+</div>
              <div className="text-xs sm:text-sm text-[#DCE8E2] mt-1">Customer Rating</div>
            </div>
          </div>

          <div className="rounded-3xl border border-white/15 bg-white/6 backdrop-blur-sm p-6 sm:p-9 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                Ready to start your daily wellness routine?
              </h3>
              <p className="text-xs sm:text-sm text-[#CFE0D7]">
                Explore our science-backed formulations crafted under the standards of HK Pharmaceuticals.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link to="/shop">
                <MagnetButton className="min-h-[46px] inline-flex items-center gap-2 rounded-full bg-[#C9933B] px-7 py-3 text-sm font-bold text-[#0F241D] hover:bg-[#E5BA68]">
                  <span>Explore Formulations</span>
                  <ArrowRight className="h-4 w-4" />
                </MagnetButton>
              </Link>
              <Link
                to="/contact"
                className="min-h-[46px] inline-flex items-center justify-center rounded-full border border-white/30 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
