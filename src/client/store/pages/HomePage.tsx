import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { useStore, type PublicProductCard } from '../StoreContext';
import { ProductCard } from '../components/ProductCard';
import { Reveal } from '../components/Reveal';
import {
  IconArrowRight,
  IconBolt,
  IconCash,
  IconCheck,
  IconHeadphones,
  IconShield,
  IconSmartphone,
  IconTruck,
} from '../components/Icons';

interface HomeData {
  featured: PublicProductCard[];
  bestSellers: PublicProductCard[];
  newArrivals: PublicProductCard[];
  flashDeals: PublicProductCard[];
  comboPacks: PublicProductCard[];
  reviews: Array<{
    id: number;
    author_name: string;
    rating: number;
    title: string;
    comment: string;
    product_name: string;
    product_slug: string;
  }>;
  faqs: Array<{ id: number; category: string; question: string; answer: string }>;
}

interface PhoneModelOption {
  id: number;
  name: string;
  slug: string;
  brand_slug: string;
}

export function HomePage() {
  const { settings, categories, phoneBrands, banners, t, localizedName, showToast } = useStore();
  const navigate = useNavigate();

  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [phoneModels, setPhoneModels] = useState<PhoneModelOption[]>([]);
  const [finderBrand, setFinderBrand] = useState('');
  const [finderModel, setFinderModel] = useState('');
  const [email, setEmail] = useState('');
  const [submittingNews, setSubmittingNews] = useState(false);

  useEffect(() => {
    Promise.all([
      apiFetch<HomeData>('/api/public/home'),
      apiFetch<{ items: PhoneModelOption[] }>('/api/public/phone-models'),
    ])
      .then(([homeRes, modelsRes]) => {
        setData(homeRes);
        setPhoneModels(modelsRes.items);
      })
      .finally(() => setLoading(false));
  }, []);

  const heroBanner = banners.find((b) => b.placement === 'hero');
  const filteredModels = finderBrand
    ? phoneModels.filter((m) => m.brand_slug === finderBrand)
    : phoneModels;

  const handleModelFinder = (e: FormEvent) => {
    e.preventDefault();
    if (finderModel) {
      navigate(`/phone/${finderModel}`);
    } else if (finderBrand) {
      navigate(`/brand/${finderBrand}`);
    } else {
      navigate('/phone-models');
    }
  };

  const handleNewsletter = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingNews(true);
    try {
      await apiFetch('/api/public/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setEmail('');
      showToast('Subscribed to RGadgets deals & new arrivals!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Subscription failed');
    } finally {
      setSubmittingNews(false);
    }
  };

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* ============================================================
          NEXT-GEN ANIMATED HERO SECTION
         ============================================================ */}
      <section className="relative overflow-hidden bg-[#0F172A] text-white">
        {/* Ambient Mesh Orbs + Tech Grid */}
        <div aria-hidden="true" className="absolute inset-0 bg-tech-grid opacity-80" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-[#2563EB]/30 blur-3xl animate-float"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-[#06B6D4]/25 blur-3xl animate-float-delayed"
        />

        <div className="relative max-w-7xl mx-auto px-4 pt-12 pb-20 lg:pt-16 lg:pb-24 grid lg:grid-cols-12 gap-10 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-7 space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-md border border-[#06B6D4]/30 px-4 py-1.5 text-xs font-bold text-[#06B6D4] shadow-sm">
              <span className="h-2 w-2 rounded-full bg-[#06B6D4] animate-pulse" />
              <span>{heroBanner?.badge_text || 'SRI LANKA’S PREMIUM MOBILE ACCESSORIES STORE'}</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
              <span className="bg-gradient-to-r from-white via-blue-100 to-[#06B6D4] bg-clip-text text-transparent animate-gradient-text">
                {heroBanner?.title || settings.tagline || 'Upgrade Your Mobile Experience.'}
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              {heroBanner?.subtitle ||
                'Authentic GaN fast chargers, MagSafe armor cases, 9H tempered glass, ANC wireless earbuds, and mobile gaming coolers—backed by local warranty and islandwide Cash on Delivery.'}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                to={heroBanner?.cta_url || '/shop'}
                className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#06B6D4] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 hover:shadow-cyan-500/40 hover:scale-[1.02] transition-all"
              >
                <span>{heroBanner?.cta_text || 'Shop All Accessories'}</span>
                <IconArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/special-offers"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 backdrop-blur-md px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/15 transition-all"
              >
                <IconBolt className="h-4 w-4 text-[#06B6D4]" />
                <span>Flash Deals</span>
              </Link>
            </div>

            {/* Compact Trust Pills */}
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-3 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-4 w-4 text-[#22C55E]" /> Islandwide COD
              </span>
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-4 w-4 text-[#22C55E]" /> Genuine Warranty
              </span>
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-4 w-4 text-[#22C55E]" /> 1–4 Day Delivery
              </span>
            </div>
          </div>

          {/* Right Floating Glass Bento Visual */}
          <div className="lg:col-span-5 relative">
            {heroBanner?.image_key ? (
              <div className="relative animate-float">
                <img
                  src={`/img/${heroBanner.image_key}`}
                  alt={heroBanner.image_alt || heroBanner.title}
                  width={640}
                  height={460}
                  className="w-full max-h-[380px] object-cover rounded-3xl border border-white/15 shadow-2xl"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-4 animate-float">
                  <Link
                    to="/category/chargers-adapters"
                    className="block rounded-2xl bg-white/8 backdrop-blur-xl border border-white/15 p-5 hover:border-[#06B6D4]/60 hover:bg-white/12 transition-all group"
                  >
                    <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#06B6D4] flex items-center justify-center text-white shadow-lg">
                      <IconBolt className="h-5 w-5" />
                    </div>
                    <div className="mt-4 font-bold text-base text-white">65W–100W GaN</div>
                    <p className="text-xs text-slate-300 mt-1">UK 3-Pin Fast Chargers &amp; Power Banks</p>
                  </Link>

                  <Link
                    to="/category/wireless-earbuds"
                    className="block rounded-2xl bg-white/8 backdrop-blur-xl border border-white/15 p-5 hover:border-[#06B6D4]/60 hover:bg-white/12 transition-all"
                  >
                    <div className="h-11 w-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#06B6D4]">
                      <IconHeadphones className="h-5 w-5" />
                    </div>
                    <div className="mt-4 font-bold text-base text-white">ANC Audio</div>
                    <p className="text-xs text-slate-300 mt-1">Low-Latency Earbuds &amp; Speakers</p>
                  </Link>
                </div>

                <div className="space-y-4 pt-6 animate-float-delayed">
                  <Link
                    to="/category/phone-cases-covers"
                    className="block rounded-2xl bg-white/8 backdrop-blur-xl border border-white/15 p-5 hover:border-[#06B6D4]/60 hover:bg-white/12 transition-all"
                  >
                    <div className="h-11 w-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#2563EB]">
                      <IconShield className="h-5 w-5 text-[#06B6D4]" />
                    </div>
                    <div className="mt-4 font-bold text-base text-white">MagSafe &amp; 9H</div>
                    <p className="text-xs text-slate-300 mt-1">Drop-Proof Cases &amp; Tempered Glass</p>
                  </Link>

                  <Link
                    to="/category/mobile-accessory-combo-packs"
                    className="block rounded-2xl bg-gradient-to-br from-[#2563EB]/30 to-[#06B6D4]/20 backdrop-blur-xl border border-[#06B6D4]/40 p-5 hover:scale-[1.02] transition-all"
                  >
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#06B6D4]">Save up to 20%</div>
                    <div className="mt-1.5 font-bold text-base text-white">Combo Packs</div>
                    <p className="text-xs text-blue-100 mt-1">Case + Glass + Charger Bundles</p>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============================================================
          FLOATING QUICK PHONE MODEL FINDER BAR
         ============================================================ */}
      <section className="max-w-5xl mx-auto px-4 -mt-24 sm:-mt-28 relative z-10">
        <form
          onSubmit={handleModelFinder}
          className="rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-200/90 p-4 sm:p-5 shadow-xl shadow-slate-900/8 grid sm:grid-cols-12 gap-3 items-center"
        >
          <div className="sm:col-span-3 flex items-center gap-2.5">
            <span className="h-10 w-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
              <IconSmartphone className="h-5 w-5" />
            </span>
            <div>
              <div className="text-xs font-bold text-[#0F172A]">Device Finder</div>
              <div className="text-[11px] text-slate-500">Shop exact-fit gear</div>
            </div>
          </div>

          <select
            value={finderBrand}
            onChange={(e) => {
              setFinderBrand(e.target.value);
              setFinderModel('');
            }}
            className="sm:col-span-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
          >
            <option value="">1. Select Phone Brand</option>
            {phoneBrands.map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={finderModel}
            onChange={(e) => setFinderModel(e.target.value)}
            className="sm:col-span-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
          >
            <option value="">2. Select Phone Model</option>
            {filteredModels.map((m) => (
              <option key={m.id} value={m.slug}>
                {m.name}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="sm:col-span-2 rounded-xl bg-[#0F172A] py-2.5 px-4 text-xs font-bold text-white hover:bg-[#2563EB] transition-colors"
          >
            Find Gear →
          </button>
        </form>
      </section>

      {/* ============================================================
          SHOP BY CATEGORY (BENTO CARDS)
         ============================================================ */}
      <Reveal>
        <section className="max-w-7xl mx-auto px-4 space-y-6">
          <div className="flex items-end justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">Explore</span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-0.5">{t('shopByCategory')}</h2>
            </div>
            <Link
              to="/categories"
              className="group inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:text-blue-800"
            >
              <span>{t('viewAll')}</span>
              <IconArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
            {categories
              .filter((c) => !c.parent_id)
              .slice(0, 10)
              .map((cat) => (
                <Link
                  key={cat.id}
                  to={`/category/${cat.slug}`}
                  className="group rounded-2xl bg-white border border-slate-200/90 p-5 hover:border-[#2563EB]/50 hover:shadow-lg hover:shadow-blue-950/5 hover:-translate-y-1 transition-all duration-300 flex flex-col items-center text-center gap-3"
                >
                  {cat.image_key ? (
                    <img
                      src={`/img/${cat.image_key}`}
                      alt={cat.image_alt || cat.name}
                      width={64}
                      height={64}
                      loading="lazy"
                      className="h-14 w-14 object-contain group-hover:scale-110 transition-transform duration-300"
                    />
                  ) : (
                    <span className="h-12 w-12 rounded-2xl bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-100 text-[#2563EB] flex items-center justify-center group-hover:from-[#2563EB] group-hover:to-[#06B6D4] group-hover:text-white transition-all duration-300">
                      <IconBolt className="h-5 w-5" />
                    </span>
                  )}
                  <span className="text-xs font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors line-clamp-2">
                    {localizedName(cat)}
                  </span>
                </Link>
              ))}
          </div>
        </section>
      </Reveal>

      {/* ============================================================
          SHOP BY SMARTPHONE BRAND
         ============================================================ */}
      <Reveal>
        <section className="max-w-7xl mx-auto px-4 space-y-5">
          <div className="flex items-end justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#06B6D4]">Compatibility</span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-0.5">{t('shopByBrand')}</h2>
            </div>
            <Link to="/brands" className="text-xs font-bold text-[#2563EB] hover:underline">
              All 15+ Brands →
            </Link>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {phoneBrands.map((b) => (
              <Link
                key={b.id}
                to={`/brand/${b.slug}`}
                className="rounded-full bg-white border border-slate-200 px-5 py-2.5 text-xs font-bold text-[#0F172A] shadow-2xs hover:border-[#2563EB] hover:bg-[#0F172A] hover:text-white hover:-translate-y-0.5 transition-all"
              >
                {b.name}
              </Link>
            ))}
          </div>
        </section>
      </Reveal>

      {/* ============================================================
          PRODUCT SECTIONS (FLASH DEALS, TRENDING, BEST SELLERS, NEW, COMBOS)
         ============================================================ */}
      {loading ? (
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-80 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      ) : (
        data && (
          <>
            {/* Dedicated Dark-Accent Flash Deals Band */}
            {data.flashDeals.length > 0 && (
              <Reveal>
                <section className="max-w-7xl mx-auto px-4">
                  <div className="rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#0F172A] p-6 sm:p-8 border border-slate-800 shadow-2xl space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <span className="h-10 w-10 rounded-xl bg-[#EF4444] text-white flex items-center justify-center shadow-lg shadow-red-600/30 animate-pulse">
                          <IconBolt className="h-5 w-5" />
                        </span>
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-widest text-[#06B6D4]">
                            Limited Time Drops
                          </div>
                          <h2 className="text-2xl font-bold text-white">{t('flashDeals')}</h2>
                        </div>
                      </div>
                      <Link
                        to="/special-offers"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/20 transition"
                      >
                        <span>View All Deals</span>
                        <IconArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                      {data.flashDeals.map((p) => (
                        <ProductCard key={p.id} product={p} />
                      ))}
                    </div>
                  </div>
                </section>
              </Reveal>
            )}

            {data.featured.length > 0 && (
              <ProductSection eyebrow="Curated" title={t('trending')} linkTo="/shop" items={data.featured} />
            )}
            {data.bestSellers.length > 0 && (
              <ProductSection eyebrow="Top Picks" title={t('bestSellers')} linkTo="/best-sellers" items={data.bestSellers} />
            )}
            {data.newArrivals.length > 0 && (
              <ProductSection eyebrow="Just Landed" title={t('newArrivals')} linkTo="/new-arrivals" items={data.newArrivals} />
            )}
            {data.comboPacks.length > 0 && (
              <ProductSection eyebrow="Bundle & Save" title={t('comboPacks')} linkTo="/special-offers" items={data.comboPacks} />
            )}
          </>
        )
      )}

      {/* ============================================================
          WHY CHOOSE RGADGETS (MODERN BENTO)
         ============================================================ */}
      <Reveal>
        <section className="max-w-7xl mx-auto px-4">
          <div className="relative overflow-hidden rounded-3xl bg-[#0F172A] text-white p-8 sm:p-12 border border-slate-800">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#2563EB]/25 blur-3xl"
            />
            <div className="relative text-center max-w-2xl mx-auto">
              <span className="text-xs font-bold uppercase tracking-widest text-[#06B6D4]">The RGadgets Promise</span>
              <h2 className="text-2xl sm:text-3xl font-bold mt-1">{t('whyChooseUs')}</h2>
            </div>

            <div className="relative mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: IconShield,
                  title: '100% Authentic Gear',
                  desc: 'Quality-tested chargers, cables, cases & earbuds sourced directly from verified distributors.',
                },
                {
                  icon: IconTruck,
                  title: 'Islandwide Delivery',
                  desc: 'Tracked courier delivery to all 25 Sri Lankan districts. Free on orders above Rs. 15,000.',
                },
                {
                  icon: IconCash,
                  title: 'Cash on Delivery',
                  desc: 'Pay comfortably at your doorstep, via Bank Transfer, or order directly on WhatsApp.',
                },
                {
                  icon: IconBolt,
                  title: 'Local Warranty',
                  desc: 'Clear replacement warranties backed directly by RGadgets – Powered by RSolutions.',
                },
              ].map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="rounded-2xl bg-white/5 backdrop-blur border border-white/10 p-6 hover:border-[#06B6D4]/50 hover:bg-white/10 transition-all duration-300"
                >
                  <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#06B6D4] flex items-center justify-center text-white shadow-md">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-bold text-base text-white">{title}</h3>
                  <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </Reveal>

      {/* ============================================================
          VERIFIED CUSTOMER REVIEWS
         ============================================================ */}
      {data && data.reviews.length > 0 && (
        <Reveal>
          <section className="max-w-7xl mx-auto px-4 space-y-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">{t('customerReviews')}</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {data.reviews.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3 shadow-2xs hover:shadow-md transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-amber-500 text-sm tracking-wide">{'★'.repeat(r.rating)}</span>
                    <span className="rounded-full bg-green-50 border border-green-200 text-green-700 px-2.5 py-0.5 text-[10px] font-bold">
                      ✓ Verified Buyer
                    </span>
                  </div>
                  {r.title && <div className="font-bold text-sm text-[#0F172A]">{r.title}</div>}
                  <p className="text-xs text-slate-600 leading-relaxed">{r.comment}</p>
                  <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400">
                    <strong className="text-slate-600">{r.author_name}</strong> ·{' '}
                    <Link to={`/products/${r.product_slug}`} className="text-[#2563EB] hover:underline">
                      {r.product_name}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </Reveal>
      )}

      {/* ============================================================
          FAQS ACCORDION
         ============================================================ */}
      {data && data.faqs.length > 0 && (
        <Reveal>
          <section className="max-w-4xl mx-auto px-4 space-y-5">
            <div className="flex items-end justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">Support</span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-0.5">{t('faqTitle')}</h2>
              </div>
              <Link to="/faq" className="text-xs font-bold text-[#2563EB] hover:underline">
                All FAQs →
              </Link>
            </div>
            <div className="space-y-3">
              {data.faqs.map((faq) => (
                <details
                  key={faq.id}
                  className="rounded-2xl bg-white border border-slate-200 p-5 group hover:border-[#2563EB]/40 transition"
                >
                  <summary className="cursor-pointer font-bold text-sm text-[#0F172A] list-none flex items-center justify-between gap-4">
                    <span>{faq.question}</span>
                    <span className="h-7 w-7 rounded-full bg-slate-100 text-[#2563EB] flex items-center justify-center text-base font-bold group-open:rotate-45 group-open:bg-[#2563EB] group-open:text-white transition-all shrink-0">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm text-slate-600 leading-relaxed">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </Reveal>
      )}

      {/* ============================================================
          NEWSLETTER GLASS CTA
         ============================================================ */}
      <Reveal>
        <section className="max-w-5xl mx-auto px-4">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0F172A] via-[#2563EB] to-[#06B6D4] p-8 sm:p-12 text-white text-center shadow-2xl space-y-4">
            <div className="relative space-y-3 max-w-xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-bold">{t('newsletterTitle')}</h2>
              <p className="text-xs sm:text-sm text-blue-100">
                Get early access to flash deals, new iPhone &amp; Samsung drops, and subscriber-only Sri Lanka promo codes.
              </p>
              <form onSubmit={handleNewsletter} className="pt-2 flex flex-col sm:flex-row gap-2.5">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="flex-1 rounded-xl bg-white/95 px-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-white/30"
                />
                <button
                  type="submit"
                  disabled={submittingNews}
                  className="rounded-xl bg-[#0F172A] px-7 py-3 text-sm font-bold text-white hover:bg-slate-900 shadow-lg disabled:opacity-50 transition"
                >
                  {submittingNews ? '...' : t('subscribe')}
                </button>
              </form>
            </div>
          </div>
        </section>
      </Reveal>
    </div>
  );
}

function ProductSection({
  eyebrow,
  title,
  linkTo,
  items,
}: {
  eyebrow: string;
  title: string;
  linkTo: string;
  items: PublicProductCard[];
}) {
  return (
    <Reveal>
      <section className="max-w-7xl mx-auto px-4 space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">{eyebrow}</span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-0.5">{title}</h2>
          </div>
          <Link
            to={linkTo}
            className="group inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:text-blue-800"
          >
            <span>View All</span>
            <IconArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </Reveal>
  );
}
