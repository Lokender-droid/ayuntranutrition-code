import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Image as ImageIcon, Plus, RotateCcw, Search, Star, Trash2, Upload, X } from 'lucide-react';
import { apiRequest, formatINR } from '../../lib/api';
import { ICON_OPTIONS } from '../../lib/icons';
import { useCategories } from '../../hooks/useBootstrap';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import type { Product, ProductAddon, ProductVariant } from '../../types/commerce';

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

  const { data: products = [] } = useQuery({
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

  const handleUploadProductImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadingImage(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = String(reader.result || '').split(',')[1] || '';
        const { data } = await apiRequest<{ id: number; url: string }>('/admin/media/upload', {
          method: 'POST',
          body: JSON.stringify({ file_name: file.name, mime_type: file.type, base64_data: base64 }),
        });
        const current = editing.images || [];
        setEditing({ ...editing, images: [data.url, ...current] });
        await qc.invalidateQueries({ queryKey: ['admin-media'] });
        pushToast('Image uploaded and set as primary');
      } catch (err: unknown) {
        pushToast(err instanceof Error ? err.message : 'Image upload failed', 'error');
      } finally {
        setUploadingImage(false);
        e.target.value = '';
      }
    };
    reader.readAsDataURL(file);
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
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
      pushToast(err instanceof Error ? err.message : 'Save failed', 'error');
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
                <label className="block text-xs font-semibold mb-1">Short Description</label>
                <textarea
                  rows={2}
                  value={editing.short_description || ''}
                  onChange={(e) => setEditing({ ...editing, short_description: e.target.value })}
                  className="w-full rounded-xl border border-[#D4CBB8] p-3 text-sm"
                />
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
                      className="col-span-2 sm:col-span-5 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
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
                      placeholder="Price"
                      className="sm:col-span-2 min-h-[36px] rounded-lg border border-[#D4CBB8] px-2.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => removeVariant(idx)}
                      className="col-span-2 sm:col-span-2 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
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
                      Product Images &amp; Gallery
                    </div>
                    <p className="text-[11px] text-[#4D5E57]">
                      The first image is the primary storefront thumbnail.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-4 text-xs font-bold text-white cursor-pointer hover:bg-[#18352B]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                      <input
                        type="file"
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
                      {idx === 0 ? (
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-[#0F241D]">
                          <Star className="h-3 w-3 fill-[#C9933B] text-[#C9933B]" /> Primary
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPrimaryImage(idx)}
                          className="mt-1 text-[10px] font-semibold text-[#9F5B2A] hover:underline cursor-pointer"
                        >
                          Make Primary
                        </button>
                      )}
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
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="min-h-[42px] rounded-full border border-[#D4CBB8] px-5 text-sm font-semibold">
                Cancel
              </button>
              <button type="submit" className="min-h-[42px] rounded-full bg-[#0F241D] px-6 text-sm font-bold text-white cursor-pointer">
                Save Product
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
