import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiFetch } from '../../lib/api';
import { slugify } from '../../../shared/constants';
import { useAdminFeedback } from '../components/AdminFeedback';
import { ImageGalleryUploader } from '../components/ImageGalleryUploader';

// ============================================================
// CATEGORIES PAGE
// ============================================================

interface CategoryRow {
  id: number;
  parent_id: number | null;
  name: string;
  name_si: string;
  name_ta: string;
  slug: string;
  description: string;
  image_key: string;
  image_alt: string;
  sort_order: number;
  is_active: number;
  seo_title: string;
  seo_description: string;
  product_count: number;
}

export function AdminCategoriesPage() {
  const { toast, confirm } = useAdminFeedback();
  const [items, setItems] = useState<CategoryRow[]>([]);
  const [editing, setEditing] = useState<Partial<CategoryRow> | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: CategoryRow[] }>('/api/admin/categories');
    setItems(res.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const payload = {
      parent_id: editing.parent_id || null,
      name: editing.name || '',
      name_si: editing.name_si || '',
      name_ta: editing.name_ta || '',
      slug: editing.slug || slugify(editing.name || ''),
      description: editing.description || '',
      image_key: editing.image_key || '',
      image_alt: editing.image_alt || '',
      sort_order: Number(editing.sort_order ?? 0),
      is_active: Boolean(editing.is_active ?? true),
      seo_title: editing.seo_title || '',
      seo_description: editing.seo_description || '',
    };
    try {
      if (editing.id) {
        await apiFetch(`/api/admin/categories/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        toast('Category updated');
      } else {
        await apiFetch('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) });
        toast('Category created');
      }
      setEditing(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  const handleDelete = async (c: CategoryRow) => {
    if (!(await confirm({ title: 'Delete Category?', message: `Delete "${c.name}"?` }))) return;
    try {
      await apiFetch(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
      toast('Category deleted');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Cannot delete category with linked products', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Categories &amp; Subcategories</h1>
          <p className="text-sm text-slate-500">Organize accessories with English, Sinhala &amp; Tamil labels.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ is_active: 1, sort_order: items.length + 1 })}
          className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          + Add Category
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="p-3.5">Order</th>
              <th className="p-3.5">Name (EN / SI / TA)</th>
              <th className="p-3.5">Slug</th>
              <th className="p-3.5 text-center">Products</th>
              <th className="p-3.5 text-center">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="p-3.5 text-slate-400">{c.sort_order}</td>
                <td className="p-3.5">
                  <div className="font-semibold text-[#0F172A]">
                    {c.parent_id ? '↳ ' : ''}{c.name}
                  </div>
                  <div className="text-xs text-slate-400">{[c.name_si, c.name_ta].filter(Boolean).join(' · ')}</div>
                </td>
                <td className="p-3.5 font-mono text-xs text-slate-500">{c.slug}</td>
                <td className="p-3.5 text-center">{c.product_count}</td>
                <td className="p-3.5 text-center">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${c.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                    {c.is_active ? 'Active' : 'Hidden'}
                  </span>
                </td>
                <td className="p-3.5 text-right space-x-2">
                  <button type="button" onClick={() => setEditing(c)} className="rounded-lg border px-3 py-1 text-xs font-semibold">Edit</button>
                  <button type="button" onClick={() => handleDelete(c)} className="rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-[#EF4444]">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-950/60 p-4">
          <form onSubmit={handleSave} className="mx-auto my-8 max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-[#0F172A]">{editing.id ? 'Edit Category' : 'Add Category'}</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Name (English) *</label>
                <input required value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value, slug: editing.id ? editing.slug : slugify(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Slug *</label>
                <input required value={editing.slug || ''} onChange={(e) => setEditing({ ...editing, slug: slugify(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Name (Sinhala)</label>
                <input value={editing.name_si || ''} onChange={(e) => setEditing({ ...editing, name_si: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Name (Tamil)</label>
                <input value={editing.name_ta || ''} onChange={(e) => setEditing({ ...editing, name_ta: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Parent Category (for Subcategory)</label>
                <select value={editing.parent_id ?? ''} onChange={(e) => setEditing({ ...editing, parent_id: e.target.value ? Number(e.target.value) : null })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                  <option value="">None (Top-level)</option>
                  {items.filter((x) => !x.parent_id && x.id !== editing.id).map((x) => (
                    <option key={x.id} value={x.id}>{x.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Sort Order</label>
                <input type="number" value={editing.sort_order ?? 0} onChange={(e) => setEditing({ ...editing, sort_order: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Description</label>
              <textarea rows={2} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Category Image</label>
              <ImageGalleryUploader
                single
                folder="categories"
                images={editing.image_key ? [{ image_key: editing.image_key, thumb_key: editing.image_key, alt_text: editing.image_alt || '', sort_order: 0, is_primary: true }] : []}
                onChange={(imgs) => setEditing({ ...editing, image_key: imgs[0]?.image_key || '', image_alt: imgs[0]?.alt_text || '' })}
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(editing.is_active)} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked ? 1 : 0 })} />
              Active
            </label>
            <div className="flex justify-end gap-2 pt-3 border-t">
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================
// BRANDS & PHONE MODELS PAGE
// ============================================================

interface BrandRow {
  id: number;
  name: string;
  slug: string;
  brand_type: 'accessory' | 'phone' | 'both';
  is_featured: number;
  sort_order: number;
  is_active: number;
}

interface PhoneModelRow {
  id: number;
  brand_id: number;
  brand_name: string;
  name: string;
  slug: string;
  release_year: number | null;
  sort_order: number;
  is_active: number;
}

export function AdminBrandsModelsPage() {
  const { toast, confirm } = useAdminFeedback();
  const [tab, setTab] = useState<'brands' | 'models'>('brands');
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [models, setModels] = useState<PhoneModelRow[]>([]);
  const [brandForm, setBrandForm] = useState<Partial<BrandRow> | null>(null);
  const [modelForm, setModelForm] = useState<Partial<PhoneModelRow> | null>(null);

  const load = useCallback(async () => {
    const [b, m] = await Promise.all([
      apiFetch<{ items: BrandRow[] }>('/api/admin/brands'),
      apiFetch<{ items: PhoneModelRow[] }>('/api/admin/phone-models'),
    ]);
    setBrands(b.items);
    setModels(m.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveBrand = async (e: FormEvent) => {
    e.preventDefault();
    if (!brandForm) return;
    const payload = {
      name: brandForm.name || '',
      slug: brandForm.slug || slugify(brandForm.name || ''),
      brand_type: brandForm.brand_type || 'both',
      logo_key: '',
      logo_alt: '',
      is_featured: Boolean(brandForm.is_featured),
      sort_order: Number(brandForm.sort_order ?? 0),
      is_active: Boolean(brandForm.is_active ?? true),
    };
    try {
      if (brandForm.id) {
        await apiFetch(`/api/admin/brands/${brandForm.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiFetch('/api/admin/brands', { method: 'POST', body: JSON.stringify(payload) });
      }
      toast('Brand saved');
      setBrandForm(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  const saveModel = async (e: FormEvent) => {
    e.preventDefault();
    if (!modelForm) return;
    const payload = {
      brand_id: Number(modelForm.brand_id),
      name: modelForm.name || '',
      slug: modelForm.slug || slugify(modelForm.name || ''),
      release_year: modelForm.release_year ? Number(modelForm.release_year) : null,
      sort_order: Number(modelForm.sort_order ?? 0),
      is_active: Boolean(modelForm.is_active ?? true),
    };
    try {
      if (modelForm.id) {
        await apiFetch(`/api/admin/phone-models/${modelForm.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiFetch('/api/admin/phone-models', { method: 'POST', body: JSON.stringify(payload) });
      }
      toast('Phone model saved');
      setModelForm(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Brands &amp; Phone Models</h1>
          <p className="text-sm text-slate-500">Dynamically manage smartphone brands, accessory brands, and phone models.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setTab('brands')} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === 'brands' ? 'bg-[#0F172A] text-white' : 'bg-white border border-slate-200'}`}>
            Brands ({brands.length})
          </button>
          <button type="button" onClick={() => setTab('models')} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === 'models' ? 'bg-[#0F172A] text-white' : 'bg-white border border-slate-200'}`}>
            Phone Models ({models.length})
          </button>
        </div>
      </div>

      {tab === 'brands' ? (
        <div className="space-y-3">
          <button type="button" onClick={() => setBrandForm({ brand_type: 'phone', is_active: 1, sort_order: brands.length + 1 })} className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white">
            + Add Brand
          </button>
          <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="p-3.5">Name</th>
                  <th className="p-3.5">Type</th>
                  <th className="p-3.5">Featured</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {brands.map((b) => (
                  <tr key={b.id}>
                    <td className="p-3.5 font-semibold text-[#0F172A]">{b.name}</td>
                    <td className="p-3.5 uppercase text-xs text-slate-500">{b.brand_type}</td>
                    <td className="p-3.5">{b.is_featured ? '★ Yes' : 'No'}</td>
                    <td className="p-3.5 text-right space-x-2">
                      <button type="button" onClick={() => setBrandForm(b)} className="rounded-lg border px-3 py-1 text-xs font-semibold">Edit</button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!(await confirm({ title: 'Delete Brand?', message: `Delete "${b.name}"?` }))) return;
                          await apiFetch(`/api/admin/brands/${b.id}`, { method: 'DELETE' });
                          toast('Brand deleted');
                          await load();
                        }}
                        className="rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-[#EF4444]"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setModelForm({ brand_id: brands.find((b) => b.brand_type !== 'accessory')?.id ?? brands[0]?.id, is_active: 1, release_year: 2026 })}
            className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white"
          >
            + Add Phone Model
          </button>
          <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="p-3.5">Brand</th>
                  <th className="p-3.5">Model Name</th>
                  <th className="p-3.5">Year</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {models.map((m) => (
                  <tr key={m.id}>
                    <td className="p-3.5 text-slate-500">{m.brand_name}</td>
                    <td className="p-3.5 font-semibold text-[#0F172A]">{m.name}</td>
                    <td className="p-3.5 text-slate-500">{m.release_year || '—'}</td>
                    <td className="p-3.5 text-right space-x-2">
                      <button type="button" onClick={() => setModelForm(m)} className="rounded-lg border px-3 py-1 text-xs font-semibold">Edit</button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!(await confirm({ title: 'Delete Model?', message: `Delete "${m.name}"?` }))) return;
                          await apiFetch(`/api/admin/phone-models/${m.id}`, { method: 'DELETE' });
                          toast('Phone model deleted');
                          await load();
                        }}
                        className="rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-[#EF4444]"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {brandForm && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={saveBrand} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4">
            <h2 className="text-lg font-bold">{brandForm.id ? 'Edit Brand' : 'Add Brand'}</h2>
            <input required placeholder="Brand Name" value={brandForm.name || ''} onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value, slug: brandForm.id ? brandForm.slug : slugify(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="slug" value={brandForm.slug || ''} onChange={(e) => setBrandForm({ ...brandForm, slug: slugify(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
            <select value={brandForm.brand_type || 'both'} onChange={(e) => setBrandForm({ ...brandForm, brand_type: e.target.value as BrandRow['brand_type'] })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="phone">Smartphone Brand</option>
              <option value="accessory">Accessory Brand</option>
              <option value="both">Both</option>
            </select>
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(brandForm.is_featured)} onChange={(e) => setBrandForm({ ...brandForm, is_featured: e.target.checked ? 1 : 0 })} />
              Featured on Homepage
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBrandForm(null)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white">Save</button>
            </div>
          </form>
        </div>
      )}

      {modelForm && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={saveModel} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4">
            <h2 className="text-lg font-bold">{modelForm.id ? 'Edit Phone Model' : 'Add Phone Model'}</h2>
            <select value={modelForm.brand_id ?? ''} onChange={(e) => setModelForm({ ...modelForm, brand_id: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {brands.filter((b) => b.brand_type !== 'accessory').map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <input required placeholder="Model Name (e.g. iPhone 17 Pro Max)" value={modelForm.name || ''} onChange={(e) => setModelForm({ ...modelForm, name: e.target.value, slug: modelForm.id ? modelForm.slug : slugify(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="slug" value={modelForm.slug || ''} onChange={(e) => setModelForm({ ...modelForm, slug: slugify(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
            <input type="number" placeholder="Release Year" value={modelForm.release_year ?? ''} onChange={(e) => setModelForm({ ...modelForm, release_year: e.target.value ? Number(e.target.value) : null })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModelForm(null)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================
// SUPPLIERS PAGE
// ============================================================

interface SupplierRow {
  id: number;
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  is_active: number;
}

export function AdminSuppliersPage() {
  const { toast, confirm } = useAdminFeedback();
  const [items, setItems] = useState<SupplierRow[]>([]);
  const [editing, setEditing] = useState<Partial<SupplierRow> | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: SupplierRow[] }>('/api/admin/suppliers');
    setItems(res.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const payload = {
      name: editing.name || '',
      contact_person: editing.contact_person || '',
      phone: editing.phone || '',
      email: editing.email || '',
      address: editing.address || '',
      notes: editing.notes || '',
      is_active: Boolean(editing.is_active ?? true),
    };
    if (editing.id) {
      await apiFetch(`/api/admin/suppliers/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await apiFetch('/api/admin/suppliers', { method: 'POST', body: JSON.stringify(payload) });
    }
    toast('Supplier saved');
    setEditing(null);
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Suppliers</h1>
          <p className="text-sm text-slate-500">Manage wholesale suppliers and distributor contacts.</p>
        </div>
        <button type="button" onClick={() => setEditing({ is_active: 1 })} className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white">
          + Add Supplier
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 border-b">
            <tr>
              <th className="p-3.5">Supplier</th>
              <th className="p-3.5">Contact</th>
              <th className="p-3.5">Address</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((s) => (
              <tr key={s.id}>
                <td className="p-3.5">
                  <div className="font-semibold text-[#0F172A]">{s.name}</div>
                  <div className="text-xs text-slate-400">{s.notes}</div>
                </td>
                <td className="p-3.5 text-xs">
                  <div>{s.contact_person}</div>
                  <div className="text-slate-500">{s.phone} · {s.email}</div>
                </td>
                <td className="p-3.5 text-slate-600">{s.address}</td>
                <td className="p-3.5 text-right space-x-2">
                  <button type="button" onClick={() => setEditing(s)} className="rounded-lg border px-3 py-1 text-xs font-semibold">Edit</button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!(await confirm({ title: 'Delete Supplier?', message: `Delete "${s.name}"?` }))) return;
                      await apiFetch(`/api/admin/suppliers/${s.id}`, { method: 'DELETE' });
                      toast('Supplier deleted');
                      await load();
                    }}
                    className="rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-[#EF4444]"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={handleSave} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">{editing.id ? 'Edit Supplier' : 'Add Supplier'}</h2>
            <input required placeholder="Supplier Name" value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input placeholder="Contact Person" value={editing.contact_person || ''} onChange={(e) => setEditing({ ...editing, contact_person: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input placeholder="Phone" value={editing.phone || ''} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="email" placeholder="Email" value={editing.email || ''} onChange={(e) => setEditing({ ...editing, email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input placeholder="Address" value={editing.address || ''} onChange={(e) => setEditing({ ...editing, address: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <textarea rows={2} placeholder="Notes" value={editing.notes || ''} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
