import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { formatLkr } from '../../../shared/constants';
import { useStore, type PublicProductCard } from '../StoreContext';
import { ProductCard } from '../components/ProductCard';
import { TurnstileWidget } from '../components/TurnstileWidget';

// ============================================================
// SHOPPING CART PAGE
// ============================================================

export function CartPage() {
  const { cart, cartSubtotal, settings, updateCartQty, removeFromCart, buildWhatsAppUrl } = useStore();
  const freeThreshold = Number(settings.free_delivery_threshold_lkr || 15000);
  const remaining = Math.max(0, freeThreshold - cartSubtotal);

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="text-5xl">🛒</div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Your Shopping Cart is Empty</h1>
        <p className="text-sm text-slate-500">Explore our phone cases, fast chargers, power banks, and earbuds.</p>
        <Link to="/shop" className="inline-block rounded-xl bg-[#2563EB] px-6 py-3 text-sm font-bold text-white">
          Start Shopping
        </Link>
      </div>
    );
  }

  const waCartMsg = `Hi RGadgets! I'd like to order:\n${cart
    .map((i) => `• ${i.name}${i.color ? ` (${i.color})` : ''} × ${i.quantity} = ${formatLkr(i.price_lkr * i.quantity)}`)
    .join('\n')}\nSubtotal: ${formatLkr(cartSubtotal)}`;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Shopping Cart ({cart.length})</h1>

      {remaining > 0 ? (
        <div className="rounded-2xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs font-medium text-blue-900">
          Add <strong>{formatLkr(remaining)}</strong> more to unlock <strong>FREE Islandwide Delivery</strong>!
        </div>
      ) : (
        <div className="rounded-2xl bg-green-50 border border-green-200 px-4 py-3 text-xs font-semibold text-green-800">
          🎉 Your order qualifies for FREE Islandwide Delivery!
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {cart.map((item) => (
            <div key={`${item.product_id}-${item.color}`} className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-4">
              <div className="h-20 w-20 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-2xl">
                {item.image_key ? (
                  <img src={`/img/${item.image_key}`} alt={item.name} width={80} height={80} className="h-full w-full object-contain p-1" />
                ) : (
                  '📱'
                )}
              </div>
              <div className="flex-1 min-w-0">
                <Link to={`/products/${item.slug}`} className="font-bold text-sm text-[#0F172A] hover:text-[#2563EB] line-clamp-2">
                  {item.name}
                </Link>
                <div className="text-xs text-slate-400 mt-0.5">
                  SKU: {item.sku} {item.color ? `· ${item.color}` : ''}
                </div>
                <div className="mt-2 font-bold text-sm text-[#0F172A]">{formatLkr(item.price_lkr)}</div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="inline-flex items-center rounded-lg border border-slate-300">
                  <button type="button" onClick={() => updateCartQty(item.product_id, item.color, item.quantity - 1)} className="px-2.5 py-1 text-xs font-bold">−</button>
                  <span className="px-2.5 text-xs font-semibold">{item.quantity}</span>
                  <button type="button" onClick={() => updateCartQty(item.product_id, item.color, item.quantity + 1)} className="px-2.5 py-1 text-xs font-bold">+</button>
                </div>
                <button type="button" onClick={() => removeFromCart(item.product_id, item.color)} className="text-xs text-[#EF4444] hover:underline">
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4 h-fit">
          <h2 className="text-base font-bold text-[#0F172A]">Order Summary</h2>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Subtotal</span>
            <span className="font-bold text-[#0F172A]">{formatLkr(cartSubtotal)}</span>
          </div>
          <div className="text-xs text-slate-400">Delivery fee &amp; coupons calculated at checkout.</div>
          <Link to="/checkout" className="block w-full rounded-xl bg-[#2563EB] py-3 text-center text-sm font-bold text-white hover:bg-blue-700">
            Proceed to Checkout →
          </Link>
          <a
            href={buildWhatsAppUrl(waCartMsg)}
            target="_blank"
            rel="noreferrer"
            className="block w-full rounded-xl bg-[#22C55E] py-3 text-center text-sm font-bold text-white hover:bg-green-600"
          >
            💬 Order Cart via WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// CHECKOUT PAGE
// ============================================================

interface DeliveryZone {
  id: number;
  district: string;
  delivery_fee_lkr: number;
  estimated_days: string;
}

export function CheckoutPage() {
  const { cart, cartSubtotal, settings, customer, clearCart, showToast } = useStore();
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [form, setForm] = useState({
    customer_name: customer?.name || '',
    customer_phone: customer?.phone || '',
    customer_email: customer?.email || '',
    shipping_address: customer?.default_address || '',
    district: customer?.default_district || 'Colombo',
    city: '',
    postal_code: '',
    notes: '',
    payment_method: 'cod' as 'cod' | 'bank_transfer',
    payment_reference: '',
  });
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [placedOrder, setPlacedOrder] = useState<{
    order_number: string;
    total_lkr: number;
    payment_method: string;
    estimated_delivery_date: string;
  } | null>(null);

  useEffect(() => {
    apiFetch<{ items: DeliveryZone[] }>('/api/public/delivery-zones').then((r) => setZones(r.items));
  }, []);

  const selectedZone = zones.find((z) => z.district === form.district);
  const freeThreshold = Number(settings.free_delivery_threshold_lkr || 15000);
  const deliveryFee = cartSubtotal >= freeThreshold ? 0 : (selectedZone?.delivery_fee_lkr ?? 400);
  const totalLkr = Math.max(0, cartSubtotal - couponDiscount + deliveryFee);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    try {
      const res = await apiFetch<{ code: string; discount_lkr: number }>('/api/public/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: couponCode, subtotal_lkr: cartSubtotal }),
      });
      setCouponDiscount(res.discount_lkr);
      setAppliedCoupon(res.code);
      showToast(`Coupon ${res.code} applied (−${formatLkr(res.discount_lkr)})`);
    } catch (err) {
      setCouponDiscount(0);
      setAppliedCoupon('');
      showToast(err instanceof Error ? err.message : 'Invalid coupon');
    }
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        order: {
          order_number: string;
          total_lkr: number;
          payment_method: string;
          estimated_delivery_date: string;
        };
      }>('/api/public/orders', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          coupon_code: appliedCoupon,
          turnstile_token: turnstileToken || undefined,
          items: cart.map((i) => ({
            product_id: i.product_id,
            quantity: i.quantity,
            color: i.color,
          })),
        }),
      });
      setPlacedOrder(res.order);
      clearCart();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not place order');
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="rounded-3xl bg-white border border-slate-200 p-8 text-center space-y-4 shadow-sm">
          <div className="mx-auto h-14 w-14 rounded-full bg-green-100 text-[#22C55E] flex items-center justify-center text-2xl font-bold">
            ✓
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Order Confirmed!</h1>
          <p className="text-sm text-slate-600">
            Thank you for shopping with RGadgets. Your Order Number is:
          </p>
          <div className="rounded-2xl bg-slate-100 py-3 px-4 font-mono text-xl font-bold text-[#2563EB]">
            {placedOrder.order_number}
          </div>
          <div className="text-sm text-slate-600 space-y-1">
            <div>Total Payable: <strong>{formatLkr(placedOrder.total_lkr)}</strong></div>
            <div>Estimated Delivery: <strong>{placedOrder.estimated_delivery_date}</strong></div>
          </div>
          {placedOrder.payment_method === 'bank_transfer' && settings.bank_details && (
            <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4 text-left text-xs whitespace-pre-line text-blue-950">
              <strong>Bank Transfer Details:</strong>
              {'\n'}
              {settings.bank_details}
            </div>
          )}
          <div className="flex justify-center gap-3 pt-3">
            <Link to="/track-order" className="rounded-xl bg-[#0F172A] px-5 py-2.5 text-xs font-bold text-white">
              Track Order
            </Link>
            <Link to="/shop" className="rounded-xl border border-slate-300 px-5 py-2.5 text-xs font-bold text-slate-700">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Your cart is empty</h1>
        <Link to="/shop" className="inline-block rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white">
          Shop Accessories
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handlePlaceOrder} className="max-w-6xl mx-auto px-4 py-8 grid lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2 space-y-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Checkout</h1>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#0F172A]">1. Delivery Details</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name *</label>
              <input required value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone / WhatsApp Number *</label>
              <input required type="tel" placeholder="+94 7X XXX XXXX" value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email (optional)</label>
              <input type="email" value={form.customer_email} onChange={(e) => setForm({ ...form, customer_email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">District (Sri Lanka) *</label>
              <select value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {zones.map((z) => (
                  <option key={z.id} value={z.district}>
                    {z.district} ({formatLkr(z.delivery_fee_lkr)} · {z.estimated_days})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Street Address *</label>
              <input required value={form.shipping_address} onChange={(e) => setForm({ ...form, shipping_address: e.target.value })} placeholder="House No, Street, Area" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">City / Town</label>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Delivery Notes</label>
              <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Landmark or preferred time" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#0F172A]">2. Payment Method</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className={`rounded-xl border p-4 cursor-pointer ${form.payment_method === 'cod' ? 'border-[#2563EB] bg-blue-50/50' : 'border-slate-200'}`}>
              <input type="radio" name="pay" checked={form.payment_method === 'cod'} onChange={() => setForm({ ...form, payment_method: 'cod' })} className="mr-2" />
              <strong className="text-sm">Cash on Delivery (COD)</strong>
              <p className="text-xs text-slate-500 mt-1">Pay cash directly to the courier when your order arrives.</p>
            </label>
            <label className={`rounded-xl border p-4 cursor-pointer ${form.payment_method === 'bank_transfer' ? 'border-[#2563EB] bg-blue-50/50' : 'border-slate-200'}`}>
              <input type="radio" name="pay" checked={form.payment_method === 'bank_transfer'} onChange={() => setForm({ ...form, payment_method: 'bank_transfer' })} className="mr-2" />
              <strong className="text-sm">Bank Transfer</strong>
              <p className="text-xs text-slate-500 mt-1">Transfer to RSolutions bank account and share slip via WhatsApp.</p>
            </label>
          </div>
          {form.payment_method === 'bank_transfer' && settings.bank_details && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs whitespace-pre-line text-slate-700">
              {settings.bank_details}
            </div>
          )}
        </div>
      </div>

      {/* Summary */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4 h-fit">
        <h2 className="text-base font-bold text-[#0F172A]">Order Summary</h2>
        <div className="divide-y divide-slate-100 text-xs">
          {cart.map((i) => (
            <div key={`${i.product_id}-${i.color}`} className="py-2 flex justify-between gap-2">
              <span className="truncate">{i.name} × {i.quantity}</span>
              <span className="font-semibold shrink-0">{formatLkr(i.price_lkr * i.quantity)}</span>
            </div>
          ))}
        </div>

        {/* Coupon */}
        <div className="flex gap-2">
          <input
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="Promo code (e.g. WELCOME10)"
            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
          />
          <button type="button" onClick={handleApplyCoupon} className="rounded-xl bg-[#0F172A] px-3.5 text-xs font-bold text-white">
            Apply
          </button>
        </div>

        <div className="space-y-1.5 text-sm border-t border-slate-100 pt-3">
          <div className="flex justify-between"><span>Subtotal</span><span>{formatLkr(cartSubtotal)}</span></div>
          {couponDiscount > 0 && (
            <div className="flex justify-between text-[#22C55E]"><span>Discount ({appliedCoupon})</span><span>−{formatLkr(couponDiscount)}</span></div>
          )}
          <div className="flex justify-between">
            <span>Delivery ({form.district})</span>
            <span>{deliveryFee === 0 ? <strong className="text-[#22C55E]">FREE</strong> : formatLkr(deliveryFee)}</span>
          </div>
          <div className="flex justify-between text-base font-bold text-[#0F172A] pt-2 border-t border-slate-200">
            <span>Total</span><span>{formatLkr(totalLkr)}</span>
          </div>
        </div>

        <TurnstileWidget onToken={setTurnstileToken} />

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#2563EB] py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {submitting ? 'Placing Order...' : `Confirm Order · ${formatLkr(totalLkr)}`}
        </button>
      </div>
    </form>
  );
}

// ============================================================
// WISHLIST & COMPARE PAGES
// ============================================================

export function WishlistPage() {
  const { wishlistIds } = useStore();
  const [products, setProducts] = useState<PublicProductCard[]>([]);

  useEffect(() => {
    if (wishlistIds.length === 0) {
      setProducts([]);
      return;
    }
    apiFetch<{ items: PublicProductCard[] }>('/api/public/products?limit=100').then((r) => {
      setProducts(r.items.filter((p) => wishlistIds.includes(p.id)));
    });
  }, [wishlistIds]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">My Wishlist ({products.length})</h1>
      {products.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center space-y-3">
          <p className="text-sm text-slate-500">You haven&apos;t saved any accessories yet.</p>
          <Link to="/shop" className="inline-block rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-bold text-white">Browse Store</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {products.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  );
}

export function ComparePage() {
  const { compareSlugs, toggleCompare, clearCompare } = useStore();
  const [items, setItems] = useState<Array<{ product: PublicProductCard & { specs_json: string } }>>([]);

  useEffect(() => {
    if (compareSlugs.length === 0) {
      setItems([]);
      return;
    }
    Promise.all(
      compareSlugs.map((slug) =>
        apiFetch<{ product: PublicProductCard & { specs_json: string } }>(`/api/public/products/${slug}`).catch(() => null)
      )
    ).then((res) => setItems(res.filter((x): x is { product: PublicProductCard & { specs_json: string } } => Boolean(x))));
  }, [compareSlugs]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#0F172A]">Compare Products ({items.length})</h1>
        {items.length > 0 && (
          <button type="button" onClick={clearCompare} className="text-xs font-semibold text-[#EF4444] hover:underline">
            Clear All
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl bg-white border p-10 text-center text-sm text-slate-500">
          Click the ⇄ icon on up to 4 products to compare specs and prices side by side.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white border border-slate-200">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              <tr>
                <th className="p-4 text-left bg-slate-50 w-40">Product</th>
                {items.map(({ product: p }) => (
                  <td key={p.id} className="p-4 align-top">
                    <Link to={`/products/${p.slug}`} className="font-bold text-[#0F172A] hover:text-[#2563EB]">{p.name}</Link>
                    <div className="mt-2">
                      <button type="button" onClick={() => toggleCompare(p.slug)} className="text-xs text-[#EF4444]">Remove</button>
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <th className="p-4 text-left bg-slate-50">Price</th>
                {items.map(({ product: p }) => (
                  <td key={p.id} className="p-4 font-bold text-[#2563EB]">{formatLkr(p.discount_price_lkr ?? p.regular_price_lkr)}</td>
                ))}
              </tr>
              <tr>
                <th className="p-4 text-left bg-slate-50">Brand</th>
                {items.map(({ product: p }) => <td key={p.id} className="p-4">{p.brand_name || '—'}</td>)}
              </tr>
              <tr>
                <th className="p-4 text-left bg-slate-50">Warranty</th>
                {items.map(({ product: p }) => <td key={p.id} className="p-4">{p.warranty_period || '—'}</td>)}
              </tr>
              <tr>
                <th className="p-4 text-left bg-slate-50">Availability</th>
                {items.map(({ product: p }) => <td key={p.id} className="p-4 capitalize">{p.availability_status.replace('_', ' ')}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
