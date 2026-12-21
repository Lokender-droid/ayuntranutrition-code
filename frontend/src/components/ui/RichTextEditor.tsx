import React, { useRef, useState } from 'react';
import {
  Bold,
  Eye,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  Sparkles,
  Underline,
  Upload,
} from 'lucide-react';
import { apiRequest, organizeDescriptionHtml } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

interface RichTextEditorProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  label,
  value,
  onChange,
  placeholder = 'Write content or paste text and use formatting tools...',
  rows = 7,
}) => {
  const { pushToast } = useToast();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [preview, setPreview] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkText, setLinkText] = useState('');
  const [selection, setSelection] = useState<{ start: number; end: number }>({ start: 0, end: 0 });
  const [imageOpen, setImageOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [uploading, setUploading] = useState(false);

  const wrapSelection = (before: string, after: string, fallback = 'Text') => {
    const el = textareaRef.current;
    const current = value || '';
    if (!el) {
      onChange(`${current}${before}${fallback}${after}`);
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || fallback;
    const next = `${current.slice(0, start)}${before}${selected}${after}${current.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const insertList = () => {
    const el = textareaRef.current;
    const current = value || '';
    const start = el?.selectionStart ?? 0;
    const end = el?.selectionEnd ?? current.length;
    const picked = (start !== end ? current.slice(start, end) : current).trim();
    const lines = picked
      ? picked.split(/\r?\n/).map((l) => l.replace(/^[-*•✓✔]\s*/, '').trim()).filter(Boolean)
      : ['Key point 1', 'Key point 2'];
    const html = `<ul>\n${lines.map((l) => `  <li>${l}</li>`).join('\n')}\n</ul>`;
    onChange(start !== end ? `${current.slice(0, start)}${html}${current.slice(end)}` : html);
  };

  const openLinkTool = () => {
    const el = textareaRef.current;
    const current = value || '';
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    setSelection({ start, end });
    setLinkText(current.slice(start, end));
    setLinkUrl('https://');
    setImageOpen(false);
    setLinkOpen(true);
  };

  const applyLink = () => {
    const current = value || '';
    const href = linkUrl.trim() || '#';
    const text = linkText.trim() || href;
    const tag = `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    onChange(`${current.slice(0, selection.start)}${tag}${current.slice(selection.end)}`);
    setLinkOpen(false);
  };

  const openImageTool = () => {
    const el = textareaRef.current;
    const current = value || '';
    setSelection({ start: el?.selectionStart ?? current.length, end: el?.selectionEnd ?? current.length });
    setImageUrl('');
    setImageAlt('');
    setLinkOpen(false);
    setImageOpen(true);
  };

  const insertImageTag = (src: string, altText: string) => {
    const current = value || '';
    const cleanAlt = (altText || 'Article illustration').replace(/"/g, '&quot;');
    const fig = `\n<figure>\n  <img src="${src}" alt="${cleanAlt}" />\n${altText ? `  <figcaption>${cleanAlt}</figcaption>\n` : ''}</figure>\n`;
    onChange(`${current.slice(0, selection.start)}${fig}${current.slice(selection.end)}`);
    setImageOpen(false);
  };

  const handleUploadInlineImage = async (file: File) => {
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = String(reader.result || '').split(',')[1] || '';
        const { data } = await apiRequest<{ url: string }>('/admin/media/upload', {
          method: 'POST',
          body: JSON.stringify({ file_name: file.name, mime_type: file.type, base64_data: base64 }),
        });
        setImageUrl(data.url);
        pushToast('Image uploaded — click Insert Image');
      } catch (err: unknown) {
        pushToast(err instanceof Error ? err.message : 'Upload failed', 'error');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-[#111D18]">{label}</label>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => wrapSelection('<h2>', '</h2>', 'Section Heading')}
            title="Heading 2"
            className="min-h-[30px] inline-flex items-center gap-1 rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
          >
            <Heading2 className="h-3.5 w-3.5" /> H2
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('<h3>', '</h3>', 'Subheading')}
            title="Heading 3"
            className="min-h-[30px] inline-flex items-center gap-1 rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
          >
            <Heading3 className="h-3.5 w-3.5" /> H3
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('<strong>', '</strong>', 'Bold text')}
            title="Bold"
            aria-label="Bold text"
            className="min-h-[30px] inline-flex items-center justify-center rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('<em>', '</em>', 'Italic text')}
            title="Italic"
            aria-label="Italic text"
            className="min-h-[30px] inline-flex items-center justify-center rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => wrapSelection('<u>', '</u>', 'Underlined text')}
            title="Underline"
            aria-label="Underline text"
            className="min-h-[30px] inline-flex items-center justify-center rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
          >
            <Underline className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={insertList}
            title="Bullet List"
            className="min-h-[30px] inline-flex items-center gap-1 rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-semibold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
          >
            <List className="h-3.5 w-3.5" /> List
          </button>
          <button
            type="button"
            onClick={openLinkTool}
            title="Convert selected text into URL link"
            className="min-h-[30px] inline-flex items-center gap-1 rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-semibold text-[#9F5B2A] hover:bg-[#EFE7D8] cursor-pointer"
          >
            <LinkIcon className="h-3.5 w-3.5" /> URL Link
          </button>
          <button
            type="button"
            onClick={openImageTool}
            title="Insert inline image inside blog"
            className="min-h-[30px] inline-flex items-center gap-1 rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-semibold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
          >
            <ImageIcon className="h-3.5 w-3.5" /> Add Image
          </button>
          <button
            type="button"
            onClick={() => onChange(organizeDescriptionHtml(value || ''))}
            title="Auto-organize plain text into structured paragraphs & headings"
            className="min-h-[30px] inline-flex items-center gap-1 rounded-lg bg-[#0F241D] px-2.5 text-xs font-bold text-[#E5BA68] hover:bg-[#18352B] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" /> Auto-Organize
          </button>
          <button
            type="button"
            onClick={() => setPreview((v) => !v)}
            className="min-h-[30px] inline-flex items-center gap-1 rounded-lg border border-[#D4CBB8] bg-[#FBF9F5] px-2 text-xs font-semibold text-[#0F241D] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" /> {preview ? 'Edit' : 'Preview'}
          </button>
        </div>
      </div>

      {linkOpen && (
        <div className="rounded-xl border border-[#D4CBB8] bg-[#FBF9F5] p-2.5 flex flex-wrap items-center gap-2">
          <input
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            placeholder="Link Text"
            className="flex-1 min-w-[140px] min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
          />
          <input
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://..."
            className="flex-1 min-w-[180px] min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
          />
          <button type="button" onClick={applyLink} className="min-h-[34px] rounded-full bg-[#0F241D] px-3.5 text-xs font-bold text-white cursor-pointer">
            Insert Link
          </button>
          <button type="button" onClick={() => setLinkOpen(false)} className="min-h-[34px] px-2 text-xs font-semibold text-[#4D5E57] cursor-pointer">
            Cancel
          </button>
        </div>
      )}

      {imageOpen && (
        <div className="rounded-xl border border-[#D4CBB8] bg-[#FBF9F5] p-2.5 flex flex-wrap items-center gap-2">
          <input
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Image URL or upload..."
            className="flex-1 min-w-[180px] min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
          />
          <input
            value={imageAlt}
            onChange={(e) => setImageAlt(e.target.value)}
            placeholder="Caption / Alt text (optional)"
            className="flex-1 min-w-[140px] min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
          />
          <label className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold text-[#0F241D] cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> {uploading ? '...' : 'Upload'}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUploadInlineImage(e.target.files[0])} />
          </label>
          <button
            type="button"
            disabled={!imageUrl.trim()}
            onClick={() => insertImageTag(imageUrl.trim(), imageAlt.trim())}
            className="min-h-[34px] rounded-full bg-[#0F241D] px-3.5 text-xs font-bold text-white cursor-pointer disabled:opacity-40"
          >
            Insert Image
          </button>
          <button type="button" onClick={() => setImageOpen(false)} className="min-h-[34px] px-2 text-xs font-semibold text-[#4D5E57] cursor-pointer">
            Cancel
          </button>
        </div>
      )}

      {preview ? (
        <div
          className="rounded-xl border border-[#E2D8C4] bg-[#FBF9F5] p-4 text-sm text-[#4D5E57] space-y-2.5 leading-relaxed [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#0F241D] [&_h3]:font-display [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-[#0F241D] [&_strong]:text-[#0F241D] [&_a]:text-[#9F5B2A] [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_img]:rounded-xl [&_img]:max-h-72 [&_img]:object-cover [&_figure]:my-3 [&_figcaption]:text-xs [&_figcaption]:mt-1"
          dangerouslySetInnerHTML={{ __html: organizeDescriptionHtml(value || '') }}
        />
      ) : (
        <textarea
          ref={textareaRef}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-[#D4CBB8] p-3 text-sm"
        />
      )}
    </div>
  );
};
