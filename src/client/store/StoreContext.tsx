import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiFetch } from '../lib/api';
import { UI_TEXT, type Lang } from './i18n';

export interface PublicCategory {
  id: number;
  parent_id: number | null;
  name: string;
  name_si: string;
  name_ta: string;
  slug: string;
  image_key: string;
  image_alt: string;
}

export interface PublicBrand {
  id: number;
  name: string;
  slug: string;
  brand_type: string;
  logo_key: string;
  logo_alt: string;
  is_featured: number;
}

export interface PublicBanner {
  id: number;
  title: string;
  subtitle: string;
  badge_text: string;
  cta_text: string;
  cta_url: string;
  image_key: string;
  thumb_key: string;
  image_alt: string;
  placement: 'hero' | 'promo' | 'announcement';
}

export interface PublicProductCard {
  id: number;
  sku: string;
  name: string;
  name_si: string;
  name_ta: string;
  slug: string;
  category_name: string | null;
  category_slug: string | null;
  brand_name: string | null;
  brand_slug: string | null;
  short_description: string;
  regular_price_lkr: number;
  discount_price_lkr: number | null;
  stock_qty: number;
  low_stock_threshold: number;
  colors_json: string;
  warranty_period: string;
  condition: string;
  is_featured: number;
  is_best_seller: number;
  is_new_arrival: number;
  is_flash_deal: number;
  is_combo_pack: number;
  availability_status: string;
  rating_avg: number;
  rating_count: number;
  primary_image_key: string | null;
  primary_thumb_key: string | null;
  primary_image_alt: string | null;
}

export interface CartItem {
  product_id: number;
  slug: string;
  name: string;
  sku: string;
  price_lkr: number;
  image_key: string | null;
  color: string;
  quantity: number;
  max_stock: number;
}

export interface CustomerProfile {
  id: number;
  name: string;
  email: string;
  phone: string;
  default_address: string;
  default_district: string;
}

