import { useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { formatLkr } from '../../shared/constants';
import { useStore } from './StoreContext';
import { BrandLogo } from '../components/BrandLogo';
import {
  IconArrowRight,
  IconBag,
  IconBolt,
  IconCart,
  IconClose,
  IconCompare,
  IconHeart,
  IconHome,
  IconMenu,
  IconSearch,
  IconSmartphone,
  IconTruck,
  IconUser,
  IconWhatsApp,
} from './components/Icons';

export function StoreLayout() {
  const {
    settings,
    categories,
    lang,
    setLang,
    t,
    cart,
    cartCount,
    cartSubtotal,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQty,
    removeFromCart,
    wishlistIds,
    compareSlugs,
    customer,
    buildWhatsAppUrl,
  } = useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const freeThreshold = Number(settings.free_delivery_threshold_lkr || 15000);
  const freeDeliveryPct = Math.min(100, Math.round((cartSubtotal / Math.max(1, freeThreshold)) * 100));

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#1E293B] pb-16 lg:pb-0">
      {/* Top Announcement Bar */}
      <div className="bg-gradient-to-r from-[#0F172A] via-[#172554] to-[#0F172A] text-white text-xs py-2 px-4 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="mx-auto sm:mx-0 flex items-center gap-2 font-medium text-slate-200">
            <span className="inline-flex h-2 w-2 rounded-full bg-[#06B6D4] animate-pulse" />
            <span className="truncate max-w-[88vw] sm:max-w-none">
              {settings.announcement_bar || 'Islandwide Delivery Across Sri Lanka | Cash on Delivery Available'}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-[11px]">
            <Link to="/track-order" className="inline-flex items-center gap-1 text-[#06B6D4] hover:text-cyan-300 font-semibold transition">
              <IconTruck className="h-3.5 w-3.5" />
              {t('trackOrder')}
            </Link>
            <span className="text-slate-600">|</span>
            <div className="inline-flex items-center gap-0.5 rounded-full bg-white/10 p-0.5" role="group" aria-label="Language selector">
              {(['en', 'si', 'ta'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-0.5 rounded-full font-semibold transition ${
                    lang === code ? 'bg-[#2563EB] text-white shadow-xs' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {code === 'en' ? 'EN' : code === 'si' ? 'සිං' : 'தமி'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Frosted-Glass Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-slate-200/80 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3 sm:gap-5">
          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="lg:hidden rounded-xl border border-slate-200 p-2 text-[#0F172A] hover:bg-slate-100 transition"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <IconClose className="h-5 w-5" /> : <IconMenu className="h-5 w-5" />}
          </button>

          {/* Official Vector Brand Logo */}
          <Link to="/" className="group flex items-center shrink-0 hover:opacity-90 transition-opacity">
            <BrandLogo variant="light" size="md" />
          </Link>

          {/* Modern Search Bar */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-xl mx-auto">
            <div className="relative w-full group">
              <IconSearch className="h-4 w-4 text-slate-400 group-focus-within:text-[#2563EB] absolute left-4 top-1/2 -translate-y-1/2 transition-colors" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full rounded-full border border-slate-200 bg-slate-100/80 pl-10 pr-24 py-2.5 text-sm transition-all focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/10"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[#0F172A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors"
              >
                Search
              </button>
            </div>
          </form>

          {/* Header Action Pills */}
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
            {compareSlugs.length > 0 && (
              <Link
                to="/compare"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50/80 px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-cyan-100 transition"
              >
                <IconCompare className="h-4 w-4 text-[#06B6D4]" />
                <span>({compareSlugs.length})</span>
              </Link>
            )}

            <Link
              to="/wishlist"
              className="relative hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition"
              aria-label="Wishlist"
            >
              <IconHeart className="h-4 w-4 text-slate-600" filled={wishlistIds.length > 0} />
              <span className="hidden xl:inline">{t('wishlist')}</span>
              {wishlistIds.length > 0 && (
                <span className="rounded-full bg-[#EF4444] text-white text-[10px] min-w-[18px] h-[18px] flex items-center justify-center font-bold">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              to={customer ? '/account' : '/login'}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition"
            >
              <IconUser className="h-4 w-4 text-slate-600" />
              <span>{customer ? customer.name.split(' ')[0] : t('account')}</span>
            </Link>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="relative inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] shadow-sm transition-all active:scale-95"
            >
              <IconCart className="h-4 w-4" />
              <span className="hidden sm:inline">{t('cart')}</span>
              <span className="rounded-full bg-[#06B6D4] text-[#0F172A] text-[10px] min-w-[18px] h-[18px] px-1 flex items-center justify-center font-extrabold">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Secondary Navigation */}
        <nav className="hidden lg:block border-t border-slate-100/90 bg-white/70">
          <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-11">
            <div className="flex items-center gap-6 text-xs font-semibold text-slate-600">
              {[
                ['/shop', t('shop')],
                ['/categories', t('categories')],
                ['/brands', t('brands')],
                ['/phone-models', t('models')],
                ['/new-arrivals', t('newArrivals')],
                ['/best-sellers', t('bestSellers')],
              ].map(([to, label]) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `relative py-3 transition-colors ${
                      isActive ? 'text-[#2563EB]' : 'hover:text-[#0F172A]'
                    }`
                  }
                >
                  {label}
                </NavLink>
              ))}
              <NavLink
                to="/special-offers"
                className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-[#EF4444] font-bold hover:bg-red-100 transition"
              >
                <IconBolt className="h-3.5 w-3.5" />
                {t('offers')}
              </NavLink>
            </div>

            <div className="flex items-center gap-5 text-xs font-medium text-slate-500">
              <NavLink to="/blog" className="hover:text-[#2563EB] transition">Blog</NavLink>
              <NavLink to="/faq" className="hover:text-[#2563EB] transition">FAQ</NavLink>
              <NavLink to="/contact" className="hover:text-[#2563EB] transition">Contact</NavLink>
            </div>
          </div>
        </nav>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 shadow-xl animate-fade-up">
            <form
              onSubmit={(e) => {
                handleSearch(e);
                setMobileMenuOpen(false);
              }}
              className="flex gap-2"
            >
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products or phone model..."
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
              <button type="submit" className="rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white">
                Go
              </button>
            </form>
            <div className="grid grid-cols-2 gap-2 text-sm font-medium">
              {[
                ['/shop', t('shop')],
                ['/categories', t('categories')],
                ['/brands', t('brands')],
                ['/phone-models', t('models')],
                ['/new-arrivals', t('newArrivals')],
                ['/best-sellers', t('bestSellers')],
                ['/special-offers', t('offers')],
                ['/track-order', t('trackOrder')],
                ['/blog', 'Blog'],
                ['/faq', 'FAQ'],
                ['/about-us', 'About Us'],
                ['/contact', 'Contact Us'],
              ].map(([to, label]) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[#0F172A] hover:bg-blue-50 hover:text-[#2563EB] transition"
                >
                  {label}
                </Link>
              ))}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5">
                {(['en', 'si', 'ta'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      lang === code ? 'bg-[#2563EB] text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {code === 'en' ? 'English' : code === 'si' ? 'සිංහල' : 'தமிழ்'}
                  </button>
                ))}
              </div>
              <Link
                to={customer ? '/account' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs font-bold text-[#2563EB]"
              >
                {customer ? customer.name : 'Sign In →'}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Modern Dark Footer with Radial Glow */}
      <footer className="relative overflow-hidden bg-[#0F172A] text-slate-300 mt-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-48 w-[42rem] rounded-full bg-[#2563EB]/20 blur-3xl"
        />
        <div className="relative max-w-7xl mx-auto px-4 py-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-10 text-sm">
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center">
              <BrandLogo variant="dark" size="md" />
            </Link>
            <p className="text-xs text-slate-400 leading-relaxed">
              {settings.business_name || 'RGadgets – Powered by RSolutions'}.{' '}
              {settings.tagline || 'Upgrade Your Mobile Experience.'}
            </p>
            <div className="text-xs space-y-1.5 text-slate-400">
              <div>Tel: {settings.telephone || '+94 7X XXX XXXX'}</div>
              <div>Email: {settings.email || 'info@example.com'}</div>
              <div>Hours: {settings.business_hours || 'Monday–Saturday, 9 AM–7 PM'}</div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1 text-xs">
              {settings.facebook_url && (
                <a href={settings.facebook_url} target="_blank" rel="noreferrer" className="rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 text-slate-200 hover:border-[#06B6D4] hover:text-[#06B6D4] transition">
                  Facebook
                </a>
              )}
              {settings.instagram_url && (
                <a href={settings.instagram_url} target="_blank" rel="noreferrer" className="rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 text-slate-200 hover:border-[#06B6D4] hover:text-[#06B6D4] transition">
                  Instagram
                </a>
              )}
              {settings.tiktok_url && (
                <a href={settings.tiktok_url} target="_blank" rel="noreferrer" className="rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 text-slate-200 hover:border-[#06B6D4] hover:text-[#06B6D4] transition">
                  TikTok
                </a>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Top Categories</h3>
            <ul className="space-y-2.5 text-xs text-slate-400">
              {categories
                .filter((c) => !c.parent_id)
                .slice(0, 7)
                .map((c) => (
                  <li key={c.id}>
                    <Link to={`/category/${c.slug}`} className="hover:text-[#06B6D4] transition">
                      {c.name}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Customer Care</h3>
            <ul className="space-y-2.5 text-xs text-slate-400">
              <li><Link to="/track-order" className="hover:text-[#06B6D4] transition">Track Your Order</Link></li>
              <li><Link to="/delivery-information" className="hover:text-[#06B6D4] transition">Delivery Information</Link></li>
              <li><Link to="/return-refund-policy" className="hover:text-[#06B6D4] transition">Return &amp; Refund Policy</Link></li>
              <li><Link to="/warranty-policy" className="hover:text-[#06B6D4] transition">Warranty Policy</Link></li>
              <li><Link to="/faq" className="hover:text-[#06B6D4] transition">Frequently Asked Questions</Link></li>
              <li><Link to="/contact" className="hover:text-[#06B6D4] transition">Contact Us</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Company &amp; Payments</h3>
            <ul className="space-y-2.5 text-xs text-slate-400">
              <li><Link to="/about-us" className="hover:text-[#06B6D4] transition">About Us</Link></li>
              <li><Link to="/blog" className="hover:text-[#06B6D4] transition">Tech Blog &amp; Guides</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-[#06B6D4] transition">Privacy Policy</Link></li>
              <li><Link to="/terms-conditions" className="hover:text-[#06B6D4] transition">Terms &amp; Conditions</Link></li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-1.5 text-[10px] font-semibold">
              <span className="rounded-md bg-white/10 px-2.5 py-1 text-slate-200">Cash on Delivery</span>
              <span className="rounded-md bg-white/10 px-2.5 py-1 text-slate-200">Bank Transfer</span>
              <span className="rounded-md bg-white/10 px-2.5 py-1 text-slate-200">WhatsApp Order</span>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 px-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} {settings.business_name || 'RGadgets – Powered by RSolutions'}. All rights reserved. Islandwide Delivery Across Sri Lanka.
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-lg border-t border-slate-200 grid grid-cols-5 h-16 text-[10px] font-semibold text-slate-500 shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 ${isActive ? 'text-[#2563EB]' : ''}`
          }
        >
          <IconHome className="h-5 w-5" />
          <span>Home</span>
        </NavLink>
        <NavLink
          to="/shop"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 ${isActive ? 'text-[#2563EB]' : ''}`
          }
        >
          <IconBag className="h-5 w-5" />
          <span>Shop</span>
        </NavLink>
        <NavLink
          to="/phone-models"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 ${isActive ? 'text-[#2563EB]' : ''}`
          }
        >
          <IconSmartphone className="h-5 w-5" />
          <span>Models</span>
        </NavLink>
        <NavLink
          to="/wishlist"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 ${isActive ? 'text-[#2563EB]' : ''}`
          }
        >
          <IconHeart className="h-5 w-5" filled={wishlistIds.length > 0} />
          <span>Saved</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setCartDrawerOpen(true)}
          className="relative flex flex-col items-center justify-center gap-0.5 text-[#0F172A]"
        >
          <div className="relative">
            <IconCart className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute -right-2 -top-1.5 rounded-full bg-[#2563EB] text-white text-[9px] min-w-[16px] h-4 px-1 flex items-center justify-center font-bold">
                {cartCount}
              </span>
            )}
          </div>
          <span>Cart</span>
        </button>
      </nav>

      {/* Floating WhatsApp CTA with Pulse Ring */}
      <a
        href={buildWhatsAppUrl('Hi RGadgets! I need help finding a mobile accessory.')}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-20 lg:bottom-6 right-4 z-40 group flex items-center gap-2 rounded-full bg-[#22C55E] px-4 py-3 text-xs font-bold text-white shadow-xl shadow-green-600/30 hover:bg-green-600 transition-all hover:scale-105 animate-pulse-ring"
      >
        <IconWhatsApp className="h-5 w-5" />
        <span className="hidden sm:inline">WhatsApp Order</span>
      </a>

      {/* Slide-Over Cart Drawer */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="flex-1 bg-slate-950/60 backdrop-blur-xs transition-opacity"
            onClick={() => setCartDrawerOpen(false)}
          />
          <aside className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-slide-in-right">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <IconCart className="h-5 w-5 text-[#2563EB]" />
                <h2 className="text-base font-bold text-[#0F172A]">Your Cart ({cartCount})</h2>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close cart"
              >
                <IconClose className="h-5 w-5" />
              </button>
            </div>

            {/* Free Delivery Progress Bar */}
            {cart.length > 0 && (
              <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-1.5">
                <div className="text-xs font-medium text-slate-700">
                  {cartSubtotal >= freeThreshold ? (
                    <span className="text-[#22C55E] font-bold">✓ Free Islandwide Delivery Unlocked!</span>
                  ) : (
                    <>
                      Add <strong>{formatLkr(freeThreshold - cartSubtotal)}</strong> more for{' '}
                      <strong>Free Delivery</strong>
                    </>
                  )}
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4] transition-all duration-500"
                    style={{ width: `${freeDeliveryPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-12">
                  <div className="h-16 w-16 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                    <IconCart className="h-8 w-8" />
                  </div>
                  <div className="font-bold text-[#0F172A]">Your cart is empty</div>
                  <p className="text-xs text-slate-500 max-w-xs">
                    Browse authentic phone cases, 9H glass, GaN fast chargers &amp; earbuds.
                  </p>
                  <Link
                    to="/shop"
                    onClick={() => setCartDrawerOpen(false)}
                    className="rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-bold text-white"
                  >
                    Explore Store
                  </Link>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={`${item.product_id}-${item.color}`}
                    className="flex gap-3 rounded-2xl border border-slate-200 p-3 bg-white"
                  >
                    <div className="h-16 w-16 rounded-xl bg-slate-100 border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center">
                      {item.image_key ? (
                        <img
                          src={`/img/${item.image_key}`}
                          alt={item.name}
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <IconSmartphone className="h-6 w-6 text-slate-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/products/${item.slug}`}
                        onClick={() => setCartDrawerOpen(false)}
                        className="text-xs font-bold text-[#0F172A] line-clamp-2 hover:text-[#2563EB]"
                      >
                        {item.name}
                      </Link>
                      {item.color && <div className="text-[11px] text-slate-400">{item.color}</div>}
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F172A]">
                          {formatLkr(item.price_lkr * item.quantity)}
                        </span>
                        <div className="inline-flex items-center rounded-lg border border-slate-200">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.product_id, item.color, item.quantity - 1)}
                            className="px-2 py-0.5 text-xs font-bold hover:bg-slate-100"
                          >
                            −
                          </button>
                          <span className="px-2 text-xs font-semibold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.product_id, item.color, item.quantity + 1)}
                            className="px-2 py-0.5 text-xs font-bold hover:bg-slate-100"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product_id, item.color)}
                      className="text-slate-400 hover:text-[#EF4444] self-start"
                      aria-label="Remove item"
                    >
                      <IconClose className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-slate-200 p-5 space-y-3 bg-white">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="text-lg font-bold text-[#0F172A]">{formatLkr(cartSubtotal)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/cart"
                    onClick={() => setCartDrawerOpen(false)}
                    className="rounded-xl border border-slate-300 py-2.5 text-center text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    View Cart
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={() => setCartDrawerOpen(false)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#2563EB] py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    <span>Checkout</span>
                    <IconArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
