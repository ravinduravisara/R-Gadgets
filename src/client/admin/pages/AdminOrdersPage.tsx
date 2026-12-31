import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiFetch } from '../../lib/api';
import { formatLkr, ORDER_STATUSES, PAYMENT_STATUSES } from '../../../shared/constants';
import { useAdminFeedback } from '../components/AdminFeedback';

interface OrderRow {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  shipping_address: string;
  district: string;
  city: string;
  payment_method: string;
  payment_status: string;
  payment_reference: string;
  order_status: string;
  subtotal_lkr: number;
  discount_lkr: number;
  delivery_fee_lkr: number;
  total_lkr: number;
  total_cost_lkr: number;
  courier_name: string;
  tracking_number: string;
  estimated_delivery_date: string;
  notes: string;
  created_at: string;
}

interface OrderDetail {
  order: OrderRow;
  items: Array<{
    id: number;
    product_name: string;
    product_sku: string;
    color: string;
    quantity: number;
    unit_price_lkr: number;
    line_total_lkr: number;
  }>;
  history: Array<{ id: number; status: string; note: string; changed_by: string; created_at: string }>;
}

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-blue-100 text-blue-800',
  processing: 'bg-indigo-100 text-indigo-800',
  packed: 'bg-cyan-100 text-cyan-800',
  shipped: 'bg-purple-100 text-purple-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-700',
  returned: 'bg-rose-100 text-rose-700',
  refunded: 'bg-slate-200 text-slate-700',
};

