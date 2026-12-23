import React, { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Bold,
  Edit2,
  Eye,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest, formatApiError, formatINR, organizeDescriptionHtml } from '../../lib/api';
import { ICON_OPTIONS } from '../../lib/icons';
import { useCategories } from '../../hooks/useBootstrap';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import type {
  Product,
  ProductAddon,
  ProductDetailSection,
  ProductFaqItem,
  ProductReview,
  ProductVariant,
} from '../../types/commerce';

export const AdminProductsPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const { data: categories = [] } = useCategories();

  const [search, setSearch] = useState('');
  const [showTrash, setShowTrash] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [newAdminReview, setNewAdminReview] = useState({ author_name: '', rating: 5, title: '', comment: '' });
  const [savingReview, setSavingReview] = useState(false);
  const descRef = useRef<HTMLTextAreaElement | null>(null);
  const [linkBarOpen, setLinkBarOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkLabel, setLinkLabel] = useState('');
  const [linkRange, setLinkRange] = useState<{ start: number; end: number }>({ start: 0, end: 0 });
  const [previewDesc, setPreviewDesc] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const savingProductRef = useRef(false);

  const wrapDescSelection = (before: string, after: string, placeholder = 'Text') => {
    const el = descRef.current;
    const current = editing?.description || '';
    if (!el) {
      setEditing((prev) => (prev ? { ...prev, description: `${current}${before}${placeholder}${after}` } : prev));
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || placeholder;
    const next = `${current.slice(0, start)}${before}${selected}${after}${current.slice(end)}`;
    setEditing((prev) => (prev ? { ...prev, description: next } : prev));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const formatDescList = () => {
    const el = descRef.current;
    const current = editing?.description || '';
    const start = el?.selectionStart ?? 0;
    const end = el?.selectionEnd ?? current.length;
    const picked = (start !== end ? current.slice(start, end) : current).trim();
    const lines = picked
      ? picked.split(/\r?\n/).map((l) => l.replace(/^[-*•✓✔]\s*/, '').trim()).filter(Boolean)
      : ['Benefit point 1', 'Benefit point 2'];
    const htmlList = `<ul>\n${lines.map((l) => `  <li>${l}</li>`).join('\n')}\n</ul>`;
    const next = start !== end ? `${current.slice(0, start)}${htmlList}${current.slice(end)}` : htmlList;
    setEditing((prev) => (prev ? { ...prev, description: next } : prev));
  };

  const openLinkTool = () => {
    const el = descRef.current;
    const current = editing?.description || '';
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    const selected = current.slice(start, end);
    setLinkRange({ start, end });
    setLinkLabel(selected || '');
    setLinkUrl('https://');
    setLinkBarOpen(true);
  };

  const applyLinkInsert = () => {
    const current = editing?.description || '';
    const cleanUrl = linkUrl.trim() || '#';
    const label = linkLabel.trim() || cleanUrl;
    const anchor = `<a href="${cleanUrl}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    const next = `${current.slice(0, linkRange.start)}${anchor}${current.slice(linkRange.end)}`;
    setEditing((prev) => (prev ? { ...prev, description: next } : prev));
    setLinkBarOpen(false);
  };

  const autoOrganizeDesc = () => {
    if (!editing) return;
    const organized = organizeDescriptionHtml(editing.description || '');
    setEditing({ ...editing, description: organized });
    pushToast('Description organized cleanly into headings, paragraphs, lists & links');
  };

  const { data: products = [], isLoading: productsLoading, isError: productsError, error: productsErrObj, refetch: refetchProducts } = useQuery({
    queryKey: ['admin-products', showTrash],
    queryFn: async () => (await apiRequest<Product[]>(`/admin/products?include_deleted=${showTrash}`)).data,
  });

  const { data: mediaAssets = [] } = useQuery({
    queryKey: ['admin-media'],
    queryFn: async () =>
      (await apiRequest<Array<{ id: number; file_name: string; url: string }>>('/admin/media')).data,
    enabled: Boolean(editing),
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return products.filter(
      (p) =>
        (showTrash ? Boolean(p.deleted_at) : !p.deleted_at) &&
        (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)),
    );
  }, [products, search, showTrash]);

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ['admin-products'] });
    await qc.invalidateQueries({ queryKey: ['shop-products'] });
    await qc.invalidateQueries({ queryKey: ['products'] });
    await qc.invalidateQueries({ queryKey: ['product'] });
  };

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });

  const handleUploadProductImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !editing) return;
    setUploadingImage(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const base64 = await readFileAsBase64(file);
        const { data } = await apiRequest<{ id: number; url: string }>('/admin/media/upload', {
          method: 'POST',
          body: JSON.stringify({ file_name: file.name, mime_type: file.type, base64_data: base64 }),
        });
        uploadedUrls.push(data.url);
      }
      setEditing((prev) => {
        if (!prev) return prev;
        const current = prev.images || [];
        return { ...prev, images: [...current, ...uploadedUrls] };
      });
      await qc.invalidateQueries({ queryKey: ['admin-media'] });
      pushToast(`Uploaded ${uploadedUrls.length} image${uploadedUrls.length > 1 ? 's' : ''} to product gallery`);
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Image upload failed', 'error');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleUploadVariantImage = async (idx: number, file: File) => {
    if (!editing) return;
    setUploadingImage(true);
    try {
      const base64 = await readFileAsBase64(file);
      const { data } = await apiRequest<{ url: string }>('/admin/media/upload', {
        method: 'POST',
        body: JSON.stringify({ file_name: file.name, mime_type: file.type, base64_data: base64 }),
      });
      updateVariant(idx, { image_url: data.url });
      await qc.invalidateQueries({ queryKey: ['admin-media'] });
      pushToast('Variation image uploaded');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Variation image upload failed', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const addImageUrl = () => {
    const url = newImageUrl.trim();
    if (!url || !editing) return;
    const current = editing.images || [];
    if (!current.includes(url)) {
      setEditing({ ...editing, images: [...current, url] });
    }
    setNewImageUrl('');
  };

  const setPrimaryImage = (idx: number) => {
    if (!editing?.images) return;
    const copy = [...editing.images];
    const [picked] = copy.splice(idx, 1);
    setEditing({ ...editing, images: [picked, ...copy] });
  };

  const removeImageAt = (idx: number) => {
    if (!editing?.images) return;
    setEditing({ ...editing, images: editing.images.filter((_, i) => i !== idx) });
  };

  const moveImage = (idx: number, delta: number) => {
    if (!editing?.images) return;
    const target = idx + delta;
    if (target < 0 || target >= editing.images.length) return;
    const copy = [...editing.images];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setEditing({ ...editing, images: copy });
  };

  const addVariant = () => {
    if (!editing) return;
    const next: ProductVariant = {
      id: Date.now(),
      sku: `${editing.sku || 'AYU'}-V${(editing.variants?.length || 0) + 1}`,
      label: 'New Pack Size',
      price: Number(editing.sale_price ?? editing.regular_price ?? 999),
      regular_price: Number(editing.regular_price ?? 999),
      in_stock: true,
      stock_qty: 50,
    };
    setEditing({ ...editing, variants: [...(editing.variants || []), next] });
  };

  const updateVariant = (idx: number, patch: Partial<ProductVariant>) => {
    if (!editing?.variants) return;
    const copy = [...editing.variants];
    copy[idx] = { ...copy[idx], ...patch };
    setEditing({ ...editing, variants: copy });
  };

  const removeVariant = (idx: number) => {
    if (!editing?.variants) return;
    setEditing({ ...editing, variants: editing.variants.filter((_, i) => i !== idx) });
  };

  const addProductAddon = () => {
    if (!editing) return;
    const next: ProductAddon = {
      id: `addon_${Date.now()}`,
      title: 'Copper Measuring Spoon',
      description: 'Precision Ayurvedic dosing accessory',
      price: 149,
      icon: 'Gift',
      image_url: '',
      is_active: true,
    };
    setEditing({ ...editing, addons: [...(editing.addons || []), next] });
  };

  const updateProductAddon = (idx: number, patch: Partial<ProductAddon>) => {
    if (!editing?.addons) return;
    const copy = [...editing.addons];
    copy[idx] = { ...copy[idx], ...patch };
    setEditing({ ...editing, addons: copy });
  };

  const removeProductAddon = (idx: number) => {
    if (!editing?.addons) return;
    setEditing({ ...editing, addons: editing.addons.filter((_, i) => i !== idx) });
  };

  const addFaqItem = () => {
    if (!editing) return;
    const next: ProductFaqItem = {
      id: `faq_${Date.now()}`,
      question: 'How long does one pack last?',
      answer: 'Each pack provides a full 30-day clinical daily serving.',
    };
    setEditing({ ...editing, faqs: [...(editing.faqs || []), next] });
  };

  const updateFaqItem = (idx: number, patch: Partial<ProductFaqItem>) => {
    if (!editing?.faqs) return;
    const copy = [...editing.faqs];
    copy[idx] = { ...copy[idx], ...patch };
    setEditing({ ...editing, faqs: copy });
  };

  const removeFaqItem = (idx: number) => {
    if (!editing?.faqs) return;
    setEditing({ ...editing, faqs: editing.faqs.filter((_, i) => i !== idx) });
  };

  const addDetailSection = (layout: ProductDetailSection['layout']) => {
    if (!editing) return;
    const base: ProductDetailSection =
      layout === 'science_stats'
        ? {
            id: `sec_${Date.now()}`,
            layout: 'science_stats',
            title: 'Backed by Science. Proven by Results.',
            subtitle: '',
            tabs: [
              {
                id: `tab_${Date.now()}`,
                label: 'CLINICAL STUDY',
                chart_image_url: '',
                stats: [
                  { value: '70%', label: 'Reduction in Stress Levels', highlight: true },
                  { value: '66%', label: 'Improvement in Sleep Quality', highlight: false },
                  { value: '74%', label: 'Higher Daily Energy & Stamina', highlight: false },
                  { value: '27.9%', label: 'Lower Cortisol Biomarkers', highlight: false },
                ],
              },
            ],
          }
        : layout === 'ingredient_spotlight'
          ? {
              id: `sec_${Date.now()}`,
              layout: 'ingredient_spotlight',
              title: "What's Inside – And Why It Matters",
              pill_text: 'CLINICAL STANDARDIZED EXTRACT',
              body: 'Describe the core ingredient sourcing, standardization, and daily absorption benefit.',
              media_type: 'image',
              media_url: '/images/prod-ashwagandha.svg',
              media_position: 'right',
            }
          : {
              id: `sec_${Date.now()}`,
              layout: 'split_media',
              title: 'The Gold Standard Formulation',
              body: 'Share clinical storytelling paragraphs explaining extraction purity, clean excipients, and daily routine.',
              media_type: 'image',
              media_url: '/images/prod-ashwagandha.svg',
              media_position: 'right',
            };
    setEditing({ ...editing, detail_sections: [...(editing.detail_sections || []), base] });
  };

  const updateDetailSection = (idx: number, patch: Partial<ProductDetailSection>) => {
    if (!editing?.detail_sections) return;
    const copy = [...editing.detail_sections];
    copy[idx] = { ...copy[idx], ...patch };
    setEditing({ ...editing, detail_sections: copy });
  };

  const removeDetailSection = (idx: number) => {
    if (!editing?.detail_sections) return;
    setEditing({ ...editing, detail_sections: editing.detail_sections.filter((_, i) => i !== idx) });
  };

  const uploadDetailSectionMedia = async (file: File, onUrl: (url: string, isVid: boolean) => void) => {
    setUploadingImage(true);
    try {
      const base64 = await readFileAsBase64(file);
      const { data } = await apiRequest<{ url: string }>('/admin/media/upload', {
        method: 'POST',
        body: JSON.stringify({ file_name: file.name, mime_type: file.type, base64_data: base64 }),
      });
      onUrl(data.url, file.type.startsWith('video/'));
      await qc.invalidateQueries({ queryKey: ['admin-media'] });
      pushToast('Section media uploaded');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Media upload failed', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddAdminReview = async () => {
    if (!editing?.id || !newAdminReview.comment.trim()) return;
    setSavingReview(true);
    try {
      const { data } = await apiRequest<ProductReview[]>(`/admin/products/${editing.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ ...newAdminReview, verified_purchase: true }),
      });
      setEditing((prev) => (prev ? { ...prev, reviews: data } : prev));
      setNewAdminReview({ author_name: '', rating: 5, title: '', comment: '' });
      await refresh();
      pushToast('Review added to product');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Failed to add review', 'error');
    } finally {
      setSavingReview(false);
    }
  };

  const handleDeleteAdminReview = async (reviewId: number) => {
    if (!editing?.id) return;
    try {
      await apiRequest(`/admin/reviews/${reviewId}`, { method: 'DELETE' });
      setEditing((prev) => (prev ? { ...prev, reviews: (prev.reviews || []).filter((r) => r.id !== reviewId) } : prev));
      await refresh();
      pushToast('Review deleted');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Failed to delete review', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || savingProductRef.current) return;
    if (!editing.name?.trim()) {
      pushToast('Product name is required', 'error');
      return;
    }
    const reg = Number(editing.regular_price ?? 0);
    const sale = editing.sale_price !== null && editing.sale_price !== undefined ? Number(editing.sale_price) : null;
    if (reg < 0 || (sale !== null && (sale < 0 || sale > reg))) {
      pushToast('Sale price must be between 0 and Regular price', 'error');
      return;
    }
    if (Number(editing.stock_quantity ?? 0) < 0) {
      pushToast('Stock quantity cannot be negative', 'error');
      return;
    }
    savingProductRef.current = true;
    setSavingProduct(true);
    try {
      if (editing.id) {
        await apiRequest(`/admin/products/${editing.id}`, { method: 'PATCH', body: JSON.stringify(editing) });
        pushToast('Product updated');
      } else {
        await apiRequest('/admin/products', { method: 'POST', body: JSON.stringify(editing) });
        pushToast('Product created');
      }
      setEditing(null);
      await refresh();
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Save failed'), 'error');
    } finally {
      savingProductRef.current = false;
      setSavingProduct(false);
    }
  };

  const softDelete = async (id: number) => {
    if (!window.confirm('Move this product to trash?')) return;
    await apiRequest(`/admin/products/${id}`, { method: 'DELETE' });
    await refresh();
    pushToast('Product moved to trash');
  };

  const restore = async (id: number) => {
    await apiRequest(`/admin/products/${id}/restore`, { method: 'POST' });
    await refresh();
    pushToast('Product restored');
  };

  const bulkDelete = async () => {
    if (!selectedIds.length || !window.confirm(`Delete ${selectedIds.length} selected products?`)) return;
    await apiRequest('/admin/products/bulk-delete', { method: 'POST', body: JSON.stringify({ ids: selectedIds }) });
    setSelectedIds([]);
    await refresh();
    pushToast('Selected products moved to trash');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Products & Inventory</h1>
          <p className="text-xs sm:text-sm text-[#4D5E57]">Create, edit pricing/stock, manage SEO metadata, and restore soft-deleted items.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowTrash((v) => !v)}
            className={`min-h-[40px] rounded-full px-4 text-xs font-semibold border cursor-pointer ${
              showTrash ? 'bg-[#0F241D] text-white border-[#0F241D]' : 'bg-white text-[#111D18] border-[#D4CBB8]'
            }`}
          >
            {showTrash ? 'Viewing Trash' : 'View Trash'}
          </button>
          <button
            type="button"
            onClick={() =>
              setEditing({
                name: '',
                sku: `AYU-${Date.now().toString().slice(-4)}`,
                short_description: '',
                regular_price: 999,
                sale_price: 799,
                stock_quantity: 50,
                status: 'publish',
                tax_rate_percent: 18,
                images: ['/images/prod-ashwagandha.svg'],
              })
            }
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-5 text-xs sm:text-sm font-bold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#E2D8C4] bg-white p-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 text-[#4D5E57] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or SKU..."
            className="w-full min-h-[40px] rounded-full border border-[#D4CBB8] pl-9 pr-3 text-sm"
          />
        </div>
        {selectedIds.length > 0 && !showTrash && (
          <button
            type="button"
            onClick={bulkDelete}
            className="min-h-[38px] rounded-full bg-red-700 px-4 text-xs font-bold text-white cursor-pointer"
          >
            Delete Selected ({selectedIds.length})
          </button>
        )}
      </div>

      {/* Responsive Table */}
      {productsError ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-red-900">{formatApiError(productsErrObj, 'Could not load products')}</p>
          <button type="button" onClick={() => refetchProducts()} className="min-h-[38px] rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white cursor-pointer">
            Retry
          </button>
        </div>
      ) : productsLoading ? (
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-8 text-center text-sm text-[#4D5E57]">
          Loading products...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-10 text-center text-sm text-[#4D5E57]">
          {showTrash ? 'Trash is empty.' : 'No products match your search.'}
        </div>
      ) : (
      <div className="rounded-2xl border border-[#E2D8C4] bg-white overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[680px]">
          <thead className="bg-[#FBF9F5] border-b border-[#E2D8C4] text-xs uppercase text-[#4D5E57]">
            <tr>
              <th className="p-3.5 w-10">
                <input
                  type="checkbox"
                  checked={selectedIds.length > 0 && selectedIds.length === filtered.length}
                  onChange={(e) => setSelectedIds(e.target.checked ? filtered.map((p) => p.id) : [])}
                />
              </th>
              <th className="p-3.5">Product</th>
              <th className="p-3.5">SKU</th>
              <th className="p-3.5">Price</th>
              <th className="p-3.5">Stock</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE7D8]">
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-[#FBF9F5]/60">
                <td className="p-3.5">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(p.id)}
                    onChange={(e) =>
                      setSelectedIds((prev) => (e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)))
                    }
                  />
                </td>
                <td className="p-3.5 font-semibold text-[#0F241D]">
                  <div className="flex items-center gap-3">
                    <img src={p.images[0] || '/images/prod-ashwagandha.svg'} alt={p.name} className="h-10 w-10 rounded-lg object-cover bg-[#F4EFE6]" />
                    <span>{p.name}</span>
                  </div>
                </td>
                <td className="p-3.5 text-xs text-[#4D5E57]">{p.sku}</td>
                <td className="p-3.5 font-bold">{formatINR(p.price)}</td>
                <td className="p-3.5">{p.stock_quantity}</td>
                <td className="p-3.5">
                  <Badge tone={p.deleted_at ? 'danger' : 'success'}>{p.deleted_at ? 'Trashed' : p.status}</Badge>
                </td>
                <td className="p-3.5 text-right space-x-1">
                  {p.deleted_at ? (
                    <button type="button" onClick={() => restore(p.id)} aria-label="Restore product" className="p-2 rounded-lg hover:bg-[#EFE7D8] text-emerald-700 cursor-pointer">
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  ) : (
                    <>
                      <button type="button" onClick={() => setEditing(p)} aria-label="Edit product" className="p-2 rounded-lg hover:bg-[#EFE7D8] text-[#0F241D] cursor-pointer">
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => softDelete(p.id)} aria-label="Delete product" className="p-2 rounded-lg hover:bg-red-50 text-red-700 cursor-pointer">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      {/* Product Editor Modal */}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Product' : 'Create Product'} maxWidth="max-w-2xl">
        {editing && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Product Name *</label>
                <input
                  required
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">SKU</label>
                <input
                  value={editing.sku || ''}
                  onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select
                  value={(editing as Product & { category_ids?: number[] }).category_ids?.[0] || editing.categories?.[0]?.id || 1}
                  onChange={(e) => setEditing({ ...editing, category_ids: [Number(e.target.value)] } as Partial<Product>)}
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Regular Price (₹)</label>
                <input
                  type="number"
                  required
                  value={editing.regular_price ?? 999}
                  onChange={(e) => setEditing({ ...editing, regular_price: Number(e.target.value) })}
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Sale Price (₹)</label>
                <input
                  type="number"
                  value={editing.sale_price ?? ''}
                  onChange={(e) => setEditing({ ...editing, sale_price: e.target.value ? Number(e.target.value) : null })}
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Stock Quantity</label>
                <input
                  type="number"
                  required
                  value={editing.stock_quantity ?? 0}
                  onChange={(e) => setEditing({ ...editing, stock_quantity: Number(e.target.value) })}
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">GST Rate (%)</label>
                <input
                  type="number"
                  value={editing.tax_rate_percent ?? 18}
                  onChange={(e) => setEditing({ ...editing, tax_rate_percent: Number(e.target.value) })}
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">
                  Short Description (Enter each point on a new line — displays as bullet list)
                </label>
                <textarea
                  rows={3}
                  value={editing.short_description || ''}
                  onChange={(e) => setEditing({ ...editing, short_description: e.target.value })}
                  placeholder={'✓ First key benefit...\n✓ Second key benefit...\n✓ Third key benefit...'}
                  className="w-full rounded-xl border border-[#D4CBB8] p-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#111D18]">
                    Full Product Description (Rich Text &amp; Auto-Organize)
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => wrapDescSelection('<h2>', '</h2>', 'Section Heading')}
                      title="Heading 2"
                      className="min-h-[30px] inline-flex items-center gap-1 rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
                    >
                      <Heading2 className="h-3.5 w-3.5" /> H2
                    </button>
                    <button
                      type="button"
                      onClick={() => wrapDescSelection('<h3>', '</h3>', 'Subheading')}
                      title="Heading 3"
                      className="min-h-[30px] inline-flex items-center gap-1 rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
                    >
                      <Heading3 className="h-3.5 w-3.5" /> H3
                    </button>
                    <button
                      type="button"
                      onClick={() => wrapDescSelection('<strong>', '</strong>', 'Bold text')}
                      title="Bold"
                      className="min-h-[30px] inline-flex items-center justify-center rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => wrapDescSelection('<em>', '</em>', 'Italic text')}
                      title="Italic"
                      className="min-h-[30px] inline-flex items-center justify-center rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={formatDescList}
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
                      onClick={autoOrganizeDesc}
                      title="Automatically structure raw text into organized headings, paragraphs, bullets & links"
                      className="min-h-[30px] inline-flex items-center gap-1 rounded-lg bg-[#0F241D] px-2.5 text-xs font-bold text-[#E5BA68] hover:bg-[#18352B] cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Auto-Organize
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDesc((v) => !v)}
                      className="min-h-[30px] inline-flex items-center gap-1 rounded-lg border border-[#D4CBB8] bg-[#FBF9F5] px-2 text-xs font-semibold text-[#0F241D] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" /> {previewDesc ? 'Edit' : 'Preview'}
                    </button>
                  </div>
                </div>

                {linkBarOpen && (
                  <div className="rounded-xl border border-[#D4CBB8] bg-[#FBF9F5] p-2.5 flex flex-wrap items-center gap-2">
                    <input
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder="Link Text (e.g. Lab Certificate)"
                      className="flex-1 min-w-[140px] min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                    />
                    <input
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      placeholder="https://example.com"
                      className="flex-1 min-w-[180px] min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                    />
                    <button type="button" onClick={applyLinkInsert} className="min-h-[34px] rounded-full bg-[#0F241D] px-3.5 text-xs font-bold text-white cursor-pointer">
                      Insert Link
                    </button>
                    <button type="button" onClick={() => setLinkBarOpen(false)} className="min-h-[34px] px-2 text-xs font-semibold text-[#4D5E57] cursor-pointer">
                      Cancel
                    </button>
                  </div>
                )}

                {previewDesc ? (
                  <div
                    className="rounded-xl border border-[#E2D8C4] bg-[#FBF9F5] p-4 text-sm text-[#4D5E57] space-y-2.5 leading-relaxed [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#0F241D] [&_h3]:font-display [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-[#0F241D] [&_strong]:text-[#0F241D] [&_a]:text-[#9F5B2A] [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1"
                    dangerouslySetInnerHTML={{ __html: organizeDescriptionHtml(editing.description || '') }}
                  />
                ) : (
                  <textarea
                    ref={descRef}
                    rows={5}
                    value={editing.description || ''}
                    onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                    placeholder="Paste any raw content or use the toolbar (H2, H3, Bold, Italic, URL Link) and click Auto-Organize..."
                    className="w-full rounded-xl border border-[#D4CBB8] p-3 text-sm font-sans"
                  />
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">SEO Title</label>
                <input
                  value={editing.seo_title || ''}
                  onChange={(e) => setEditing({ ...editing, seo_title: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Status</label>
                <select
                  value={editing.status || 'publish'}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value as 'publish' | 'draft' })}
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm bg-white"
                >
                  <option value="publish">Published (Live)</option>
                  <option value="draft">Draft (Hidden)</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0F241D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.featured)}
                    onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                    className="h-4 w-4 accent-[#0F241D]"
                  />
                  Show in Featured Products
                </label>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Ingredients</label>
                <input
                  value={editing.ingredients || ''}
                  onChange={(e) => setEditing({ ...editing, ingredients: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Dosage Protocol</label>
                <input
                  value={editing.dosage || ''}
                  onChange={(e) => setEditing({ ...editing, dosage: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Lab Report COA URL</label>
                <input
                  value={editing.lab_report_url || ''}
                  onChange={(e) => setEditing({ ...editing, lab_report_url: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>

              {/* Variants Manager */}
              <div className="sm:col-span-2 rounded-2xl border border-[#E2D8C4] bg-[#FBF9F5] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">
                    Pack Variants ({editing.variants?.length || 0})
                  </div>
                  <button
                    type="button"
                    onClick={addVariant}
                    className="min-h-[32px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold text-[#0F241D] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Variant
                  </button>
                </div>
                {(editing.variants || []).map((v, idx) => (
                  <div key={v.id} className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center rounded-xl bg-white border border-[#E2D8C4] p-2.5">
                    <input
                      value={v.label}
                      onChange={(e) => updateVariant(idx, { label: e.target.value })}
                      placeholder="Label (e.g. 60 Caps)"
                      className="col-span-2 sm:col-span-4 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                    />
                    <input
                      value={v.sku}
                      onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                      placeholder="SKU"
                      className="sm:col-span-3 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                    />
                    <input
                      type="number"
                      value={v.price}
                      onChange={(e) => updateVariant(idx, { price: Number(e.target.value) })}
                      placeholder="Price ₹"
                      className="sm:col-span-2 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                    />
                    <input
                      type="number"
                      value={v.stock_qty ?? 0}
                      onChange={(e) => updateVariant(idx, { stock_qty: Number(e.target.value), in_stock: Number(e.target.value) > 0 })}
                      placeholder="Stock"
                      className="sm:col-span-2 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => removeVariant(idx)}
                      className="sm:col-span-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                    >
                      Del
                    </button>
                    <div className="col-span-2 sm:col-span-12 flex items-center gap-2 pt-1">
                      {v.image_url && (
                        <img src={v.image_url} alt={v.label} className="h-8 w-8 rounded-lg object-cover border border-[#E2D8C4] shrink-0" />
                      )}
                      <input
                        value={v.image_url || ''}
                        onChange={(e) => updateVariant(idx, { image_url: e.target.value })}
                        placeholder="Variation image URL (optional — switches product photo on select)"
                        className="flex-1 min-h-[34px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                      />
                      <label className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold text-[#0F241D] cursor-pointer shrink-0">
                        <Upload className="h-3 w-3" /> Photo
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                          className="hidden"
                          onChange={(e) => e.target.files?.[0] && handleUploadVariantImage(idx, e.target.files[0])}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              {/* Product Add-ons Manager */}
              <div className="sm:col-span-2 rounded-2xl border border-[#E2D8C4] bg-[#FBF9F5] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">
                      Product Add-ons ({editing.addons?.length || 0})
                    </div>
                    <p className="text-[11px] text-[#4D5E57]">
                      Optional extras customers can tick on the product page (added to cart &amp; checkout total).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addProductAddon}
                    className="min-h-[32px] inline-flex items-center gap-1 rounded-full bg-[#0F241D] px-3 text-xs font-bold text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Product Add-on
                  </button>
                </div>

                {(editing.addons || []).map((addon, idx) => (
                  <div key={addon.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl bg-white border border-[#E2D8C4] p-2.5">
                    <input
                      value={addon.title}
                      onChange={(e) => updateProductAddon(idx, { title: e.target.value })}
                      placeholder="Add-on Title"
                      className="sm:col-span-4 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                    />
                    <input
                      type="number"
                      value={addon.price}
                      onChange={(e) => updateProductAddon(idx, { price: Number(e.target.value) })}
                      placeholder="Extra ₹"
                      className="sm:col-span-2 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                    />
                    <select
                      value={addon.icon || 'Gift'}
                      onChange={(e) => updateProductAddon(idx, { icon: e.target.value })}
                      className="sm:col-span-3 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2 text-xs bg-white"
                    >
                      {ICON_OPTIONS.map((ic) => (
                        <option key={ic} value={ic}>{ic}</option>
                      ))}
                    </select>
                    <label className="sm:col-span-2 inline-flex items-center gap-1 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addon.is_active !== false}
                        onChange={(e) => updateProductAddon(idx, { is_active: e.target.checked })}
                      />
                      Active
                    </label>
                    <button
                      type="button"
                      onClick={() => removeProductAddon(idx)}
                      className="sm:col-span-1 text-red-700 hover:underline text-xs font-semibold cursor-pointer"
                    >
                      Del
                    </button>
                    <input
                      value={addon.description || ''}
                      onChange={(e) => updateProductAddon(idx, { description: e.target.value })}
                      placeholder="Short add-on description (optional)"
                      className="sm:col-span-7 min-h-[34px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                    />
                    <input
                      value={addon.image_url || ''}
                      onChange={(e) => updateProductAddon(idx, { image_url: e.target.value })}
                      placeholder="Add-on image URL (optional)"
                      className="sm:col-span-5 min-h-[34px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                    />
                  </div>
                ))}
              </div>

              {/* Product Images & Gallery Manager */}
              <div className="sm:col-span-2 rounded-2xl border border-[#E2D8C4] bg-[#FBF9F5] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">
                      Product Images &amp; Variation Gallery ({editing.images?.length || 0} photos)
                    </div>
                    <p className="text-[11px] text-[#4D5E57]">
                      Upload primary image + 7–8+ variation/angle photos (select multiple files at once). First image is the main card photo.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-4 text-xs font-bold text-white cursor-pointer hover:bg-[#18352B]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingImage ? 'Uploading...' : 'Upload Images (Multi-Select)'}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                        onChange={handleUploadProductImage}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowMediaPicker((v) => !v)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full border border-[#D4CBB8] bg-white px-3.5 text-xs font-semibold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span>{showMediaPicker ? 'Hide Library' : 'Pick from Library'}</span>
                    </button>
                  </div>
                </div>

                {/* Current Gallery Thumbnails */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(editing.images || []).map((imgUrl, idx) => (
                    <div
                      key={`${imgUrl}-${idx}`}
                      className={`relative rounded-xl border bg-white p-1.5 ${
                        idx === 0 ? 'border-[#0F241D] ring-1 ring-[#0F241D]' : 'border-[#E2D8C4]'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`Product preview ${idx + 1}`}
                        className="aspect-square w-full rounded-lg object-cover bg-[#F4EFE6]"
                      />
                      <div className="mt-1 flex items-center justify-between gap-1">
                        {idx === 0 ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0F241D]">
                            <Star className="h-3 w-3 fill-[#C9933B] text-[#C9933B]" /> Primary
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPrimaryImage(idx)}
                            className="text-[10px] font-semibold text-[#9F5B2A] hover:underline cursor-pointer"
                          >
                            Make Primary
                          </button>
                        )}
                        <div className="inline-flex items-center gap-0.5">
                          <button type="button" onClick={() => moveImage(idx, -1)} disabled={idx === 0} aria-label="Move left" className="p-0.5 rounded hover:bg-[#EFE7D8] disabled:opacity-30 cursor-pointer">
                            <ArrowLeft className="h-3 w-3" />
                          </button>
                          <button type="button" onClick={() => moveImage(idx, 1)} disabled={idx === (editing.images?.length || 1) - 1} aria-label="Move right" className="p-0.5 rounded hover:bg-[#EFE7D8] disabled:opacity-30 cursor-pointer">
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeImageAt(idx)}
                        aria-label={`Remove image ${idx + 1}`}
                        className="absolute top-2 right-2 h-6 w-6 rounded-full bg-white/95 border border-[#E2D8C4] inline-flex items-center justify-center text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Pick from Media Library */}
                {showMediaPicker && (
                  <div className="rounded-xl border border-[#E2D8C4] bg-white p-3 space-y-2">
                    <div className="text-[11px] font-semibold text-[#4D5E57]">
                      Click an uploaded asset to add it to this product:
                    </div>
                    {mediaAssets.length === 0 ? (
                      <p className="text-xs text-[#4D5E57]">No uploaded media assets yet. Use "Upload Image" above.</p>
                    ) : (
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-36 overflow-y-auto">
                        {mediaAssets.map((asset) => (
                          <button
                            key={asset.id}
                            type="button"
                            onClick={() => {
                              const current = editing.images || [];
                              if (!current.includes(asset.url)) {
                                setEditing({ ...editing, images: [...current, asset.url] });
                              }
                            }}
                            className="rounded-lg border border-[#E2D8C4] p-1 hover:border-[#0F241D] cursor-pointer"
                            title={asset.file_name}
                          >
                            <img src={asset.url} alt={asset.file_name} className="aspect-square w-full object-cover rounded" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Paste / Add Image URL */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="Or paste image URL (e.g. /images/prod-shilajit.svg or https://...)"
                    className="flex-1 min-h-[38px] rounded-full border border-[#D4CBB8] bg-white px-3.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addImageUrl}
                    className="min-h-[38px] rounded-full bg-[#EFE7D8] px-4 text-xs font-bold text-[#0F241D] hover:bg-[#E2D8C4] cursor-pointer"
                  >
                    Add URL
                  </button>
                </div>
              </div>

              {/* Clinical Showcase Sections (Story Split Img/Video, Science Stats Chart, What's Inside Spotlight) */}
              <div className="sm:col-span-2 rounded-2xl border border-[#E2D8C4] bg-[#FBF9F5] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">
                      Product Showcase Sections ({editing.detail_sections?.length || 0})
                    </div>
                    <p className="text-[11px] text-[#4D5E57]">
                      Add Story Split (Image/Video), Science Stats + Chart, and What&apos;s Inside sections for this product page.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => addDetailSection('split_media')} className="min-h-[30px] rounded-full bg-[#EFE7D8] px-3 text-[11px] font-bold text-[#0F241D] cursor-pointer">
                      + Story (Img/Vid)
                    </button>
                    <button type="button" onClick={() => addDetailSection('science_stats')} className="min-h-[30px] rounded-full bg-[#EFE7D8] px-3 text-[11px] font-bold text-[#0F241D] cursor-pointer">
                      + Science &amp; Stats
                    </button>
                    <button type="button" onClick={() => addDetailSection('ingredient_spotlight')} className="min-h-[30px] rounded-full bg-[#EFE7D8] px-3 text-[11px] font-bold text-[#0F241D] cursor-pointer">
                      + Ingredient Spotlight
                    </button>
                  </div>
                </div>

                {(editing.detail_sections || []).map((sec, sIdx) => (
                  <div key={sec.id} className="rounded-xl border border-[#E2D8C4] bg-white p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#0F241D]">
                        {sec.layout === 'science_stats' ? 'Science & Stats Block' : sec.layout === 'ingredient_spotlight' ? "What's Inside Spotlight" : 'Story Split (Image / Video)'}
                      </span>
                      <button type="button" onClick={() => removeDetailSection(sIdx)} className="text-xs font-semibold text-red-700 hover:underline cursor-pointer">
                        Remove Section
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        value={sec.title}
                        onChange={(e) => updateDetailSection(sIdx, { title: e.target.value })}
                        placeholder="Section Heading"
                        className="sm:col-span-2 min-h-[38px] rounded-lg border border-[#D4CBB8] px-3 text-xs font-semibold"
                      />

                      {sec.layout !== 'science_stats' ? (
                        <>
                          {sec.layout === 'ingredient_spotlight' && (
                            <input
                              value={sec.pill_text || ''}
                              onChange={(e) => updateDetailSection(sIdx, { pill_text: e.target.value })}
                              placeholder="Green Pill Badge (e.g. KSM-66 ASHWAGANDHA 600MG)"
                              className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-3 text-xs"
                            />
                          )}
                          <select
                            value={sec.media_position || 'right'}
                            onChange={(e) => updateDetailSection(sIdx, { media_position: e.target.value as 'left' | 'right' })}
                            className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs bg-white"
                          >
                            <option value="right">Media on Right</option>
                            <option value="left">Media on Left</option>
                          </select>
                          <textarea
                            rows={3}
                            value={sec.body || ''}
                            onChange={(e) => updateDetailSection(sIdx, { body: e.target.value })}
                            placeholder="Write section paragraphs..."
                            className="sm:col-span-2 rounded-lg border border-[#D4CBB8] p-2.5 text-xs"
                          />
                          <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                            <select
                              value={sec.media_type || 'image'}
                              onChange={(e) => updateDetailSection(sIdx, { media_type: e.target.value as 'image' | 'video' })}
                              className="min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs bg-white"
                            >
                              <option value="image">Image</option>
                              <option value="video">Video</option>
                            </select>
                            <input
                              value={sec.media_url || ''}
                              onChange={(e) => updateDetailSection(sIdx, { media_url: e.target.value })}
                              placeholder="Paste Image/Video URL or upload"
                              className="flex-1 min-h-[36px] rounded-lg border border-[#D4CBB8] px-3 text-xs"
                            />
                            <label className="min-h-[36px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold text-[#0F241D] cursor-pointer">
                              <Upload className="h-3.5 w-3.5" /> Upload
                              <input
                                type="file"
                                accept="image/*,video/mp4,video/webm,video/ogg"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    uploadDetailSectionMedia(f, (url, isVid) =>
                                      updateDetailSection(sIdx, { media_url: url, media_type: isVid ? 'video' : 'image' }),
                                    );
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </>
                      ) : (
                        <div className="sm:col-span-2 space-y-2.5">
                          {(sec.tabs || []).map((tab, tIdx) => (
                            <div key={tab.id} className="rounded-lg border border-[#EFE7D8] bg-[#FBF9F5] p-2.5 space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  value={tab.label}
                                  onChange={(e) => {
                                    const nextTabs = [...(sec.tabs || [])];
                                    nextTabs[tIdx] = { ...nextTabs[tIdx], label: e.target.value };
                                    updateDetailSection(sIdx, { tabs: nextTabs });
                                  }}
                                  placeholder="Tab Label (e.g. ASHWAGANDHA)"
                                  className="min-h-[34px] w-44 rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs font-bold"
                                />
                                <input
                                  value={tab.chart_image_url || ''}
                                  onChange={(e) => {
                                    const nextTabs = [...(sec.tabs || [])];
                                    nextTabs[tIdx] = { ...nextTabs[tIdx], chart_image_url: e.target.value };
                                    updateDetailSection(sIdx, { tabs: nextTabs });
                                  }}
                                  placeholder="Chart Image URL"
                                  className="flex-1 min-h-[34px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                                />
                                <label className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold cursor-pointer">
                                  <Upload className="h-3 w-3" /> Chart
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) {
                                        uploadDetailSectionMedia(f, (url) => {
                                          const nextTabs = [...(sec.tabs || [])];
                                          nextTabs[tIdx] = { ...nextTabs[tIdx], chart_image_url: url };
                                          updateDetailSection(sIdx, { tabs: nextTabs });
                                        });
                                      }
                                    }}
                                  />
                                </label>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {tab.stats.map((st, kIdx) => (
                                  <div key={kIdx} className="flex items-center gap-1.5 bg-white rounded-lg border border-[#E2D8C4] p-1.5">
                                    <input
                                      value={st.value}
                                      onChange={(e) => {
                                        const nextTabs = [...(sec.tabs || [])];
                                        const nextStats = [...nextTabs[tIdx].stats];
                                        nextStats[kIdx] = { ...nextStats[kIdx], value: e.target.value };
                                        nextTabs[tIdx] = { ...nextTabs[tIdx], stats: nextStats };
                                        updateDetailSection(sIdx, { tabs: nextTabs });
                                      }}
                                      placeholder="70%"
                                      className="w-16 min-h-[32px] rounded border border-[#D4CBB8] px-2 text-xs font-bold"
                                    />
                                    <input
                                      value={st.label}
                                      onChange={(e) => {
                                        const nextTabs = [...(sec.tabs || [])];
                                        const nextStats = [...nextTabs[tIdx].stats];
                                        nextStats[kIdx] = { ...nextStats[kIdx], label: e.target.value };
                                        nextTabs[tIdx] = { ...nextTabs[tIdx], stats: nextStats };
                                        updateDetailSection(sIdx, { tabs: nextTabs });
                                      }}
                                      placeholder="Metric description"
                                      className="flex-1 min-h-[32px] rounded border border-[#D4CBB8] px-2 text-xs"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Per-Product FAQs */}
              <div className="sm:col-span-2 rounded-2xl border border-[#E2D8C4] bg-[#FBF9F5] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">
                      Product-Specific FAQs ({editing.faqs?.length || 0})
                    </div>
                    <p className="text-[11px] text-[#4D5E57]">
                      Displayed cleanly in the FAQ accordion on this product&apos;s page.
                    </p>
                  </div>
                  <button type="button" onClick={addFaqItem} className="min-h-[32px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold text-[#0F241D] cursor-pointer">
                    <Plus className="h-3.5 w-3.5" /> Add FAQ
                  </button>
                </div>
                {(editing.faqs || []).map((faq, fIdx) => (
                  <div key={faq.id} className="rounded-xl bg-white border border-[#E2D8C4] p-2.5 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        value={faq.question}
                        onChange={(e) => updateFaqItem(fIdx, { question: e.target.value })}
                        placeholder="Question"
                        className="flex-1 min-h-[34px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs font-semibold"
                      />
                      <button type="button" onClick={() => removeFaqItem(fIdx)} className="text-xs font-semibold text-red-700 hover:underline cursor-pointer">
                        Del
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) => updateFaqItem(fIdx, { answer: e.target.value })}
                      placeholder="Answer"
                      className="w-full rounded-lg border border-[#D4CBB8] p-2 text-xs"
                    />
                  </div>
                ))}
              </div>

              {/* Per-Product Reviews Manager */}
              {editing.id && (
                <div className="sm:col-span-2 rounded-2xl border border-[#E2D8C4] bg-[#FBF9F5] p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#9F5B2A]">
                    Product Reviews ({editing.reviews?.length || 0})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      value={newAdminReview.author_name}
                      onChange={(e) => setNewAdminReview((r) => ({ ...r, author_name: e.target.value }))}
                      placeholder="Customer Name"
                      className="sm:col-span-4 min-h-[36px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                    />
                    <select
                      value={newAdminReview.rating}
                      onChange={(e) => setNewAdminReview((r) => ({ ...r, rating: Number(e.target.value) }))}
                      className="sm:col-span-3 min-h-[36px] rounded-lg border border-[#D4CBB8] bg-white px-2 text-xs"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{n} Stars</option>
                      ))}
                    </select>
                    <input
                      value={newAdminReview.title}
                      onChange={(e) => setNewAdminReview((r) => ({ ...r, title: e.target.value }))}
                      placeholder="Headline"
                      className="sm:col-span-5 min-h-[36px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                    />
                    <input
                      value={newAdminReview.comment}
                      onChange={(e) => setNewAdminReview((r) => ({ ...r, comment: e.target.value }))}
                      placeholder="Review feedback comment..."
                      className="sm:col-span-9 min-h-[36px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={savingReview || !newAdminReview.comment.trim()}
                      onClick={handleAddAdminReview}
                      className="sm:col-span-3 min-h-[36px] rounded-full bg-[#0F241D] text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                    >
                      {savingReview ? 'Adding...' : '+ Add Review'}
                    </button>
                  </div>
                  {(editing.reviews || []).length > 0 && (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {(editing.reviews || []).map((rev) => (
                        <div key={rev.id} className="flex items-center justify-between gap-2 rounded-lg bg-white border border-[#E2D8C4] px-3 py-2 text-xs">
                          <div className="min-w-0">
                            <span className="font-bold text-[#0F241D]">{rev.author_name}</span> ({rev.rating}★)
                            {rev.title ? ` — ${rev.title}` : ''}: <span className="text-[#4D5E57]">{rev.comment}</span>
                          </div>
                          <button type="button" onClick={() => handleDeleteAdminReview(rev.id)} className="text-red-700 font-semibold shrink-0 hover:underline cursor-pointer">
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="min-h-[42px] rounded-full border border-[#D4CBB8] px-5 text-sm font-semibold">
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="min-h-[42px] rounded-full bg-[#0F241D] px-6 text-sm font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {savingProduct ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
