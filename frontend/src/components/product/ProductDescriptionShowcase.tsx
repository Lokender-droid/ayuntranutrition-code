import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FlaskConical,
  Info,
  PackageCheck,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { organizeDescriptionHtml } from '../../lib/api';

interface KeyValueItem {
  label: string;
  value: string;
}

interface ParsedSection {
  id: string;
  title: string;
  kind: 'benefits' | 'ingredients' | 'usage' | 'specs' | 'included' | 'info' | 'general';
  paragraphs: string[];
  items: KeyValueItem[];
  steps: string[];
  subgroups: Array<{ title: string; paragraphs: string[]; items: KeyValueItem[] }>;
}

interface ParsedDescription {
  isHtml: boolean;
  introParagraphs: string[];
  sections: ParsedSection[];
  notices: KeyValueItem[];
}

function classifyHeading(title: string): ParsedSection['kind'] {
  const t = title.toLowerCase();
  if (t.includes('ingredient')) return 'ingredients';
  if (t.includes('how to use') || t.includes('usage') || t.includes('direction')) return 'usage';
  if (t.includes('spec')) return 'specs';
  if (t.includes('included') || t.includes("what's inside") || t.includes('what’s included')) return 'included';
  if (t.includes('benefit') || t.includes('why choose')) return 'benefits';
  if (t.includes('important') || t.includes('info')) return 'info';
  return 'general';
}

function getSectionIcon(kind: ParsedSection['kind']) {
  switch (kind) {
    case 'ingredients':
      return FlaskConical;
    case 'usage':
      return ClipboardList;
    case 'specs':
      return PackageCheck;
    case 'included':
      return PackageCheck;
    case 'benefits':
      return Sparkles;
    case 'info':
      return Info;
    default:
      return ShieldCheck;
  }
}

