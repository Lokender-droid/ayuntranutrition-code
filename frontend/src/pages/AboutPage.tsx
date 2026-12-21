import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Award, CheckCircle2, Compass, Eye, Gem, Leaf, ShieldCheck, Sun, Target, UserCheck } from 'lucide-react';
import { SeoHead } from '../components/ui/SeoHead';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { CountUp } from '../components/reactbits/CountUp';

gsap.registerPlugin(ScrollTrigger);

const PILLARS = [
  {
    icon: Leaf,
    title: 'Thoughtfully Crafted',
    body: 'Every Product is Created with purpose and attention to details',
  },
  {
    icon: Gem,
    title: 'Quality First',
    body: 'We Focus on Quality Ingredients, Materials and Processes.',
  },
  {
    icon: UserCheck,
    title: 'Made For Everyday Life',
    body: 'Simple Product Designed to fit naturally into your daily routine',
  },
  {
    icon: Sun,
    title: 'Conscious Wellness',
    body: 'A mindful approach to product, packaging and the experience we create.',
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
            duration: 0.7,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          },
        );
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="overflow-x-hidden">
      <SeoHead
        title="About Ayuntra Nutrition | Backed by HK Pharmaceuticals"
        description="Ayuntra Nutrition blends Ayurveda with modern science, backed by HK Pharmaceuticals in Faridabad, Haryana."
        canonicalPath="/about"
      />

      <div className="container-page pt-6 sm:pt-8">
        <Breadcrumbs items={[{ label: 'About Us' }]} />
      </div>

      {/* Section 1: WHO WE ARE — About Ayuntra Nutrition */}
      <section className="container-page py-8 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="lg:col-span-5 relative flex justify-center"
          >
            <div className="relative w-full max-w-md aspect-[4/4.3] rounded-[2rem] overflow-hidden border border-[#E2D8C4] shadow-xl bg-[#F4EFE6]">
              <img
                src="/images/about-ayuntra-herbs.jpg"
                alt="Ayuntra Nutrition herbal capsules and botanical leaf"
                className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>
            <motion.div
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="hidden sm:flex absolute top-6 right-2 lg:-right-5 h-14 w-14 rounded-full bg-[#FBF9F5] border border-[#E2D8C4] shadow-lg items-center justify-center text-[#0F241D]"
            >
              <Leaf className="h-6 w-6 text-[#1E5631]" />
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.1 }}
            className="lg:col-span-7 space-y-5"
          >
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#9F5B2A]">WHO WE ARE</span>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#0F241D] mt-2 leading-tight">
                About Ayuntra Nutrition
              </h1>
            </div>
            <p className="text-sm sm:text-base text-[#4D5E57] leading-relaxed">
              Ayuntra Nutrition is a modern nutraceutical and wellness brand committed to delivering high-quality,
              science-backed supplements inspired by the synergy of Ayurveda and modern nutrition. The brand focuses on
              promoting overall well-being, energy, immunity, and a balanced lifestyle through carefully formulated products.
            </p>
            <p className="text-sm sm:text-base text-[#4D5E57] leading-relaxed">
              Ayuntra Nutrition is proudly backed by its parent company,{' '}
              <strong className="text-[#0F241D]">HK Pharmaceuticals</strong>, a trusted name in the healthcare and
              pharmaceutical industry based in Faridabad, Haryana.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Section 2: OUR PARENT COMPANY — HK Pharmaceuticals */}
      <section className="about-reveal bg-[#EFE7D8]/45 border-y border-[#E2D8C4] py-12 sm:py-16">
        <div className="container-page grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#9F5B2A]">OUR PARENT COMPANY</span>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] mt-2">
                – HK Pharmaceuticals
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[#4D5E57] leading-relaxed">
              HK Pharmaceuticals is a growing pharmaceutical enterprise engaged in the distribution, supply, and trade
              of high-quality healthcare products across India. The company operates as a wholesaler, trader, importer,
              and exporter, serving hospitals, clinics, pharmacies, and wellness businesses.
            </p>
            <p className="text-sm sm:text-base text-[#4D5E57] leading-relaxed">
              The company has strong expertise in life-saving medicines, oncology products, pharmaceutical injections,
              tablets, nutraceuticals, and personal care products, sourced from reputed manufacturers worldwide.
            </p>
            <p className="text-sm sm:text-base text-[#4D5E57] leading-relaxed">
              With a focus on quality assurance, regulatory compliance, and efficient supply chain management, HK
              Pharmaceuticals has built a reputation for reliability, timely delivery, and ethical business practices.
            </p>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="relative rounded-[2.2rem] overflow-hidden border border-[#E2D8C4] bg-white shadow-xl">
              <img
                src="/images/about-hk-pharma.jpg"
                alt="HK Pharmaceuticals Corporate Healthcare Headquarters"
                className="w-full aspect-[4/3] object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>

            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="mt-3 sm:mt-0 sm:absolute sm:top-5 sm:-left-4 inline-flex items-center gap-2.5 rounded-2xl border border-[#E2D8C4] bg-white/95 backdrop-blur-xs px-4 py-2.5 shadow-lg"
            >
              <span className="h-8 w-8 rounded-xl bg-[#0F241D] text-[#E5BA68] inline-flex items-center justify-center shrink-0">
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
              className="mt-2 sm:mt-0 sm:ml-0 ml-2 sm:absolute sm:bottom-5 sm:-right-3 inline-flex items-center gap-2.5 rounded-2xl border border-[#E2D8C4] bg-white/95 backdrop-blur-xs px-4 py-2.5 shadow-lg"
            >
              <span className="h-8 w-8 rounded-xl bg-emerald-50 text-[#1E5631] inline-flex items-center justify-center shrink-0">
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
      </section>

      {/* Section 3: OUR PHILOSOPHY — Where Science Meets Nature */}
      <section className="about-reveal container-page py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-[2rem] border border-[#E2D8C4] bg-[#F4EFE6] shadow-xl">
              <img
                src="/images/about-mortar-ayurveda.jpg"
                alt="Ayurvedic herbs in stone mortar and pestle"
                className="w-full aspect-square object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>
          </div>
          <div className="lg:col-span-7 space-y-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#9F5B2A]">OUR PHILOSOPHY</span>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] mt-2">
                Where Science Meets Nature
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[#4D5E57] leading-relaxed">
              We combine the scientific strength of HK Pharmaceuticals with the natural wisdom of Ayurveda to create
              premium wellness solutions. Every product is developed with a commitment to:
            </p>
            <ul className="space-y-2.5 pt-1">
              {[
                'Purity and quality ingredients',
                'Scientifically backed formulations',
                'Safety and compliance standards',
                'Customer trust and satisfaction',
              ].map((item) => (
                <li key={item} className="flex items-center gap-3 text-sm sm:text-base font-medium text-[#0F241D]">
                  <CheckCircle2 className="h-5 w-5 text-[#1E5631] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Section 4: 4 Value Pillars Grid */}
      <section className="about-reveal container-page py-8 sm:py-12">
        <div className="rounded-3xl border border-[#E2D8C4] bg-white p-6 sm:p-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#EFE7D8] gap-6 sm:gap-0">
          {PILLARS.map((pillar, i) => (
            <motion.div
              key={pillar.title}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.25 }}
              className={`flex flex-col items-center text-center space-y-2.5 ${i > 0 ? 'sm:px-6 pt-5 sm:pt-0' : 'sm:pr-6'}`}
            >
              <span className="h-12 w-12 rounded-2xl bg-[#F4EFE6] text-[#0F241D] inline-flex items-center justify-center">
                <pillar.icon className="h-5 w-5 text-[#1E5631]" />
              </span>
              <h3 className="font-display text-lg font-bold text-[#0F241D]">{pillar.title}</h3>
              <p className="text-xs sm:text-sm text-[#4D5E57] leading-relaxed">{pillar.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Section 5: OUR MISSION & OUR VISION */}
      <section className="about-reveal container-page py-8 sm:py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div
            whileHover={{ y: -4 }}
            className="rounded-3xl border border-[#D4E2D9] bg-gradient-to-br from-[#F2F7F4] to-[#E6EFE9] p-7 sm:p-9 space-y-3 shadow-xs"
          >
            <div className="inline-flex items-center gap-2.5">
              <span className="h-10 w-10 rounded-full bg-emerald-500/20 text-[#0F241D] inline-flex items-center justify-center">
                <Target className="h-5 w-5 text-[#1E5631]" />
              </span>
              <h3 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wide text-[#0F241D]">
                Our Mission
              </h3>
            </div>
            <p className="text-sm sm:text-base text-[#374B43] leading-relaxed">
              To provide effective, natural, and affordable health solutions that empower individuals to live healthier
              and more balanced lives.
            </p>
          </motion.div>

          <motion.div
            whileHover={{ y: -4 }}
            className="rounded-3xl border border-[#E6D9BE] bg-gradient-to-br from-[#FAF5EA] to-[#F2E9D5] p-7 sm:p-9 space-y-3 shadow-xs"
          >
            <div className="inline-flex items-center gap-2.5">
              <span className="h-10 w-10 rounded-full bg-amber-500/20 text-[#0F241D] inline-flex items-center justify-center">
                <Eye className="h-5 w-5 text-[#9F5B2A]" />
              </span>
              <h3 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wide text-[#0F241D]">
                Our Vision
              </h3>
            </div>
            <p className="text-sm sm:text-base text-[#4D4537] leading-relaxed">
              To become a leading wellness brand by blending pharmaceutical expertise with holistic nutrition, delivering
              products that truly make a difference.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Section 6: Wellness Beyond Numbers Dark Stats Strip */}
      <section className="about-reveal bg-[#0F1714] text-[#FBF9F5] py-12 sm:py-14 mt-4">
        <div className="container-page grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 items-center">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#E5BA68]">
              <Award className="h-4 w-4" /> Clinical Trust
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              Wellness Beyond
              <br />
              Numbers
            </h2>
          </div>

          <div>
            <div className="font-display text-3xl sm:text-4xl font-bold text-white">
              <CountUp to={10000} suffix="+" />
            </div>
            <div className="text-xs sm:text-sm text-[#BFD4CB] mt-1">Happy Customers</div>
          </div>

          <div>
            <div className="font-display text-3xl sm:text-4xl font-bold text-white">
              <CountUp to={100} suffix="+" />
            </div>
            <div className="text-xs sm:text-sm text-[#BFD4CB] mt-1">Quality Commitment</div>
          </div>

          <div>
            <div className="font-display text-3xl sm:text-4xl font-bold text-white">4.5K</div>
            <div className="text-xs sm:text-sm text-[#BFD4CB] mt-1">Customer Rating</div>
          </div>
        </div>
      </section>
    </div>
  );
};
