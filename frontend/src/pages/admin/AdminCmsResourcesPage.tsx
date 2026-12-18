import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge } from '../../components/ui/Badge';
import type { BlogPost, Category, CmsItem, StoreSettings, User } from '../../types/commerce';

export const AdminCategoriesPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  const { data: cats = [] } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await apiRequest<Category[]>('/admin/categories')).data,
  });

  const createCat = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/categories', { method: 'POST', body: JSON.stringify({ name, description: desc }) });
    setName('');
    setDesc('');
    await qc.invalidateQueries({ queryKey: ['admin-categories'] });
    pushToast('Category created');
  };

  const removeCat = async (id: number) => {
    try {
      await apiRequest(`/admin/categories/${id}`, { method: 'DELETE' });
      await qc.invalidateQueries({ queryKey: ['admin-categories'] });
      pushToast('Category removed');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Cannot delete category', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Categories</h1>
      <form onSubmit={createCat} className="rounded-2xl border border-[#E2D8C4] bg-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Category Name" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <button type="submit" className="min-h-[42px] rounded-full bg-[#0F241D] text-sm font-bold text-white cursor-pointer">
          Add Category
        </button>
      </form>
      <div className="rounded-2xl border border-[#E2D8C4] bg-white divide-y divide-[#EFE7D8]">
        {cats.map((c) => (
          <div key={c.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-bold text-[#0F241D]">{c.name} <span className="text-xs text-[#4D5E57]">/{c.slug}</span></div>
              <div className="text-xs text-[#4D5E57]">{c.description}</div>
            </div>
            <button type="button" onClick={() => removeCat(c.id)} aria-label={`Delete ${c.name}`} className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminCouponsPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [code, setCode] = useState('');
  const [amount, setAmount] = useState(15);
  const [type, setType] = useState<'percent' | 'fixed'>('percent');

  const { data: coupons = [] } = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: async () => (await apiRequest<Array<{ id: number; code: string; discount_type: string; amount: number; minimum_amount: number }>>('/admin/coupons')).data,
  });

  const addCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/coupons', { method: 'POST', body: JSON.stringify({ code, discount_type: type, amount, minimum_amount: 499 }) });
    setCode('');
    await qc.invalidateQueries({ queryKey: ['admin-coupons'] });
    pushToast('Coupon created');
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Coupons & Promotions</h1>
      <form onSubmit={addCoupon} className="rounded-2xl border border-[#E2D8C4] bg-white p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Code (e.g. MONSOON20)" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <select value={type} onChange={(e) => setType(e.target.value as 'percent' | 'fixed')} className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm bg-white">
          <option value="percent">Percent %</option>
          <option value="fixed">Flat ₹</option>
        </select>
        <input type="number" required value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <button type="submit" className="min-h-[42px] rounded-full bg-[#0F241D] text-sm font-bold text-white cursor-pointer">Create Coupon</button>
      </form>
      <div className="rounded-2xl border border-[#E2D8C4] bg-white divide-y divide-[#EFE7D8]">
        {coupons.map((c) => (
          <div key={c.id} className="p-4 flex items-center justify-between">
            <div>
              <div className="font-bold text-[#0F241D]">{c.code}</div>
              <div className="text-xs text-[#4D5E57]">{c.discount_type === 'percent' ? `${c.amount}% off` : `₹${c.amount} off`} • Min ₹{c.minimum_amount}</div>
            </div>
            <button
              type="button"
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
        ))}
      </div>
    </div>
  );
};

export const AdminShippingPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [name, setName] = useState('');
  const [flatRate, setFlatRate] = useState(99);
  const [threshold, setThreshold] = useState(999);

  const { data: rules = [] } = useQuery({
    queryKey: ['admin-shipping'],
    queryFn: async () => (await apiRequest<Array<{ id: number; name: string; flat_rate: number; free_shipping_threshold: number; cod_fee: number; estimated_days: string }>>('/admin/shipping-rules')).data,
  });

  const addRule = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/shipping-rules', {
      method: 'POST',
      body: JSON.stringify({ name, flat_rate: flatRate, free_shipping_threshold: threshold }),
    });
    setName('');
    await qc.invalidateQueries({ queryKey: ['admin-shipping'] });
    pushToast('Shipping rule saved');
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Shipping & COD Rules</h1>
      <form onSubmit={addRule} className="rounded-2xl border border-[#E2D8C4] bg-white p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Rule Name" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input type="number" value={flatRate} onChange={(e) => setFlatRate(Number(e.target.value))} placeholder="Flat Rate ₹" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input type="number" value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} placeholder="Free Above ₹" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <button type="submit" className="min-h-[42px] rounded-full bg-[#0F241D] text-sm font-bold text-white cursor-pointer">Add Rule</button>
      </form>
      <div className="rounded-2xl border border-[#E2D8C4] bg-white divide-y divide-[#EFE7D8]">
        {rules.map((r) => (
          <div key={r.id} className="p-4 flex flex-wrap justify-between gap-2 text-sm">
            <div>
              <div className="font-bold text-[#0F241D]">{r.name}</div>
              <div className="text-xs text-[#4D5E57]">Flat ₹{r.flat_rate} • Free above ₹{r.free_shipping_threshold} • COD Fee ₹{r.cod_fee}</div>
            </div>
            <Badge tone="sand">{r.estimated_days}</Badge>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminCmsContentPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<'faq' | 'testimonial' | 'banner' | 'nav_item' | 'blog'>('faq');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');

  const { data: items = [] } = useQuery({
    queryKey: ['admin-cms', tab],
    queryFn: async () =>
      tab === 'blog'
        ? (await apiRequest<BlogPost[]>('/admin/blog')).data
        : (await apiRequest<CmsItem[]>(`/admin/cms/${tab}?include_deleted=true`)).data,
  });

  const createItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'blog') {
      await apiRequest('/admin/blog', { method: 'POST', body: JSON.stringify({ title, category: subtitle || 'Clinical Science', excerpt: body, content: `<p>${body}</p>` }) });
    } else {
      await apiRequest(`/admin/cms/${tab}`, { method: 'POST', body: JSON.stringify({ title, subtitle, body }) });
    }
    setTitle('');
    setSubtitle('');
    setBody('');
    await qc.invalidateQueries({ queryKey: ['admin-cms', tab] });
    pushToast('Content item created');
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">CMS Content & Blog</h1>
      <div className="flex flex-wrap gap-2">
        {([['faq', 'FAQs'], ['testimonial', 'Testimonials'], ['banner', 'Banners'], ['nav_item', 'Navigation'], ['blog', 'Blog Posts']] as const).map(([k, lbl]) => (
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

      <form onSubmit={createItem} className="rounded-2xl border border-[#E2D8C4] bg-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title / Question" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Subtitle / Category" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <input required value={body} onChange={(e) => setBody(e.target.value)} placeholder="Body / URL / Excerpt" className="min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        <button type="submit" className="sm:col-span-3 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0F241D] text-sm font-bold text-white cursor-pointer">
          <Plus className="h-4 w-4" /> Create {tab}
        </button>
      </form>

      <div className="rounded-2xl border border-[#E2D8C4] bg-white divide-y divide-[#EFE7D8]">
        {items.map((item) => {
          const isDeleted = 'deleted_at' in item && Boolean(item.deleted_at);
          return (
            <div key={item.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="font-bold text-[#0F241D] truncate">{item.title}</div>
                <div className="text-xs text-[#4D5E57] truncate">{'subtitle' in item ? item.subtitle : (item as BlogPost).category}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isDeleted && <Badge tone="danger">Trashed</Badge>}
                {isDeleted && tab !== 'blog' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/admin/cms/${tab}/${item.id}/restore`, { method: 'POST' });
                      await qc.invalidateQueries({ queryKey: ['admin-cms', tab] });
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
                      await qc.invalidateQueries({ queryKey: ['admin-cms', tab] });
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
    </div>
  );
};

export const AdminMediaPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();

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
        pushToast('Media uploaded');
      } catch (err: unknown) {
        pushToast(err instanceof Error ? err.message : 'Upload rejected', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Media Library</h1>
        <label className="min-h-[42px] inline-flex items-center gap-2 rounded-full bg-[#0F241D] px-5 text-xs sm:text-sm font-bold text-white cursor-pointer">
          <Upload className="h-4 w-4" /> Upload Image (PNG/JPG/WebP)
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={handleFile} className="hidden" />
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {assets.map((a) => (
          <div key={a.id} className="rounded-2xl border border-[#E2D8C4] bg-white p-3 space-y-2">
            <img src={a.url} alt={a.file_name} className="aspect-square w-full object-cover rounded-xl bg-[#F4EFE6]" />
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-semibold">{a.file_name}</span>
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
        ))}
        {assets.length === 0 && (
          <p className="col-span-full text-sm text-[#4D5E57]">No custom uploads yet. Upload PNG/JPG/WebP assets above.</p>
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
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Admin Users & RBAC Roles</h1>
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

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/settings', { method: 'PATCH', body: JSON.stringify(form) });
    await qc.invalidateQueries({ queryKey: ['admin-settings'] });
    await qc.invalidateQueries({ queryKey: ['bootstrap'] });
    pushToast('Website & Payment settings saved');
  };

  if (!settings) return <div>Loading settings...</div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Website & Gateway Settings</h1>
      <form onSubmit={save} className="rounded-2xl border border-[#E2D8C4] bg-white p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold mb-1">Brand Name</label>
          <input defaultValue={settings.brand_name} onChange={(e) => setForm({ ...form, brand_name: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Announcement Bar Text</label>
          <input defaultValue={settings.announcement_text} onChange={(e) => setForm({ ...form, announcement_text: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Razorpay Key ID (Public)</label>
          <input defaultValue={settings.razorpay_key_id} onChange={(e) => setForm({ ...form, razorpay_key_id: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">
            Razorpay Key Secret (Server-Only • {settings.razorpay_key_secret_configured ? 'Configured' : 'Not set'})
          </label>
          <input type="password" placeholder="Leave blank to keep existing secret" onChange={(e) => setForm({ ...form, razorpay_key_secret: e.target.value })} className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm" />
        </div>
        <button type="submit" className="min-h-[44px] rounded-full bg-[#0F241D] px-6 text-sm font-bold text-white cursor-pointer">
          Save Settings
        </button>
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
