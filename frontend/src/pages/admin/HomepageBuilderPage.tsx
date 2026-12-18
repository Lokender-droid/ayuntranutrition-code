import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Copy, Eye, GripVertical, Plus, Rocket, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/ui/Modal';
import type { HomepageSection } from '../../types/commerce';

const SECTION_TEMPLATES = [
  { key: 'hero_banner', label: 'Hero Banner' },
  { key: 'category_grid', label: 'Category Grid' },
  { key: 'featured_products', label: 'Featured Products' },
  { key: 'promo_banner', label: 'Promotional Banner' },
  { key: 'clinical_story', label: 'Clinical Story Metrics' },
  { key: 'testimonials', label: 'Testimonials' },
  { key: 'faq_block', label: 'FAQ Accordion' },
  { key: 'newsletter', label: 'Newsletter Block' },
];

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
          description: 'Customize heading, description, colors, and CTA.',
          cta_primary_label: 'Explore Now',
          cta_primary_url: '/shop',
          background_color: '#FBF9F5',
          layout_variant: 'standard',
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

  const updateSection = async (id: number, patch: Partial<HomepageSection>) => {
    await apiRequest(`/admin/homepage-sections/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    await refreshAll();
    pushToast('Saved section draft');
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
          <p className="text-xs sm:text-sm text-[#4D5E57]">Drag & drop sections, configure responsive layouts, preview, and publish live.</p>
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
                  <div className="text-sm font-bold text-[#0F241D] truncate">{sec.title}</div>
                  <div className="text-[11px] text-[#4D5E57]">
                    {sec.section_key} • {sec.is_enabled ? 'Enabled' : 'Hidden'} • {sec.status}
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
              onSave={(patch) => updateSection(activeSection.id, patch)}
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
            {sections.filter((s) => s.is_enabled).map((s) => (
              <div
                key={s.id}
                style={{ backgroundColor: s.content.background_color || '#FBF9F5' }}
                className="p-6 border-b border-black/10"
              >
                <div className="text-[10px] font-bold uppercase tracking-widest opacity-70">{s.section_key}</div>
                <div className="font-display text-lg font-bold mt-1">{s.content.heading || s.title}</div>
                <div className="text-xs opacity-80 mt-1">{s.content.description}</div>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
};

const SectionInspector: React.FC<{
  section: HomepageSection;
  onSave: (patch: Partial<HomepageSection>) => Promise<void>;
}> = ({ section, onSave }) => {
  const [title, setTitle] = useState(section.title);
  const [isEnabled, setIsEnabled] = useState(section.is_enabled);
  const [content, setContent] = useState(section.content);
  const [responsive, setResponsive] = useState(section.responsive);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ title, is_enabled: isEnabled, content, responsive });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-[#E2D8C4] bg-white p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFE7D8]">
        <h2 className="font-display text-xl font-bold text-[#0F241D]">Configure: {section.title}</h2>
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} className="h-4 w-4 accent-[#0F241D]" />
          Enabled
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold mb-1">Block Label</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Badge Text</label>
          <input value={content.badge || ''} onChange={(e) => setContent({ ...content, badge: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold mb-1">Heading</label>
          <input value={content.heading || ''} onChange={(e) => setContent({ ...content, heading: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold mb-1">Description</label>
          <textarea rows={2} value={content.description || ''} onChange={(e) => setContent({ ...content, description: e.target.value })} className="w-full rounded-xl border border-[#D4CBB8] p-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Primary CTA Label</label>
          <input value={content.cta_primary_label || ''} onChange={(e) => setContent({ ...content, cta_primary_label: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Primary CTA URL</label>
          <input value={content.cta_primary_url || ''} onChange={(e) => setContent({ ...content, cta_primary_url: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Background Color</label>
          <div className="flex gap-2">
            <input type="color" value={content.background_color || '#FBF9F5'} onChange={(e) => setContent({ ...content, background_color: e.target.value })} className="h-10 w-12 rounded cursor-pointer" />
            <input value={content.background_color || '#FBF9F5'} onChange={(e) => setContent({ ...content, background_color: e.target.value })} className="flex-1 min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Image URL</label>
          <input value={content.image_url || ''} onChange={(e) => setContent({ ...content, image_url: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
      </div>

      {/* Responsive Breakpoint Config */}
      <div className="rounded-xl bg-[#FBF9F5] border border-[#EFE7D8] p-4 space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">Responsive Grid & Spacing</div>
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

      <button
        type="submit"
        disabled={saving}
        className="min-h-[44px] rounded-full bg-[#0F241D] px-6 text-sm font-bold text-white hover:bg-[#18352B] cursor-pointer"
      >
        {saving ? 'Saving Draft...' : 'Save Section Draft'}
      </button>
    </form>
  );
};
