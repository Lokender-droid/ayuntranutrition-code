import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, Award, FlaskConical, Leaf, ShieldCheck, Sparkles, Star } from 'lucide-react';
import type { Category, CmsItem, HomepageSection, Product } from '../../types/commerce';
import { SplitText } from '../reactbits/SplitText';
import { MagnetButton } from '../reactbits/MagnetButton';
import { Marquee } from '../reactbits/Marquee';
import { CountUp } from '../reactbits/CountUp';
import { ProductCard } from '../ui/ProductCard';
import { Accordion } from '../ui/Accordion';
import { OptimizedImage } from '../ui/OptimizedImage';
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
          y: 26,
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
    <div ref={containerRef}>
      {sections.map((section) => {
        const c = section.content || {};
        const bg = c.background_color || '#FBF9F5';
        const isDark = bg.toLowerCase().startsWith('#0') || bg.toLowerCase().startsWith('#1');

        switch (section.section_key) {
          case 'hero_banner':
            return (
              <section key={section.id} style={{ backgroundColor: bg }} className="text-[#FBF9F5] overflow-hidden">
                <div className="container-page py-10 sm:py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                  <div className="lg:col-span-7 space-y-5 sm:space-y-6">
                    {c.badge && (
                      <span className="inline-flex items-center gap-2 rounded-full border border-[#C9933B]/45 bg-[#18352B] px-3.5 py-1.5 text-[11px] font-bold tracking-widest uppercase text-[#E5BA68]">
                        <Sparkles className="h-3.5 w-3.5" />
                        {c.badge}
                      </span>
                    )}

                    <SplitText
                      as="h1"
                      immediate
                      text={c.heading || 'Rooted in Rigor. Formulated for Daily Peak.'}
                      className="font-display text-[clamp(2rem,4.4vw,3.85rem)] font-bold leading-[1.08] tracking-tight text-[#FBF9F5]"
                    />

                    <p className="text-sm sm:text-base lg:text-lg text-[#C7D8D0] max-w-2xl leading-relaxed">
                      {c.description}
                    </p>

                    <div className="flex flex-col xs:flex-row flex-wrap gap-3 pt-1">
                      <Link to={c.cta_primary_url || '/shop'}>
                        <MagnetButton className="w-full xs:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#C9933B] px-7 py-3 text-sm font-bold text-[#0F241D] hover:bg-[#E5BA68] shadow-lg">
                          <span>{c.cta_primary_label || 'Shop Formulations'}</span>
                          <ArrowRight className="h-4 w-4" />
                        </MagnetButton>
                      </Link>
                      {c.cta_secondary_label && (
                        <Link
                          to={c.cta_secondary_url || '/about'}
                          className="min-h-[48px] inline-flex items-center justify-center rounded-full border border-[#FBF9F5]/25 px-6 py-3 text-sm font-semibold text-[#FBF9F5] hover:bg-white/10 transition-colors"
                        >
                          {c.cta_secondary_label}
                        </Link>
                      )}
                    </div>

                    <div className="pt-4 grid grid-cols-3 gap-3 sm:gap-6 max-w-lg border-t border-white/10">
                      <div>
                        <div className="font-display text-xl sm:text-2xl font-bold text-[#E5BA68]">100%</div>
                        <div className="text-[11px] sm:text-xs text-[#A8C1B6]">NABL Lab Assayed</div>
                      </div>
                      <div>
                        <div className="font-display text-xl sm:text-2xl font-bold text-[#E5BA68]">4.9★</div>
                        <div className="text-[11px] sm:text-xs text-[#A8C1B6]">28k+ Verified Orders</div>
                      </div>
                      <div>
                        <div className="font-display text-xl sm:text-2xl font-bold text-[#E5BA68]">Zero</div>
                        <div className="text-[11px] sm:text-xs text-[#A8C1B6]">Proprietary Fillers</div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-5">
                    <div className="relative rounded-3xl overflow-hidden border border-[#C9933B]/30 bg-[#143228] shadow-2xl">
                      <OptimizedImage
                        priority
                        src={c.image_url || '/images/hero-clinical.svg'}
                        alt={c.heading || 'Ayuntra Clinical Formulations'}
                        className="w-full h-auto aspect-[5/4] object-cover"
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-white/10 bg-[#0A1914] py-3 text-[#E5BA68]">
                  <Marquee
                    items={[
                      'KSM-66 Standardized Root Extract',
                      'ICP-MS Heavy Metal Cleared',
                      'Free Pan-India Express Shipping ≥ ₹999',
                      'Cash on Delivery Available',
                      'FSSAI • ISO-22000 • GMP Certified',
                    ]}
                  />
                </div>
              </section>
            );

          case 'category_grid':
            return (
              <section key={section.id} style={{ backgroundColor: bg }} className="py-12 sm:py-16 lg:py-20">
                <div className="container-page gsap-reveal">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                    <div>
                      {c.badge && (
                        <span className="text-xs font-bold uppercase tracking-widest text-[#9F5B2A]">{c.badge}</span>
                      )}
                      <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F241D] mt-1">
                        {c.heading}
                      </h2>
                      {c.description && <p className="text-sm sm:text-base text-[#4D5E57] mt-2 max-w-2xl">{c.description}</p>}
                    </div>
                    <Link to="/shop" className="text-sm font-bold text-[#0F241D] hover:text-[#9F5B2A] inline-flex items-center gap-1 shrink-0">
                      All Categories <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/category/${cat.slug}`}
                        className="group rounded-2xl border border-[#E2D8C4] bg-white p-3 hover:border-[#0F241D] hover:shadow-md transition-all flex flex-col"
                      >
                        <div className="aspect-[5/4] rounded-xl overflow-hidden bg-[#EFE7D8]">
                          <OptimizedImage
                            src={cat.image_url || '/images/cat-adaptogens.svg'}
                            alt={cat.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="mt-3">
                          <h3 className="font-display text-sm sm:text-base font-semibold text-[#0F241D] group-hover:text-[#9F5B2A] line-clamp-1">
                            {cat.name}
                          </h3>
                          <p className="text-xs text-[#4D5E57] mt-0.5">{cat.count} products</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </section>
            );

          case 'featured_products':
            return (
              <section key={section.id} style={{ backgroundColor: bg }} className="py-12 sm:py-16 lg:py-20">
                <div className="container-page gsap-reveal">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                    <div>
                      {c.badge && (
                        <span className="text-xs font-bold uppercase tracking-widest text-[#9F5B2A]">{c.badge}</span>
                      )}
                      <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F241D] mt-1">
                        {c.heading}
                      </h2>
                      {c.description && <p className="text-sm sm:text-base text-[#4D5E57] mt-2 max-w-2xl">{c.description}</p>}
                    </div>
                    <Link
                      to={c.cta_primary_url || '/shop'}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#0F241D]/25 px-5 py-2 text-xs sm:text-sm font-bold text-[#0F241D] hover:bg-[#0F241D] hover:text-white transition-colors shrink-0"
                    >
                      <span>{c.cta_primary_label || 'View Full Catalog'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                    {featuredProducts.slice(0, 4).map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        isWishlisted={wishlistIds.includes(product.id)}
                        onToggleWishlist={onToggleWishlist}
                      />
                    ))}
                  </div>
                </div>
              </section>
            );

          case 'promo_banner':
            return (
              <section key={section.id} style={{ backgroundColor: bg }} className="py-10 sm:py-14">
                <div className="container-page gsap-reveal">
                  <div className={`rounded-3xl border border-[#D9CEB8] p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center ${isDark ? 'text-white' : 'bg-white/80 text-[#0F241D]'}`}>
                    <div className="lg:col-span-7 space-y-4">
                      {c.badge && (
                        <span className="inline-block rounded-full bg-[#0F241D] px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-[#E5BA68]">
                          {c.badge}
                        </span>
                      )}
                      <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight">
                        {c.heading}
                      </h2>
                      <p className={`text-sm sm:text-base max-w-xl leading-relaxed ${isDark ? 'text-[#BFD4CB]' : 'text-[#4D5E57]'}`}>
                        {c.description}
                      </p>
                      {c.cta_primary_label && (
                        <Link
                          to={c.cta_primary_url || '/shop'}
                          className="min-h-[46px] inline-flex items-center gap-2 rounded-full bg-[#0F241D] px-6 py-3 text-sm font-bold text-[#FBF9F5] hover:bg-[#18352B]"
                        >
                          <span>{c.cta_primary_label}</span>
                          <ArrowRight className="h-4 w-4 text-[#E5BA68]" />
                        </Link>
                      )}
                    </div>
                    <div className="lg:col-span-5">
                      <OptimizedImage
                        src={c.image_url || '/images/prod-stack.svg'}
                        alt={c.heading || 'Promotional stack'}
                        className="w-full max-w-sm mx-auto rounded-2xl aspect-square object-cover shadow-md"
                      />
                    </div>
                  </div>
                </div>
              </section>
            );

          case 'clinical_story':
            return (
              <section key={section.id} style={{ backgroundColor: bg }} className="py-14 sm:py-20 text-[#FBF9F5]">
                <div className="container-page gsap-reveal">
                  <div className="max-w-3xl space-y-3 mb-10">
                    {c.badge && <span className="text-xs font-bold uppercase tracking-widest text-[#E5BA68]">{c.badge}</span>}
                    <h2 className="font-display text-2xl sm:text-4xl font-bold leading-tight">{c.heading}</h2>
                    <p className="text-sm sm:text-base text-[#BFD4CB] leading-relaxed">{c.description}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                    {[
                      { icon: FlaskConical, stat: 100, suffix: '%', title: 'NABL Batch Tested', desc: 'Every lot verified by ICP-MS for heavy metals below 0.1 ppm.' },
                      { icon: Leaf, stat: 5, suffix: '%+', title: 'Standardized Actives', desc: 'Root-only extracts assayed for active withanolides & fulvic acid.' },
                      { icon: ShieldCheck, stat: 19000, suffix: '+', title: 'Pin Codes Served', desc: 'Same-day dispatch before 2 PM IST with COD & Razorpay.' },
                      { icon: Award, stat: 28000, suffix: '+', title: 'Repeat Rituals', desc: 'Trusted across India by athletes, founders, and clinicians.' },
                    ].map((card, i) => (
                      <div key={i} className="rounded-2xl border border-[#3B6E5C]/40 bg-[#18352B]/70 p-6 space-y-3">
                        <card.icon className="h-6 w-6 text-[#E5BA68]" />
                        <div className="font-display text-3xl font-bold text-white">
                          <CountUp to={card.stat} suffix={card.suffix} />
                        </div>
                        <h3 className="font-semibold text-base text-[#E5BA68]">{card.title}</h3>
                        <p className="text-xs sm:text-sm text-[#BFD4CB] leading-relaxed">{card.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            );

          case 'testimonials':
            return (
              <section key={section.id} style={{ backgroundColor: bg }} className="py-12 sm:py-16 lg:py-20">
                <div className="container-page gsap-reveal">
                  <div className="text-center max-w-2xl mx-auto mb-10">
                    {c.badge && <span className="text-xs font-bold uppercase tracking-widest text-[#9F5B2A]">{c.badge}</span>}
                    <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] mt-1">{c.heading}</h2>
                    {c.description && <p className="text-sm sm:text-base text-[#4D5E57] mt-2">{c.description}</p>}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {testimonials.map((t) => (
                      <article key={t.id} className="rounded-2xl border border-[#E2D8C4] bg-white p-6 flex flex-col justify-between shadow-xs">
                        <div>
                          <div className="flex gap-1 text-[#C9933B] mb-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star key={i} className="h-4 w-4 fill-current" />
                            ))}
                          </div>
                          <p className="text-sm text-[#111D18] leading-relaxed">"{t.body}"</p>
                        </div>
                        <div className="mt-5 pt-4 border-t border-[#EFE7D8]">
                          <div className="font-semibold text-sm text-[#0F241D]">{t.title}</div>
                          <div className="text-xs text-[#4D5E57]">{t.subtitle}</div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </section>
            );

          case 'faq_block':
            return (
              <section key={section.id} style={{ backgroundColor: bg }} className="py-12 sm:py-16 lg:py-20">
                <div className="container-page max-w-4xl gsap-reveal">
                  <div className="text-center mb-8 sm:mb-10">
                    {c.badge && <span className="text-xs font-bold uppercase tracking-widest text-[#9F5B2A]">{c.badge}</span>}
                    <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] mt-1">{c.heading}</h2>
                    {c.description && <p className="text-sm sm:text-base text-[#4D5E57] mt-2">{c.description}</p>}
                  </div>
                  <Accordion
                    items={faqs.map((f) => ({
                      id: f.id,
                      title: f.title,
                      subtitle: f.subtitle,
                      body: f.body || '',
                    }))}
                  />
                </div>
              </section>
            );

          case 'newsletter':
            return (
              <section key={section.id} style={{ backgroundColor: bg }} className="py-12 sm:py-16 text-[#FBF9F5]">
                <div className="container-page max-w-3xl text-center gsap-reveal space-y-4">
                  {c.badge && <span className="text-xs font-bold uppercase tracking-widest text-[#E5BA68]">{c.badge}</span>}
                  <h2 className="font-display text-2xl sm:text-4xl font-bold">{c.heading}</h2>
                  <p className="text-sm sm:text-base text-[#BFD4CB]">{c.description}</p>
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
                      className="min-h-[48px] rounded-full bg-[#C9933B] px-7 text-sm font-bold text-[#0F241D] hover:bg-[#E5BA68] cursor-pointer shrink-0"
                    >
                      {c.cta_primary_label || 'Subscribe Now'}
                    </button>
                  </form>
                </div>
              </section>
            );

          default:
            return (
              <section key={section.id} style={{ backgroundColor: bg }} className="py-12 sm:py-16">
                <div className={`container-page text-center max-w-3xl space-y-4 ${isDark ? 'text-white' : 'text-[#0F241D]'}`}>
                  {c.badge && <span className="text-xs font-bold uppercase tracking-widest text-[#C9933B]">{c.badge}</span>}
                  <h2 className="font-display text-2xl sm:text-4xl font-bold">{c.heading || section.title}</h2>
                  {c.description && <p className="text-sm sm:text-base opacity-85">{c.description}</p>}
                  {c.cta_primary_label && (
                    <Link
                      to={c.cta_primary_url || '/shop'}
                      className="inline-flex items-center gap-2 rounded-full bg-[#C9933B] px-6 py-3 text-sm font-bold text-[#0F241D]"
                    >
                      {c.cta_primary_label}
                    </Link>
                  )}
                </div>
              </section>
            );
        }
      })}
    </div>
  );
};
