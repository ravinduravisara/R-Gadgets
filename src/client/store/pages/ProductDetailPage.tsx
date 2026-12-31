import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { formatLkr } from '../../../shared/constants';
import { useStore, type PublicProductCard } from '../StoreContext';
import { ProductCard } from '../components/ProductCard';
import {
  IconBolt,
  IconCart,
  IconCash,
  IconCheck,
  IconCompare,
  IconHeart,
  IconShield,
  IconSmartphone,
  IconTruck,
  IconWhatsApp,
} from '../components/Icons';

interface ProductDetailResponse {
  product: PublicProductCard & {
    description: string;
    specs_json: string;
  };
  images: Array<{ id: number; image_key: string; thumb_key: string; alt_text: string }>;
  compatibleModels: Array<{ id: number; name: string; slug: string; brand_name: string }>;
  reviews: Array<{
    id: number;
    author_name: string;
    rating: number;
    title: string;
    comment: string;
    is_verified_purchase: number;
    created_at: string;
  }>;
  related: PublicProductCard[];
}

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const {
    addToCart,
    setCartDrawerOpen,
    wishlistIds,
    toggleWishlist,
    compareSlugs,
    toggleCompare,
    buildWhatsAppUrl,
    localizedName,
    t,
    showToast,
  } = useStore();

  const [data, setData] = useState<ProductDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState(0);
  const [selectedColor, setSelectedColor] = useState('');
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState<'desc' | 'specs' | 'reviews'>('desc');

  const [reviewForm, setReviewForm] = useState({ author_name: '', author_email: '', rating: 5, title: '', comment: '' });
  const [notifyContact, setNotifyContact] = useState({ email: '', phone: '' });
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquiryForm, setEnquiryForm] = useState({ name: '', phone: '', email: '', message: '' });

  useEffect(() => {
    setLoading(true);
    setActiveImg(0);
    setQty(1);
    setActiveTab('desc');
    apiFetch<ProductDetailResponse>(`/api/public/products/${slug}`)
      .then((res) => {
        setData(res);
        const colors = JSON.parse(res.product.colors_json || '[]') as Array<{ name: string; hex: string }>;
        setSelectedColor(colors[0]?.name || '');
      })
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 grid lg:grid-cols-2 gap-8">
        <div className="aspect-square rounded-3xl skeleton-shimmer" />
        <div className="space-y-4">
          <div className="h-8 w-2/3 rounded-xl skeleton-shimmer" />
          <div className="h-24 rounded-2xl skeleton-shimmer" />
          <div className="h-14 rounded-2xl skeleton-shimmer" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#0F172A]">Product Not Found</h1>
        <Link to="/shop" className="inline-block rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white">
          Back to Shop
        </Link>
      </div>
    );
  }

  const p = data.product;
  const colors = JSON.parse(p.colors_json || '[]') as Array<{ name: string; hex: string }>;
  const specs = JSON.parse(p.specs_json || '{}') as Record<string, string>;
  const effectivePrice = p.discount_price_lkr ?? p.regular_price_lkr;
  const hasDiscount = p.discount_price_lkr !== null && p.discount_price_lkr < p.regular_price_lkr;
  const discountPct = hasDiscount
    ? Math.round(((p.regular_price_lkr - effectivePrice) / p.regular_price_lkr) * 100)
    : 0;
  const outOfStock = p.availability_status === 'out_of_stock' || p.stock_qty <= 0;
  const isWished = wishlistIds.includes(p.id);
  const isCompared = compareSlugs.includes(p.slug);

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
  const waMessage = `Hi RGadgets! I'd like to order:\n• ${p.name} (SKU: ${p.sku})${selectedColor ? `\n• Color: ${selectedColor}` : ''}\n• Qty: ${qty}\n• Price: ${formatLkr(effectivePrice)}\n• Link: ${currentUrl}`;

  const handleAdd = (goToCheckout = false) => {
    addToCart(
      {
        product_id: p.id,
        slug: p.slug,
        name: p.name,
        sku: p.sku,
        price_lkr: effectivePrice,
        image_key: data.images[0]?.thumb_key || data.images[0]?.image_key || null,
        color: selectedColor,
        max_stock: p.stock_qty,
      },
      qty
    );
    if (goToCheckout) {
      navigate('/checkout');
    } else {
      setCartDrawerOpen(true);
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/public/reviews', {
        method: 'POST',
        body: JSON.stringify({ ...reviewForm, product_id: p.id }),
      });
      setReviewForm({ author_name: '', author_email: '', rating: 5, title: '', comment: '' });
      showToast('Review submitted for verification!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit review');
    }
  };

  const handleStockNotify = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/public/stock-notifications', {
        method: 'POST',
        body: JSON.stringify({ product_id: p.id, ...notifyContact }),
      });
      setNotifyContact({ email: '', phone: '' });
      showToast('We will notify you when back in stock!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Request failed');
    }
  };

  const handleEnquiry = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/public/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          product_id: p.id,
          subject: `Product Enquiry: ${p.name}`,
          ...enquiryForm,
        }),
      });
      setEnquiryOpen(false);
      setEnquiryForm({ name: '', phone: '', email: '', message: '' });
      showToast('Enquiry sent! Our team will contact you shortly.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send enquiry');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-12 animate-fade-up">
      {/* Breadcrumb */}
      <nav className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
        <Link to="/" className="hover:text-[#2563EB] transition">Home</Link>
        <span>/</span>
        {p.category_slug && (
          <>
            <Link to={`/category/${p.category_slug}`} className="hover:text-[#2563EB] transition">
              {p.category_name}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="text-[#0F172A] font-semibold truncate">{p.name}</span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="relative aspect-square rounded-3xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center p-6 shadow-xs group">
            {data.images[activeImg] ? (
              <img
                src={`/img/${data.images[activeImg].image_key}`}
                alt={data.images[activeImg].alt_text || p.name}
                width={800}
                height={800}
                className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-500"
              />
            ) : (
              <div className="h-full w-full rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0F172A] flex flex-col items-center justify-center text-white p-8">
                <div className="h-20 w-20 rounded-3xl bg-white/10 border border-white/15 flex items-center justify-center text-[#06B6D4] animate-float">
                  <IconSmartphone className="h-10 w-10" />
                </div>
                <div className="mt-4 text-sm font-bold tracking-widest uppercase text-[#06B6D4]">
                  {p.brand_name || 'RGadgets'}
                </div>
                <div className="text-xs text-slate-400 mt-1">{p.category_name}</div>
              </div>
            )}
            {hasDiscount && (
              <span className="absolute top-4 left-4 rounded-full bg-[#EF4444] px-3 py-1 text-xs font-extrabold text-white shadow-md">
                -{discountPct}% OFF
              </span>
            )}
          </div>

          {data.images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {data.images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImg(i)}
                  className={`h-20 w-20 rounded-2xl border-2 p-1.5 bg-white shrink-0 transition ${
                    i === activeImg ? 'border-[#2563EB] shadow-md' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <img
                    src={`/img/${img.thumb_key || img.image_key}`}
                    alt={img.alt_text || p.name}
                    width={80}
                    height={80}
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info & Purchase Column */}
        <div className="lg:col-span-6 space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {p.brand_name && (
                <span className="rounded-full bg-blue-50 text-[#2563EB] px-3 py-0.5">{p.brand_name}</span>
              )}
              <span className="font-mono text-slate-400">SKU: {p.sku}</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 ${
                  outOfStock ? 'bg-red-50 text-[#EF4444]' : 'bg-green-50 text-green-700'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${outOfStock ? 'bg-[#EF4444]' : 'bg-[#22C55E]'}`} />
                {outOfStock ? t('outOfStock') : `${t('inStock')} (${p.stock_qty})`}
              </span>
            </div>

            <h1 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F172A] leading-tight">
              {localizedName(p)}
            </h1>
            {p.short_description && (
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{p.short_description}</p>
            )}
          </div>

          {/* Price Block */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-extrabold text-[#0F172A] tracking-tight">
              {formatLkr(effectivePrice)}
            </span>
            {hasDiscount && (
              <>
                <span className="text-base text-slate-400 line-through">
                  {formatLkr(p.regular_price_lkr)}
                </span>
                <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-xs font-bold text-[#EF4444]">
                  You save {formatLkr(p.regular_price_lkr - effectivePrice)}
                </span>
              </>
            )}
          </div>

          {/* Color Selector */}
          {colors.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-500">
                Selected Color: <strong className="text-[#0F172A]">{selectedColor}</strong>
              </div>
              <div className="flex flex-wrap gap-2">
                {colors.map((c) => {
                  const active = selectedColor === c.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedColor(c.name)}
                      className={`inline-flex items-center gap-2 rounded-xl border-2 px-3.5 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-[#2563EB] bg-blue-50/60 text-[#0F172A] shadow-2xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="h-4 w-4 rounded-full border border-slate-300 flex items-center justify-center"
                        style={{ backgroundColor: c.hex }}
                      >
                        {active && <IconCheck className="h-2.5 w-2.5 text-white drop-shadow" />}
                      </span>
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Primary Purchase Actions */}
          {!outOfStock ? (
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-3 text-sm font-bold hover:bg-slate-50 rounded-l-xl"
                  >
                    −
                  </button>
                  <span className="px-3 text-sm font-bold">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(p.stock_qty, q + 1))}
                    className="px-3.5 py-3 text-sm font-bold hover:bg-slate-50 rounded-r-xl"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleAdd(false)}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] py-3.5 text-sm font-bold text-white hover:bg-slate-800 active:scale-[0.98] transition-all shadow-sm"
                >
                  <IconCart className="h-4 w-4" />
                  <span>{t('addToCart')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAdd(true)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#06B6D4] py-3.5 text-sm font-bold text-white hover:shadow-lg hover:shadow-blue-600/25 active:scale-[0.98] transition-all"
                >
                  <IconBolt className="h-4 w-4" />
                  <span>{t('buyNow')}</span>
                </button>
              </div>

              <a
                href={buildWhatsAppUrl(waMessage)}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] py-3.5 text-sm font-bold text-white hover:bg-green-600 shadow-md shadow-green-600/20 transition-all"
              >
                <IconWhatsApp className="h-5 w-5" />
                <span>{t('orderWhatsApp')}</span>
              </a>
            </div>
          ) : (
            <form onSubmit={handleStockNotify} className="rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-3">
              <div className="text-xs font-bold text-amber-900">Out of Stock — Notify Me When Restocked</div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <input
                  type="tel"
                  placeholder="Phone / WhatsApp (+94...)"
                  value={notifyContact.phone}
                  onChange={(e) => setNotifyContact((s) => ({ ...s, phone: e.target.value }))}
                  className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={notifyContact.email}
                  onChange={(e) => setNotifyContact((s) => ({ ...s, email: e.target.value }))}
                  className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <button type="submit" className="rounded-xl bg-[#0F172A] px-5 py-2 text-xs font-bold text-white">
                Notify Me
              </button>
            </form>
          )}

          {/* Secondary Utility Actions */}
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => void toggleWishlist(p.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 font-semibold transition ${
                isWished ? 'border-red-200 bg-red-50 text-[#EF4444]' : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <IconHeart className="h-4 w-4" filled={isWished} />
              <span>{isWished ? 'Saved' : 'Wishlist'}</span>
            </button>
            <button
              type="button"
              onClick={() => toggleCompare(p.slug)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 font-semibold transition ${
                isCompared ? 'border-cyan-300 bg-cyan-50 text-[#0F172A]' : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <IconCompare className="h-4 w-4" />
              <span>{isCompared ? 'Comparing' : 'Compare'}</span>
            </button>
            <button
              type="button"
              onClick={() => setEnquiryOpen((v) => !v)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-semibold hover:bg-slate-50 transition"
            >
              Ask a Question
            </button>
          </div>

          {enquiryOpen && (
            <form onSubmit={handleEnquiry} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5 animate-scale-in">
              <div className="text-xs font-bold text-[#0F172A]">Ask About This Product</div>
              <div className="grid sm:grid-cols-2 gap-2">
                <input required placeholder="Your Name" value={enquiryForm.name} onChange={(e) => setEnquiryForm((s) => ({ ...s, name: e.target.value }))} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <input required placeholder="Phone / WhatsApp" value={enquiryForm.phone} onChange={(e) => setEnquiryForm((s) => ({ ...s, phone: e.target.value }))} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
              </div>
              <textarea required rows={3} placeholder="Ask about compatibility, warranty, or bulk pricing..." value={enquiryForm.message} onChange={(e) => setEnquiryForm((s) => ({ ...s, message: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
              <button type="submit" className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white">Send Enquiry</button>
            </form>
          )}

          {/* Trust Highlights */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex items-center gap-2.5">
              <IconShield className="h-5 w-5 text-[#2563EB] shrink-0" />
              <div>
                <div className="text-slate-400">Warranty</div>
                <div className="font-bold text-[#0F172A]">{p.warranty_period || 'Local Warranty'}</div>
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex items-center gap-2.5">
              <IconTruck className="h-5 w-5 text-[#06B6D4] shrink-0" />
              <div>
                <div className="text-slate-400">Delivery</div>
                <div className="font-bold text-[#0F172A]">Islandwide 1–4 Days</div>
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex items-center gap-2.5">
              <IconCash className="h-5 w-5 text-[#22C55E] shrink-0" />
              <div>
                <div className="text-slate-400">Payment</div>
                <div className="font-bold text-[#0F172A]">COD / Bank Transfer</div>
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex items-center gap-2.5">
              <IconCheck className="h-5 w-5 text-[#2563EB] shrink-0" />
              <div>
                <div className="text-slate-400">Condition</div>
                <div className="font-bold text-[#0F172A] capitalize">{p.condition.replace('_', ' ')}</div>
              </div>
            </div>
          </div>

          {/* Compatible Models */}
          {data.compatibleModels.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Compatible Smartphones</div>
              <div className="flex flex-wrap gap-1.5">
                {data.compatibleModels.map((m) => (
                  <Link
                    key={m.id}
                    to={`/phone/${m.slug}`}
                    className="rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] transition"
                  >
                    {m.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modern Tabbed Details Section */}
      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
        <div className="flex border-b border-slate-200 bg-slate-50/70 px-4 sm:px-6 gap-2 overflow-x-auto">
          {[
            ['desc', 'Description'],
            ['specs', `Technical Specs (${Object.keys(specs).length})`],
            ['reviews', `Customer Reviews (${data.reviews.length})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id as 'desc' | 'specs' | 'reviews')}
              className={`py-4 px-3 text-xs sm:text-sm font-bold border-b-2 transition whitespace-nowrap ${
                activeTab === id
                  ? 'border-[#2563EB] text-[#2563EB]'
                  : 'border-transparent text-slate-500 hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-6 sm:p-8">
          {activeTab === 'desc' && (
            <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed max-w-3xl">
              {p.description || p.short_description}
            </p>
          )}

          {activeTab === 'specs' && (
            Object.keys(specs).length === 0 ? (
              <p className="text-sm text-slate-500">No technical specifications listed yet.</p>
            ) : (
              <dl className="divide-y divide-slate-100 text-sm max-w-2xl">
                {Object.entries(specs).map(([k, v]) => (
                  <div key={k} className="py-3 flex justify-between gap-4">
                    <dt className="text-slate-500 font-medium">{k}</dt>
                    <dd className="text-[#0F172A] font-bold text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            )
          )}

          {activeTab === 'reviews' && (
            <div className="grid lg:grid-cols-2 gap-8">
              <div className="space-y-3">
                {data.reviews.length === 0 ? (
                  <p className="text-sm text-slate-500">No verified reviews yet. Be the first to review this item!</p>
                ) : (
                  data.reviews.map((r) => (
                    <div key={r.id} className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <strong className="text-[#0F172A]">{r.author_name}</strong>
                        <span className="text-amber-500">{'★'.repeat(r.rating)}</span>
                      </div>
                      {r.title && <div className="text-sm font-bold">{r.title}</div>}
                      <p className="text-xs text-slate-600">{r.comment}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleReviewSubmit} className="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3 self-start">
                <h3 className="text-sm font-bold text-[#0F172A]">Write a Review</h3>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <input required placeholder="Your Name" value={reviewForm.author_name} onChange={(e) => setReviewForm((f) => ({ ...f, author_name: e.target.value }))} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs" />
                  <select value={reviewForm.rating} onChange={(e) => setReviewForm((f) => ({ ...f, rating: Number(e.target.value) }))} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n} Stars</option>
                    ))}
                  </select>
                </div>
                <input placeholder="Review Title (optional)" value={reviewForm.title} onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs" />
                <textarea required rows={3} placeholder="Share your experience..." value={reviewForm.comment} onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs" />
                <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-bold text-white hover:bg-blue-700">
                  Submit Review
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      {data.related.length > 0 && (
        <section className="space-y-5">
          <h2 className="text-2xl font-bold text-[#0F172A]">Related Accessories</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {data.related.map((rp) => (
              <ProductCard key={rp.id} product={rp} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