interface StoreContextValue {
  settings: Record<string, string>;
  categories: PublicCategory[];
  phoneBrands: PublicBrand[];
  banners: PublicBanner[];
  turnstileSiteKey: string;
  bootLoading: boolean;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
  localizedName: (item: { name: string; name_si?: string; name_ta?: string }) => string;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  addToCart: (item: Omit<CartItem, 'quantity'>, qty?: number) => void;
  updateCartQty: (productId: number, color: string, qty: number) => void;
  removeFromCart: (productId: number, color: string) => void;
  clearCart: () => void;
  wishlistIds: number[];
  toggleWishlist: (productId: number) => Promise<void>;
  compareSlugs: string[];
  toggleCompare: (slug: string) => void;
  clearCompare: () => void;
  customer: CustomerProfile | null;
  setCustomer: (c: CustomerProfile | null) => void;
  logoutCustomer: () => Promise<void>;
  buildWhatsAppUrl: (message: string) => string;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = 'rgadgets_cart_v1';
const WISHLIST_STORAGE_KEY = 'rgadgets_wishlist_v1';
const COMPARE_STORAGE_KEY = 'rgadgets_compare_v1';
const LANG_STORAGE_KEY = 'rgadgets_lang_v1';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [phoneBrands, setPhoneBrands] = useState<PublicBrand[]>([]);
  const [banners, setBanners] = useState<PublicBanner[]>([]);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('');
  const [bootLoading, setBootLoading] = useState(true);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'si' || saved === 'ta' ? saved : 'en';
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]') as CartItem[];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(WISHLIST_STORAGE_KEY) || '[]') as number[];
    } catch {
      return [];
    }
  });

  const [compareSlugs, setCompareSlugs] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(COMPARE_STORAGE_KEY) || '[]') as string[];
    } catch {
      return [];
    }
  });

  const [customer, setCustomer] = useState<CustomerProfile | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  useEffect(() => {
    apiFetch<{
      settings: Record<string, string>;
      categories: PublicCategory[];
      phoneBrands: PublicBrand[];
      banners: PublicBanner[];
      turnstileSiteKey: string;
    }>('/api/public/bootstrap')
      .then((res) => {
        setSettings(res.settings);
        setCategories(res.categories);
        setPhoneBrands(res.phoneBrands);
        setBanners(res.banners);
        setTurnstileSiteKey(res.turnstileSiteKey);
      })
      .finally(() => setBootLoading(false));

    apiFetch<{ customer: CustomerProfile }>('/api/auth/me')
      .then((res) => {
        setCustomer(res.customer);
        return apiFetch<{ items: Array<{ id: number }> }>('/api/customer/wishlist');
      })
      .then((w) => {
        if (w?.items) setWishlistIds(w.items.map((x) => x.id));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
  }, [wishlistIds]);

  useEffect(() => {
    localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(compareSlugs));
  }, [compareSlugs]);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem(LANG_STORAGE_KEY, l);
  };

  const t = useCallback((key: string) => UI_TEXT[lang][key] ?? UI_TEXT.en[key] ?? key, [lang]);

  const localizedName = useCallback(
    (item: { name: string; name_si?: string; name_ta?: string }) => {
      if (lang === 'si' && item.name_si) return item.name_si;
      if (lang === 'ta' && item.name_ta) return item.name_ta;
      return item.name;
    },
    [lang]
  );

  const addToCart = useCallback(
    (item: Omit<CartItem, 'quantity'>, qty = 1) => {
      setCart((prev) => {
        const idx = prev.findIndex((x) => x.product_id === item.product_id && x.color === item.color);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: Math.min(item.max_stock || 50, copy[idx].quantity + qty) };
          return copy;
        }
        return [...prev, { ...item, quantity: qty }];
      });
      showToast(`Added "${item.name}" to cart`);
    },
    [showToast]
  );

  const updateCartQty = useCallback((productId: number, color: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((x) => !(x.product_id === productId && x.color === color)));
      return;
    }
    setCart((prev) =>
      prev.map((x) => (x.product_id === productId && x.color === color ? { ...x, quantity: qty } : x))
    );
  }, []);

  const removeFromCart = useCallback((productId: number, color: string) => {
    setCart((prev) => prev.filter((x) => !(x.product_id === productId && x.color === color)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      const exists = wishlistIds.includes(productId);
      setWishlistIds((prev) => (exists ? prev.filter((id) => id !== productId) : [...prev, productId]));
      if (customer) {
        await apiFetch(`/api/customer/wishlist/${productId}`, {
          method: exists ? 'DELETE' : 'POST',
        }).catch(() => {});
      }
      showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
    },
    [wishlistIds, customer, showToast]
  );

  const toggleCompare = useCallback(
    (slug: string) => {
      setCompareSlugs((prev) => {
        if (prev.includes(slug)) {
          showToast('Removed from compare');
          return prev.filter((s) => s !== slug);
        }
        if (prev.length >= 4) {
          showToast('You can compare up to 4 products at once');
          return prev;
        }
        showToast('Added to compare list');
        return [...prev, slug];
      });
    },
    [showToast]
  );

  const clearCompare = useCallback(() => setCompareSlugs([]), []);

  const logoutCustomer = useCallback(async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setCustomer(null);
    showToast('Signed out');
  }, [showToast]);

  const buildWhatsAppUrl = useCallback(
    (message: string) => {
      const digits = (settings.whatsapp_number || '+94700000000').replace(/\D/g, '');
      return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    },
    [settings.whatsapp_number]
  );

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartSubtotal = cart.reduce((sum, i) => sum + i.price_lkr * i.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        settings,
        categories,
        phoneBrands,
        banners,
        turnstileSiteKey,
        bootLoading,
        lang,
        setLang,
        t,
        localizedName,
        cart,
        cartCount,
        cartSubtotal,
        cartDrawerOpen,
        setCartDrawerOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        wishlistIds,
        toggleWishlist,
        compareSlugs,
        toggleCompare,
        clearCompare,
        customer,
        setCustomer,
        logoutCustomer,
        buildWhatsAppUrl,
        toastMessage,
        showToast,
      }}
    >
      {children}
      {toastMessage && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 animate-scale-in rounded-full bg-[#0F172A]/95 backdrop-blur-md text-white px-5 py-2.5 text-xs sm:text-sm font-medium shadow-2xl border border-[#06B6D4]/40 flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
