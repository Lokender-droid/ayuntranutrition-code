import React from 'react';
import { Link } from 'react-router-dom';
import { useBootstrap } from '../../hooks/useBootstrap';
import type { SocialPlatform } from '../../types/commerce';

const BUILTIN_POLICY_PATHS = new Set([
  'privacy-policy',
  'terms',
  'shipping-policy',
  'refund-policy',
  'cancellation-policy',
]);

function resolvePolicyPath(slug?: string): string {
  const clean = (slug || '').trim();
  if (!clean) return '/shop';
  return BUILTIN_POLICY_PATHS.has(clean) ? `/${clean}` : `/policies/${clean}`;
}

const SocialIcon: React.FC<{ platform: SocialPlatform; className?: string }> = ({ platform, className = 'h-4 w-4' }) => {
  switch (platform) {
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 0 0 8.44-9.9c0-5.53-4.5-10.02-10-10.02z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case 'threads':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" />
          <path d="M15.8 11.8c0-2.5-1.6-4.2-3.9-4.2-2.2 0-3.7 1.6-3.7 4 0 2.3 1.5 3.9 3.8 3.9 1.6 0 2.8-.7 3.4-1.8" />
          <path d="M12.2 13.7a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          <path d="M9.5 9.2c.2-.4.4-.4.7-.4h.6c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .4-.1.6l-.4.5c.6 1 1.4 1.8 2.4 2.4l.5-.4c.2-.1.4-.2.6-.1l1.6.7c.3.1.4.3.4.5v.6c0 .3-.1.6-.4.7-.5.3-1.2.4-1.9.2-1.8-.6-3.7-2.5-4.3-4.3-.2-.7-.1-1.4.2-1.9z" />
        </svg>
      );
    case 'twitter':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
        </svg>
      );
  }
};

