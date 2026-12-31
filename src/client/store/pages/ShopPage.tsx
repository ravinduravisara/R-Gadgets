import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { useStore, type PublicProductCard } from '../StoreContext';
import { ProductCard } from '../components/ProductCard';

interface ShopPageProps {
  mode?: 'all' | 'category' | 'brand' | 'phone' | 'new_arrivals' | 'best_sellers' | 'offers';
}

interface PhoneModelItem {
  id: number;
  name: string;
  slug: string;
  brand_name: string;
  brand_slug: string;
}

export function ShopPage({ mode = 'all' }: ShopPageProps) {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories, phoneBrands, localizedName } = useStore();

  const [items, setItems] = useState<PublicProductCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const search = searchParams.get('search') || '';
  const sort = searchParams.get('sort') || 'newest';
  const selectedCat = mode === 'category' ? slug || '' : searchParams.get('category') || '';
  const selectedBrand = mode === 'brand' ? slug || '' : searchParams.get('brand') || '';
  const selectedModel = mode === 'phone' ? slug || '' : searchParams.get('phone_model') || '';

  useEffect(() => {
    setPage(1);
  }, [slug, mode, search, sort, selectedCat, selectedBrand, selectedModel]);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams({
      page: String(page),
      limit: '16',
      sort,
    });
    if (search) qs.set('search', search);
    if (selectedCat) qs.set('category', selectedCat);
    if (selectedBrand) qs.set('brand', selectedBrand);
    if (selectedModel) qs.set('phone_model', selectedModel);
    if (mode === 'new_arrivals') qs.set('new_arrival', '1');
    if (mode === 'best_sellers') qs.set('best_seller', '1');
    if (mode === 'offers') qs.set('on_sale', '1');

    apiFetch<{ items: PublicProductCard[]; pagination: { totalPages: number; total: number } }>(
      `/api/public/products?${qs}`
    )
      .then((res) => {
        setItems(res.items);
        setTotalPages(res.pagination.totalPages);
        setTotal(res.pagination.total);
      })
      .finally(() => setLoading(false));
  }, [page, sort, search, selectedCat, selectedBrand, selectedModel, mode]);

  const heading =
    mode === 'new_arrivals'
      ? 'New Arrivals'
      : mode === 'best_sellers'
      ? 'Best-Selling Accessories'
      : mode === 'offers'
      ? 'Special Offers & Flash Deals'
      : mode === 'category'
      ? categories.find((c) => c.slug === slug)?.name || 'Category'
      : mode === 'brand'
      ? `${phoneBrands.find((b) => b.slug === slug)?.name || slug} Accessories`
      : mode === 'phone'
      ? `Accessories for ${slug?.replace(/-/g, ' ')}`
      : search
      ? `Search results for "${search}"`
      : 'Shop All Mobile Accessories';

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] capitalize">{heading}</h1>
          <p className="text-xs text-slate-500 mt-1">{total} products found</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {mode === 'all' && (
            <>
              <select
                value={selectedCat}
                onChange={(e) => setParam('category', e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{localizedName(c)}</option>
                ))}
              </select>
              <select
                value={selectedBrand}
                onChange={(e) => setParam('brand', e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="">All Phone Brands</option>
                {phoneBrands.map((b) => (
                  <option key={b.id} value={b.slug}>{b.name}</option>
                ))}
              </select>
            </>
          )}
          <select
            value={sort}
            onChange={(e) => setParam('sort', e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-72 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center space-y-3">
          <div className="text-3xl">🔍</div>
          <h2 className="text-lg font-bold text-[#0F172A]">No matching accessories found</h2>
          <p className="text-sm text-slate-500">Try clearing filters or browsing all categories.</p>
          <Link to="/shop" className="inline-block rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-bold text-white">
            Browse All Products
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-3 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40"
              >
                ← Previous
              </button>
              <span className="text-xs font-medium text-slate-500">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function CategoriesPage() {
  const { categories, localizedName } = useStore();
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">All Product Categories</h1>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {categories.map((c) => (
          <Link
            key={c.id}
            to={`/category/${c.slug}`}
            className="rounded-2xl bg-white border border-slate-200 p-5 hover:border-[#2563EB] hover:shadow-md transition flex flex-col items-center text-center gap-3"
          >
            {c.image_key ? (
              <img src={`/img/${c.image_key}`} alt={c.image_alt || c.name} width={72} height={72} loading="lazy" className="h-16 w-16 object-contain" />
            ) : (
              <span className="h-14 w-14 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center text-2xl">⚡</span>
            )}
            <span className="text-sm font-bold text-[#0F172A]">{localizedName(c)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function BrandsPage() {
  const { phoneBrands } = useStore();
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Shop by Smartphone Brand</h1>
        <p className="text-sm text-slate-500 mt-1">Select your phone brand to view compatible cases, tempered glass, chargers, and accessories.</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
        {phoneBrands.map((b) => (
          <Link
            key={b.id}
            to={`/brand/${b.slug}`}
            className="rounded-2xl bg-white border border-slate-200 p-6 text-center font-bold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB] hover:shadow-md transition"
          >
            {b.name}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function PhoneModelsPage() {
  const [models, setModels] = useState<PhoneModelItem[]>([]);
  const [filterBrand, setFilterBrand] = useState('');
  const [query, setQuery] = useState('');
  const { phoneBrands } = useStore();

  useEffect(() => {
    apiFetch<{ items: PhoneModelItem[] }>('/api/public/phone-models').then((r) => setModels(r.items));
  }, []);

  const filtered = models.filter((m) => {
    if (filterBrand && m.brand_slug !== filterBrand) return false;
    if (query && !`${m.brand_name} ${m.name}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Shop by Phone Model</h1>
        <p className="text-sm text-slate-500 mt-1">Find accessories guaranteed to fit your exact smartphone model.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type your model (e.g. iPhone 16, S25 Ultra, Redmi Note 14)..."
          className="flex-1 min-w-[240px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm"
        />
        <select
          value={filterBrand}
          onChange={(e) => setFilterBrand(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm"
        >
          <option value="">All Brands</option>
          {phoneBrands.map((b) => (
            <option key={b.id} value={b.slug}>{b.name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {filtered.map((m) => (
          <Link
            key={m.id}
            to={`/phone/${m.slug}`}
            className="rounded-2xl bg-white border border-slate-200 p-4 hover:border-[#2563EB] hover:shadow-md transition"
          >
            <div className="text-[11px] font-semibold text-[#2563EB] uppercase">{m.brand_name}</div>
            <div className="font-bold text-sm text-[#0F172A] mt-0.5">{m.name}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
