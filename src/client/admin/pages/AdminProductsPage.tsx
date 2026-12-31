import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiFetch } from '../../lib/api';
import { formatLkr, slugify } from '../../../shared/constants';
import { useAdminFeedback } from '../components/AdminFeedback';
import { ImageGalleryUploader, type ProductImageItem } from '../components/ImageGalleryUploader';

interface AdminProductRow {
  id: number;
  sku: string;
  name: string;
  slug: string;
  category_name: string | null;
  brand_name: string | null;
  regular_price_lkr: number;
  discount_price_lkr: number | null;
  supplier_cost_lkr: number;
  unit_profit_lkr: number;
  stock_qty: number;
  low_stock_threshold: number;
  is_featured: number;
  is_published: number;
  availability_status: string;
  thumb_key: string | null;
}

interface LookupOption {
  id: number;
  name: string;
  parent_id?: number | null;
  brand_name?: string;
}

interface ProductFormState {
  id?: number;
  sku: string;
  name: string;
  name_si: string;
  name_ta: string;
  slug: string;
  category_id: number;
  subcategory_id: number | null;
  brand_id: number | null;
  supplier_id: number | null;
  short_description: string;
  description: string;
  regular_price_lkr: number;
  discount_price_lkr: string;
  supplier_cost_lkr: number;
  stock_qty: number;
  low_stock_threshold: number;
  colors: Array<{ name: string; hex: string }>;
  specs: Array<{ key: string; value: string }>;
  warranty_period: string;
  condition: 'new' | 'open_box' | 'refurbished';
  is_featured: boolean;
  is_best_seller: boolean;
  is_new_arrival: boolean;
  is_flash_deal: boolean;
  flash_deal_ends_at: string;
  is_combo_pack: boolean;
  is_published: boolean;
  availability_status: 'in_stock' | 'out_of_stock' | 'pre_order';
  seo_title: string;
  seo_description: string;
  images: ProductImageItem[];
  phone_model_ids: number[];
}

const EMPTY_FORM = (defaultCategoryId: number): ProductFormState => ({
  sku: '',
  name: '',
  name_si: '',
  name_ta: '',
  slug: '',
  category_id: defaultCategoryId,
  subcategory_id: null,
  brand_id: null,
  supplier_id: null,
  short_description: '',
  description: '',
  regular_price_lkr: 0,
  discount_price_lkr: '',
  supplier_cost_lkr: 0,
  stock_qty: 10,
  low_stock_threshold: 5,
  colors: [],
  specs: [],
  warranty_period: '6 Months Warranty',
  condition: 'new',
  is_featured: false,
  is_best_seller: false,
  is_new_arrival: true,
  is_flash_deal: false,
  flash_deal_ends_at: '',
  is_combo_pack: false,
  is_published: true,
  availability_status: 'in_stock',
  seo_title: '',
  seo_description: '',
  images: [],
  phone_model_ids: [],
});