export const Footer: React.FC = () => {
  const { data: bootstrap } = useBootstrap();
  const s = bootstrap?.settings;

  const fLogo = (s?.footer_logo_url || s?.logo_url || '').trim();
  const fBrand = s ? (s.brand_name || '').trim() : 'Ayuntra Nutrition';
  const promiseTitle = s?.footer_promise_title ?? 'Your wellness our promise';
  const footerDescription =
    s?.footer_description ??
    'Discover a smarter approach to nutrition with products designed to complement your fitness journey and support your wellness goals.';
  const closingLine = s?.footer_closing_line ?? 'Your Goals. Your Strength. Your Ayuntra.';
  const quickHeading = s?.footer_quick_links_heading ?? 'Quick Links';
  const policiesHeading = s?.footer_policies_heading ?? 'Services';

  const quickLinks = (
    s?.footer_quick_links && s.footer_quick_links.length > 0
      ? s.footer_quick_links
      : [
        { id: 'ql-home', label: 'Home', url: '/', is_active: true },
        { id: 'ql-about', label: 'About', url: '/about', is_active: true },
        { id: 'ql-products', label: 'Products', url: '/shop', is_active: true },
        { id: 'ql-contact', label: 'Contact', url: '/contact', is_active: true },
      ]
  ).filter((item) => item.is_active !== false && item.label.trim().length > 0);

  const policyPages =
    bootstrap?.policy_pages && bootstrap.policy_pages.length > 0
      ? bootstrap.policy_pages
      : [
        { id: 1, item_type: 'page_content' as const, slug: 'privacy-policy', title: 'Privacy Policy' },
        { id: 2, item_type: 'page_content' as const, slug: 'terms', title: 'Terms & Conditions' },
        { id: 3, item_type: 'page_content' as const, slug: 'shipping-policy', title: 'Shipping Policy' },
        { id: 4, item_type: 'page_content' as const, slug: 'refund-policy', title: 'Refund Policy' },
        // { id: 5, item_type: 'page_content' as const, slug: 'cancellation-policy', title: 'Cancellation Policy' },
      ];

  const officeAddress =
    s?.office_address ??
    'Office No. BH-817-818, 8th Floor,\nPuri Business Hub, Sector 81,\nFaridabad, Haryana - 121004, India';
  const supportEmail = s?.support_email || 'ayuntranutrition2025@gmail.com';
  const supportPhone = s?.support_phone || '+91 93110 47121';
  const copyrightText = s?.copyright_text ?? `Copyright © ${new Date().getFullYear()} | Ayuntra Nutrition`;

  const socialLinks = (s?.social_links || []).filter(
    (item) => item.is_active !== false && (item.url || '').trim().length > 0,
  );

  return (
    <footer className="bg-[#0F241D] text-[#FBF9F5] border-t border-[#1F3D32]">
      <div className="container-page py-12 sm:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Column 1: Brand & Promise */}
          <div className="lg:col-span-4 space-y-5">
            <div>
              {fLogo ? (
                <img
                  src={fLogo}
                  alt={fBrand || 'Website Logo'}
                  className="h-12 sm:h-14 w-auto max-w-[200px] object-contain"
                />
              ) : fBrand ? (
                <span className="font-display text-2xl font-bold tracking-tight text-white block">{fBrand}</span>
              ) : null}
            </div>
            <div className="space-y-1.5 text-sm leading-relaxed max-w-sm">
              {promiseTitle && (
                <p className="font-bold italic text-white">{promiseTitle}</p>
              )}
              {footerDescription && (
                <p className="text-[#D6E4DD]">{footerDescription}</p>
              )}
              {closingLine && (
                <p className="text-[#EAF2EE] font-medium pt-0.5">{closingLine}</p>
              )}
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="font-display text-lg font-medium text-white">{quickHeading}</h3>
            <ul className="space-y-2.5 text-sm text-[#D6E4DD]">
              {quickLinks.map((ql) => {
                const isExternal = /^https?:\/\//i.test(ql.url);
                return (
                  <li key={ql.id}>
                    {isExternal ? (
                      <a
                        href={ql.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-white transition-colors"
                      >
                        {ql.label}
                      </a>
                    ) : (
                      <Link to={ql.url || '/'} className="hover:text-white transition-colors">
                        {ql.label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Column 3: Services / Policy Pages */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="font-display text-lg font-medium text-white">{policiesHeading}</h3>
            <ul className="space-y-2.5 text-sm text-[#D6E4DD]">
              {policyPages.map((p) => (
                <li key={p.id}>
                  <Link
                    to={resolvePolicyPath(p.slug)}
                    className="hover:text-white transition-colors leading-snug inline-block"
                  >
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Office Address, Email, Phone */}
          <div className="lg:col-span-3 space-y-5 text-sm">
            {officeAddress && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">Office Address</h3>
                <p className="text-[#D6E4DD] leading-relaxed whitespace-pre-line">{officeAddress}</p>
              </div>
            )}
            {supportEmail && (
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">Email</h3>
                <a
                  href={`mailto:${supportEmail}`}
                  className="text-[#D6E4DD] hover:text-white transition-colors break-all"
                >
                  {supportEmail}
                </a>
              </div>
            )}
            {supportPhone && (
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">Phone</h3>
                <a
                  href={`tel:${supportPhone.replace(/[^+\d]/g, '')}`}
                  className="text-[#D6E4DD] hover:text-white transition-colors inline-block"
                >
                  {supportPhone}
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Copyright & Social Media Icons Bar */}
        <div className="mt-12 pt-6 border-t border-[#285443] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-[#D6E4DD]">
          <p>{copyrightText}</p>
          {socialLinks.length > 0 && (
            <div className="flex items-center gap-4" aria-label="Social Media Links">
              {socialLinks.map((soc) => (
                <a
                  key={soc.id}
                  href={soc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={soc.label || soc.platform}
                  title={soc.label || soc.platform}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#FBF9F5] hover:text-[#E5BA68] hover:bg-[#18352B] transition-colors"
                >
                  <SocialIcon platform={soc.platform} className="h-4 w-4" />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
};
