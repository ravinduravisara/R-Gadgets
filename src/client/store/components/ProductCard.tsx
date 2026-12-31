import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatLkr } from '../../../shared/constants';
import { useStore, type PublicProductCard } from '../StoreContext';
import { IconBolt, IconCart, IconCheck, IconCompare, IconHeart, IconSmartphone } from './Icons';

export function ProductCard({ product }: { product: PublicProductCard }) {
  const { localizedName, t, addToCart, wishlistIds, toggleWishlist, compareSlugs, toggleCompare } = useStore();
  const [justAdded, setJustAdded] = useState(false);

  const isWished = wishlistIds.includes(product.id);
  const isCompared = compareSlugs.includes(product.slug);
  const effectivePrice = product.discount_price_lkr ?? product.regular_price_lkr;
  const hasDiscount =
    product.discount_price_lkr !== null && product.discount_price_lkr < product.regular_price_lkr;
  const discountPct = hasDiscount
    ? Math.round(((product.regular_price_lkr - effectivePrice) / product.regular_price_lkr) * 100)
    : 0;
  const outOfStock = product.availability_status === 'out_of_stock' || product.stock_qty <= 0;
  const lowStock = !outOfStock && product.stock_qty <= product.low_stock_threshold;

  let colors: Array<{ name: string; hex: string }> = [];
  try {
    colors = JSON.parse(product.colors_json || '[]') as Array<{ name: string; hex: string }>;
  } catch {
    colors = [];
  }

  const handleQuickAdd = () => {
    addToCart({
      product_id: product.id,
      slug: product.slug,
      name: product.name,
      sku: product.sku,
      price_lkr: effectivePrice,
      image_key: product.primary_thumb_key || product.primary_image_key,
      color: colors[0]?.name || '',
      max_stock: product.stock_qty,
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="group relative rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-2xs hover:shadow-xl hover:shadow-blue-950/8 hover:border-[#2563EB]/35 hover:-translate-y-1 transition-all duration-300 flex flex-col">
      {/* Media Container */}
      <div className="relative aspect-square bg-gradient-to-br from-slate-50 via-slate-100/70 to-blue-50/40 overflow-hidden">
        <Link to={`/products/${product.slug}`} className="block h-full w-full">
          {product.primary_thumb_key || product.primary_image_key ? (
            <img
              src={`/img/${product.primary_thumb_key || product.primary_image_key}`}
              alt={product.primary_image_alt || product.name}
              width={400}
              height={400}
              loading="lazy"
              className="h-full w-full object-contain p-4 group-hover:scale-108 transition-transform duration-500 ease-out"
            />
          ) : (
            <div className="h-full w-full relative flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0F172A] text-white overflow-hidden">
              <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#2563EB]/25 blur-2xl group-hover:scale-125 transition-transform duration-500" />
              <div className="absolute -left-8 -bottom-8 h-24 w-24 rounded-full bg-[#06B6D4]/20 blur-2xl" />
              <div className="relative h-14 w-14 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm flex items-center justify-center text-[#06B6D4] group-hover:scale-110 transition-transform duration-300">
                <IconSmartphone className="h-7 w-7" />
              </div>
              <span className="relative mt-3 text-[11px] font-bold uppercase tracking-widest text-[#06B6D4]">
                {product.brand_name || 'RGadgets'}
              </span>
              <span className="relative text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                {product.category_name}
              </span>
            </div>
          )}
        </Link>

        {/* Top-left Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {hasDiscount && (
            <span className="rounded-full bg-[#EF4444] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
              -{discountPct}%
            </span>
          )}
          {product.is_flash_deal === 1 && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#0F172A]/90 backdrop-blur px-2.5 py-0.5 text-[10px] font-bold text-[#06B6D4] border border-[#06B6D4]/30">
              <IconBolt className="h-2.5 w-2.5" />
              FLASH
            </span>
          )}
          {product.is_combo_pack === 1 && (
            <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[10px] font-bold text-white">
              COMBO
            </span>
          )}
        </div>

        {/* Top-right Action Pills */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => void toggleWishlist(product.id)}
            aria-label="Toggle wishlist"
            className={`h-8 w-8 rounded-full flex items-center justify-center shadow-sm backdrop-blur-md transition-all active:scale-90 ${
              isWished
                ? 'bg-[#EF4444] text-white'
                : 'bg-white/90 text-slate-600 hover:bg-white hover:text-[#EF4444]'
            }`}
          >
            <IconHeart className="h-4 w-4" filled={isWished} />
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(product.slug)}
            aria-label="Compare product"
            title="Compare"
            className={`h-8 w-8 rounded-full flex items-center justify-center shadow-sm backdrop-blur-md transition-all active:scale-90 ${
              isCompared
                ? 'bg-[#06B6D4] text-[#0F172A]'
                : 'bg-white/90 text-slate-600 hover:bg-white hover:text-[#2563EB]'
            }`}
          >
            <IconCompare className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Details */}
      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[#2563EB] truncate">
            {product.brand_name || product.category_name || 'RGadgets'}
          </span>
          <span className="inline-flex items-center gap-1 shrink-0 text-[10px] font-medium text-slate-500">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                outOfStock ? 'bg-[#EF4444]' : lowStock ? 'bg-amber-500 animate-pulse' : 'bg-[#22C55E]'
              }`}
            />
            {outOfStock ? 'Sold out' : lowStock ? `${product.stock_qty} left` : 'In stock'}
          </span>
        </div>

        <Link
          to={`/products/${product.slug}`}
          className="mt-1 text-sm font-bold text-[#0F172A] line-clamp-2 hover:text-[#2563EB] transition-colors min-h-[2.5rem] leading-snug"
        >
          {localizedName(product)}
        </Link>

        {/* Color Swatch Preview */}
        {colors.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5">
            {colors.slice(0, 4).map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="h-3.5 w-3.5 rounded-full border border-slate-300 shadow-2xs"
                style={{ backgroundColor: c.hex }}
              />
            ))}
            {colors.length > 4 && (
              <span className="text-[10px] text-slate-400">+{colors.length - 4}</span>
            )}
          </div>
        )}

        {product.rating_count > 0 && (
          <div className="mt-1.5 text-xs text-amber-500">
            {'★'.repeat(Math.round(product.rating_avg))}
            <span className="text-slate-400 ml-1">({product.rating_count})</span>
          </div>
        )}

        <div className="mt-auto pt-3.5">
          <div className="flex items-baseline gap-2">
            <span className="text-base sm:text-lg font-extrabold text-[#0F172A] tracking-tight">
              {formatLkr(effectivePrice)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-slate-400 line-through">
                {formatLkr(product.regular_price_lkr)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={handleQuickAdd}
            className={`mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all active:scale-[0.98] ${
              outOfStock
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : justAdded
                ? 'bg-[#22C55E] text-white shadow-md shadow-green-500/25'
                : 'bg-[#0F172A] text-white hover:bg-[#2563EB] hover:shadow-md hover:shadow-blue-600/25'
            }`}
          >
            {outOfStock ? (
              t('outOfStock')
            ) : justAdded ? (
              <>
                <IconCheck className="h-4 w-4" />
                <span>Added!</span>
              </>
            ) : (
              <>
                <IconCart className="h-3.5 w-3.5" />
                <span>{t('addToCart')}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
