import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { formatLkr } from '../../../shared/constants';

interface AnalyticsResponse {
  period: string;
  counts: {
    total_products: number;
    total_categories: number;
    total_customers: number;
    new_enquiries: number;
    pending_reviews: number;
    low_stock_count: number;
    out_of_stock_count: number;
  };
  financials: {
    total_orders: number;
    pending_orders: number;
    completed_orders: number;
    cancelled_orders: number;
    total_revenue_lkr: number;
    product_sales_lkr: number;
    total_cogs_lkr: number;
    total_expenses_lkr: number;
    gross_profit_lkr: number;
    net_profit_lkr: number;
  };
  bestSellers: Array<{
    product_id: number;
    product_name: string;
    product_sku: string;
    units_sold: number;
    revenue_lkr: number;
    profit_lkr: number;
  }>;
  lowStock: Array<{
    id: number;
    sku: string;
    name: string;
    stock_qty: number;
    low_stock_threshold: number;
  }>;
  productProfits: Array<{
    id: number;
    sku: string;
    name: string;
    regular_price_lkr: number;
    discount_price_lkr: number | null;
    supplier_cost_lkr: number;
    unit_profit_lkr: number;
    margin_pct: number;
    stock_qty: number;
  }>;
  dailySales: Array<{ day: string; orders: number; revenue_lkr: number }>;
}

const PERIODS = [
  { id: 'day', label: 'Today' },
  { id: 'week', label: '7 Days' },
  { id: 'month', label: '30 Days' },
  { id: 'year', label: '1 Year' },
  { id: 'all', label: 'All Time' },
];

