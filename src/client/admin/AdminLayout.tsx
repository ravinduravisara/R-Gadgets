import { useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAdminAuth } from './AdminAuthContext';
import { BrandLogo } from '../components/BrandLogo';

interface NavGroup {
  label: string;
  items: Array<{ to: string; label: string; end?: boolean; ownerOnly?: boolean }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ to: '/admin', label: 'Dashboard & Analytics', end: true }],
  },
  {
    label: 'Catalog',
    items: [
      { to: '/admin/products', label: 'Products & Inventory' },
      { to: '/admin/categories', label: 'Categories' },
      { to: '/admin/brands', label: 'Brands & Phone Models' },
      { to: '/admin/suppliers', label: 'Suppliers' },
    ],
  },
  {
    label: 'Sales & Finance',
    items: [
      { to: '/admin/orders', label: 'Orders & Delivery' },
      { to: '/admin/customers', label: 'Customers' },
      { to: '/admin/delivery', label: 'Delivery Zones' },
      { to: '/admin/coupons', label: 'Coupons & Discounts' },
      { to: '/admin/expenses', label: 'Expenses' },
    ],
  },
  {
    label: 'Content & Support',
    items: [
      { to: '/admin/banners', label: 'Banners' },
      { to: '/admin/enquiries', label: 'Enquiries' },
      { to: '/admin/reviews', label: 'Customer Reviews' },
      { to: '/admin/blog', label: 'Blog Posts' },
      { to: '/admin/content', label: 'Pages & FAQs' },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/admin/settings', label: 'Business & SEO Settings' },
      { to: '/admin/users', label: 'Admin Users', ownerOnly: true },
    ],
  },
];

export function AdminLayout() {
  const { user, loading, logout } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500 animate-pulse">Loading RGadgets Admin...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0F172A] text-slate-200">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
        <Link to="/admin" className="inline-flex items-center" onClick={() => setSidebarOpen(false)}>
          <BrandLogo variant="dark" size="sm" />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white text-lg"
          aria-label="Close menu"
        >
          ✕
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items
                .filter((item) => !item.ownerOnly || user.role === 'owner')
                .map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `block rounded-xl px-3 py-2 text-sm font-medium transition ${
                        isActive
                          ? 'bg-[#2563EB] text-white shadow-sm'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-800 p-4 space-y-2">
        <div className="text-xs">
          <div className="font-semibold text-white truncate">{user.name}</div>
          <div className="text-slate-400 truncate">
            {user.email} · <span className="uppercase text-[#06B6D4]">{user.role}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="flex-1 rounded-lg border border-slate-700 py-1.5 text-center text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            View Store
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="flex-1 rounded-lg bg-slate-800 py-1.5 text-xs font-medium text-red-300 hover:bg-red-950/60"
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-64 max-w-[80vw] h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-slate-950/60" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#0F172A]"
          >
            ☰ Menu
          </button>
          <BrandLogo variant="light" size="sm" />
          <a href="/" className="text-xs font-semibold text-[#2563EB]">
            Store ↗
          </a>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
