import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiFetch } from '../../lib/api';
import { formatLkr } from '../../../shared/constants';
import { useAdminFeedback } from '../components/AdminFeedback';

// ============================================================
// CUSTOMERS PAGE
// ============================================================

interface CustomerRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  default_district: string;
  order_count: number;
  total_spent_lkr: number;
  created_at: string;
}

export function AdminCustomersPage() {
  const [items, setItems] = useState<CustomerRow[]>([]);
  useEffect(() => {
    apiFetch<{ items: CustomerRow[] }>('/api/admin/customers').then((r) => setItems(r.items));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Customers</h1>
        <p className="text-sm text-slate-500">Registered customer directory and lifetime purchase history.</p>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 border-b">
            <tr>
              <th className="p-3.5">Customer</th>
              <th className="p-3.5">Phone</th>
              <th className="p-3.5">District</th>
              <th className="p-3.5 text-right">Orders</th>
              <th className="p-3.5 text-right">Total Spent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr><td colSpan={5} className="p-8 text-center text-slate-500">No registered customers yet.</td></tr>
            ) : (
              items.map((cu) => (
                <tr key={cu.id}>
                  <td className="p-3.5">
                    <div className="font-semibold text-[#0F172A]">{cu.name}</div>
                    <div className="text-xs text-slate-400">{cu.email}</div>
                  </td>
                  <td className="p-3.5">{cu.phone}</td>
                  <td className="p-3.5">{cu.default_district}</td>
                  <td className="p-3.5 text-right">{cu.order_count}</td>
                  <td className="p-3.5 text-right font-semibold text-[#22C55E]">{formatLkr(cu.total_spent_lkr)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// DELIVERY ZONES PAGE
// ============================================================

interface DeliveryZoneRow {
  id: number;
  district: string;
  delivery_fee_lkr: number;
  estimated_days: string;
  is_active: number;
  sort_order: number;
}

export function AdminDeliveryZonesPage() {
  const { toast, confirm } = useAdminFeedback();
  const [items, setItems] = useState<DeliveryZoneRow[]>([]);
  const [editing, setEditing] = useState<Partial<DeliveryZoneRow> | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: DeliveryZoneRow[] }>('/api/admin/delivery-zones');
    setItems(res.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const payload = {
      district: editing.district || '',
      delivery_fee_lkr: Number(editing.delivery_fee_lkr ?? 400),
      estimated_days: editing.estimated_days || '2-3 business days',
      is_active: Boolean(editing.is_active ?? true),
      sort_order: Number(editing.sort_order ?? 0),
    };
    if (editing.id) {
      await apiFetch(`/api/admin/delivery-zones/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await apiFetch('/api/admin/delivery-zones', { method: 'POST', body: JSON.stringify(payload) });
    }
    toast('Delivery zone saved');
    setEditing(null);
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Delivery Zones (Islandwide)</h1>
          <p className="text-sm text-slate-500">District-based delivery fees &amp; estimated timelines across Sri Lanka.</p>
        </div>
        <button type="button" onClick={() => setEditing({ delivery_fee_lkr: 450, estimated_days: '2-3 business days', is_active: 1 })} className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white">
          + Add District
        </button>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 border-b">
            <tr>
              <th className="p-3.5">District</th>
              <th className="p-3.5">Delivery Fee</th>
              <th className="p-3.5">Est. Timeline</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((z) => (
              <tr key={z.id}>
                <td className="p-3.5 font-semibold text-[#0F172A]">{z.district}</td>
                <td className="p-3.5">{formatLkr(z.delivery_fee_lkr)}</td>
                <td className="p-3.5 text-slate-500">{z.estimated_days}</td>
                <td className="p-3.5 text-right space-x-2">
                  <button type="button" onClick={() => setEditing(z)} className="rounded-lg border px-3 py-1 text-xs font-semibold">Edit</button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!(await confirm({ title: 'Delete Zone?', message: `Remove ${z.district}?` }))) return;
                      await apiFetch(`/api/admin/delivery-zones/${z.id}`, { method: 'DELETE' });
                      toast('Zone removed');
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
            <h2 className="text-lg font-bold">{editing.id ? 'Edit Delivery Zone' : 'Add Delivery Zone'}</h2>
            <input required placeholder="District" value={editing.district || ''} onChange={(e) => setEditing({ ...editing, district: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required type="number" min={0} placeholder="Delivery Fee (LKR)" value={editing.delivery_fee_lkr ?? 0} onChange={(e) => setEditing({ ...editing, delivery_fee_lkr: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="Estimated Days" value={editing.estimated_days || ''} onChange={(e) => setEditing({ ...editing, estimated_days: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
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

// ============================================================
// COUPONS PAGE
// ============================================================

interface CouponRow {
  id: number;
  code: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_lkr: number;
  max_discount_lkr: number | null;
  usage_limit: number | null;
  used_count: number;
  is_active: number;
}

export function AdminCouponsPage() {
  const { toast, confirm } = useAdminFeedback();
  const [items, setItems] = useState<CouponRow[]>([]);
  const [editing, setEditing] = useState<Partial<CouponRow> | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: CouponRow[] }>('/api/admin/coupons');
    setItems(res.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const payload = {
      code: (editing.code || '').toUpperCase(),
      description: editing.description || '',
      discount_type: editing.discount_type || 'percentage',
      discount_value: Number(editing.discount_value || 10),
      min_order_lkr: Number(editing.min_order_lkr || 0),
      max_discount_lkr: editing.max_discount_lkr ? Number(editing.max_discount_lkr) : null,
      usage_limit: editing.usage_limit ? Number(editing.usage_limit) : null,
      is_active: Boolean(editing.is_active ?? true),
    };
    if (editing.id) {
      await apiFetch(`/api/admin/coupons/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await apiFetch('/api/admin/coupons', { method: 'POST', body: JSON.stringify(payload) });
    }
    toast('Coupon saved');
    setEditing(null);
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Coupons &amp; Discounts</h1>
          <p className="text-sm text-slate-500">Create promotional discount codes for checkout.</p>
        </div>
        <button type="button" onClick={() => setEditing({ discount_type: 'percentage', discount_value: 10, min_order_lkr: 2000, is_active: 1 })} className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white">
          + Add Coupon
        </button>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 border-b">
            <tr>
              <th className="p-3.5">Code</th>
              <th className="p-3.5">Discount</th>
              <th className="p-3.5">Min Order</th>
              <th className="p-3.5">Usage</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((c) => (
              <tr key={c.id}>
                <td className="p-3.5 font-mono font-bold text-[#2563EB]">{c.code}</td>
                <td className="p-3.5">{c.discount_type === 'percentage' ? `${c.discount_value}%` : formatLkr(c.discount_value)}</td>
                <td className="p-3.5">{formatLkr(c.min_order_lkr)}</td>
                <td className="p-3.5">{c.used_count} / {c.usage_limit ?? '∞'}</td>
                <td className="p-3.5 text-right space-x-2">
                  <button type="button" onClick={() => setEditing(c)} className="rounded-lg border px-3 py-1 text-xs font-semibold">Edit</button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!(await confirm({ title: 'Delete Coupon?', message: `Delete ${c.code}?` }))) return;
                      await apiFetch(`/api/admin/coupons/${c.id}`, { method: 'DELETE' });
                      toast('Coupon deleted');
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
            <h2 className="text-lg font-bold">{editing.id ? 'Edit Coupon' : 'Add Coupon'}</h2>
            <input required placeholder="CODE (e.g. SAVE10)" value={editing.code || ''} onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
            <input placeholder="Description" value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <select value={editing.discount_type || 'percentage'} onChange={(e) => setEditing({ ...editing, discount_type: e.target.value as CouponRow['discount_type'] })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed (LKR)</option>
              </select>
              <input required type="number" min={1} placeholder="Value" value={editing.discount_value ?? 10} onChange={(e) => setEditing({ ...editing, discount_value: Number(e.target.value) })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="number" min={0} placeholder="Min Order (LKR)" value={editing.min_order_lkr ?? 0} onChange={(e) => setEditing({ ...editing, min_order_lkr: Number(e.target.value) })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <input type="number" min={1} placeholder="Max Discount (opt)" value={editing.max_discount_lkr ?? ''} onChange={(e) => setEditing({ ...editing, max_discount_lkr: e.target.value ? Number(e.target.value) : null })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(editing.is_active)} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked ? 1 : 0 })} />
              Active
            </label>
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

// ============================================================
// EXPENSES PAGE
// ============================================================

interface ExpenseRow {
  id: number;
  title: string;
  category: string;
  amount_lkr: number;
  expense_date: string;
  notes: string;
}

export function AdminExpensesPage() {
  const { toast, confirm } = useAdminFeedback();
  const [items, setItems] = useState<ExpenseRow[]>([]);
  const [form, setForm] = useState({
    title: '',
    category: 'marketing',
    amount_lkr: 0,
    expense_date: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: ExpenseRow[] }>('/api/admin/expenses');
    setItems(res.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/expenses', { method: 'POST', body: JSON.stringify(form) });
    toast('Expense recorded');
    setForm({ ...form, title: '', amount_lkr: 0, notes: '' });
    await load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Expenses</h1>
        <p className="text-sm text-slate-500">Track marketing, packaging, courier, and operating costs for accurate Net Profit.</p>
      </div>

      <form onSubmit={handleAdd} className="rounded-2xl bg-white p-5 border border-slate-200 grid sm:grid-cols-5 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold mb-1">Expense Title *</label>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Facebook Ads Boost" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Category</label>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option value="marketing">Marketing &amp; Ads</option>
            <option value="packaging">Packaging</option>
            <option value="courier">Courier / Shipping</option>
            <option value="operations">Operations</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Amount (LKR) *</label>
          <input required type="number" min={0} value={form.amount_lkr} onChange={(e) => setForm({ ...form, amount_lkr: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <button type="submit" className="rounded-xl bg-[#2563EB] py-2 text-sm font-semibold text-white hover:bg-blue-700">
          + Add Expense
        </button>
      </form>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 border-b">
            <tr>
              <th className="p-3.5">Date</th>
              <th className="p-3.5">Title</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5 text-right">Amount</th>
              <th className="p-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr><td colSpan={5} className="p-8 text-center text-slate-500">No expenses logged yet.</td></tr>
            ) : (
              items.map((ex) => (
                <tr key={ex.id}>
                  <td className="p-3.5 text-slate-500">{ex.expense_date}</td>
                  <td className="p-3.5 font-semibold text-[#0F172A]">{ex.title}</td>
                  <td className="p-3.5 capitalize text-slate-500">{ex.category}</td>
                  <td className="p-3.5 text-right font-bold text-[#EF4444]">{formatLkr(ex.amount_lkr)}</td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!(await confirm({ title: 'Delete Expense?', message: `Delete "${ex.title}"?` }))) return;
                        await apiFetch(`/api/admin/expenses/${ex.id}`, { method: 'DELETE' });
                        toast('Expense deleted');
                        await load();
                      }}
                      className="rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-[#EF4444]"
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
    </div>
  );
}
