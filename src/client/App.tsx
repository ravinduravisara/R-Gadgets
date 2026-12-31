import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StoreProvider } from './store/StoreContext';
import { StoreLayout } from './store/StoreLayout';
import { HomePage } from './store/pages/HomePage';
import { BrandsPage, CategoriesPage, PhoneModelsPage, ShopPage } from './store/pages/ShopPage';
import { ProductDetailPage } from './store/pages/ProductDetailPage';
import { CartPage, CheckoutPage, ComparePage, WishlistPage } from './store/pages/CartCheckoutPages';
import {
  BlogDetailPage,
  BlogListPage,
  CmsPageView,
  ContactPage,
  CustomerAccountPage,
  CustomerAuthPage,
  FaqPage,
  TrackOrderPage,
} from './store/pages/CustomerAndInfoPages';

const AdminRoutes = lazy(() => import('./admin/AdminRoutes'));

export function App() {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
            Loading RGadgets...
          </div>
        }
      >
        <Routes>
          {/* Code-split Admin Dashboard */}
          <Route path="/admin/*" element={<AdminRoutes />} />

          {/* Public Storefront (all 24 pages + Compare) */}
          <Route
            element={
              <StoreProvider>
                <StoreLayout />
              </StoreProvider>
            }
          >
            <Route index element={<HomePage />} />
            <Route path="/shop" element={<ShopPage mode="all" />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/category/:slug" element={<ShopPage mode="category" />} />
            <Route path="/products/:slug" element={<ProductDetailPage />} />
            <Route path="/brands" element={<BrandsPage />} />
            <Route path="/brand/:slug" element={<ShopPage mode="brand" />} />
            <Route path="/phone-models" element={<PhoneModelsPage />} />
            <Route path="/phone/:slug" element={<ShopPage mode="phone" />} />
            <Route path="/new-arrivals" element={<ShopPage mode="new_arrivals" />} />
            <Route path="/best-sellers" element={<ShopPage mode="best_sellers" />} />
            <Route path="/special-offers" element={<ShopPage mode="offers" />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/login" element={<CustomerAuthPage mode="login" />} />
            <Route path="/register" element={<CustomerAuthPage mode="register" />} />
            <Route path="/account" element={<CustomerAccountPage />} />
            <Route path="/track-order" element={<TrackOrderPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/blog" element={<BlogListPage />} />
            <Route path="/blog/:slug" element={<BlogDetailPage />} />
            <Route path="/about-us" element={<CmsPageView slug="about-us" />} />
            <Route path="/delivery-information" element={<CmsPageView slug="delivery-information" />} />
            <Route path="/return-refund-policy" element={<CmsPageView slug="return-refund-policy" />} />
            <Route path="/warranty-policy" element={<CmsPageView slug="warranty-policy" />} />
            <Route path="/privacy-policy" element={<CmsPageView slug="privacy-policy" />} />
            <Route path="/terms-conditions" element={<CmsPageView slug="terms-conditions" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
