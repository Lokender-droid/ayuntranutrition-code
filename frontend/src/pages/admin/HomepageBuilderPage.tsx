import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  Film,
  GripVertical,
  Image as ImageIcon,
  Plus,
  Rocket,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/ui/Modal';
import { MediaDisplay } from '../../components/ui/MediaDisplay';
import type {
  BrandStorySlide,
  ClinicalMetricItem,
  HeroStatItem,
  HomepageSection,
  Product,
  SectionAddonBlock,
} from '../../types/commerce';

const SECTION_TEMPLATES = [
  { key: 'hero_banner', label: 'Hero Banner' },
  { key: 'featured_products', label: 'Featured Products' },
  { key: 'promo_banner', label: 'Promotional Banner' },
  { key: 'clinical_story', label: 'Clinical Story Metrics' },
  { key: 'testimonials', label: 'Testimonials' },
  { key: 'faq_block', label: 'FAQ Accordion' },
  { key: 'newsletter', label: 'Newsletter Block' },
  { key: 'custom_media', label: 'Custom Image/Video Section' },
];

const LUXURY_SWATCHES = ['#0F241D', '#11251E', '#22775C', '#FBF9F5', '#EFE7D8', '#FFFFFF'];

export const HomepageBuilderPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewWidth, setPreviewWidth] = useState<'375px' | '768px' | '100%'>('100%');

  const { data: sections = [] } = useQuery({
    queryKey: ['admin-homepage-sections'],
    queryFn: async () => (await apiRequest<HomepageSection[]>('/admin/homepage-sections')).data,
  });

  const activeSection = sections.find((s) => s.id === selectedId) || sections[0] || null;

  const refreshAll = async () => {
    await qc.invalidateQueries({ queryKey: ['admin-homepage-sections'] });
    await qc.invalidateQueries({ queryKey: ['bootstrap'] });
  };

  const addSection = async (key: string, label: string) => {
    await apiRequest('/admin/homepage-sections', {
      method: 'POST',
      body: JSON.stringify({
        section_key: key,
        title: label,
        content: {
          badge: 'NEW SECTION',
          heading: `${label} Headline`,
          description: 'Customize heading, description, image or video media, and CTA.',
          cta_primary_label: 'Explore Now',
          cta_primary_url: '/shop',
          media_type: 'image',
          image_url: '/images/prod-stack.svg',
          background_color: '#FBF9F5',
          layout_variant: 'standard',
          addons: [],
        },
      }),
    });
    await refreshAll();
    pushToast(`Added ${label} (Draft)`);
  };

  const duplicateSection = async (sec: HomepageSection) => {
    await apiRequest('/admin/homepage-sections', {
      method: 'POST',
      body: JSON.stringify({
        section_key: sec.section_key,
        title: `${sec.title} (Copy)`,
        content: sec.content,
        responsive: sec.responsive,
      }),
    });
    await refreshAll();
    pushToast('Section duplicated');
  };

  const updateSection = async (id: number, patch: Partial<HomepageSection>, publishImmediately = false) => {
    await apiRequest(`/admin/homepage-sections/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (publishImmediately) {
      await apiRequest('/admin/homepage-sections/publish', { method: 'POST' });
    }
    await refreshAll();
    pushToast(publishImmediately ? 'Saved & Published Live to Homepage!' : 'Saved section draft');
  };

  const deleteSection = async (id: number) => {
    if (!window.confirm('Remove this section from Homepage Builder?')) return;
    await apiRequest(`/admin/homepage-sections/${id}`, { method: 'DELETE' });
    await refreshAll();
    pushToast('Section removed');
  };

  const reorder = async (orderedIds: number[]) => {
    await apiRequest('/admin/homepage-sections/reorder', {
      method: 'POST',
      body: JSON.stringify({ ordered_ids: orderedIds }),
    });
    await refreshAll();
  };

  const moveBy = async (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    await reorder(copy.map((s) => s.id));
  };

  const handleDrop = async (dropIdx: number) => {
    if (dragIndex === null || dragIndex === dropIdx) return;
    const copy = [...sections];
    const [dragged] = copy.splice(dragIndex, 1);
    copy.splice(dropIdx, 0, dragged);
    setDragIndex(null);
    await reorder(copy.map((s) => s.id));
    pushToast('Section order updated');
  };

  const publishLive = async () => {
    await apiRequest('/admin/homepage-sections/publish', { method: 'POST' });
    await refreshAll();
    pushToast('Published live to Homepage!');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Visual Homepage Builder</h1>
          <p className="text-xs sm:text-sm text-[#4D5E57]">
            Customize every section’s images, videos, headings, hero stats, clinical cards, and add-on blocks from the backend.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full border border-[#0F241D]/25 bg-white px-4 text-xs sm:text-sm font-semibold text-[#0F241D] cursor-pointer"
          >
            <Eye className="h-4 w-4" /> Preview
          </button>
          <button
            type="button"
            onClick={publishLive}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-5 text-xs sm:text-sm font-bold text-[#E5BA68] hover:bg-[#18352B] cursor-pointer"
          >
            <Rocket className="h-4 w-4" /> Publish Changes
          </button>
        </div>
      </div>

      {/* Add Section Bar */}
      <div className="rounded-2xl border border-[#E2D8C4] bg-white p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A] mb-2">Add Section Block</div>
        <div className="flex flex-wrap gap-2">
          {SECTION_TEMPLATES.map((tpl) => (
            <button
              key={tpl.key}
              type="button"
              onClick={() => addSection(tpl.key, tpl.label)}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3.5 text-xs font-semibold text-[#0F241D] hover:bg-[#E2D8C4] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> {tpl.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Section Stack */}
        <div className="lg:col-span-5 space-y-2.5">
          {sections.map((sec, idx) => (
            <div
              key={sec.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(idx)}
              onClick={() => setSelectedId(sec.id)}
              className={`rounded-2xl border p-3.5 cursor-pointer transition-all flex items-center justify-between gap-2 ${
                activeSection?.id === sec.id
                  ? 'border-[#0F241D] bg-white ring-2 ring-[#0F241D]/20'
                  : 'border-[#E2D8C4] bg-white hover:border-[#0F241D]/50'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <GripVertical className="h-4 w-4 text-[#4D5E57] shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-[#0F241D] truncate">{sec.title}</span>
                    {sec.status === 'draft' && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 shrink-0">
                        Draft
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#4D5E57]">
                    {sec.section_key} • {sec.content.media_type === 'video' ? 'Video' : sec.content.media_type === 'none' ? 'No Media' : 'Image'} • {sec.is_enabled ? 'Enabled' : 'Hidden'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button type="button" onClick={() => moveBy(idx, -1)} aria-label="Move up" className="p-1.5 rounded hover:bg-[#EFE7D8]">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => moveBy(idx, 1)} aria-label="Move down" className="p-1.5 rounded hover:bg-[#EFE7D8]">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => duplicateSection(sec)} aria-label="Duplicate" className="p-1.5 rounded hover:bg-[#EFE7D8]">
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => deleteSection(sec.id)} aria-label="Delete" className="p-1.5 rounded hover:bg-red-50 text-red-700">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Section Inspector */}
        <div className="lg:col-span-7">
          {activeSection && (
            <SectionInspector
              key={activeSection.id}
              section={activeSection}
              onSave={(patch, pub) => updateSection(activeSection.id, patch, pub)}
            />
          )}
        </div>
      </div>

      {/* Preview Modal */}
      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Homepage Layout Preview" maxWidth="max-w-5xl">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {([['375px', 'Mobile 375'], ['768px', 'Tablet 768'], ['100%', 'Desktop']] as const).map(([w, lbl]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setPreviewWidth(w)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                  previewWidth === w ? 'bg-[#0F241D] text-white' : 'bg-[#EFE7D8] text-[#111D18]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="mx-auto border border-[#D4CBB8] rounded-2xl overflow-hidden bg-white" style={{ width: previewWidth }}>
            {sections.filter((s) => s.is_enabled).map((s) => {
              const bg = s.content.background_color || '#FBF9F5';
              const isDark = bg.toLowerCase().startsWith('#0') || bg.toLowerCase().startsWith('#1') || bg.toLowerCase().startsWith('#2');
              return (
                <div
                  key={s.id}
                  style={{ backgroundColor: bg }}
                  className={`p-6 border-b border-black/10 ${isDark ? 'text-white' : 'text-[#0F241D]'}`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-widest opacity-70">{s.section_key}</div>
                  <div className="font-display text-lg font-bold mt-1">{s.content.heading || s.title}</div>
                  <div className="text-xs opacity-80 mt-1">{s.content.description}</div>
                  {(s.content.video_url || s.content.image_url) && s.content.media_type !== 'none' && (
                    <div className="mt-3 max-w-xs">
                      <MediaDisplay
                        mediaType={s.content.media_type}
                        imageUrl={s.content.image_url}
                        videoUrl={s.content.video_url}
                        alt={s.title}
                        className="w-full rounded-xl aspect-video object-cover"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </Modal>
    </div>
  );
};

const SectionInspector: React.FC<{
  section: HomepageSection;
  onSave: (patch: Partial<HomepageSection>, publishImmediately?: boolean) => Promise<void>;
}> = ({ section, onSave }) => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [title, setTitle] = useState(section.title);
  const [isEnabled, setIsEnabled] = useState(section.is_enabled);
  const [content, setContent] = useState(section.content);
  const [responsive, setResponsive] = useState(section.responsive);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [openAddonLibraryIdx, setOpenAddonLibraryIdx] = useState<number | null>(null);

  const { data: mediaAssets = [] } = useQuery({
    queryKey: ['admin-media'],
    queryFn: async () =>
      (await apiRequest<Array<{ id: number; file_name: string; url: string; mime_type: string }>>('/admin/media')).data,
  });

  const { data: storeProducts = [] } = useQuery({
    queryKey: ['products', 'builder-library'],
    queryFn: async () => (await apiRequest<Product[]>('/products?per_page=12')).data,
  });

  const mediaType = content.media_type || (content.video_url ? 'video' : 'image');

  const uploadMediaFile = async (
    file: File,
    onDone: (result: { url: string; isVideo: boolean }) => void,
  ) => {
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = String(reader.result || '').split(',')[1] || '';
        const { data } = await apiRequest<{ id: number; url: string; mime_type: string }>('/admin/media/upload', {
          method: 'POST',
          body: JSON.stringify({ file_name: file.name, mime_type: file.type, base64_data: base64 }),
        });
        const isVid = file.type.startsWith('video/');
        onDone({ url: data.url, isVideo: isVid });
        await qc.invalidateQueries({ queryKey: ['admin-media'] });
        pushToast(isVid ? 'Video uploaded & linked' : 'Image uploaded & linked');
      } catch (err: unknown) {
        pushToast(err instanceof Error ? err.message : 'Upload failed', 'error');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleMainUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadMediaFile(file, ({ url, isVideo }) => {
      setContent((prev) => ({
        ...prev,
        media_type: isVideo ? 'video' : 'image',
        video_url: isVideo ? url : prev.video_url,
        image_url: !isVideo ? url : prev.image_url,
      }));
    });
    e.target.value = '';
  };

  const addAddonCard = () => {
    const newAddon: SectionAddonBlock = {
      id: `sec_addon_${Date.now()}`,
      title: 'Highlight Card',
      description: 'Describe this highlight or feature.',
      badge: 'CLINICAL FACT',
      media_type: 'image',
      media_url: '',
      cta_label: 'Explore',
      cta_url: '/shop',
    };
    setContent((prev) => ({ ...prev, addons: [...(prev.addons || []), newAddon] }));
  };

  const updateAddon = (idx: number, patch: Partial<SectionAddonBlock>) => {
    const next = [...(content.addons || [])];
    next[idx] = { ...next[idx], ...patch };
    setContent({ ...content, addons: next });
  };

  const removeAddon = (idx: number) => {
    setContent({ ...content, addons: (content.addons || []).filter((_, i) => i !== idx) });
  };

  const heroStats: HeroStatItem[] = content.hero_stats ?? [
    { value: '100%', label: 'NABL Lab Assayed' },
    { value: '4.9★', label: 'Verified Customer Trust' },
    { value: 'Zero', label: 'Proprietary Fillers' },
  ];

  const updateHeroStat = (idx: number, patch: Partial<HeroStatItem>) => {
    const next = heroStats.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setContent({ ...content, hero_stats: next });
  };

  const marqueeItems: string[] = content.marquee_items ?? [
    'KSM-66 Standardized Root Extract',
    'ICP-MS Heavy Metal Cleared',
    'Free Pan-India Express Shipping ≥ ₹999',
    'Cash on Delivery Available',
    'FSSAI • ISO-22000 • GMP Certified',
  ];

  const metrics: ClinicalMetricItem[] = content.metrics ?? [
    { icon: 'FlaskConical', stat: '100', suffix: '%', title: 'NABL Batch Tested', description: 'Every lot verified by ICP-MS for heavy metals below 0.1 ppm.' },
    { icon: 'Leaf', stat: '5', suffix: '%+', title: 'Standardized Actives', description: 'Root-only extracts assayed for active withanolides & polyphenols.' },
    { icon: 'ShieldCheck', stat: '19000', suffix: '+', title: 'Pin Codes Served', description: 'Same-day dispatch before 2 PM IST with COD & Razorpay.' },
    { icon: 'Award', stat: '28000', suffix: '+', title: 'Repeat Rituals', description: 'Trusted across India by athletes, founders, and clinicians.' },
  ];

  const updateMetric = (idx: number, patch: Partial<ClinicalMetricItem>) => {
    const next = metrics.map((m, i) => (i === idx ? { ...m, ...patch } : m));
    setContent({ ...content, metrics: next });
  };

  const DEFAULT_STORY_SLIDES: BrandStorySlide[] = [
    {
      id: 'botanical-origin',
      kicker: 'Single-Origin Botanicals',
      title: 'Root-Only Purity, Harvested at Peak Potency',
      caption: 'We strictly reject leaf-and-stem dilution. Every active begins with authenticated Ayurvedic roots and botanical extracts.',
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
      caption: 'Classical Ayurvedic synergy formulated with clinical ratios of Green Tea, ACV, Vitamin D3, B6 & chelated Magnesium.',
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
      caption: 'Manufactured in ISO-22000, GMP & FSSAI certified facilities backed by HK Pharmaceuticals’ healthcare distribution legacy.',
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
      caption: 'No fillers, no proprietary blends, no hype — just clean daily formulations crafted to fit effortlessly into Indian lifestyles.',
      stat: '28K+',
      stat_label: 'Daily Rituals',
      image_url: storeProducts[0]?.images?.[0] || '/images/prod-stack.svg',
      image_alt: storeProducts[0]?.name || 'Ayuntra Wellness Kit',
      cta_url: storeProducts[0] ? `/product/${storeProducts[0].slug}` : '/shop',
      image_fit: 'contain',
    },
  ];

  const storySlides: BrandStorySlide[] =
    content.story_slides && content.story_slides.length > 0 ? content.story_slides : DEFAULT_STORY_SLIDES;

  const updateStorySlide = (idx: number, patch: Partial<BrandStorySlide>) => {
    const next = storySlides.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setContent({ ...content, story_slides: next });
  };

  const addStorySlide = () => {
    const newSlide: BrandStorySlide = {
      id: `slide-${Date.now()}`,
      kicker: 'Purity Promise',
      title: 'New Story Slide Headline',
      caption: 'Write a short, impactful description for this image card.',
      stat: '100%',
      stat_label: 'Verified Quality',
      image_url: '/images/about-ayuntra-herbs.jpg',
      image_alt: 'Ayuntra Nutrition Story',
      cta_url: '/shop',
      image_fit: 'cover',
    };
    setContent({ ...content, story_slides: [...storySlides, newSlide] });
  };

  const moveStorySlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= storySlides.length) return;
    const next = [...storySlides];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setContent({ ...content, story_slides: next });
  };

  const handleSave = async (publishImmediately: boolean) => {
    setSaving(true);
    try {
      await onSave({ title, is_enabled: isEnabled, content, responsive }, publishImmediately);
    } finally {
      setSaving(false);
    }
  };

  const productImages = storeProducts.flatMap((p) =>
    (p.images || []).slice(0, 3).map((url, idx) => ({ key: `${p.id}-${idx}`, label: p.name, url })),
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSave(false);
      }}
      className="rounded-2xl border border-[#E2D8C4] bg-white p-5 sm:p-6 space-y-5"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFE7D8]">
        <h2 className="font-display text-xl font-bold text-[#0F241D]">Configure: {section.title}</h2>
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} className="h-4 w-4 accent-[#0F241D]" />
          Enabled on Homepage
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold mb-1">Block Label</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Eyebrow Badge</label>
          <input value={content.badge || ''} onChange={(e) => setContent({ ...content, badge: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold mb-1">Background Color</label>
          <div className="flex flex-wrap items-center gap-2">
            <input type="color" value={content.background_color || '#FBF9F5'} onChange={(e) => setContent({ ...content, background_color: e.target.value })} className="h-10 w-12 rounded cursor-pointer" />
            <input value={content.background_color || '#FBF9F5'} onChange={(e) => setContent({ ...content, background_color: e.target.value })} className="w-32 min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm font-mono" />
            <div className="flex flex-wrap gap-1.5">
              {LUXURY_SWATCHES.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  onClick={() => setContent({ ...content, background_color: sw })}
                  title={`Use ${sw}`}
                  style={{ backgroundColor: sw }}
                  className={`h-7 w-7 rounded-full border cursor-pointer ${
                    (content.background_color || '').toUpperCase() === sw ? 'ring-2 ring-[#C9933B] border-[#0F241D]' : 'border-[#D4CBB8]'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold mb-1">Heading</label>
          <input value={content.heading || ''} onChange={(e) => setContent({ ...content, heading: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold mb-1">Description</label>
          <textarea rows={3} value={content.description || ''} onChange={(e) => setContent({ ...content, description: e.target.value })} className="w-full rounded-xl border border-[#D4CBB8] p-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Primary Button Label</label>
          <input value={content.cta_primary_label || ''} onChange={(e) => setContent({ ...content, cta_primary_label: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Primary Button URL</label>
          <input value={content.cta_primary_url || ''} onChange={(e) => setContent({ ...content, cta_primary_url: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Secondary Button Label (Optional)</label>
          <input value={content.cta_secondary_label || ''} onChange={(e) => setContent({ ...content, cta_secondary_label: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Secondary Button URL</label>
          <input value={content.cta_secondary_url || ''} onChange={(e) => setContent({ ...content, cta_secondary_url: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
      </div>

      {/* Media Manager: Image OR Video */}
      <div className="rounded-xl bg-[#FBF9F5] border border-[#E2D8C4] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">
            Section Media (Upload Image or Video)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([
              ['image', 'Image', ImageIcon],
              ['video', 'Video', Film],
              ['none', 'None', Trash2],
            ] as const).map(([val, lbl, Icon]) => (
              <button
                key={val}
                type="button"
                onClick={() => setContent({ ...content, media_type: val })}
                className={`min-h-[32px] inline-flex items-center gap-1 rounded-full px-3 text-xs font-bold cursor-pointer ${
                  mediaType === val ? 'bg-[#0F241D] text-white' : 'bg-white border border-[#D4CBB8] text-[#111D18]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {lbl}
              </button>
            ))}
          </div>
        </div>

        {mediaType !== 'none' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <label className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-4 text-xs font-bold text-white cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploading ? 'Uploading...' : 'Upload Image / Video'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml,video/mp4,video/webm,video/ogg"
                  onChange={handleMainUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowLibrary((v) => !v)}
                className="min-h-[36px] rounded-full border border-[#D4CBB8] bg-white px-3.5 text-xs font-semibold text-[#0F241D] cursor-pointer"
              >
                {showLibrary ? 'Hide Media Picker' : 'Pick from Media & Product Photos'}
              </button>
            </div>

            {showLibrary && (
              <div className="space-y-2 rounded-xl border border-[#E2D8C4] bg-white p-3 max-h-52 overflow-y-auto">
                <div className="text-[10px] font-bold uppercase text-[#9F5B2A]">Uploaded Media Assets</div>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {mediaAssets.map((a) => {
                    const isVid = a.mime_type?.startsWith('video/');
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          setContent({
                            ...content,
                            media_type: isVid ? 'video' : 'image',
                            video_url: isVid ? a.url : content.video_url,
                            image_url: !isVid ? a.url : content.image_url,
                          })
                        }
                        className="rounded-lg border border-[#E2D8C4] p-1 hover:border-[#0F241D] cursor-pointer text-[10px] truncate"
                        title={a.file_name}
                      >
                        {isVid ? (
                          <div className="aspect-square bg-[#0F241D] text-[#E5BA68] rounded flex flex-col items-center justify-center">
                            <Film className="h-4 w-4" />
                            <span>VIDEO</span>
                          </div>
                        ) : (
                          <img src={a.url} alt={a.file_name} className="aspect-square w-full object-cover rounded" />
                        )}
                      </button>
                    );
                  })}
                  {mediaAssets.length === 0 && <p className="col-span-full text-xs text-[#4D5E57]">No uploaded media yet.</p>}
                </div>

                {productImages.length > 0 && (
                  <>
                    <div className="text-[10px] font-bold uppercase text-[#9F5B2A] pt-2">Your Product Photos</div>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {productImages.map((pi) => (
                        <button
                          key={pi.key}
                          type="button"
                          onClick={() => setContent({ ...content, media_type: 'image', image_url: pi.url })}
                          className="rounded-lg border border-[#E2D8C4] p-1 hover:border-[#0F241D] cursor-pointer"
                          title={pi.label}
                        >
                          <img src={pi.url} alt={pi.label} className="aspect-square w-full object-cover rounded" />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {(content.video_url || content.image_url) && (
              <div className="rounded-xl border border-[#E2D8C4] bg-white p-2 flex items-center gap-3">
                <div className="w-24 shrink-0">
                  <MediaDisplay
                    mediaType={mediaType}
                    imageUrl={content.image_url}
                    videoUrl={content.video_url}
                    alt={title}
                    className="w-24 h-16 rounded-lg object-cover bg-[#EFE7D8]"
                  />
                </div>
                <div className="min-w-0 flex-1 text-xs">
                  <div className="font-bold text-[#0F241D]">Current Section Media</div>
                  <div className="truncate text-[#4D5E57] font-mono">
                    {mediaType === 'video' ? content.video_url : content.image_url}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Media Placement</label>
                <select
                  value={content.media_position || 'right'}
                  onChange={(e) => setContent({ ...content, media_position: e.target.value as 'left' | 'right' })}
                  className="w-full min-h-[38px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-xs"
                >
                  <option value="right">Right Side</option>
                  <option value="left">Left Side</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Image Fit</label>
                <select
                  value={content.media_fit || 'cover'}
                  onChange={(e) => setContent({ ...content, media_fit: e.target.value as 'cover' | 'contain' })}
                  className="w-full min-h-[38px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-xs"
                >
                  <option value="cover">Cover (Fill Frame)</option>
                  <option value="contain">Contain (Show Full Product Uncropped)</option>
                </select>
              </div>
            </div>

            {mediaType === 'image' ? (
              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Image URL</label>
                  <input
                    value={content.image_url || ''}
                    onChange={(e) => setContent({ ...content, image_url: e.target.value })}
                    placeholder="Upload above or paste URL..."
                    className="w-full min-h-[38px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-xs"
                  />
                </div>
                {section.section_key === 'hero_banner' && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">Optional Bottom Caption Badge on Hero Photo</label>
                    <input
                      value={content.media_caption || ''}
                      onChange={(e) => setContent({ ...content, media_caption: e.target.value })}
                      placeholder="e.g. NABL Certified • Zero Fillers • Lab Tested"
                      className="w-full min-h-[38px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-xs"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Video URL (MP4 / WebM / YouTube / Vimeo)</label>
                  <input
                    value={content.video_url || ''}
                    onChange={(e) => setContent({ ...content, video_url: e.target.value })}
                    placeholder="https://...mp4 or https://youtube.com/watch?v=..."
                    className="w-full min-h-[38px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-4 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={content.video_autoplay ?? true}
                      onChange={(e) => setContent({ ...content, video_autoplay: e.target.checked })}
                    />
                    Autoplay
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={content.video_muted ?? true}
                      onChange={(e) => setContent({ ...content, video_muted: e.target.checked })}
                    />
                    Muted
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={content.video_loop ?? true}
                      onChange={(e) => setContent({ ...content, video_loop: e.target.checked })}
                    />
                    Loop
                  </label>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hero Banner Stats & Marquee Controls */}
      {section.section_key === 'hero_banner' && (
        <div className="rounded-xl bg-[#FBF9F5] border border-[#E2D8C4] p-4 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">Hero Stats Bar</span>
              <button
                type="button"
                onClick={() => setContent({ ...content, hero_stats: [...heroStats, { value: '100%', label: 'New Stat' }] })}
                className="text-xs font-bold text-[#0F241D] hover:underline cursor-pointer"
              >
                + Add Stat
              </button>
            </div>
            <div className="space-y-2">
              {heroStats.map((st, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    value={st.value}
                    onChange={(e) => updateHeroStat(idx, { value: e.target.value })}
                    placeholder="100%"
                    className="col-span-4 min-h-[36px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs font-bold"
                  />
                  <input
                    value={st.label}
                    onChange={(e) => updateHeroStat(idx, { label: e.target.value })}
                    placeholder="Label"
                    className="col-span-7 min-h-[36px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setContent({ ...content, hero_stats: heroStats.filter((_, i) => i !== idx) })}
                    className="col-span-1 text-red-700 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E2D8C4]">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">
              Bottom Marquee Strip Items (one per line)
            </label>
            <textarea
              rows={3}
              value={marqueeItems.join('\n')}
              onChange={(e) =>
                setContent({
                  ...content,
                  marquee_items: e.target.value
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="w-full rounded-xl border border-[#D4CBB8] bg-white p-2.5 text-xs"
            />
          </div>
        </div>
      )}

      {/* Clinical Story Cards + Full GSAP Brand Story Showcase Editor */}
      {section.section_key === 'clinical_story' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#0F241D]/5 border border-[#0F241D]/20 p-4 space-y-4">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#0F241D]">
                GSAP Cinematic Story Showcase (Hero Reveal + Image Filmstrip)
              </div>
              <p className="text-[11px] text-[#4D5E57]">
                Edit the full-screen scroll-reveal banner text, background image, and every filmstrip image card with text &amp; upload buttons.
              </p>
            </div>

            {/* Aperture Hero Fields */}
            <div className="rounded-xl border border-[#E2D8C4] bg-white p-3.5 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#9F5B2A]">
                1. Full-Screen Scroll Reveal Banner
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={content.story_badge ?? 'The Ayuntra Standard'}
                  onChange={(e) => setContent({ ...content, story_badge: e.target.value })}
                  placeholder="Badge text"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
                <input
                  value={content.story_watermark ?? 'PURITY'}
                  onChange={(e) => setContent({ ...content, story_watermark: e.target.value })}
                  placeholder="Background watermark word"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs uppercase"
                />
                <input
                  value={content.story_heading ?? 'Pure Roots.'}
                  onChange={(e) => setContent({ ...content, story_heading: e.target.value })}
                  placeholder="Main heading (white)"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs font-semibold"
                />
                <input
                  value={content.story_highlight ?? 'Zero Compromise.'}
                  onChange={(e) => setContent({ ...content, story_highlight: e.target.value })}
                  placeholder="Highlighted heading (gold)"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs font-semibold"
                />
                <textarea
                  rows={2}
                  value={
                    content.story_description ??
                    'Where pharmaceutical discipline meets classical Ayurveda — verified by third-party testing before a single bottle reaches you.'
                  }
                  onChange={(e) => setContent({ ...content, story_description: e.target.value })}
                  placeholder="Subtitle description"
                  className="sm:col-span-2 rounded-lg border border-[#D4CBB8] p-2.5 text-xs"
                />
                <input
                  value={content.story_cta_primary_label ?? 'Our Story & Science'}
                  onChange={(e) => setContent({ ...content, story_cta_primary_label: e.target.value })}
                  placeholder="Primary button label"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
                <input
                  value={content.story_cta_primary_url ?? '/about'}
                  onChange={(e) => setContent({ ...content, story_cta_primary_url: e.target.value })}
                  placeholder="Primary button link (/about)"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
                <input
                  value={content.story_cta_secondary_label ?? 'Shop All Products'}
                  onChange={(e) => setContent({ ...content, story_cta_secondary_label: e.target.value })}
                  placeholder="Secondary button label"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
                <input
                  value={content.story_cta_secondary_url ?? '/shop'}
                  onChange={(e) => setContent({ ...content, story_cta_secondary_url: e.target.value })}
                  placeholder="Secondary button link (/shop)"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
                <input
                  value={content.story_image_alt ?? 'Ayuntra Nutrition pure botanical sourcing'}
                  onChange={(e) => setContent({ ...content, story_image_alt: e.target.value })}
                  placeholder="Banner image alt text (SEO)"
                  className="sm:col-span-2 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <img
                  src={content.story_image_url || '/images/about-ayuntra-herbs.jpg'}
                  alt="Banner preview"
                  className="h-12 w-20 rounded-lg object-cover border border-[#E2D8C4] bg-[#FBF9F5]"
                />
                <input
                  value={content.story_image_url ?? '/images/about-ayuntra-herbs.jpg'}
                  onChange={(e) => setContent({ ...content, story_image_url: e.target.value })}
                  placeholder="Banner image URL"
                  className="flex-1 min-w-[160px] min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
                <label className="min-h-[36px] inline-flex items-center gap-1 rounded-full bg-[#0F241D] px-3.5 text-xs font-bold text-white cursor-pointer hover:bg-[#193B2F]">
                  <Upload className="h-3.5 w-3.5" /> Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) await uploadMediaFile(f, ({ url }) => setContent({ ...content, story_image_url: url }));
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Filmstrip Header & Slides */}
            <div className="rounded-xl border border-[#E2D8C4] bg-white p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#9F5B2A]">
                  2. Horizontal Image Filmstrip Cards ({storySlides.length})
                </span>
                <button
                  type="button"
                  onClick={addStorySlide}
                  className="min-h-[32px] inline-flex items-center gap-1 rounded-full bg-[#0F241D] px-3 text-xs font-bold text-white cursor-pointer hover:bg-[#193B2F]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Story Image
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  value={content.story_film_kicker ?? 'Scroll Horizontally • Our 4 Pillars'}
                  onChange={(e) => setContent({ ...content, story_film_kicker: e.target.value })}
                  placeholder="Filmstrip top label"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
                <input
                  value={content.story_film_heading ?? 'Crafted From Soil to Capsule'}
                  onChange={(e) => setContent({ ...content, story_film_heading: e.target.value })}
                  placeholder="Filmstrip heading"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs font-semibold"
                />
              </div>

              <div className="space-y-3">
                {storySlides.map((slide, idx) => (
                  <div key={slide.id || idx} className="rounded-xl border border-[#E2D8C4] bg-[#FBF9F5] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0F241D]">
                        Slide #{idx + 1} — {slide.kicker || 'Image Card'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveStorySlide(idx, -1)}
                          disabled={idx === 0}
                          className="rounded-md border border-[#D4CBB8] bg-white px-2 py-0.5 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                          title="Move earlier"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStorySlide(idx, 1)}
                          disabled={idx === storySlides.length - 1}
                          className="rounded-md border border-[#D4CBB8] bg-white px-2 py-0.5 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                          title="Move later"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => setContent({ ...content, story_slides: storySlides.filter((_, i) => i !== idx) })}
                          className="text-xs text-red-700 font-semibold px-1 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <img
                        src={slide.image_url || '/images/about-ayuntra-herbs.jpg'}
                        alt={slide.image_alt || slide.title}
                        className={`h-14 w-20 rounded-lg border border-[#D4CBB8] bg-white ${slide.image_fit === 'contain' ? 'object-contain p-1' : 'object-cover'}`}
                      />
                      <input
                        value={slide.image_url}
                        onChange={(e) => updateStorySlide(idx, { image_url: e.target.value })}
                        placeholder="Image URL (or upload)"
                        className="flex-1 min-w-[150px] min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                      />
                      <select
                        value={slide.image_fit || 'cover'}
                        onChange={(e) => updateStorySlide(idx, { image_fit: e.target.value as 'cover' | 'contain' })}
                        className="min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs"
                      >
                        <option value="cover">Cover</option>
                        <option value="contain">Contain</option>
                      </select>
                      <label className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold text-[#0F241D] cursor-pointer hover:bg-[#E2D8C4]">
                        <Upload className="h-3 w-3" /> Upload
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) await uploadMediaFile(f, ({ url }) => updateStorySlide(idx, { image_url: url }));
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        value={slide.kicker}
                        onChange={(e) => updateStorySlide(idx, { kicker: e.target.value })}
                        placeholder="Badge / kicker on image"
                        className="min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                      />
                      <input
                        value={slide.image_alt || ''}
                        onChange={(e) => updateStorySlide(idx, { image_alt: e.target.value })}
                        placeholder="Image alt text (for SEO)"
                        className="min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                      />
                      <input
                        value={slide.title}
                        onChange={(e) => updateStorySlide(idx, { title: e.target.value })}
                        placeholder="Image headline text"
                        className="sm:col-span-2 min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs font-semibold"
                      />
                      <textarea
                        rows={2}
                        value={slide.caption}
                        onChange={(e) => updateStorySlide(idx, { caption: e.target.value })}
                        placeholder="Image caption / description"
                        className="sm:col-span-2 rounded-lg border border-[#D4CBB8] bg-white p-2 text-xs"
                      />
                      <input
                        value={slide.stat}
                        onChange={(e) => updateStorySlide(idx, { stat: e.target.value })}
                        placeholder="Stat (e.g. 100%, NABL)"
                        className="min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs font-bold"
                      />
                      <input
                        value={slide.stat_label}
                        onChange={(e) => updateStorySlide(idx, { stat_label: e.target.value })}
                        placeholder="Stat label"
                        className="min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                      />
                      <input
                        value={slide.cta_url || ''}
                        onChange={(e) => updateStorySlide(idx, { cta_url: e.target.value })}
                        placeholder="Click destination link (/about or /product/...)"
                        className="sm:col-span-2 min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#FBF9F5] border border-[#E2D8C4] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">Clinical Metric Cards</span>
            <button
              type="button"
              onClick={() =>
                setContent({
                  ...content,
                  metrics: [
                    ...metrics,
                    { icon: 'Sparkles', stat: '100', suffix: '%', title: 'New Pillar', description: 'Describe benefit' },
                  ],
                })
              }
              className="text-xs font-bold text-[#0F241D] hover:underline cursor-pointer"
            >
              + Add Metric Card
            </button>
          </div>
          {metrics.map((m, idx) => (
            <div key={idx} className="rounded-xl border border-[#E2D8C4] bg-white p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F241D]">Metric #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => setContent({ ...content, metrics: metrics.filter((_, i) => i !== idx) })}
                  className="text-xs text-red-700 font-semibold cursor-pointer"
                >
                  Remove
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={m.stat}
                  onChange={(e) => updateMetric(idx, { stat: e.target.value })}
                  placeholder="Stat (e.g. 100)"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
                <input
                  value={m.suffix || ''}
                  onChange={(e) => updateMetric(idx, { suffix: e.target.value })}
                  placeholder="Suffix (%, +)"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
                <input
                  value={m.title}
                  onChange={(e) => updateMetric(idx, { title: e.target.value })}
                  placeholder="Title"
                  className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
                <input
                  value={m.description}
                  onChange={(e) => updateMetric(idx, { description: e.target.value })}
                  placeholder="Description"
                  className="sm:col-span-3 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                />
                <div className="sm:col-span-3 flex flex-wrap items-center gap-2">
                  <input
                    value={m.image_url || ''}
                    onChange={(e) => updateMetric(idx, { image_url: e.target.value })}
                    placeholder="Optional card image URL (or upload)"
                    className="flex-1 min-h-[34px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                  />
                  <label className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold cursor-pointer">
                    <Upload className="h-3 w-3" /> Upload Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) await uploadMediaFile(f, ({ url }) => updateMetric(idx, { image_url: url }));
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>
        </div>
      )}

      {/* Section Add-on Cards */}
      <div className="rounded-xl bg-[#FBF9F5] border border-[#E2D8C4] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">
            Section Add-on Cards ({content.addons?.length || 0})
          </div>
          <button
            type="button"
            onClick={addAddonCard}
            className="min-h-[32px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold text-[#0F241D] hover:bg-[#E2D8C4] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Card
          </button>
        </div>

        {(content.addons || []).map((addon, idx) => (
          <div key={addon.id} className="rounded-xl border border-[#E2D8C4] bg-white p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F241D]">Card #{idx + 1}</span>
              <button type="button" onClick={() => removeAddon(idx)} className="text-red-700 text-xs font-semibold hover:underline cursor-pointer">
                Remove
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={addon.badge || ''}
                onChange={(e) => updateAddon(idx, { badge: e.target.value })}
                placeholder="Badge (e.g. CLINICAL FACT)"
                className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
              />
              <input
                value={addon.title}
                onChange={(e) => updateAddon(idx, { title: e.target.value })}
                placeholder="Card Title"
                className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
              />
              <input
                value={addon.description || ''}
                onChange={(e) => updateAddon(idx, { description: e.target.value })}
                placeholder="Card Description"
                className="sm:col-span-2 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
              />
              <select
                value={addon.media_type || 'none'}
                onChange={(e) => updateAddon(idx, { media_type: e.target.value as 'none' | 'image' | 'video' })}
                className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs bg-white"
              >
                <option value="none">No Card Media</option>
                <option value="image">Card Image</option>
                <option value="video">Card Video</option>
              </select>
              <div className="flex flex-wrap gap-1.5 items-center">
                <label className="min-h-[36px] inline-flex items-center gap-1 rounded-full bg-[#0F241D] px-3 text-xs font-bold text-white cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> Upload
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm,video/ogg"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        await uploadMediaFile(f, ({ url, isVideo }) =>
                          updateAddon(idx, { media_type: isVideo ? 'video' : 'image', media_url: url }),
                        );
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setOpenAddonLibraryIdx(openAddonLibraryIdx === idx ? null : idx)}
                  className="min-h-[36px] rounded-full border border-[#D4CBB8] px-3 text-xs font-semibold cursor-pointer"
                >
                  Pick Photo
                </button>
              </div>
              <input
                value={addon.media_url || ''}
                onChange={(e) => updateAddon(idx, { media_url: e.target.value })}
                placeholder="Card Image or Video URL"
                className="sm:col-span-2 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
              />
              {openAddonLibraryIdx === idx && (
                <div className="sm:col-span-2 grid grid-cols-5 gap-1.5 rounded-lg border border-[#E2D8C4] bg-[#FBF9F5] p-2 max-h-32 overflow-y-auto">
                  {[...mediaAssets.map((a) => ({ key: `m-${a.id}`, label: a.file_name, url: a.url, isVid: a.mime_type?.startsWith('video/') })), ...productImages.map((pi) => ({ key: `p-${pi.key}`, label: pi.label, url: pi.url, isVid: false }))].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        updateAddon(idx, { media_type: item.isVid ? 'video' : 'image', media_url: item.url });
                        setOpenAddonLibraryIdx(null);
                      }}
                      className="rounded border border-[#D4CBB8] p-0.5 bg-white hover:border-[#0F241D] cursor-pointer"
                    >
                      <img src={item.url} alt={item.label} className="aspect-square w-full object-cover rounded" />
                    </button>
                  ))}
                </div>
              )}
              <input
                value={addon.cta_label || ''}
                onChange={(e) => updateAddon(idx, { cta_label: e.target.value })}
                placeholder="CTA Label"
                className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
              />
              <input
                value={addon.cta_url || ''}
                onChange={(e) => updateAddon(idx, { cta_url: e.target.value })}
                placeholder="CTA URL (/shop)"
                className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Responsive Breakpoint Config */}
      <div className="rounded-xl bg-[#FBF9F5] border border-[#EFE7D8] p-4 space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">Responsive Grid &amp; Spacing</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {(['mobile', 'tablet', 'desktop'] as const).map((bp) => (
            <div key={bp} className="rounded-lg bg-white border border-[#E2D8C4] p-2.5 space-y-1.5">
              <div className="font-bold capitalize text-[#0F241D]">{bp}</div>
              <input
                value={responsive?.[bp]?.paddingY || '48px'}
                onChange={(e) =>
                  setResponsive({
                    ...responsive,
                    [bp]: { ...responsive?.[bp], paddingY: e.target.value },
                  })
                }
                placeholder="Padding Y"
                className="w-full rounded border border-[#D4CBB8] px-2 py-1 text-xs"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] rounded-full border border-[#0F241D] px-6 text-sm font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Draft Only'}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => handleSave(true)}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-6 text-sm font-bold text-[#E5BA68] hover:bg-[#18352B] cursor-pointer"
        >
          <Rocket className="h-4 w-4" /> Save &amp; Publish Live
        </button>
      </div>
    </form>
  );
};