export function AdminOrdersPage() {
  const { toast } = useAdminFeedback();
  const [items, setItems] = useState<OrderRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [saving, setSaving] = useState(false);
  const [edit, setEdit] = useState({
    order_status: 'pending',
    payment_status: 'pending',
    payment_reference: '',
    courier_name: '',
    tracking_number: '',
    estimated_delivery_date: '',
    status_note: '',
  });

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '20',
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(search ? { search } : {}),
      });
      const res = await apiFetch<{ items: OrderRow[]; pagination: { totalPages: number } }>(
        `/api/admin/orders?${qs}`
      );
      setItems(res.items);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load orders', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search, toast]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openDetail = async (id: number) => {
    try {
      const res = await apiFetch<OrderDetail>(`/api/admin/orders/${id}`);
      setDetail(res);
      setEdit({
        order_status: res.order.order_status,
        payment_status: res.order.payment_status,
        payment_reference: res.order.payment_reference || '',
        courier_name: res.order.courier_name || '',
        tracking_number: res.order.tracking_number || '',
        estimated_delivery_date: res.order.estimated_delivery_date || '',
        status_note: '',
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load order', 'error');
    }
  };

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSaving(true);
    try {
      await apiFetch(`/api/admin/orders/${detail.order.id}`, {
        method: 'PATCH',
        body: JSON.stringify(edit),
      });
      toast('Order updated');
      await openDetail(detail.order.id);
      await loadOrders();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Orders &amp; Delivery Management</h1>
          <p className="text-sm text-slate-500">Track COD &amp; bank transfer orders, update delivery statuses, and add courier tracking numbers.</p>
        </div>
        <a
          href="/api/admin/analytics/export?type=orders"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start"
        >
          ↓ Export Orders CSV
        </a>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl bg-white p-4 border border-slate-200">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search by order #, customer name or phone..."
          className="flex-1 min-w-[220px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>{s.toUpperCase()}</option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="p-3.5">Order</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">District</th>
                <th className="p-3.5">Payment</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Total</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading orders...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-500">No orders found yet.</td></tr>
              ) : (
                items.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="p-3.5">
                      <div className="font-mono font-bold text-[#0F172A]">{o.order_number}</div>
                      <div className="text-xs text-slate-400">{o.created_at.slice(0, 16)}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-medium text-[#0F172A]">{o.customer_name}</div>
                      <div className="text-xs text-slate-500">{o.customer_phone}</div>
                    </td>
                    <td className="p-3.5 text-slate-600">{o.district}</td>
                    <td className="p-3.5 text-xs">
                      <div className="uppercase font-semibold">{o.payment_method.replace('_', ' ')}</div>
                      <div className={o.payment_status === 'paid' ? 'text-[#22C55E] font-semibold' : 'text-amber-600'}>
                        {o.payment_status}
                      </div>
                    </td>
                    <td className="p-3.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_BADGE[o.order_status] || 'bg-slate-100'}`}>
                        {o.order_status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right font-bold text-[#0F172A]">{formatLkr(o.total_lkr)}</td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(o.id)}
                        className="rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border px-3 py-1 disabled:opacity-40">Previous</button>
            <span className="text-slate-500">Page {page} of {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border px-3 py-1 disabled:opacity-40">Next</button>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {detail && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="mx-auto my-6 max-w-3xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">Order {detail.order.order_number}</h2>
                <p className="text-xs text-slate-500">Placed on {detail.order.created_at}</p>
              </div>
              <button type="button" onClick={() => setDetail(null)} className="text-slate-500 hover:text-slate-800 text-lg">✕</button>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-1">
                  <div className="text-xs font-bold uppercase text-slate-500">Customer &amp; Shipping</div>
                  <div className="font-semibold text-[#0F172A]">{detail.order.customer_name}</div>
                  <div>{detail.order.customer_phone}</div>
                  {detail.order.customer_email && <div className="text-slate-500">{detail.order.customer_email}</div>}
                  <div className="pt-1 text-slate-600">
                    {detail.order.shipping_address}, {detail.order.city} {detail.order.district}
                  </div>
                  {detail.order.notes && <div className="text-xs text-amber-700 pt-1">Note: {detail.order.notes}</div>}
                </div>

                <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-1">
                  <div className="text-xs font-bold uppercase text-slate-500">Order Totals</div>
                  <div className="flex justify-between"><span>Subtotal</span><span>{formatLkr(detail.order.subtotal_lkr)}</span></div>
                  <div className="flex justify-between text-[#EF4444]"><span>Discount</span><span>−{formatLkr(detail.order.discount_lkr)}</span></div>
                  <div className="flex justify-between"><span>Delivery</span><span>{formatLkr(detail.order.delivery_fee_lkr)}</span></div>
                  <div className="flex justify-between font-bold text-base pt-1 border-t border-slate-200">
                    <span>Total</span><span>{formatLkr(detail.order.total_lkr)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[#22C55E] font-semibold pt-1">
                    <span>Est. Gross Profit</span>
                    <span>{formatLkr(detail.order.subtotal_lkr - detail.order.discount_lkr - detail.order.total_cost_lkr)}</span>
                  </div>
                </div>
              </div>

              {/* Items */}
              <div>
                <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Ordered Items</h3>
                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {detail.items.map((item) => (
                    <div key={item.id} className="p-3 flex items-center justify-between text-sm">
                      <div>
                        <div className="font-medium text-[#0F172A]">{item.product_name}</div>
                        <div className="text-xs text-slate-400">
                          SKU: {item.product_sku} {item.color ? `· Color: ${item.color}` : ''} · Qty: {item.quantity} × {formatLkr(item.unit_price_lkr)}
                        </div>
                      </div>
                      <div className="font-semibold">{formatLkr(item.line_total_lkr)}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Update form */}
              <form onSubmit={handleUpdate} className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-3">
                <h3 className="text-xs font-bold uppercase text-slate-600">Update Order, Payment &amp; Courier</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Order Status</label>
                    <select
                      value={edit.order_status}
                      onChange={(e) => setEdit((s) => ({ ...s, order_status: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>{st.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Payment Status</label>
                    <select
                      value={edit.payment_status}
                      onChange={(e) => setEdit((s) => ({ ...s, payment_status: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {PAYMENT_STATUSES.map((st) => (
                        <option key={st} value={st}>{st.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Courier Name</label>
                    <input
                      value={edit.courier_name}
                      onChange={(e) => setEdit((s) => ({ ...s, courier_name: e.target.value }))}
                      placeholder="e.g. PromptXP, Domex, Koombiyo"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Tracking Number</label>
                    <input
                      value={edit.tracking_number}
                      onChange={(e) => setEdit((s) => ({ ...s, tracking_number: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Payment Reference</label>
                    <input
                      value={edit.payment_reference}
                      onChange={(e) => setEdit((s) => ({ ...s, payment_reference: e.target.value }))}
                      placeholder="Bank slip / Txn ID"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Estimated Delivery</label>
                    <input
                      value={edit.estimated_delivery_date}
                      onChange={(e) => setEdit((s) => ({ ...s, estimated_delivery_date: e.target.value }))}
                      placeholder="e.g. Dec 16, 2026"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Status Update Note (optional)</label>
                  <input
                    value={edit.status_note}
                    onChange={(e) => setEdit((s) => ({ ...s, status_note: e.target.value }))}
                    placeholder="e.g. Handed over to courier"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {saving ? 'Updating...' : 'Save Order Update'}
                  </button>
                </div>
              </form>

              {/* History */}
              <div>
                <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Status Timeline</h3>
                <div className="space-y-1.5 text-xs">
                  {detail.history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span>
                        <strong className="uppercase">{h.status}</strong>
                        {h.note ? ` — ${h.note}` : ''} <span className="text-slate-400">({h.changed_by})</span>
                      </span>
                      <span className="text-slate-400">{h.created_at}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
