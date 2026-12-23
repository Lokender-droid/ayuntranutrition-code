import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Edit2, Eye, EyeOff, FileText, Film, Plus, RotateCcw, Share2, Trash2, Upload } from 'lucide-react';
import { apiRequest, formatApiError } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { RichTextEditor } from '../../components/ui/RichTextEditor';
import type {
  BlogPost,
  Category,
  CmsItem,
  FooterQuickLink,
  SocialLinkItem,
  SocialPlatform,
  StoreSettings,
  User,
} from '../../types/commerce';

export const AdminCategoriesPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [imageUrl, setImageUrl] = useState('/images/cat-adaptogens.svg');
  const [showInMenu, setShowInMenu] = useState(true);
  const [editing, setEditing] = useState<Category | null>(null);

  const { data: cats = [] } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await apiRequest<Category[]>('/admin/categories')).data,
  });

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ['admin-categories'] });
    await qc.invalidateQueries({ queryKey: ['categories'] });
    await qc.invalidateQueries({ queryKey: ['bootstrap'] });
    await qc.invalidateQueries({ queryKey: ['admin-products'] });
  };

  const uploadCategoryImage = async (file: File, onUrl: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result || '').split(',')[1] || '';
      try {
        const { data } = await apiRequest<{ url: string }>('/admin/media/upload', {
          method: 'POST',
          body: JSON.stringify({ file_name: file.name, mime_type: file.type, base64_data: base64 }),
        });
        onUrl(data.url);
        pushToast('Category image uploaded');
      } catch (err: unknown) {
        pushToast(err instanceof Error ? err.message : 'Upload failed', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const [savingCat, setSavingCat] = useState(false);

  const createCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingCat || !name.trim()) return;
    setSavingCat(true);
    try {
      await apiRequest('/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), description: desc, image_url: imageUrl, show_in_menu: showInMenu }),
      });
      setName('');
      setDesc('');
      await refresh();
      pushToast('Category created');
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Failed to create category'), 'error');
    } finally {
      setSavingCat(false);
    }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || savingCat) return;
    setSavingCat(true);
    try {
      await apiRequest(`/admin/categories/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editing.name,
          description: editing.description,
          image_url: editing.image_url,
          show_in_menu: Boolean(editing.show_in_menu),
          sort_order: editing.sort_order ?? 1,
        }),
      });
      setEditing(null);
      await refresh();
      pushToast('Category updated');
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Failed to update category'), 'error');
    } finally {
      setSavingCat(false);
    }
  };

  const toggleMenu = async (cat: Category) => {
    const next = !(cat.show_in_menu !== false && cat.show_in_menu !== 0);
    await apiRequest(`/admin/categories/${cat.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ show_in_menu: next }),
    });
    await refresh();
    pushToast(next ? `${cat.name} shown in menu` : `${cat.name} hidden from menu`);
  };

  const removeCat = async (id: number) => {
    try {
      await apiRequest(`/admin/categories/${id}`, { method: 'DELETE' });
      await refresh();
      pushToast('Category deleted from store & menus');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Cannot delete category';
      if (msg.toLowerCase().includes('assigned') || msg.toLowerCase().includes('reassign') || msg.toLowerCase().includes('force')) {
        if (window.confirm('This category has products assigned to it. Delete it anyway and remove it from products & menus?')) {
          try {
            await apiRequest(`/admin/categories/${id}?force=true`, { method: 'DELETE' });
            await refresh();
            pushToast('Category deleted and removed from products & menus');
            return;
          } catch (forceErr: unknown) {
            pushToast(forceErr instanceof Error ? forceErr.message : 'Force delete failed', 'error');
            return;
          }
        }
      }
      pushToast(msg, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Categories & Menu Visibility</h1>
        <p className="text-xs sm:text-sm text-[#4D5E57]">Manage category images, sort order, and whether each category appears in storefront menus.</p>
      </div>

      <form onSubmit={createCat} className="rounded-2xl border border-[#E2D8C4] bg-white p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-center">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Category Name" className="sm:col-span-2 min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description" className="sm:col-span-2 min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <button type="submit" className="min-h-[42px] rounded-full bg-[#0F241D] text-sm font-bold text-white cursor-pointer">
          Add Category
        </button>
        <div className="sm:col-span-3 flex items-center gap-2">
          <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Image URL" className="flex-1 min-h-[38px] rounded-xl border border-[#D4CBB8] px-3 text-xs" />
          <label className="min-h-[38px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> Upload
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadCategoryImage(e.target.files[0], setImageUrl)} />
          </label>
        </div>
        <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" checked={showInMenu} onChange={(e) => setShowInMenu(e.target.checked)} className="h-4 w-4 accent-[#0F241D]" />
          Show in Storefront Menu
        </label>
      </form>

      <div className="rounded-2xl border border-[#E2D8C4] bg-white divide-y divide-[#EFE7D8]">
        {cats.map((c) => {
          const inMenu = c.show_in_menu !== false && c.show_in_menu !== 0;
          return (
            <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <img src={c.image_url || '/images/cat-adaptogens.svg'} alt={c.name} className="h-12 w-12 rounded-xl object-cover bg-[#EFE7D8] shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-[#0F241D] flex items-center gap-1.5">
                    <span>{c.name}</span>
                    <span className="text-xs text-[#4D5E57] font-normal">/{c.slug}</span>
                  </div>
                  <div className="text-xs text-[#4D5E57] truncate">{c.description}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleMenu(c)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold cursor-pointer ${
                    inMenu ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-stone-100 text-stone-600 border border-stone-200'
                  }`}
                >
                  {inMenu ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {inMenu ? 'In Menu' : 'Hidden'}
                </button>
                <button type="button" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`} className="p-2 text-[#0F241D] hover:bg-[#EFE7D8] rounded-lg cursor-pointer">
                  <Edit2 className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => removeCat(c.id)} aria-label={`Delete ${c.name}`} className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Category">
        {editing && (
          <form onSubmit={saveEdit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Name</label>
              <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Description</label>
              <textarea rows={2} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="w-full rounded-xl border border-[#D4CBB8] p-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Sort Order</label>
              <input type="number" value={editing.sort_order ?? 1} onChange={(e) => setEditing({ ...editing, sort_order: Number(e.target.value) })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Category Image URL</label>
              <div className="flex gap-2">
                <input value={editing.image_url || ''} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} className="flex-1 min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-xs" />
                <label className="min-h-[40px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> Upload
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadCategoryImage(e.target.files[0], (url) => setEditing({ ...editing, image_url: url }))} />
                </label>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" checked={editing.show_in_menu !== false && editing.show_in_menu !== 0} onChange={(e) => setEditing({ ...editing, show_in_menu: e.target.checked })} />
              Show in Storefront Navigation Menu
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="min-h-[40px] rounded-full border border-[#D4CBB8] px-5 text-xs font-semibold">Cancel</button>
              <button type="submit" className="min-h-[40px] rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white cursor-pointer">Save Category</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

interface CouponRow {
  id: number;
  code: string;
  discount_type: 'percent' | 'fixed';
  amount: number;
  minimum_amount: number;
  max_uses: number | null;
  used_count?: number;
  expires_at: string | null;
  is_active: number | boolean;
}

export const AdminCouponsPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [code, setCode] = useState('');
  const [amount, setAmount] = useState(15);
  const [minAmount, setMinAmount] = useState(499);
  const [maxUses, setMaxUses] = useState<string>('500');
  const [expiresAt, setExpiresAt] = useState('');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [editingCoupon, setEditingCoupon] = useState<CouponRow | null>(null);
  const [savingCoupon, setSavingCoupon] = useState(false);

  const { data: coupons = [] } = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: async () => (await apiRequest<CouponRow[]>('/admin/coupons')).data,
  });

  const addCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingCoupon || !code.trim() || amount <= 0) return;
    setSavingCoupon(true);
    try {
      await apiRequest('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim(),
          discount_type: type,
          amount,
          minimum_amount: minAmount,
          max_uses: maxUses ? Number(maxUses) : null,
          expires_at: expiresAt || null,
          is_active: true,
        }),
      });
      setCode('');
      setExpiresAt('');
      await qc.invalidateQueries({ queryKey: ['admin-coupons'] });
      pushToast('Coupon created');
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Failed to create coupon'), 'error');
    } finally {
      setSavingCoupon(false);
    }
  };

  const saveEditCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCoupon || savingCoupon) return;
    setSavingCoupon(true);
    try {
      await apiRequest(`/admin/coupons/${editingCoupon.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          code: editingCoupon.code,
          discount_type: editingCoupon.discount_type,
          amount: editingCoupon.amount,
          minimum_amount: editingCoupon.minimum_amount,
          max_uses: editingCoupon.max_uses,
          expires_at: editingCoupon.expires_at,
          is_active: Boolean(editingCoupon.is_active),
        }),
      });
      setEditingCoupon(null);
      await qc.invalidateQueries({ queryKey: ['admin-coupons'] });
      pushToast('Coupon updated');
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Failed to update coupon'), 'error');
    } finally {
      setSavingCoupon(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Coupons &amp; Promotions</h1>
      <form onSubmit={addCoupon} className="rounded-2xl border border-[#E2D8C4] bg-white p-4 grid grid-cols-1 sm:grid-cols-6 gap-3">
        <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Code (e.g. MONSOON20)" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm sm:col-span-2" />
        <select value={type} onChange={(e) => setType(e.target.value as 'percent' | 'fixed')} className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm bg-white">
          <option value="percent">Percent %</option>
          <option value="fixed">Flat ₹</option>
        </select>
        <input type="number" required value={amount} onChange={(e) => setAmount(Number(e.target.value))} placeholder="Amount" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input type="number" value={minAmount} onChange={(e) => setMinAmount(Number(e.target.value))} placeholder="Min ₹" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} aria-label="Expiry date" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input type="number" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="Max uses" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <button type="submit" className="min-h-[42px] rounded-full bg-[#0F241D] text-sm font-bold text-white cursor-pointer sm:col-span-2">Create Coupon</button>
      </form>
      <div className="rounded-2xl border border-[#E2D8C4] bg-white divide-y divide-[#EFE7D8]">
        {coupons.map((c) => (
          <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#0F241D]">{c.code}</span>
                <Badge tone={c.is_active ? 'success' : 'danger'}>{c.is_active ? 'Active' : 'Inactive'}</Badge>
              </div>
              <div className="text-xs text-[#4D5E57]">
                {c.discount_type === 'percent' ? `${c.amount}% off` : `₹${c.amount} off`} • Min ₹{c.minimum_amount}
                {c.max_uses ? ` • Used ${c.used_count || 0}/${c.max_uses}` : ''}
                {c.expires_at ? ` • Expires ${String(c.expires_at).slice(0, 10)}` : ''}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={`Edit coupon ${c.code}`}
                onClick={() => setEditingCoupon(c)}
                className="p-2 text-[#0F241D] hover:bg-[#EFE7D8] rounded-lg cursor-pointer"
              >
                <Edit2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={`Delete coupon ${c.code}`}
                onClick={async () => {
                  await apiRequest(`/admin/coupons/${c.id}`, { method: 'DELETE' });
                  await qc.invalidateQueries({ queryKey: ['admin-coupons'] });
                  pushToast('Coupon deleted');
                }}
                className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={Boolean(editingCoupon)} onClose={() => setEditingCoupon(null)} title={`Edit Coupon ${editingCoupon?.code || ''}`}>
        {editingCoupon && (
          <form onSubmit={saveEditCoupon} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Code</label>
                <input required value={editingCoupon.code} onChange={(e) => setEditingCoupon({ ...editingCoupon, code: e.target.value.toUpperCase() })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Type</label>
                <select value={editingCoupon.discount_type} onChange={(e) => setEditingCoupon({ ...editingCoupon, discount_type: e.target.value as 'percent' | 'fixed' })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm bg-white">
                  <option value="percent">Percent %</option>
                  <option value="fixed">Flat ₹</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Amount</label>
                <input type="number" required value={editingCoupon.amount} onChange={(e) => setEditingCoupon({ ...editingCoupon, amount: Number(e.target.value) })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Minimum Order ₹</label>
                <input type="number" value={editingCoupon.minimum_amount} onChange={(e) => setEditingCoupon({ ...editingCoupon, minimum_amount: Number(e.target.value) })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Max Uses</label>
                <input type="number" value={editingCoupon.max_uses ?? ''} onChange={(e) => setEditingCoupon({ ...editingCoupon, max_uses: e.target.value ? Number(e.target.value) : null })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Expiry Date</label>
                <input type="date" value={editingCoupon.expires_at ? String(editingCoupon.expires_at).slice(0, 10) : ''} onChange={(e) => setEditingCoupon({ ...editingCoupon, expires_at: e.target.value || null })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" checked={Boolean(editingCoupon.is_active)} onChange={(e) => setEditingCoupon({ ...editingCoupon, is_active: e.target.checked })} className="h-4 w-4 accent-[#0F241D]" />
              Coupon Active
            </label>
            <button type="submit" className="min-h-[44px] w-full rounded-full bg-[#0F241D] text-xs font-bold text-white cursor-pointer">Save Coupon Changes</button>
          </form>
        )}
      </Modal>
    </div>
  );
};

interface ShippingRuleRow {
  id: number;
  name: string;
  state_codes: string;
  min_order_amount: number;
  max_order_amount: number | null;
  flat_rate: number;
  free_shipping_threshold: number | null;
  cod_available: number | boolean;
  cod_fee: number;
  estimated_days: string;
  is_active: number | boolean;
}

export const AdminShippingPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [name, setName] = useState('');
  const [stateCodes, setStateCodes] = useState('*');
  const [flatRate, setFlatRate] = useState(99);
  const [threshold, setThreshold] = useState(999);
  const [codFee, setCodFee] = useState(49);
  const [codAvailable, setCodAvailable] = useState(true);
  const [editingRule, setEditingRule] = useState<ShippingRuleRow | null>(null);
  const [savingRule, setSavingRule] = useState(false);

  const { data: rules = [] } = useQuery({
    queryKey: ['admin-shipping'],
    queryFn: async () => (await apiRequest<ShippingRuleRow[]>('/admin/shipping-rules')).data,
  });

  const addRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRule || !name.trim()) return;
    setSavingRule(true);
    try {
      await apiRequest('/admin/shipping-rules', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          state_codes: stateCodes || '*',
          flat_rate: flatRate,
          free_shipping_threshold: threshold,
          cod_fee: codFee,
          cod_available: codAvailable,
        }),
      });
      setName('');
      setStateCodes('*');
      await qc.invalidateQueries({ queryKey: ['admin-shipping'] });
      pushToast('Shipping rule saved');
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Failed to create shipping rule'), 'error');
    } finally {
      setSavingRule(false);
    }
  };

  const saveEditRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRule || savingRule) return;
    setSavingRule(true);
    try {
      await apiRequest(`/admin/shipping-rules/${editingRule.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editingRule),
      });
      setEditingRule(null);
      await qc.invalidateQueries({ queryKey: ['admin-shipping'] });
      pushToast('Shipping rule updated');
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Failed to update shipping rule'), 'error');
    } finally {
      setSavingRule(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Shipping &amp; COD Rules</h1>
      <form onSubmit={addRule} className="rounded-2xl border border-[#E2D8C4] bg-white p-4 grid grid-cols-1 sm:grid-cols-6 gap-3">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Zone / Rule Name" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm sm:col-span-2" />
        <input value={stateCodes} onChange={(e) => setStateCodes(e.target.value)} placeholder="States (* or MH,KA)" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input type="number" value={flatRate} onChange={(e) => setFlatRate(Number(e.target.value))} placeholder="Flat Rate ₹" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input type="number" value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} placeholder="Free Above ₹" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input type="number" value={codFee} onChange={(e) => setCodFee(Number(e.target.value))} placeholder="COD Fee ₹" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <label className="inline-flex items-center gap-2 text-xs font-semibold sm:col-span-2 cursor-pointer">
          <input type="checkbox" checked={codAvailable} onChange={(e) => setCodAvailable(e.target.checked)} className="h-4 w-4 accent-[#0F241D]" />
          COD Enabled in Zone
        </label>
        <button type="submit" className="min-h-[42px] rounded-full bg-[#0F241D] text-sm font-bold text-white cursor-pointer sm:col-span-2">Add Rule</button>
      </form>
      <div className="rounded-2xl border border-[#E2D8C4] bg-white divide-y divide-[#EFE7D8]">
        {rules.map((r) => (
          <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-2 text-sm">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#0F241D]">{r.name}</span>
                <Badge tone="sand">{r.estimated_days}</Badge>
                {!r.cod_available && <Badge tone="danger">No COD</Badge>}
              </div>
              <div className="text-xs text-[#4D5E57]">
                States: {r.state_codes || '*'} • Flat ₹{r.flat_rate} • Free above ₹{r.free_shipping_threshold ?? 0} • COD Fee ₹{r.cod_fee}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={`Edit rule ${r.name}`}
                onClick={() => setEditingRule(r)}
                className="p-2 text-[#0F241D] hover:bg-[#EFE7D8] rounded-lg cursor-pointer"
              >
                <Edit2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={`Delete rule ${r.name}`}
                onClick={async () => {
                  await apiRequest(`/admin/shipping-rules/${r.id}`, { method: 'DELETE' });
                  await qc.invalidateQueries({ queryKey: ['admin-shipping'] });
                  pushToast('Shipping rule deleted');
                }}
                className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={Boolean(editingRule)} onClose={() => setEditingRule(null)} title={`Edit Rule — ${editingRule?.name || ''}`}>
        {editingRule && (
          <form onSubmit={saveEditRule} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold mb-1">Zone / Rule Name</label>
                <input required value={editingRule.name} onChange={(e) => setEditingRule({ ...editingRule, name: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">States (* or comma-separated)</label>
                <input value={editingRule.state_codes} onChange={(e) => setEditingRule({ ...editingRule, state_codes: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Estimated Days</label>
                <input value={editingRule.estimated_days} onChange={(e) => setEditingRule({ ...editingRule, estimated_days: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Flat Rate ₹</label>
                <input type="number" value={editingRule.flat_rate} onChange={(e) => setEditingRule({ ...editingRule, flat_rate: Number(e.target.value) })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Free Shipping Above ₹</label>
                <input type="number" value={editingRule.free_shipping_threshold ?? ''} onChange={(e) => setEditingRule({ ...editingRule, free_shipping_threshold: e.target.value ? Number(e.target.value) : null })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">COD Fee ₹</label>
                <input type="number" value={editingRule.cod_fee} onChange={(e) => setEditingRule({ ...editingRule, cod_fee: Number(e.target.value) })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" checked={Boolean(editingRule.cod_available)} onChange={(e) => setEditingRule({ ...editingRule, cod_available: e.target.checked })} className="h-4 w-4 accent-[#0F241D]" />
              COD Available in Zone
            </label>
            <button type="submit" className="min-h-[44px] w-full rounded-full bg-[#0F241D] text-xs font-bold text-white cursor-pointer">Save Rule Changes</button>
          </form>
        )}
      </Modal>
    </div>
  );
};

export const AdminCmsContentPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<'nav_item' | 'faq' | 'testimonial' | 'banner' | 'blog' | 'page_content'>('nav_item');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');
  const [showDesktop, setShowDesktop] = useState(true);
  const [showMobile, setShowMobile] = useState(true);
  const [editingCms, setEditingCms] = useState<CmsItem | null>(null);
  const [editingBlog, setEditingBlog] = useState<Partial<BlogPost> | null>(null);
  const [savingBlog, setSavingBlog] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<Partial<CmsItem> | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const { data: items = [] } = useQuery({
    queryKey: ['admin-cms', tab],
    queryFn: async () =>
      tab === 'blog'
        ? (await apiRequest<BlogPost[]>('/admin/blog')).data
        : (await apiRequest<CmsItem[]>(`/admin/cms/${tab}?include_deleted=true`)).data,
  });

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ['admin-cms', tab] });
    await qc.invalidateQueries({ queryKey: ['bootstrap'] });
    await qc.invalidateQueries({ queryKey: ['cms-page'] });
    await qc.invalidateQueries({ queryKey: ['blog-posts'] });
    await qc.invalidateQueries({ queryKey: ['blog-post'] });
  };

  const uploadMediaForCms = async (file: File, onUrl: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result || '').split(',')[1] || '';
      try {
        const { data } = await apiRequest<{ url: string }>('/admin/media/upload', {
          method: 'POST',
          body: JSON.stringify({ file_name: file.name, mime_type: file.type, base64_data: base64 }),
        });
        onUrl(data.url);
        pushToast('Media uploaded');
      } catch (err: unknown) {
        pushToast(err instanceof Error ? err.message : 'Upload failed', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const createItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'blog') {
      await apiRequest('/admin/blog', {
        method: 'POST',
        body: JSON.stringify({ title, category: subtitle || 'Clinical Science', excerpt: body, content: `<p>${body}</p>` }),
      });
    } else {
      await apiRequest(`/admin/cms/${tab}`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          subtitle,
          body,
          is_active: true,
          meta: tab === 'nav_item' ? { show_in_desktop: showDesktop, show_in_mobile: showMobile, mega: false } : {},
        }),
      });
    }
    setTitle('');
    setSubtitle('');
    setBody('');
    await refresh();
    pushToast('Content item created');
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCms) return;
    await apiRequest(`/admin/cms/${tab}/${editingCms.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: editingCms.title,
        subtitle: editingCms.subtitle,
        body: editingCms.body,
        media_url: editingCms.media_url,
        sort_order: editingCms.sort_order ?? 1,
        is_active: Boolean(editingCms.is_active),
        meta: editingCms.meta || {},
      }),
    });
    setEditingCms(null);
    await refresh();
    pushToast('Updated item');
  };

  const toggleActive = async (item: CmsItem) => {
    const next = !(item.is_active === true || item.is_active === 1);
    await apiRequest(`/admin/cms/${tab}/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: next }),
    });
    await refresh();
    pushToast(next ? 'Visible on storefront' : 'Hidden from storefront');
  };

  const toggleBlogStatus = async (post: BlogPost) => {
    const nextStatus = post.status === 'draft' ? 'publish' : 'draft';
    await apiRequest(`/admin/blog/${post.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    await refresh();
    pushToast(nextStatus === 'publish' ? 'Blog post published live' : 'Blog post unpublished (draft)');
  };

  const saveBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBlog?.title?.trim()) return;
    setSavingBlog(true);
    try {
      if (editingBlog.id) {
        await apiRequest(`/admin/blog/${editingBlog.id}`, {
          method: 'PATCH',
          body: JSON.stringify(editingBlog),
        });
        pushToast('Blog article updated');
      } else {
        await apiRequest('/admin/blog', {
          method: 'POST',
          body: JSON.stringify(editingBlog),
        });
        pushToast(editingBlog.status === 'draft' ? 'Blog saved as draft' : 'Blog published live!');
      }
      setEditingBlog(null);
      await refresh();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Failed to save blog post', 'error');
    } finally {
      setSavingBlog(false);
    }
  };

  const savePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPolicy?.title?.trim()) return;
    setSavingPolicy(true);
    try {
      const normalizedSlug = (editingPolicy.slug || editingPolicy.title || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const payload = {
        title: editingPolicy.title,
        slug: normalizedSlug,
        subtitle: editingPolicy.subtitle || '',
        body: editingPolicy.body || '',
        sort_order: Number(editingPolicy.sort_order ?? 10),
        is_active: editingPolicy.is_active === undefined ? true : Boolean(editingPolicy.is_active),
      };
      if (editingPolicy.id) {
        await apiRequest(`/admin/cms/page_content/${editingPolicy.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        pushToast('Policy page updated & synced to Footer');
      } else {
        await apiRequest('/admin/cms/page_content', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        pushToast('New policy page added to Footer');
      }
      setEditingPolicy(null);
      await refresh();
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Failed to save policy page', 'error');
    } finally {
      setSavingPolicy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">CMS Navigation, Policies, Banners &amp; Content</h1>
        <p className="text-xs sm:text-sm text-[#4D5E57]">Control navigation menus, Footer policy pages, blogs, FAQs, testimonials, and banners from the backend.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {([
          ['nav_item', 'Navigation Menu'],
          ['page_content', 'Policy Pages (Footer)'],
          ['faq', 'FAQs'],
          ['testimonial', 'Testimonials'],
          ['banner', 'Banners'],
          ['blog', 'Blog Posts'],
        ] as const).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`min-h-[38px] rounded-full px-4 text-xs font-bold cursor-pointer ${
              tab === k ? 'bg-[#0F241D] text-white' : 'bg-white border border-[#D4CBB8] text-[#111D18]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'blog' ? (
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-bold text-sm text-[#0F241D]">Create &amp; Edit Clinical Blog Articles</div>
            <p className="text-xs text-[#4D5E57]">Add rich formatted text (Bold, Italic, Headings, Links), upload cover &amp; inline images, and Publish / Unpublish anytime.</p>
          </div>
          <button
            type="button"
            onClick={() =>
              setEditingBlog({
                title: '',
                category: 'Clinical Science',
                excerpt: '',
                content: '',
                image_url: '/images/prod-ashwagandha.svg',
                author_name: 'Ayuntra Clinical Editorial',
                read_time: '5 min read',
                status: 'publish',
              })
            }
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-5 text-xs sm:text-sm font-bold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Write New Blog Post
          </button>
        </div>
      ) : tab === 'page_content' ? (
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-bold text-sm text-[#0F241D]">Footer Policy &amp; Services Pages</div>
            <p className="text-xs text-[#4D5E57]">
              Create, edit, publish, or hide policy pages (Privacy Policy, Terms &amp; Conditions, Shopping &amp; Delivery, Shipping, Refund &amp; Cancellation). Active pages appear automatically in the Footer.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setEditingPolicy({
                title: '',
                slug: '',
                subtitle: 'Effective 2026',
                body: '<p>Enter policy details here...</p>',
                sort_order: items.length + 1,
                is_active: true,
              })
            }
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-5 text-xs sm:text-sm font-bold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Policy Page
          </button>
        </div>
      ) : (
        <form onSubmit={createItem} className="rounded-2xl border border-[#E2D8C4] bg-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={tab === 'nav_item' ? 'Menu Label (e.g. Track Order)' : 'Title / Question'} className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
          <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder={tab === 'nav_item' ? 'Tooltip / Subtitle' : 'Subtitle / Category'} className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
          <input required value={body} onChange={(e) => setBody(e.target.value)} placeholder={tab === 'nav_item' ? 'Link URL (e.g. /track-order)' : 'Body / URL / Excerpt'} className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
          {tab === 'nav_item' && (
            <div className="sm:col-span-3 flex flex-wrap gap-5 text-xs font-semibold">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={showDesktop} onChange={(e) => setShowDesktop(e.target.checked)} /> Show in Desktop Menu
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={showMobile} onChange={(e) => setShowMobile(e.target.checked)} /> Show in Phone Menu
              </label>
            </div>
          )}
          <button type="submit" className="sm:col-span-3 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0F241D] text-sm font-bold text-white cursor-pointer">
            <Plus className="h-4 w-4" /> Create {tab === 'nav_item' ? 'Menu Item' : tab}
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-[#E2D8C4] bg-white divide-y divide-[#EFE7D8]">
        {items.map((item) => {
          const isDeleted = 'deleted_at' in item && Boolean(item.deleted_at);
          const cms = item as CmsItem;
          const isActive = cms.is_active === true || cms.is_active === 1;
          const meta = (cms.meta || {}) as Record<string, unknown>;
          return (
            <div key={item.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="min-w-0">
                  <div className="font-bold text-[#0F241D] truncate">{item.title}</div>
                  <div className="text-xs text-[#4D5E57] truncate">
                    {'subtitle' in item ? `${item.subtitle || ''} ${cms.body ? `• ${cms.body.slice(0, 60)}` : ''}` : (item as BlogPost).category}
                  </div>
                  {tab === 'page_content' && cms.slug && (
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-[10px] font-mono rounded bg-[#EFE7D8] px-2 py-0.5 text-[#0F241D]">
                        URL: {['privacy-policy', 'terms', 'shipping-policy', 'refund-policy', 'cancellation-policy', 'about'].includes(cms.slug) ? `/${cms.slug}` : `/policies/${cms.slug}`}
                      </span>
                      <span className="text-[10px] text-[#4D5E57]">Order: {cms.sort_order ?? 0}</span>
                    </div>
                  )}
                  {tab === 'nav_item' && (
                    <div className="flex gap-1.5 mt-1">
                      <span className="text-[10px] rounded bg-[#EFE7D8] px-2 py-0.5 font-semibold">
                        Desktop: {meta.show_in_desktop !== false ? 'Shown' : 'Hidden'}
                      </span>
                      <span className="text-[10px] rounded bg-[#EFE7D8] px-2 py-0.5 font-semibold">
                        Phone: {meta.show_in_mobile !== false ? 'Shown' : 'Hidden'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {tab === 'blog' && (() => {
                  const blog = item as BlogPost;
                  const isPublished = blog.status !== 'draft';
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => toggleBlogStatus(blog)}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold cursor-pointer ${
                          isPublished ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {isPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        {isPublished ? 'Published' : 'Unpublished'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingBlog(blog)}
                        aria-label={`Edit blog ${blog.title}`}
                        className="p-2 text-[#0F241D] hover:bg-[#EFE7D8] rounded-lg cursor-pointer"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                    </>
                  );
                })()}
                {tab !== 'blog' && !isDeleted && (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleActive(cms)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold cursor-pointer ${
                        isActive ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-stone-100 text-stone-600 border border-stone-200'
                      }`}
                    >
                      {isActive ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      {isActive ? 'Shown' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={() => (tab === 'page_content' ? setEditingPolicy(cms) : setEditingCms(cms))}
                      aria-label={`Edit ${item.title}`}
                      className="p-2 text-[#0F241D] hover:bg-[#EFE7D8] rounded-lg cursor-pointer"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                  </>
                )}
                {isDeleted && <Badge tone="danger">Trashed</Badge>}
                {isDeleted && tab !== 'blog' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/admin/cms/${tab}/${item.id}/restore`, { method: 'POST' });
                      await refresh();
                      pushToast('Restored');
                    }}
                    className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(tab === 'blog' ? `/admin/blog/${item.id}` : `/admin/cms/${tab}/${item.id}`, { method: 'DELETE' });
                      await refresh();
                      pushToast('Moved to trash');
                    }}
                    className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit CMS Item Modal */}
      <Modal open={Boolean(editingCms)} onClose={() => setEditingCms(null)} title={`Edit ${tab}`}>
        {editingCms && (
          <form onSubmit={saveEdit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Title / Label</label>
              <input required value={editingCms.title} onChange={(e) => setEditingCms({ ...editingCms, title: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Subtitle</label>
              <input value={editingCms.subtitle || ''} onChange={(e) => setEditingCms({ ...editingCms, subtitle: e.target.value })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tab === 'nav_item' ? 'Destination URL (/shop)' : 'Body / Link'}</label>
              <textarea rows={2} value={editingCms.body || ''} onChange={(e) => setEditingCms({ ...editingCms, body: e.target.value })} className="w-full rounded-xl border border-[#D4CBB8] p-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Sort Order</label>
              <input type="number" value={editingCms.sort_order ?? 1} onChange={(e) => setEditingCms({ ...editingCms, sort_order: Number(e.target.value) })} className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Image or Video URL</label>
              <div className="flex gap-2">
                <input value={editingCms.media_url || ''} onChange={(e) => setEditingCms({ ...editingCms, media_url: e.target.value })} className="flex-1 min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-xs" />
                <label className="min-h-[40px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> Upload
                  <input type="file" accept="image/*,video/mp4,video/webm,video/ogg" className="hidden" onChange={(e) => e.target.files?.[0] && uploadMediaForCms(e.target.files[0], (url) => setEditingCms({ ...editingCms, media_url: url }))} />
                </label>
              </div>
            </div>
            {tab === 'nav_item' && (
              <div className="flex flex-wrap gap-4 text-xs font-semibold">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={(editingCms.meta as Record<string, unknown>)?.show_in_desktop !== false}
                    onChange={(e) => setEditingCms({ ...editingCms, meta: { ...(editingCms.meta || {}), show_in_desktop: e.target.checked } })}
                  />
                  Show in Desktop Menu
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={(editingCms.meta as Record<string, unknown>)?.show_in_mobile !== false}
                    onChange={(e) => setEditingCms({ ...editingCms, meta: { ...(editingCms.meta || {}), show_in_mobile: e.target.checked } })}
                  />
                  Show in Phone Menu
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={Boolean((editingCms.meta as Record<string, unknown>)?.mega)}
                    onChange={(e) => setEditingCms({ ...editingCms, meta: { ...(editingCms.meta || {}), mega: e.target.checked } })}
                  />
                  Mega Menu Dropdown
                </label>
              </div>
            )}
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={editingCms.is_active === true || editingCms.is_active === 1} onChange={(e) => setEditingCms({ ...editingCms, is_active: e.target.checked })} />
              Active (Visible)
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingCms(null)} className="min-h-[40px] rounded-full border border-[#D4CBB8] px-5 text-xs font-semibold">Cancel</button>
              <button type="submit" className="min-h-[40px] rounded-full bg-[#0F241D] px-5 text-xs font-bold text-white cursor-pointer">Save Changes</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Policy Page Rich Editor Modal */}
      <Modal
        open={Boolean(editingPolicy)}
        onClose={() => setEditingPolicy(null)}
        title={editingPolicy?.id ? 'Edit Policy Page' : 'Create Policy Page'}
        maxWidth="max-w-3xl"
      >
        {editingPolicy && (
          <form onSubmit={savePolicy} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Policy Title *</label>
                <input
                  required
                  value={editingPolicy.title || ''}
                  onChange={(e) => setEditingPolicy({ ...editingPolicy, title: e.target.value })}
                  placeholder="e.g. Shopping & Delivery"
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">URL Slug</label>
                <input
                  value={editingPolicy.slug || ''}
                  onChange={(e) => setEditingPolicy({ ...editingPolicy, slug: e.target.value })}
                  placeholder="auto-generated-from-title"
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Subtitle / Effective Date</label>
                <input
                  value={editingPolicy.subtitle || ''}
                  onChange={(e) => setEditingPolicy({ ...editingPolicy, subtitle: e.target.value })}
                  placeholder="Effective January 2026"
                  className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Footer Display Order</label>
                <input
                  type="number"
                  value={editingPolicy.sort_order ?? 1}
                  onChange={(e) => setEditingPolicy({ ...editingPolicy, sort_order: Number(e.target.value) })}
                  className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingPolicy.is_active === undefined ? true : Boolean(editingPolicy.is_active === true || editingPolicy.is_active === 1)}
                    onChange={(e) => setEditingPolicy({ ...editingPolicy, is_active: e.target.checked })}
                    className="h-4 w-4 accent-[#0F241D]"
                  />
                  Show in Storefront Footer (Published)
                </label>
              </div>
              <div className="sm:col-span-2">
                <RichTextEditor
                  label="Policy Content (Headings, Bold, Italic, Lists, Links)"
                  value={editingPolicy.body || ''}
                  onChange={(next) => setEditingPolicy({ ...editingPolicy, body: next })}
                  rows={8}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingPolicy(null)} className="min-h-[42px] rounded-full border border-[#D4CBB8] px-5 text-sm font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={savingPolicy} className="min-h-[42px] rounded-full bg-[#0F241D] px-6 text-sm font-bold text-white cursor-pointer disabled:opacity-50">
                {savingPolicy ? 'Saving...' : editingPolicy.id ? 'Save Policy Page' : 'Create Policy Page'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Blog Post Rich Editor Modal */}
      <Modal
        open={Boolean(editingBlog)}
        onClose={() => setEditingBlog(null)}
        title={editingBlog?.id ? 'Edit Blog Article' : 'Create Blog Article'}
        maxWidth="max-w-3xl"
      >
        {editingBlog && (
          <form onSubmit={saveBlog} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Blog Title *</label>
                <input
                  required
                  value={editingBlog.title || ''}
                  onChange={(e) => setEditingBlog({ ...editingBlog, title: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <input
                  value={editingBlog.category || ''}
                  onChange={(e) => setEditingBlog({ ...editingBlog, category: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Publish Status</label>
                <select
                  value={editingBlog.status === 'draft' ? 'draft' : 'publish'}
                  onChange={(e) => setEditingBlog({ ...editingBlog, status: e.target.value as 'publish' | 'draft' })}
                  className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm bg-white"
                >
                  <option value="publish">Published (Visible Live)</option>
                  <option value="draft">Unpublished (Draft)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Author Name</label>
                <input
                  value={editingBlog.author_name || ''}
                  onChange={(e) => setEditingBlog({ ...editingBlog, author_name: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Read Time</label>
                <input
                  value={editingBlog.read_time || ''}
                  onChange={(e) => setEditingBlog({ ...editingBlog, read_time: e.target.value })}
                  placeholder="5 min read"
                  className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Featured Cover Image</label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={editingBlog.image_url || ''}
                    onChange={(e) => setEditingBlog({ ...editingBlog, image_url: e.target.value })}
                    placeholder="Image URL or upload cover..."
                    className="flex-1 min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-xs"
                  />
                  <label className="min-h-[40px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold cursor-pointer">
                    <Upload className="h-3.5 w-3.5" /> Upload Cover
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        e.target.files?.[0] &&
                        uploadMediaForCms(e.target.files[0], (url) => setEditingBlog({ ...editingBlog, image_url: url }))
                      }
                    />
                  </label>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Short Excerpt</label>
                <textarea
                  rows={2}
                  value={editingBlog.excerpt || ''}
                  onChange={(e) => setEditingBlog({ ...editingBlog, excerpt: e.target.value })}
                  placeholder="Brief 1-2 line summary shown on the Blog listing card..."
                  className="w-full rounded-xl border border-[#D4CBB8] p-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <RichTextEditor
                  label="Full Blog Content (Bold, Italic, Underline, Headings, Links & Inline Images)"
                  value={editingBlog.content || ''}
                  onChange={(next) => setEditingBlog({ ...editingBlog, content: next })}
                  rows={8}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingBlog(null)} className="min-h-[42px] rounded-full border border-[#D4CBB8] px-5 text-sm font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={savingBlog} className="min-h-[42px] rounded-full bg-[#0F241D] px-6 text-sm font-bold text-white cursor-pointer disabled:opacity-50">
                {savingBlog ? 'Saving...' : editingBlog.id ? 'Save Blog Changes' : 'Create Blog Post'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export const AdminMediaPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [filter, setFilter] = useState<'all' | 'image' | 'video'>('all');

  const { data: assets = [] } = useQuery({
    queryKey: ['admin-media'],
    queryFn: async () => (await apiRequest<Array<{ id: number; file_name: string; url: string; mime_type: string; file_size: number }>>('/admin/media')).data,
  });

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result || '').split(',')[1] || '';
      try {
        await apiRequest('/admin/media/upload', {
          method: 'POST',
          body: JSON.stringify({ file_name: file.name, mime_type: file.type, base64_data: base64 }),
        });
        await qc.invalidateQueries({ queryKey: ['admin-media'] });
        pushToast(file.type.startsWith('video/') ? 'Video uploaded' : 'Image uploaded');
      } catch (err: unknown) {
        pushToast(err instanceof Error ? err.message : 'Upload rejected', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const filtered = assets.filter((a) => {
    if (filter === 'image') return !a.mime_type.startsWith('video/');
    if (filter === 'video') return a.mime_type.startsWith('video/');
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Media Library (Images &amp; Videos)</h1>
          <p className="text-xs sm:text-sm text-[#4D5E57]">Upload PNG, JPG, WebP, SVG images or MP4/WebM/OGG videos up to 25 MB.</p>
        </div>
        <label className="min-h-[42px] inline-flex items-center gap-2 rounded-full bg-[#0F241D] px-5 text-xs sm:text-sm font-bold text-white cursor-pointer">
          <Upload className="h-4 w-4" /> Upload Image / Video
          <input type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml,video/mp4,video/webm,video/ogg" onChange={handleFile} className="hidden" />
        </label>
      </div>

      <div className="flex gap-2">
        {(['all', 'image', 'video'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`min-h-[34px] rounded-full px-4 text-xs font-bold capitalize cursor-pointer ${
              filter === f ? 'bg-[#0F241D] text-white' : 'bg-white border border-[#D4CBB8] text-[#111D18]'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.map((a) => {
          const isVid = a.mime_type?.startsWith('video/');
          return (
            <div key={a.id} className="rounded-2xl border border-[#E2D8C4] bg-white p-3 space-y-2">
              {isVid ? (
                <video src={a.url} controls playsInline className="aspect-square w-full object-cover rounded-xl bg-black" />
              ) : (
                <img src={a.url} alt={a.file_name} className="aspect-square w-full object-cover rounded-xl bg-[#F4EFE6]" />
              )}
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-semibold inline-flex items-center gap-1">
                  {isVid && <Film className="h-3.5 w-3.5 text-[#9F5B2A] shrink-0" />}
                  {a.file_name}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(a.url);
                      pushToast('Asset URL copied');
                    }}
                    title="Copy URL"
                    className="p-1 text-[#0F241D] hover:bg-[#EFE7D8] rounded cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiRequest(`/admin/media/${a.id}`, { method: 'DELETE' });
                        await qc.invalidateQueries({ queryKey: ['admin-media'] });
                        pushToast('Asset deleted');
                      } catch (err: unknown) {
                        pushToast(err instanceof Error ? err.message : 'Delete blocked', 'error');
                      }
                    }}
                    className="text-red-700 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="col-span-full text-sm text-[#4D5E57]">No assets in this filter yet. Upload images or videos above.</p>
        )}
      </div>
    </div>
  );
};

export const AdminUsersPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('ayuntra_product_manager');

  const { data: users = [] } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => (await apiRequest<User[]>('/admin/users')).data,
  });

  const provision = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/users', { method: 'POST', body: JSON.stringify({ name, email, role }) });
      setName('');
      setEmail('');
      await qc.invalidateQueries({ queryKey: ['admin-users'] });
      pushToast('User provisioned');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Admin Users &amp; RBAC Roles</h1>
      <form onSubmit={provision} className="rounded-2xl border border-[#E2D8C4] bg-white p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm bg-white">
          <option value="ayuntra_super_admin">Super Admin</option>
          <option value="ayuntra_store_manager">Store Manager</option>
          <option value="ayuntra_product_manager">Product Manager</option>
          <option value="ayuntra_order_manager">Order Manager</option>
          <option value="ayuntra_content_manager">Content Manager</option>
          <option value="ayuntra_marketing_manager">Marketing Manager</option>
          <option value="ayuntra_customer_support">Customer Support</option>
        </select>
        <button type="submit" className="min-h-[42px] rounded-full bg-[#0F241D] text-sm font-bold text-white cursor-pointer">Add Staff User</button>
      </form>
      <div className="rounded-2xl border border-[#E2D8C4] bg-white divide-y divide-[#EFE7D8]">
        {users.map((u) => (
          <div key={u.id} className="p-4 flex flex-wrap items-center justify-between gap-2 text-sm">
            <div>
              <div className="font-bold text-[#0F241D]">{u.name}</div>
              <div className="text-xs text-[#4D5E57]">{u.email}</div>
            </div>
            <Badge tone="gold">{u.role}</Badge>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminSettingsPage: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const { data: settings } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => (await apiRequest<StoreSettings>('/admin/settings')).data,
  });

  const [form, setForm] = useState<Partial<StoreSettings> & { razorpay_key_secret?: string }>({});
  const [savingSettings, setSavingSettings] = useState(false);

  const uploadBrandAsset = async (file: File, field: 'logo_url' | 'footer_logo_url' | 'favicon_url') => {
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = String(reader.result || '').split(',')[1] || '';
      const { data } = await apiRequest<{ url: string }>('/admin/media/upload', {
        method: 'POST',
        body: JSON.stringify({ file_name: file.name, mime_type: file.type, base64_data: base64 }),
      });
      setForm((prev) => ({ ...prev, [field]: data.url }));
      pushToast('Brand asset uploaded — click Save All Settings to apply');
    };
    reader.readAsDataURL(file);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    setSavingSettings(true);
    try {
      await apiRequest('/admin/settings', { method: 'PATCH', body: JSON.stringify(form) });
      await qc.invalidateQueries({ queryKey: ['admin-settings'] });
      await qc.invalidateQueries({ queryKey: ['bootstrap'] });
      pushToast('Website, Footer & Social settings saved');
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Failed to save settings'), 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!settings) return <div>Loading settings...</div>;

  const quickLinks: FooterQuickLink[] = form.footer_quick_links ?? settings.footer_quick_links ?? [];
  const socialLinks: SocialLinkItem[] = form.social_links ?? settings.social_links ?? [];

  const updateQuickLink = (idx: number, patch: Partial<FooterQuickLink>) => {
    const next = quickLinks.map((q, i) => (i === idx ? { ...q, ...patch } : q));
    setForm((prev) => ({ ...prev, footer_quick_links: next }));
  };

  const addQuickLink = () => {
    setForm((prev) => ({
      ...prev,
      footer_quick_links: [...quickLinks, { id: `ql-${Date.now()}`, label: 'New Link', url: '/shop', is_active: true }],
    }));
  };

  const removeQuickLink = (idx: number) => {
    setForm((prev) => ({ ...prev, footer_quick_links: quickLinks.filter((_, i) => i !== idx) }));
  };

  const updateSocialLink = (idx: number, patch: Partial<SocialLinkItem>) => {
    const next = socialLinks.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setForm((prev) => ({ ...prev, social_links: next }));
  };

  const addSocialLink = () => {
    setForm((prev) => ({
      ...prev,
      social_links: [
        ...socialLinks,
        { id: `soc-${Date.now()}`, platform: 'instagram', label: 'Instagram', url: 'https://instagram.com/', is_active: true },
      ],
    }));
  };

  const removeSocialLink = (idx: number) => {
    setForm((prev) => ({ ...prev, social_links: socialLinks.filter((_, i) => i !== idx) }));
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Website, Footer &amp; Gateway Settings</h1>
          <p className="text-xs sm:text-sm text-[#4D5E57]">Manage storefront branding, footer columns, office address, social media links, and Razorpay configuration.</p>
        </div>
        <Link
          to="/admin/cms"
          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#0F241D] px-4 text-xs font-bold text-[#0F241D] hover:bg-[#EFE7D8]"
        >
          <FileText className="h-3.5 w-3.5" /> Manage Footer Policy Pages
        </Link>
      </div>

      <form onSubmit={save} className="space-y-6">
        {/* Card 1: Branding & Payment Gateway */}
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0F241D]">Branding &amp; Payment Gateway</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Brand Name (Write-on Text)</label>
              <input value={form.brand_name ?? settings.brand_name ?? ''} onChange={(e) => setForm({ ...form, brand_name: e.target.value })} placeholder="Leave blank for no text" className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tagline (Optional Write-on Text)</label>
              <input value={form.tagline ?? settings.tagline ?? ''} onChange={(e) => setForm({ ...form, tagline: e.target.value })} placeholder="Leave blank for no tagline" className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#E2D8C4] bg-[#FBF9F5] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#0F241D]">Header / Homepage Logo Image</label>
                {(form.logo_url ?? settings.logo_url) && (
                  <img
                    src={form.logo_url ?? settings.logo_url}
                    alt="Header Logo Preview"
                    className="h-8 max-w-[120px] object-contain"
                  />
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={form.logo_url ?? settings.logo_url ?? ''}
                  onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
                  placeholder="Upload or paste Header logo URL..."
                  className="flex-1 min-h-[38px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-xs"
                />
                <label className="min-h-[38px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> Upload
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadBrandAsset(e.target.files[0], 'logo_url')} />
                </label>
                {(form.logo_url ?? settings.logo_url) ? (
                  <button type="button" onClick={() => setForm({ ...form, logo_url: '' })} className="min-h-[38px] rounded-full border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 cursor-pointer">
                    Clear
                  </button>
                ) : null}
              </div>
              <p className="text-[11px] text-[#4D5E57]">
                Displayed in the top Header &amp; Mobile menu. Clear to show Brand Name text instead.
              </p>
            </div>

            <div className="rounded-xl border border-[#E2D8C4] bg-[#FBF9F5] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#0F241D]">Footer Logo Image (Separate)</label>
                {(form.footer_logo_url ?? settings.footer_logo_url ?? form.logo_url ?? settings.logo_url) && (
                  <div className="rounded-lg bg-[#0F241D] px-2.5 py-1">
                    <img
                      src={form.footer_logo_url || settings.footer_logo_url || form.logo_url || settings.logo_url}
                      alt="Footer Logo Preview"
                      className="h-7 max-w-[120px] object-contain"
                    />
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={form.footer_logo_url ?? settings.footer_logo_url ?? ''}
                  onChange={(e) => setForm({ ...form, footer_logo_url: e.target.value })}
                  placeholder="Upload light/white logo for dark footer..."
                  className="flex-1 min-h-[38px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-xs"
                />
                <label className="min-h-[38px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3 text-xs font-bold cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> Upload
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadBrandAsset(e.target.files[0], 'footer_logo_url')} />
                </label>
                {(form.footer_logo_url ?? settings.footer_logo_url) ? (
                  <button type="button" onClick={() => setForm({ ...form, footer_logo_url: '' })} className="min-h-[38px] rounded-full border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 cursor-pointer">
                    Clear
                  </button>
                ) : null}
              </div>
              <p className="text-[11px] text-[#4D5E57]">
                Displayed specifically in the dark green Footer. Falls back to Header Logo if blank.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Announcement Bar Text</label>
            <input value={form.announcement_text ?? settings.announcement_text ?? ''} onChange={(e) => setForm({ ...form, announcement_text: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Razorpay Key ID (Public)</label>
              <input value={form.razorpay_key_id ?? settings.razorpay_key_id ?? ''} onChange={(e) => setForm({ ...form, razorpay_key_id: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Razorpay Key Secret (Server-Only • {settings.razorpay_key_secret_configured ? 'Configured' : 'Not set'})
              </label>
              <input type="password" placeholder="Leave blank to keep existing secret" onChange={(e) => setForm({ ...form, razorpay_key_secret: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="inline-flex items-center gap-2 rounded-xl border border-[#E2D8C4] bg-[#FBF9F5] p-3 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.razorpay_enabled ?? settings.razorpay_enabled !== false}
                onChange={(e) => setForm({ ...form, razorpay_enabled: e.target.checked })}
                className="h-4 w-4 accent-[#0F241D]"
              />
              Enable Razorpay Online Payments
            </label>
            <label className="inline-flex items-center gap-2 rounded-xl border border-[#E2D8C4] bg-[#FBF9F5] p-3 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.cod_enabled ?? settings.cod_enabled !== false}
                onChange={(e) => setForm({ ...form, cod_enabled: e.target.checked })}
                className="h-4 w-4 accent-[#0F241D]"
              />
              Enable Cash on Delivery (COD)
            </label>
          </div>
        </div>

        {/* Card 2: Footer Copy, Address & Contact */}
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0F241D]">Footer Text, Office Address &amp; Copyright</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Footer Promise Heading (Italic)</label>
              <input
                value={form.footer_promise_title ?? settings.footer_promise_title ?? ''}
                onChange={(e) => setForm({ ...form, footer_promise_title: e.target.value })}
                placeholder="Your wellness our promise"
                className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Footer Closing Line</label>
              <input
                value={form.footer_closing_line ?? settings.footer_closing_line ?? ''}
                onChange={(e) => setForm({ ...form, footer_closing_line: e.target.value })}
                placeholder="Your Goals. Your Strength. Your Ayuntra."
                className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Footer Brand Description</label>
              <textarea
                rows={2}
                value={form.footer_description ?? settings.footer_description ?? ''}
                onChange={(e) => setForm({ ...form, footer_description: e.target.value })}
                className="w-full rounded-xl border border-[#D4CBB8] p-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Column 2 Heading (Quick Links)</label>
              <input
                value={form.footer_quick_links_heading ?? settings.footer_quick_links_heading ?? 'Quick Links'}
                onChange={(e) => setForm({ ...form, footer_quick_links_heading: e.target.value })}
                className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Column 3 Heading (Policies / Services)</label>
              <input
                value={form.footer_policies_heading ?? settings.footer_policies_heading ?? 'Services'}
                onChange={(e) => setForm({ ...form, footer_policies_heading: e.target.value })}
                className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Office Address (Column 4 — supports multiple lines)</label>
              <textarea
                rows={3}
                value={form.office_address ?? settings.office_address ?? ''}
                onChange={(e) => setForm({ ...form, office_address: e.target.value })}
                placeholder="Office No. BH-817-818, 8th Floor..."
                className="w-full rounded-xl border border-[#D4CBB8] p-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Support / Footer Email</label>
              <input
                value={form.support_email ?? settings.support_email ?? ''}
                onChange={(e) => setForm({ ...form, support_email: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Support / Footer Phone</label>
              <input
                value={form.support_phone ?? settings.support_phone ?? ''}
                onChange={(e) => setForm({ ...form, support_phone: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Bottom Copyright Text</label>
              <input
                value={form.copyright_text ?? settings.copyright_text ?? ''}
                onChange={(e) => setForm({ ...form, copyright_text: e.target.value })}
                placeholder="Copyright © 2026 | Ayuntra Nutrition"
                className="w-full min-h-[40px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Card 3: Quick Links */}
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F241D]">Footer Quick Links</h2>
              <p className="text-xs text-[#4D5E57]">Add, rename, toggle visibility, or remove links shown under Quick Links.</p>
            </div>
            <button
              type="button"
              onClick={addQuickLink}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3.5 text-xs font-bold text-[#0F241D] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Quick Link
            </button>
          </div>
          <div className="space-y-2.5">
            {quickLinks.map((ql, idx) => (
              <div key={ql.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-[#EFE7D8] bg-[#FBF9F5] p-2.5">
                <input
                  value={ql.label}
                  onChange={(e) => updateQuickLink(idx, { label: e.target.value })}
                  placeholder="Label (e.g. Home)"
                  className="sm:col-span-4 min-h-[38px] rounded-lg border border-[#D4CBB8] bg-white px-3 text-xs font-medium"
                />
                <input
                  value={ql.url}
                  onChange={(e) => updateQuickLink(idx, { url: e.target.value })}
                  placeholder="URL (e.g. /shop)"
                  className="sm:col-span-5 min-h-[38px] rounded-lg border border-[#D4CBB8] bg-white px-3 text-xs font-mono"
                />
                <label className="sm:col-span-2 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={ql.is_active !== false}
                    onChange={(e) => updateQuickLink(idx, { is_active: e.target.checked })}
                    className="h-4 w-4 accent-[#0F241D]"
                  />
                  Show
                </label>
                <button
                  type="button"
                  onClick={() => removeQuickLink(idx)}
                  aria-label="Remove quick link"
                  className="sm:col-span-1 justify-self-end p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Card 4: Social Media Links */}
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F241D] inline-flex items-center gap-2">
                <Share2 className="h-4 w-4 text-[#9F5B2A]" /> Footer Social Media Links
              </h2>
              <p className="text-xs text-[#4D5E57]">Add YouTube, Facebook, Instagram, Threads, WhatsApp, X, or LinkedIn icons and profile links.</p>
            </div>
            <button
              type="button"
              onClick={addSocialLink}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-full bg-[#EFE7D8] px-3.5 text-xs font-bold text-[#0F241D] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Social Link
            </button>
          </div>
          <div className="space-y-2.5">
            {socialLinks.map((soc, idx) => (
              <div key={soc.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-[#EFE7D8] bg-[#FBF9F5] p-2.5">
                <select
                  value={soc.platform}
                  onChange={(e) => updateSocialLink(idx, { platform: e.target.value as SocialPlatform })}
                  className="sm:col-span-3 min-h-[38px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs font-semibold"
                >
                  <option value="youtube">YouTube</option>
                  <option value="facebook">Facebook</option>
                  <option value="instagram">Instagram</option>
                  <option value="threads">Threads</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="twitter">X (Twitter)</option>
                  <option value="linkedin">LinkedIn</option>
                </select>
                <input
                  value={soc.label}
                  onChange={(e) => updateSocialLink(idx, { label: e.target.value })}
                  placeholder="Label"
                  className="sm:col-span-2 min-h-[38px] rounded-lg border border-[#D4CBB8] bg-white px-2.5 text-xs"
                />
                <input
                  value={soc.url}
                  onChange={(e) => updateSocialLink(idx, { url: e.target.value })}
                  placeholder="https://..."
                  className="sm:col-span-4 min-h-[38px] rounded-lg border border-[#D4CBB8] bg-white px-3 text-xs font-mono"
                />
                <label className="sm:col-span-2 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={soc.is_active !== false}
                    onChange={(e) => updateSocialLink(idx, { is_active: e.target.checked })}
                    className="h-4 w-4 accent-[#0F241D]"
                  />
                  Active
                </label>
                <button
                  type="button"
                  onClick={() => removeSocialLink(idx)}
                  aria-label="Remove social link"
                  className="sm:col-span-1 justify-self-end p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {socialLinks.length === 0 && (
              <p className="text-xs text-[#4D5E57]">No social links added yet. Click &ldquo;Add Social Link&rdquo; above.</p>
            )}
          </div>
        </div>

        <div className="sticky bottom-4 z-10 flex justify-end">
          <button type="submit" disabled={savingSettings} className="min-h-[46px] rounded-full bg-[#0F241D] px-8 text-sm font-bold text-white shadow-lg hover:bg-[#193A2F] cursor-pointer disabled:opacity-50">
            {savingSettings ? 'Saving Settings...' : 'Save All Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const AdminLogsPage: React.FC = () => {
  const { data: logs = [] } = useQuery({
    queryKey: ['admin-logs'],
    queryFn: async () => (await apiRequest<Array<{ id: number; actor_email: string; actor_role: string; action: string; entity_type: string; summary: string; created_at: string }>>('/admin/activity-logs')).data,
  });

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Immutable Activity Logs</h1>
      <div className="rounded-2xl border border-[#E2D8C4] bg-white overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm min-w-[600px]">
          <thead className="bg-[#FBF9F5] border-b border-[#E2D8C4] text-xs uppercase text-[#4D5E57]">
            <tr>
              <th className="p-3.5">Actor</th>
              <th className="p-3.5">Action</th>
              <th className="p-3.5">Entity</th>
              <th className="p-3.5">Summary</th>
              <th className="p-3.5">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE7D8]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="p-3.5 font-medium">{l.actor_email}</td>
                <td className="p-3.5 uppercase text-xs font-bold text-[#9F5B2A]">{l.action}</td>
                <td className="p-3.5">{l.entity_type}</td>
                <td className="p-3.5">{l.summary}</td>
                <td className="p-3.5 text-xs text-[#4D5E57]">{new Date(l.created_at).toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