export function AdminProductsPage() {
  const { toast, confirm } = useAdminFeedback();
  const [items, setItems] = useState<AdminProductRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [categories, setCategories] = useState<LookupOption[]>([]);
  const [brands, setBrands] = useState<LookupOption[]>([]);
  const [suppliers, setSuppliers] = useState<LookupOption[]>([]);
  const [phoneModels, setPhoneModels] = useState<LookupOption[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM(1));
  const [saving, setSaving] = useState(false);
  const [modelSearch, setModelSearch] = useState('');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '20',
        ...(search ? { search } : {}),
        ...(lowStockOnly ? { low_stock: '1' } : {}),
      });
      const res = await apiFetch<{ items: AdminProductRow[]; pagination: { totalPages: number } }>(
        `/api/admin/products?${qs}`
      );
      setItems(res.items);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load products', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, search, lowStockOnly, toast]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    Promise.all([
      apiFetch<{ items: LookupOption[] }>('/api/admin/categories'),
      apiFetch<{ items: LookupOption[] }>('/api/admin/brands'),
      apiFetch<{ items: LookupOption[] }>('/api/admin/suppliers'),
      apiFetch<{ items: LookupOption[] }>('/api/admin/phone-models'),
    ]).then(([c, b, s, m]) => {
      setCategories(c.items);
      setBrands(b.items);
      setSuppliers(s.items);
      setPhoneModels(m.items);
    });
  }, []);

  const openNew = () => {
    setForm(EMPTY_FORM(categories[0]?.id ?? 1));
    setFormOpen(true);
  };

  const openEdit = async (id: number) => {
    try {
      const res = await apiFetch<{
        product: Record<string, unknown>;
        images: Array<{ image_key: string; thumb_key: string; alt_text: string; sort_order: number; is_primary: number }>;
        phone_model_ids: number[];
      }>(`/api/admin/products/${id}`);
      const p = res.product;
      const parsedColors = JSON.parse(String(p.colors_json || '[]')) as Array<{ name: string; hex: string }>;
      const parsedSpecsObj = JSON.parse(String(p.specs_json || '{}')) as Record<string, string>;

      setForm({
        id: Number(p.id),
        sku: String(p.sku || ''),
        name: String(p.name || ''),
        name_si: String(p.name_si || ''),
        name_ta: String(p.name_ta || ''),
        slug: String(p.slug || ''),
        category_id: Number(p.category_id),
        subcategory_id: p.subcategory_id ? Number(p.subcategory_id) : null,
        brand_id: p.brand_id ? Number(p.brand_id) : null,
        supplier_id: p.supplier_id ? Number(p.supplier_id) : null,
        short_description: String(p.short_description || ''),
        description: String(p.description || ''),
        regular_price_lkr: Number(p.regular_price_lkr || 0),
        discount_price_lkr: p.discount_price_lkr !== null && p.discount_price_lkr !== undefined ? String(p.discount_price_lkr) : '',
        supplier_cost_lkr: Number(p.supplier_cost_lkr || 0),
        stock_qty: Number(p.stock_qty || 0),
        low_stock_threshold: Number(p.low_stock_threshold || 5),
        colors: parsedColors,
        specs: Object.entries(parsedSpecsObj).map(([key, value]) => ({ key, value })),
        warranty_period: String(p.warranty_period || ''),
        condition: (p.condition as ProductFormState['condition']) || 'new',
        is_featured: Boolean(p.is_featured),
        is_best_seller: Boolean(p.is_best_seller),
        is_new_arrival: Boolean(p.is_new_arrival),
        is_flash_deal: Boolean(p.is_flash_deal),
        flash_deal_ends_at: String(p.flash_deal_ends_at || ''),
        is_combo_pack: Boolean(p.is_combo_pack),
        is_published: Boolean(p.is_published),
        availability_status: (p.availability_status as ProductFormState['availability_status']) || 'in_stock',
        seo_title: String(p.seo_title || ''),
        seo_description: String(p.seo_description || ''),
        images: res.images.map((img) => ({
          image_key: img.image_key,
          thumb_key: img.thumb_key,
          alt_text: img.alt_text,
          sort_order: img.sort_order,
          is_primary: Boolean(img.is_primary),
        })),
        phone_model_ids: res.phone_model_ids,
      });
      setFormOpen(true);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load product', 'error');
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const specsRecord: Record<string, string> = {};
      for (const s of form.specs) {
        if (s.key.trim()) specsRecord[s.key.trim()] = s.value.trim();
      }
      const payload = {
        sku: form.sku,
        name: form.name,
        name_si: form.name_si,
        name_ta: form.name_ta,
        slug: form.slug || slugify(form.name),
        category_id: Number(form.category_id),
        subcategory_id: form.subcategory_id,
        brand_id: form.brand_id,
        supplier_id: form.supplier_id,
        short_description: form.short_description,
        description: form.description,
        regular_price_lkr: Number(form.regular_price_lkr),
        discount_price_lkr: form.discount_price_lkr.trim() ? Number(form.discount_price_lkr) : null,
        supplier_cost_lkr: Number(form.supplier_cost_lkr),
        stock_qty: Number(form.stock_qty),
        low_stock_threshold: Number(form.low_stock_threshold),
        colors: form.colors.filter((c) => c.name.trim()),
        specs: specsRecord,
        warranty_period: form.warranty_period,
        condition: form.condition,
        is_featured: form.is_featured,
        is_best_seller: form.is_best_seller,
        is_new_arrival: form.is_new_arrival,
        is_flash_deal: form.is_flash_deal,
        flash_deal_ends_at: form.flash_deal_ends_at.trim() || null,
        is_combo_pack: form.is_combo_pack,
        is_published: form.is_published,
        availability_status: form.availability_status,
        seo_title: form.seo_title,
        seo_description: form.seo_description,
        images: form.images,
        phone_model_ids: form.phone_model_ids,
      };

      if (form.id) {
        await apiFetch(`/api/admin/products/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        toast('Product updated');
      } else {
        await apiFetch('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) });
        toast('Product created');
      }
      setFormOpen(false);
      await loadProducts();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save product', 'error');
    } finally {
      setSaving(false);
    }
  };

  const quickToggle = async (id: number, patch: Record<string, unknown>) => {
    try {
      await apiFetch(`/api/admin/products/${id}/quick`, { method: 'PATCH', body: JSON.stringify(patch) });
      toast('Updated');
      await loadProducts();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const handleDelete = async (p: AdminProductRow) => {
    const ok = await confirm({
      title: 'Delete Product?',
      message: `Are you sure you want to permanently delete "${p.name}" (${p.sku})?`,
      confirmLabel: 'Delete Product',
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/admin/products/${p.id}`, { method: 'DELETE' });
      toast('Product deleted');
      await loadProducts();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const effectiveSellPrice = form.discount_price_lkr.trim()
    ? Number(form.discount_price_lkr)
    : Number(form.regular_price_lkr);
  const liveProfit = effectiveSellPrice - Number(form.supplier_cost_lkr || 0);
  const liveMargin = effectiveSellPrice > 0 ? Math.round((liveProfit / effectiveSellPrice) * 1000) / 10 : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Products &amp; Inventory</h1>
          <p className="text-sm text-slate-500">Manage catalog, pricing, supplier costs, stock, compatibility, and SEO.</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          + Add Product
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 border border-slate-200">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search by product name or SKU..."
          className="flex-1 min-w-[220px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
        />
        <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={lowStockOnly}
            onChange={(e) => {
              setLowStockOnly(e.target.checked);
              setPage(1);
            }}
            className="rounded border-slate-300"
          />
          Low Stock Only
        </label>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="p-3.5">Product</th>
                <th className="p-3.5">Price (LKR)</th>
                <th className="p-3.5">Cost / Profit</th>
                <th className="p-3.5">Stock</th>
                <th className="p-3.5 text-center">Featured</th>
                <th className="p-3.5 text-center">Published</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    Loading products...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    No products found.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-xs text-slate-400">
                          {p.thumb_key ? (
                            <img src={`/img/${p.thumb_key}`} alt={p.name} className="h-full w-full object-cover" />
                          ) : (
                            'No Img'
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-[#0F172A] truncate max-w-[260px]">{p.name}</div>
                          <div className="text-xs text-slate-400">
                            {p.sku} · {p.category_name || 'Uncategorized'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5">
                      {p.discount_price_lkr ? (
                        <div>
                          <div className="font-bold text-[#EF4444]">{formatLkr(p.discount_price_lkr)}</div>
                          <div className="text-xs text-slate-400 line-through">{formatLkr(p.regular_price_lkr)}</div>
                        </div>
                      ) : (
                        <div className="font-semibold text-[#0F172A]">{formatLkr(p.regular_price_lkr)}</div>
                      )}
                    </td>
                    <td className="p-3.5 text-xs">
                      <div className="text-slate-500">Cost: {formatLkr(p.supplier_cost_lkr)}</div>
                      <div className="font-semibold text-[#22C55E]">+{formatLkr(p.unit_profit_lkr)}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            p.stock_qty <= 0
                              ? 'bg-red-100 text-[#EF4444]'
                              : p.stock_qty <= p.low_stock_threshold
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-green-100 text-green-700'
                          }`}
                        >
                          {p.stock_qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => quickToggle(p.id, { stock_qty: p.stock_qty + 5 })}
                          className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] hover:bg-slate-100"
                          title="Add 5 stock"
                        >
                          +5
                        </button>
                      </div>
                    </td>
                    <td className="p-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => quickToggle(p.id, { is_featured: !p.is_featured })}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          p.is_featured ? 'bg-blue-100 text-[#2563EB]' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {p.is_featured ? '★ Yes' : 'No'}
                      </button>
                    </td>
                    <td className="p-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => quickToggle(p.id, { is_published: !p.is_published })}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          p.is_published ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {p.is_published ? 'Live' : 'Draft'}
                      </button>
                    </td>
                    <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(p.id)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#EF4444] hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-slate-500">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="mx-auto my-6 max-w-4xl rounded-2xl bg-white shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-[#0F172A]">
                {form.id ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-6">
              {/* Basic Info */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name (English) *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        name: e.target.value,
                        slug: f.id ? f.slug : slugify(e.target.value),
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name (Sinhala)</label>
                  <input
                    value={form.name_si}
                    onChange={(e) => setForm((f) => ({ ...f, name_si: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name (Tamil)</label>
                  <input
                    value={form.name_ta}
                    onChange={(e) => setForm((f) => ({ ...f, name_ta: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU *</label>
                  <input
                    required
                    value={form.sku}
                    onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value.toUpperCase() }))}
                    placeholder="RG-CASE-001"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">URL Slug *</label>
                  <input
                    required
                    value={form.slug}
                    onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              {/* Taxonomy */}
              <div className="grid sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
                  <select
                    value={form.category_id}
                    onChange={(e) => setForm((f) => ({ ...f, category_id: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {categories.filter((c) => !c.parent_id).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subcategory</label>
                  <select
                    value={form.subcategory_id ?? ''}
                    onChange={(e) => setForm((f) => ({ ...f, subcategory_id: e.target.value ? Number(e.target.value) : null }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">None</option>
                    {categories.filter((c) => c.parent_id).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
                  <select
                    value={form.brand_id ?? ''}
                    onChange={(e) => setForm((f) => ({ ...f, brand_id: e.target.value ? Number(e.target.value) : null }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">None</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier</label>
                  <select
                    value={form.supplier_id ?? ''}
                    onChange={(e) => setForm((f) => ({ ...f, supplier_id: e.target.value ? Number(e.target.value) : null }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">None</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Pricing, Cost & Inventory */}
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-600">Pricing, Margin &amp; Inventory</span>
                  <span className="text-xs font-semibold text-[#22C55E]">
                    Est. Unit Profit: {formatLkr(liveProfit)} ({liveMargin}%)
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Regular Price (LKR) *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.regular_price_lkr}
                      onChange={(e) => setForm((f) => ({ ...f, regular_price_lkr: Number(e.target.value) }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Discount Price</label>
                    <input
                      type="number"
                      min={0}
                      value={form.discount_price_lkr}
                      onChange={(e) => setForm((f) => ({ ...f, discount_price_lkr: e.target.value }))}
                      placeholder="Optional"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Supplier Cost (Admin)</label>
                    <input
                      type="number"
                      min={0}
                      value={form.supplier_cost_lkr}
                      onChange={(e) => setForm((f) => ({ ...f, supplier_cost_lkr: Number(e.target.value) }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Stock Qty *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.stock_qty}
                      onChange={(e) => setForm((f) => ({ ...f, stock_qty: Number(e.target.value) }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Low-Stock Alert</label>
                    <input
                      type="number"
                      min={0}
                      value={form.low_stock_threshold}
                      onChange={(e) => setForm((f) => ({ ...f, low_stock_threshold: Number(e.target.value) }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Descriptions, Warranty & Condition */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Short Description</label>
                  <input
                    value={form.short_description}
                    onChange={(e) => setForm((f) => ({ ...f, short_description: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Description</label>
                  <textarea
                    rows={4}
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Warranty Period</label>
                    <input
                      value={form.warranty_period}
                      onChange={(e) => setForm((f) => ({ ...f, warranty_period: e.target.value }))}
                      placeholder="e.g. 6 Months Local Warranty"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Condition</label>
                    <select
                      value={form.condition}
                      onChange={(e) => setForm((f) => ({ ...f, condition: e.target.value as ProductFormState['condition'] }))}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="new">Brand New</option>
                      <option value="open_box">Open Box</option>
                      <option value="refurbished">Refurbished</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Availability</label>
                    <select
                      value={form.availability_status}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, availability_status: e.target.value as ProductFormState['availability_status'] }))
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="in_stock">In Stock</option>
                      <option value="out_of_stock">Out of Stock</option>
                      <option value="pre_order">Pre-Order</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-4 text-sm">
                {[
                  ['is_published', 'Published'],
                  ['is_featured', 'Featured'],
                  ['is_best_seller', 'Best Seller'],
                  ['is_new_arrival', 'New Arrival'],
                  ['is_flash_deal', 'Flash Deal'],
                  ['is_combo_pack', 'Combo Pack'],
                ].map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(form[key as keyof ProductFormState])}
                      onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              {/* Images */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-2">Product Images</label>
                <ImageGalleryUploader
                  images={form.images}
                  onChange={(images) => setForm((f) => ({ ...f, images }))}
                />
              </div>

              {/* Colors & Technical Specs */}
              <div className="grid sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase text-slate-600">Available Colors</label>
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, colors: [...f.colors, { name: '', hex: '#0F172A' }] }))}
                      className="text-xs font-semibold text-[#2563EB]"
                    >
                      + Add Color
                    </button>
                  </div>
                  {form.colors.map((c, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="color"
                        value={c.hex}
                        onChange={(e) => {
                          const next = [...form.colors];
                          next[idx] = { ...next[idx], hex: e.target.value };
                          setForm((f) => ({ ...f, colors: next }));
                        }}
                        className="h-9 w-10 rounded border border-slate-300"
                      />
                      <input
                        value={c.name}
                        onChange={(e) => {
                          const next = [...form.colors];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setForm((f) => ({ ...f, colors: next }));
                        }}
                        placeholder="e.g. Midnight Black"
                        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, colors: f.colors.filter((_, i) => i !== idx) }))}
                        className="text-xs text-[#EF4444] px-2"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase text-slate-600">Technical Specs</label>
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, specs: [...f.specs, { key: '', value: '' }] }))}
                      className="text-xs font-semibold text-[#2563EB]"
                    >
                      + Add Spec
                    </button>
                  </div>
                  {form.specs.map((s, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        value={s.key}
                        onChange={(e) => {
                          const next = [...form.specs];
                          next[idx] = { ...next[idx], key: e.target.value };
                          setForm((f) => ({ ...f, specs: next }));
                        }}
                        placeholder="Spec (e.g. Output)"
                        className="w-1/3 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                      <input
                        value={s.value}
                        onChange={(e) => {
                          const next = [...form.specs];
                          next[idx] = { ...next[idx], value: e.target.value };
                          setForm((f) => ({ ...f, specs: next }));
                        }}
                        placeholder="Value (e.g. 65W GaN)"
                        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, specs: f.specs.filter((_, i) => i !== idx) }))}
                        className="text-xs text-[#EF4444] px-2"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Compatible Phone Models */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase text-slate-600">
                    Compatible Smartphone Models ({form.phone_model_ids.length} selected)
                  </label>
                  <input
                    value={modelSearch}
                    onChange={(e) => setModelSearch(e.target.value)}
                    placeholder="Filter phone models..."
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 p-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {phoneModels
                    .filter((m) =>
                      `${m.brand_name ?? ''} ${m.name}`.toLowerCase().includes(modelSearch.toLowerCase())
                    )
                    .map((m) => {
                      const checked = form.phone_model_ids.includes(m.id);
                      return (
                        <label key={m.id} className="inline-flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setForm((f) => ({
                                ...f,
                                phone_model_ids: e.target.checked
                                  ? [...f.phone_model_ids, m.id]
                                  : f.phone_model_ids.filter((id) => id !== m.id),
                              }))
                            }
                          />
                          <span className="truncate">{m.name}</span>
                        </label>
                      );
                    })}
                </div>
              </div>

              {/* SEO Overrides */}
              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SEO Title Override</label>
                  <input
                    value={form.seo_title}
                    onChange={(e) => setForm((f) => ({ ...f, seo_title: e.target.value }))}
                    placeholder="Defaults to Product Name | RGadgets"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SEO Meta Description</label>
                  <input
                    value={form.seo_description}
                    onChange={(e) => setForm((f) => ({ ...f, seo_description: e.target.value }))}
                    placeholder="Defaults to short description"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-slate-300 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#2563EB] px-6 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
