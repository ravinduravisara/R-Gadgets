import { Route, Routes } from 'react-router-dom';
import { AdminAuthProvider } from './AdminAuthContext';
import { AdminFeedbackProvider } from './components/AdminFeedback';
import { AdminLayout } from './AdminLayout';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminProductsPage } from './pages/AdminProductsPage';
import { AdminOrdersPage } from './pages/AdminOrdersPage';
import {
  AdminBrandsModelsPage,
  AdminCategoriesPage,
  AdminSuppliersPage,
} from './pages/AdminCatalogPages';
import {
  AdminCouponsPage,
  AdminCustomersPage,
  AdminDeliveryZonesPage,
  AdminExpensesPage,
} from './pages/AdminSalesFinancePages';
import {
  AdminBannersPage,
  AdminBlogPage,
  AdminCmsAndFaqsPage,
  AdminEnquiriesPage,
  AdminReviewsPage,
} from './pages/AdminContentPages';
import { AdminSettingsPage, AdminUsersPage } from './pages/AdminSettingsUsersPages';

export default function AdminRoutes() {
  return (
    <AdminAuthProvider>
      <AdminFeedbackProvider>
        <Routes>
          <Route path="login" element={<AdminLoginPage />} />
          <Route element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="brands" element={<AdminBrandsModelsPage />} />
            <Route path="suppliers" element={<AdminSuppliersPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="delivery" element={<AdminDeliveryZonesPage />} />
            <Route path="coupons" element={<AdminCouponsPage />} />
            <Route path="expenses" element={<AdminExpensesPage />} />
            <Route path="banners" element={<AdminBannersPage />} />
            <Route path="enquiries" element={<AdminEnquiriesPage />} />
            <Route path="reviews" element={<AdminReviewsPage />} />
            <Route path="blog" element={<AdminBlogPage />} />
            <Route path="content" element={<AdminCmsAndFaqsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
          </Route>
        </Routes>
      </AdminFeedbackProvider>
    </AdminAuthProvider>
  );
}