export function AdminDashboardPage() {
  const [period, setPeriod] = useState('month');
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<AnalyticsResponse>(`/api/admin/analytics?period=${period}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [period]);

  const maxDailyRev = Math.max(1, ...(data?.dailySales.map((d) => d.revenue_lkr) ?? [1]));

  return (
    <div className="space-y-6">
      {/* Header + Period selector + CSV Exports */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Dashboard &amp; Business Analytics</h1>
          <p className="text-sm text-slate-500">Live sales, profit margins, inventory alerts, and quick actions.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  period === p.id ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Actions + Export Reports */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 border border-slate-200 shadow-xs">
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/products" className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">
            + Manage Products
          </Link>
          <Link to="/admin/orders" className="rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
            View Orders
          </Link>
          <Link to="/admin/enquiries" className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            Enquiries ({data?.counts.new_enquiries ?? 0})
          </Link>
          <Link to="/admin/settings" className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            Store Settings
          </Link>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/analytics/export?type=orders"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            ↓ Export Orders CSV
          </a>
          <a
            href="/api/admin/analytics/export?type=products"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            ↓ Export Profit CSV
          </a>
          <a
            href="/api/admin/analytics/export?type=expenses"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            ↓ Export Expenses CSV
          </a>
        </div>
      </div>

      {loading || !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* Financial KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Total Revenue" value={formatLkr(data.financials.total_revenue_lkr)} accent="text-[#2563EB]" sub={`${data.financials.total_orders || 0} orders`} />
            <KpiCard label="Gross Profit" value={formatLkr(data.financials.gross_profit_lkr)} accent="text-[#22C55E]" sub={`COGS: ${formatLkr(data.financials.total_cogs_lkr)}`} />
            <KpiCard label="Total Expenses" value={formatLkr(data.financials.total_expenses_lkr)} accent="text-[#EF4444]" sub="Operating costs" />
            <KpiCard
              label="Net Profit"
              value={formatLkr(data.financials.net_profit_lkr)}
              accent={data.financials.net_profit_lkr >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}
              sub="Gross Profit − Expenses"
            />
          </div>

          {/* Operational KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <MiniStat label="Products" value={data.counts.total_products} />
            <MiniStat label="Categories" value={data.counts.total_categories} />
            <MiniStat label="Pending Orders" value={data.financials.pending_orders || 0} highlight />
            <MiniStat label="Delivered" value={data.financials.completed_orders || 0} />
            <MiniStat label="Cancelled" value={data.financials.cancelled_orders || 0} />
            <MiniStat label="Low Stock" value={data.counts.low_stock_count} warn={data.counts.low_stock_count > 0} />
            <MiniStat label="Out of Stock" value={data.counts.out_of_stock_count} warn={data.counts.out_of_stock_count > 0} />
          </div>

          {/* 30-day Daily Revenue Chart */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200">
            <h2 className="text-base font-bold text-[#0F172A] mb-4">Daily Sales Revenue (Last 30 Days)</h2>
            {data.dailySales.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">No sales recorded in the last 30 days yet.</p>
            ) : (
              <div className="flex items-end gap-1.5 h-40 overflow-x-auto pb-2">
                {data.dailySales.map((d) => (
                  <div key={d.day} className="flex flex-col items-center min-w-[28px] flex-1 group">
                    <div
                      className="w-full rounded-t-md bg-[#2563EB] group-hover:bg-[#06B6D4] transition-all"
                      style={{ height: `${Math.max(8, Math.round((d.revenue_lkr / maxDailyRev) * 120))}px` }}
                      title={`${d.day}: ${formatLkr(d.revenue_lkr)} (${d.orders} orders)`}
                    />
                    <span className="mt-1.5 text-[10px] text-slate-400">{d.day.slice(5)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Low Stock Alerts */}
            <div className="rounded-2xl bg-white p-5 border border-slate-200">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-[#0F172A]">Low &amp; Out-of-Stock Alerts</h2>
                <Link to="/admin/products" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  Manage Inventory →
                </Link>
              </div>
              {data.lowStock.length === 0 ? (
                <p className="text-sm text-slate-500">All products have healthy stock levels.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.lowStock.map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium text-[#0F172A] truncate">{p.name}</div>
                        <div className="text-xs text-slate-400">SKU: {p.sku}</div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          p.stock_qty <= 0 ? 'bg-red-100 text-[#EF4444]' : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {p.stock_qty} left (min {p.low_stock_threshold})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Best Selling Products */}
            <div className="rounded-2xl bg-white p-5 border border-slate-200">
              <h2 className="text-base font-bold text-[#0F172A] mb-3">Best-Selling Products</h2>
              {data.bestSellers.length === 0 ? (
                <p className="text-sm text-slate-500">No completed order items yet for this period.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                        <th className="pb-2">Product</th>
                        <th className="pb-2 text-right">Units</th>
                        <th className="pb-2 text-right">Revenue</th>
                        <th className="pb-2 text-right">Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.bestSellers.map((b) => (
                        <tr key={b.product_sku}>
                          <td className="py-2 pr-2 font-medium text-[#0F172A]">{b.product_name}</td>
                          <td className="py-2 text-right">{b.units_sold}</td>
                          <td className="py-2 text-right">{formatLkr(b.revenue_lkr)}</td>
                          <td className="py-2 text-right font-semibold text-[#22C55E]">{formatLkr(b.profit_lkr)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Product-wise Profit Margin Report */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200">
            <h2 className="text-base font-bold text-[#0F172A] mb-3">Product-Wise Profit Margin Report</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                    <th className="pb-2">SKU</th>
                    <th className="pb-2">Product</th>
                    <th className="pb-2 text-right">Selling Price</th>
                    <th className="pb-2 text-right">Supplier Cost</th>
                    <th className="pb-2 text-right">Unit Profit</th>
                    <th className="pb-2 text-right">Margin</th>
                    <th className="pb-2 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.productProfits.map((p) => {
                    const sell = p.discount_price_lkr ?? p.regular_price_lkr;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-2.5 text-xs font-mono text-slate-500">{p.sku}</td>
                        <td className="py-2.5 font-medium text-[#0F172A]">{p.name}</td>
                        <td className="py-2.5 text-right">{formatLkr(sell)}</td>
                        <td className="py-2.5 text-right text-slate-500">{formatLkr(p.supplier_cost_lkr)}</td>
                        <td className="py-2.5 text-right font-semibold text-[#22C55E]">{formatLkr(p.unit_profit_lkr)}</td>
                        <td className="py-2.5 text-right">{p.margin_pct}%</td>
                        <td className="py-2.5 text-right">{p.stock_qty}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function KpiCard({ label, value, sub, accent }: { label: string; value: string; sub: string; accent: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-xs">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-2 text-2xl font-bold ${accent}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-400">{sub}</div>
    </div>
  );
}

function MiniStat({ label, value, highlight, warn }: { label: string; value: number; highlight?: boolean; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-white p-3.5 border border-slate-200">
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
      <div className={`mt-1 text-xl font-bold ${warn ? 'text-[#EF4444]' : highlight ? 'text-[#2563EB]' : 'text-[#0F172A]'}`}>
        {value}
      </div>
    </div>
  );
}