function isMainHeading(line: string): boolean {
  if (line.length < 4 || line.length > 68) return false;
  if (/^\d+\.\s/.test(line)) return false;
  if (line.includes(':')) return false;
  if (/[.!,;]$/.test(line)) return false;
  if (/^https?:\/\//i.test(line)) return false;
  const words = line.split(/\s+/);
  if (words.length > 9) return false;
  // Known heading keywords or question headings (e.g. "Why Choose Ayuntra?")
  if (/\?$/.test(line) && words.length <= 8) return true;
  const lower = line.toLowerCase();
  if (
    /^(key benefits|key ingredients|complete key ingredient|how to use|why choose|important information|product specifications|overview|highlights|directions|faq)/.test(
      lower,
    )
  ) {
    return true;
  }
  // Short title-cased heading without sentence punctuation
  const capitalized = words.filter((w) => /^[A-Z&–—-]/.test(w) || ['and', 'or', 'of', 'in', 'to', 'the', 'their', 'your', 'with'].includes(w.toLowerCase()));
  return capitalized.length === words.length && words.length >= 2 && words.length <= 7;
}

function parseKeyValue(line: string): KeyValueItem | null {
  const cleaned = line.replace(/^[-*•✓✔]\s*/, '').trim();
  const colonIdx = cleaned.indexOf(':');
  if (colonIdx <= 1 || colonIdx > 54) return null;
  const label = cleaned.slice(0, colonIdx).trim();
  const value = cleaned.slice(colonIdx + 1).trim();
  if (!label || !value) return null;
  if (label.split(/\s+/).length > 8) return null;
  if (/^https?$/i.test(label)) return null;
  return { label, value };
}

function slugifyId(title: string, idx: number): string {
  return `desc-${idx}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

export function parseProductDescription(raw?: string | null, productName = ''): ParsedDescription {
  if (!raw || !raw.trim()) {
    return { isHtml: false, introParagraphs: [], sections: [], notices: [] };
  }
  const trimmed = raw.trim();
  // Preserve rich HTML descriptions created via the Admin formatting toolbar (bold/italic/links/headings)
  if (/<(h[1-6]|p|ul|ol|div|br|strong|em|a)\b/i.test(trimmed)) {
    return { isHtml: true, introParagraphs: [], sections: [], notices: [] };
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const introParagraphs: string[] = [];
  const sections: ParsedSection[] = [];
  const notices: KeyValueItem[] = [];

  let currentSection: ParsedSection | null = null;
  let currentSubgroup: { title: string; paragraphs: string[]; items: KeyValueItem[] } | null = null;

  const normProduct = productName.toLowerCase().replace(/[^a-z0-9]/g, '');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip duplicate product title line right at the start
    if (i === 0) {
      const normLine = line.toLowerCase().replace(/[^a-z0-9]/g, '');
      const isEchoTitle =
        line.length < 130 &&
        !/[.!?]$/.test(line) &&
        (normProduct.includes(normLine.slice(0, 22)) || normLine.includes(normProduct.slice(0, 22)));
      if (isEchoTitle) continue;
    }

    // Pull Disclaimer & Storage into crisp bottom callout boxes
    const lowerLine = line.toLowerCase();
    if (lowerLine.startsWith('disclaimer:') || lowerLine.startsWith('storage:')) {
      const kv = parseKeyValue(line);
      if (kv) {
        notices.push(kv);
        continue;
      }
    }

    // Markdown-style headings also supported
    if (/^#{2,3}\s+/.test(line)) {
      const heading = line.replace(/^#{2,3}\s+/, '').trim();
      currentSection = {
        id: slugifyId(heading, sections.length),
        title: heading,
        kind: classifyHeading(heading),
        paragraphs: [],
        items: [],
        steps: [],
        subgroups: [],
      };
      currentSubgroup = null;
      sections.push(currentSection);
      continue;
    }

    // Numbered subgroup headings like "1. Ayuntra Weight Loss Effervescent Tablets"
    if (currentSection && /^\d+\.\s+/.test(line) && line.length <= 90 && !/[.!?]$/.test(line)) {
      currentSubgroup = { title: line, paragraphs: [], items: [] };
      currentSection.subgroups.push(currentSubgroup);
      continue;
    }

    // Main section headings
    if (isMainHeading(line)) {
      currentSection = {
        id: slugifyId(line, sections.length),
        title: line,
        kind: classifyHeading(line),
        paragraphs: [],
        items: [],
        steps: [],
        subgroups: [],
      };
      currentSubgroup = null;
      sections.push(currentSection);
      continue;
    }

    // Skip standalone sub-labels like "Key Ingredients:"
    if (currentSection && line.endsWith(':') && line.length <= 42) {
      if (currentSection.kind === 'usage') {
        currentSection.steps.push(line.replace(/:$/, ''));
      }
      continue;
    }

    if (!currentSection) {
      introParagraphs.push(line);
      continue;
    }

    // Check Key: Value or Label: Description pair
    const kv = parseKeyValue(line);
    if (kv) {
      if (currentSubgroup) {
        currentSubgroup.items.push(kv);
      } else {
        currentSection.items.push(kv);
      }
      continue;
    }

    // Usage section lines become crisp step cards
    if (currentSection.kind === 'usage') {
      const cleanedStep = line.replace(/^[-*•✓✔]\s*/, '').trim();
      if (cleanedStep) {
        // Keep long advisory paragraph separate from short steps
        if (cleanedStep.length > 135 && currentSection.steps.length >= 2) {
          currentSection.paragraphs.push(cleanedStep);
        } else {
          currentSection.steps.push(cleanedStep);
        }
      }
      continue;
    }

    // Regular bullet line without colon
    if (/^[-*•✓✔]\s+/.test(line)) {
      const text = line.replace(/^[-*•✓✔]\s+/, '').trim();
      if (currentSubgroup) currentSubgroup.items.push({ label: '', value: text });
      else currentSection.items.push({ label: '', value: text });
      continue;
    }

    // Regular paragraph inside subgroup or section
    if (currentSubgroup) {
      currentSubgroup.paragraphs.push(line);
    } else {
      currentSection.paragraphs.push(line);
    }
  }

  return { isHtml: false, introParagraphs, sections, notices };
}

interface ProductDescriptionShowcaseProps {
  description: string;
  productName: string;
}

export const ProductDescriptionShowcase: React.FC<ProductDescriptionShowcaseProps> = ({
  description,
  productName,
}) => {
  const parsed = useMemo(() => parseProductDescription(description, productName), [description, productName]);
  const [openMobileId, setOpenMobileId] = useState<string | null>(null);
  const [activeJumpId, setActiveJumpId] = useState<string | null>(null);

  const effectiveOpenId = openMobileId === null ? parsed.sections[0]?.id ?? null : openMobileId;

  const renderItemsGrid = (items: KeyValueItem[], kind: ParsedSection['kind']) => {
    if (items.length === 0) return null;

    // Compact Spec / Included Key-Value Grid
    const allShort = items.every((it) => it.value.length <= 60 && it.label.length > 0);
    if (kind === 'specs' || (kind === 'included' && allShort)) {
      return (
        <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {items.map((it, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[#E6DEC8] bg-[#FBF9F5] px-4 py-3 flex flex-col gap-0.5"
            >
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-[#9F5B2A]">
                {it.label}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-[#0F241D] leading-snug break-words">
                {it.value}
              </span>
            </div>
          ))}
        </div>
      );
    }

    // Luxury Benefit / Ingredient Cards Grid
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-3.5">
        {items.map((it, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-[#E6DEC8] bg-[#FBF9F5]/80 hover:bg-white hover:border-[#C9933B]/60 p-4 flex items-start gap-3 transition-colors duration-200"
          >
            <span className="mt-0.5 h-6 w-6 rounded-lg bg-[#0F241D] text-[#E5BA68] inline-flex items-center justify-center shrink-0">
              {kind === 'ingredients' ? (
                <FlaskConical className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              {it.label && (
                <h4 className="font-display text-sm sm:text-[15px] font-bold text-[#0F241D] leading-snug break-words">
                  {it.label}
                </h4>
              )}
              <p className="text-xs sm:text-sm text-[#4D5E57] leading-relaxed break-words">
                {it.value}
              </p>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderSectionBody = (sec: ParsedSection) => (
    <div className="space-y-4">
      {sec.paragraphs.map((p, idx) => (
        <p key={idx} className="text-xs sm:text-sm lg:text-[15px] text-[#4D5E57] leading-relaxed break-words">
          {p}
        </p>
      ))}

      {/* Usage Step Cards */}
      {sec.kind === 'usage' && sec.steps.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sec.steps.map((step, idx) => {
            const isSubLabel = step.length <= 48 && !/[.!?]$/.test(step) && sec.steps.length > 2;
            if (isSubLabel) {
              return (
                <div
                  key={idx}
                  className="sm:col-span-2 lg:col-span-3 pt-1 font-display text-sm font-bold text-[#9F5B2A]"
                >
                  {step}
                </div>
              );
            }
            return (
              <div
                key={idx}
                className="rounded-2xl border border-[#E6DEC8] bg-[#FBF9F5] p-4 flex items-start gap-3"
              >
                <span className="h-7 w-7 rounded-full bg-[#0F241D] text-[#E5BA68] font-mono text-xs font-bold inline-flex items-center justify-center shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <p className="text-xs sm:text-sm text-[#111D18] leading-relaxed break-words">{step}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Flat section items */}
      {renderItemsGrid(sec.items, sec.kind)}

      {/* Numbered Subgroups (e.g., Combo Kit Breakdown) */}
      {sec.subgroups.length > 0 && (
        <div className="space-y-4 pt-1">
          {sec.subgroups.map((sg, sIdx) => (
            <div
              key={sIdx}
              className="rounded-2xl border border-[#E2D8C4] bg-white p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center gap-2.5">
                <span className="h-6 w-6 rounded-md bg-[#C9933B]/20 text-[#9F5B2A] inline-flex items-center justify-center text-xs font-bold shrink-0">
                  {sIdx + 1}
                </span>
                <h4 className="font-display text-sm sm:text-base font-bold text-[#0F241D] leading-snug break-words">
                  {sg.title.replace(/^\d+\.\s*/, '')}
                </h4>
              </div>
              {sg.paragraphs.map((p, pIdx) => (
                <p key={pIdx} className="text-xs sm:text-sm text-[#4D5E57] leading-relaxed break-words">
                  {p}
                </p>
              ))}
              {renderItemsGrid(sg.items, sec.kind)}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // Rich HTML fallback (bold / italic / links / headings saved via Admin editor)
  if (parsed.isHtml) {
    return (
      <section className="pdp-desc-section mt-12 sm:mt-16 rounded-3xl border border-[#E2D8C4] bg-white p-5 sm:p-8 lg:p-10 space-y-5 shadow-xs overflow-hidden">
        <div className="space-y-1.5 border-b border-[#EFE7D8] pb-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#9F5B2A]">
            <Sparkles className="h-3.5 w-3.5" /> Full Product Description
          </span>
          <h2 className="font-display text-xl sm:text-3xl font-bold text-[#0F241D] leading-snug break-words">
            About {productName}
          </h2>
        </div>
        <div
          className="prose prose-sm sm:prose-base max-w-none text-[#4D5E57] leading-relaxed space-y-3 break-words [&_h2]:font-display [&_h2]:text-xl sm:[&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-[#0F241D] [&_h2]:pt-3 [&_h2]:border-l-3 [&_h2]:border-[#C9933B] [&_h2]:pl-3 [&_h3]:font-display [&_h3]:text-base sm:[&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-[#0F241D] [&_h3]:pt-2 [&_strong]:font-bold [&_strong]:text-[#0F241D] [&_em]:italic [&_a]:text-[#9F5B2A] [&_a]:font-semibold [&_a]:underline [&_a]:break-all sm:[&_a]:break-words [&_a]:hover:text-[#0F241D] [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_img]:rounded-2xl [&_img]:max-w-full [&_img]:h-auto"
          dangerouslySetInnerHTML={{ __html: organizeDescriptionHtml(description) }}
        />
      </section>
    );
  }

  return (
    <section className="pdp-desc-section mt-12 sm:mt-16 rounded-[1.75rem] sm:rounded-3xl border border-[#E2D8C4] bg-gradient-to-br from-white via-[#FBF9F5] to-[#F4ECE0]/55 p-4 sm:p-8 lg:p-10 space-y-6 sm:space-y-8 shadow-xs overflow-hidden">
      {/* Section Header */}
      <div className="space-y-3 border-b border-[#E6DEC8] pb-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFE7D8] px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-[#9F5B2A]">
          <Sparkles className="h-3.5 w-3.5" /> Full Product Guide
        </span>
        <h2 className="font-display text-xl sm:text-3xl font-bold text-[#0F241D] leading-snug break-words">
          About {productName}
        </h2>

        {parsed.introParagraphs.length > 0 && (
          <div className="space-y-2.5 max-w-4xl pt-1">
            {parsed.introParagraphs.map((para, idx) => (
              <p
                key={idx}
                className="text-xs sm:text-sm lg:text-base text-[#4D5E57] leading-relaxed break-words"
              >
                {para}
              </p>
            ))}
          </div>
        )}

        {/* Quick Section Jump Pills (horizontal scroll-snap on mobile) */}
        {parsed.sections.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto sm:flex-wrap pt-2 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {parsed.sections.map((sec) => {
              const isAct = activeJumpId === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setActiveJumpId(sec.id);
                    setOpenMobileId(sec.id);
                    const target = document.getElementById(sec.id);
                    if (target) {
                      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }}
                  className={`shrink-0 min-h-[34px] rounded-full border px-3.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isAct
                      ? 'border-[#0F241D] bg-[#0F241D] text-white'
                      : 'border-[#D4CBB8] bg-white text-[#0F241D] hover:border-[#C9933B] hover:bg-[#EFE7D8]/60'
                  }`}
                >
                  {sec.title}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Responsive Structured Sections */}
      {parsed.sections.length > 0 && (
        <div className="space-y-3 sm:space-y-6">
          {parsed.sections.map((sec) => {
            const Icon = getSectionIcon(sec.kind);
            const isMobileOpen = effectiveOpenId === sec.id;

            return (
              <div
                key={sec.id}
                id={sec.id}
                className="scroll-mt-24 rounded-2xl border border-[#E6DEC8] bg-white shadow-[0_6px_24px_-16px_rgba(15,36,29,0.16)] overflow-hidden"
              >
                {/* Mobile Accordion Trigger (< md) */}
                <button
                  type="button"
                  aria-expanded={isMobileOpen}
                  onClick={() => setOpenMobileId(isMobileOpen ? '' : sec.id)}
                  className="md:hidden w-full flex items-center justify-between gap-3 p-4 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-8 w-8 rounded-xl bg-[#0F241D] text-[#E5BA68] inline-flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#0F241D] leading-snug break-words">
                      {sec.title}
                    </h3>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 text-[#0F241D] shrink-0 transition-transform duration-200 ${
                      isMobileOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* Mobile Animated Body (< md) */}
                <div className="md:hidden">
                  <AnimatePresence initial={false}>
                    {isMobileOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 pt-1 border-t border-[#EFE7D8]">
                          {renderSectionBody(sec)}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Tablet & Desktop Open Editorial Card (>= md) */}
                <div className="hidden md:block p-6 lg:p-7 space-y-5">
                  <div className="flex items-center gap-3 border-b border-[#EFE7D8] pb-3.5">
                    <span className="h-9 w-9 rounded-xl bg-[#0F241D] text-[#E5BA68] inline-flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="font-display text-xl lg:text-2xl font-bold text-[#0F241D] leading-snug">
                      {sec.title}
                    </h3>
                  </div>
                  {renderSectionBody(sec)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Safety Disclaimer & Storage Callouts */}
      {parsed.notices.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 pt-2">
          {parsed.notices.map((notice, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-amber-200/90 bg-amber-50/75 p-4 flex items-start gap-3"
            >
              <AlertCircle className="h-4 w-4 text-amber-800 mt-0.5 shrink-0" />
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                  {notice.label}
                </div>
                <p className="text-xs text-amber-950/85 leading-relaxed break-words">
                  {notice.value}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
