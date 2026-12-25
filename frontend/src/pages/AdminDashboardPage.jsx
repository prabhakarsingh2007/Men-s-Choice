import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Box,
  Check,
  ChevronRight,
  ClipboardList,
  Download,
  ExternalLink,
  Globe,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Percent,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import { buildApiUrl, fetchWithAuth } from '../js/services/api.js';
import { getAnalyticsMeasurementIdStatus } from '../js/services/analytics.js';
import {
  formatAdminDate,
  formatStatusLabel,
  OrderStatusBadge,
  PaymentBadge,
} from '../components/admin/AdminBadges.jsx';
import OrderDetailModal from '../components/admin/OrderDetailModal.jsx';
import ProductModal from '../components/admin/ProductModal.jsx';

const TAB_TITLES = {
  overview: 'Dashboard',
  products: 'Products',
  categories: 'Categories',
  orders: 'Orders',
  customers: 'Customers',
  inventory: 'Inventory',
  reviews: 'Reviews',
  discounts: 'Discounts',
  reports: 'Reports',
  seo: 'SEO & Indexing',
  settings: 'Store Settings',
};

const DISCOUNTS_DATA = [
  {
    code: 'MENSCHOICE10',
    type: 'Percentage Discount',
    value: '10% OFF',
    min_order: '₹1,500.00',
    status: 'Active',
    description: 'Welcome discount for new subscribers & first-time customers',
  },
  {
    code: 'FESTIVE20',
    type: 'Percentage Discount',
    value: '20% OFF',
    min_order: '₹3,000.00',
    status: 'Active',
    description: 'Seasonal promotion applicable across menswear trousers & jackets',
  },
  {
    code: 'FREESHIP',
    type: 'Shipping Waiver',
    value: 'Free Delivery',
    min_order: '₹1,999.00',
    status: 'Active',
    description: 'Waives standard courier shipping charge automatically on checkout',
  },
];

function SalesTrendChart({ trendData }) {
  if (!trendData || trendData.length === 0) {
    return (
      <div className="py-10 text-center">
        <div className="text-sm font-semibold text-slate-700">No payment transactions recorded</div>
        <div className="mt-1 text-xs text-slate-400">
          Revenue graph will plot automatically when paid orders exist.
        </div>
      </div>
    );
  }

  const width = 680;
  const height = 200;
  const paddingX = 40;
  const paddingY = 30;
  const amounts = trendData.map((d) => Number(d.amount) || 0);
  const maxVal = Math.max(...amounts, 100);

  const points = trendData.map((d, i) => {
    const x = paddingX + (i / Math.max(trendData.length - 1, 1)) * (width - 2 * paddingX);
    const val = Number(d.amount) || 0;
    const y = height - paddingY - (val / maxVal) * (height - 2 * paddingY);
    return {
      x,
      y,
      amount: val,
      date: d.date,
      label: d.label || (d.date ? d.date.slice(5) : ''),
    };
  });

  const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPoints = `${points[0].x.toFixed(1)},${height - paddingY} ${polylinePoints} ${points[points.length - 1].x.toFixed(1)},${height - paddingY}`;
  const step = points.length > 20 ? 4 : points.length > 10 ? 2 : 1;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto max-h-[220px] w-full overflow-visible">
      <line x1={paddingX} y1={height - paddingY} x2={width - paddingX} y2={height - paddingY} stroke="#e2e8f0" strokeWidth="1" />
      <line x1={paddingX} y1={height / 2} x2={width - paddingX} y2={height / 2} stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4" />
      <line x1={paddingX} y1={paddingY} x2={width - paddingX} y2={paddingY} stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4" />
      <polygon points={areaPoints} fill="rgba(15, 23, 42, 0.04)" />
      <polyline points={polylinePoints} fill="none" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

      {points.map((p, idx) => {
        const isPeak = p.amount > 0;
        const showDate = idx % step === 0 || idx === points.length - 1;
        return (
          <g key={idx}>
            <title>
              {p.label || p.date}: ₹{p.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </title>
            <circle
              cx={p.x}
              cy={p.y}
              r={isPeak ? 5 : 3}
              fill={isPeak ? '#0f172a' : '#ffffff'}
              stroke="#0f172a"
              strokeWidth={isPeak ? 2 : 1.5}
            />
            {showDate && (
              <text x={p.x} y={height - 10} fontSize="10" textAnchor="middle" fill="#94a3b8">
                {p.label}
              </text>
            )}
            {isPeak && (
              <>
                <rect x={p.x - 42} y={p.y - 25} width="84" height="18" rx="4" fill="#0f172a" />
                <text x={p.x} y={p.y - 13} fontSize="10" fontWeight="600" textAnchor="middle" fill="#ffffff">
                  ₹{p.amount.toLocaleString('en-IN')}
                </text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function AdminDashboardPage() {
  const { refreshAuth } = useStore();

  const [authState, setAuthState] = useState('checking'); // checking | unauthenticated | authenticated
  const [authError, setAuthError] = useState('');
  const [staffUser, setStaffUser] = useState(null);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [tabLoading, setTabLoading] = useState(false);
  const [tabError, setTabError] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [categories, setCategories] = useState([]);

  // Tab states
  const [trendDays, setTrendDays] = useState(14);
  const [overviewData, setOverviewData] = useState(null);

  const [prodFilters, setProdFilters] = useState({ search: '', category: '', status: 'active' });
  const [products, setProducts] = useState([]);

  const [ordFilters, setOrdFilters] = useState({ search: '', status: 'all', payment_status: 'all' });
  const [orders, setOrders] = useState([]);

  const [custSearch, setCustSearch] = useState('');
  const [customers, setCustomers] = useState([]);

  const [invFilters, setInvFilters] = useState({ search: '', status: 'all' });
  const [inventory, setInventory] = useState([]);

  const [revStatus, setRevStatus] = useState('all');
  const [reviews, setReviews] = useState([]);

  const [reports, setReports] = useState(null);
  const [seoHealth, setSeoHealth] = useState(null);

  // Modals & Toasts
  const [productModalId, setProductModalId] = useState(undefined); // undefined=closed, null=create, id=edit
  const [orderModalNumber, setOrderModalNumber] = useState(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catErr, setCatErr] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  const [stockModal, setStockModal] = useState(null); // { id, label, qty }
  const [adjQty, setAdjQty] = useState('0');
  const [adjReason, setAdjReason] = useState('RESTOCK');
  const [adjNotes, setAdjNotes] = useState('');
  const [adjErr, setAdjErr] = useState('');
  const [savingAdj, setSavingAdj] = useState(false);

  const [adminToasts, setAdminToasts] = useState([]);

  const notify = useCallback((msg) => {
    const id = `${Date.now()}-${Math.random()}`;
    setAdminToasts((prev) => [...prev, { id, msg }]);
    setTimeout(() => {
      setAdminToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const verifyStaffSession = useCallback(async () => {
    setAuthState('checking');
    try {
      const userRes = await fetchWithAuth('/api/auth/profile/');
      if (!userRes.ok) {
        setAuthError('');
        setAuthState('unauthenticated');
        return;
      }
      const userData = await userRes.json();
      const u = userData.user;
      if (!u.is_staff && !u.is_superuser) {
        setAuthError('Access Denied: Customer accounts do not have staff administrator privileges.');
        setAuthState('unauthenticated');
        return;
      }
      const statsCheck = await fetchWithAuth('/api/admin/dashboard-stats/');
      if (statsCheck.status === 403) {
        setAuthError('Access Denied: Customer accounts are not authorized to view the executive management panel.');
        setAuthState('unauthenticated');
        return;
      }
      if (!statsCheck.ok) {
        setAuthError('Unable to verify administrative authorization. Please try again.');
        setAuthState('unauthenticated');
        return;
      }

      setStaffUser(u);
      try {
        const catRes = await fetchWithAuth('/api/categories/');
        if (catRes.ok) {
          const catData = await catRes.json();
          setCategories(catData.categories || []);
        }
      } catch (_) {}
      setAuthState('authenticated');
    } catch (err) {
      setAuthError(`Connection error: ${err.message}`);
      setAuthState('unauthenticated');
    }
  }, []);

  useEffect(() => {
    document.title = "Admin Dashboard — MEN'S CHOICE";
    verifyStaffSession();
  }, [verifyStaffSession]);

  const loadActiveTab = useCallback(async () => {
    if (authState !== 'authenticated') return;
    setTabLoading(true);
    setTabError('');
    try {
      if (activeTab === 'overview') {
        const [statsRes, ordersRes] = await Promise.all([
          fetchWithAuth(`/api/admin/dashboard-stats/?days=${trendDays}`),
          fetchWithAuth('/api/admin/orders/?limit=6'),
        ]);
        if (!statsRes.ok) throw new Error('Failed to load dashboard metrics from backend.');
        const statsData = await statsRes.json();
        const ordersData = ordersRes.ok ? await ordersRes.json() : { orders: [] };
        setOverviewData({
          metrics: statsData.metrics || {},
          sales_trend: statsData.sales_trend || [],
          status_breakdown: statsData.status_breakdown || [],
          recent_orders: (ordersData.orders || []).slice(0, 6),
        });
      } else if (activeTab === 'products') {
        const q = new URLSearchParams(prodFilters);
        const res = await fetchWithAuth(`/api/admin/products/?${q.toString()}`);
        if (!res.ok) throw new Error('Failed to load products.');
        const d = await res.json();
        setProducts(d.products || []);
      } else if (activeTab === 'categories') {
        const res = await fetchWithAuth('/api/categories/');
        if (!res.ok) throw new Error('Failed to load categories.');
        const d = await res.json();
        setCategories(d.categories || []);
      } else if (activeTab === 'orders') {
        const q = new URLSearchParams(ordFilters);
        const res = await fetchWithAuth(`/api/admin/orders/?${q.toString()}`);
        if (!res.ok) throw new Error('Failed to load orders.');
        const d = await res.json();
        setOrders(d.orders || []);
      } else if (activeTab === 'customers') {
        const res = await fetchWithAuth(`/api/admin/customers/?search=${encodeURIComponent(custSearch)}`);
        if (!res.ok) throw new Error('Failed to load registered customers.');
        const d = await res.json();
        setCustomers(d.customers || []);
      } else if (activeTab === 'inventory') {
        const res = await fetchWithAuth(
          `/api/admin/inventory/?search=${encodeURIComponent(invFilters.search)}&status=${invFilters.status}`
        );
        if (!res.ok) throw new Error('Failed to load inventory.');
        const d = await res.json();
        setInventory(d.inventory || []);
      } else if (activeTab === 'reviews') {
        const res = await fetchWithAuth(`/api/admin/reviews/?status=${revStatus}`);
        if (!res.ok) throw new Error('Failed to load customer reviews.');
        const d = await res.json();
        setReviews(d.reviews || []);
      } else if (activeTab === 'reports') {
        const res = await fetchWithAuth('/api/admin/reports/');
        if (!res.ok) throw new Error('Failed to load store reports.');
        const d = await res.json();
        setReports(d.reports || {});
      } else if (activeTab === 'seo') {
        const res = await fetchWithAuth('/api/admin/seo-health/');
        if (!res.ok) throw new Error('Failed to load SEO health diagnostics.');
        const d = await res.json();
        setSeoHealth(d);
      }
    } catch (err) {
      setTabError(err.message);
    } finally {
      setTabLoading(false);
    }
  }, [authState, activeTab, trendDays, prodFilters, ordFilters, custSearch, invFilters, revStatus]);

  useEffect(() => {
    loadActiveTab();
  }, [loadActiveTab]);

  const handleStaffLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setLoggingIn(true);
    try {
      const res = await fetchWithAuth('/api/auth/login/', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const errMsg =
          data.message ||
          (data.errors ? data.errors.non_field_errors?.[0] || 'Invalid email or password.' : 'Authentication failed.');
        throw new Error(errMsg);
      }

      const u = data.user;
      if (!u.is_staff && !u.is_superuser) {
        try {
          await fetchWithAuth('/api/auth/logout/', { method: 'POST' });
        } catch (_) {}
        try {
          sessionStorage.removeItem('mc_session_user');
        } catch (_) {}
        throw new Error(`Access Denied: Account '${u.email || u.username}' does not possess staff privileges.`);
      }

      notify('Authenticated successfully as staff.');
      await refreshAuth();
      await verifyStaffSession();
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setLoggingIn(false);
    }
  };

  const handleStaffLogout = async () => {
    try {
      await fetchWithAuth('/api/auth/logout/', { method: 'POST' });
    } catch (_) {}
    try {
      sessionStorage.removeItem('mc_session_user');
    } catch (_) {}
    await refreshAuth();
    setStaffUser(null);
    setAuthError('You have been signed out successfully.');
    setAuthState('unauthenticated');
    notify('Signed out of executive console.');
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setSavingCat(true);
    setCatErr('');
    try {
      const res = await fetchWithAuth('/api/admin/categories/', {
        method: 'POST',
        body: JSON.stringify({ name: catName.trim(), description: catDesc.trim() }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) {
        throw new Error(
          d.message || (d.errors ? Object.values(d.errors).flat().join(' ') : 'Failed to create category.')
        );
      }
      notify('Category created.');
      setCatModalOpen(false);
      setCatName('');
      setCatDesc('');
      loadActiveTab();
    } catch (err) {
      setCatErr(err.message);
    } finally {
      setSavingCat(false);
    }
  };

  const handleStockAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!stockModal) return;
    setSavingAdj(true);
    setAdjErr('');
    try {
      const parsedQty = parseInt(adjQty, 10);
      const res = await fetchWithAuth('/api/admin/inventory/adjust/', {
        method: 'POST',
        body: JSON.stringify({
          variant_id: stockModal.id,
          new_quantity: parsedQty,
          reason: adjReason,
          notes: adjNotes.trim(),
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.message || 'Stock adjustment failed.');
      notify(`Stock updated to ${parsedQty} units.`);
      setStockModal(null);
      loadActiveTab();
    } catch (err) {
      setAdjErr(err.message);
    } finally {
      setSavingAdj(false);
    }
  };

  if (authState === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Verifying Executive Staff session...
      </div>
    );
  }

  if (authState !== 'authenticated') {
    return (
      <div id="admin-auth-view" className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12">
        <div className="w-full max-w-[420px] rounded-xl border border-slate-200 bg-white p-8 shadow-lg">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 font-display text-lg font-extrabold text-white">
              MC
            </div>
            <h1 className="text-xl font-bold text-slate-900">Executive Staff Portal</h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Sign in with authorized staff credentials to manage products, orders, and store inventory.
            </p>
          </div>

          {authError && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {authError}
            </div>
          )}

          <form id="admin-login-form" onSubmit={handleStaffLogin} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-slate-700">
                Staff Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="username"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Enter staff email"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1 block text-xs font-semibold text-slate-700">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full cursor-pointer rounded-lg bg-slate-900 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {loggingIn ? 'Authenticating...' : 'Sign In to Executive Console'}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-4 text-center">
            <Link to="/" className="text-xs font-medium text-slate-500 hover:text-slate-900">
              &larr; Return to Store Front
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navCore = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Box },
    { id: 'categories', label: 'Categories', icon: Layers },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'inventory', label: 'Inventory', icon: ClipboardList },
  ];

  const navMgmt = [
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'discounts', label: 'Discounts', icon: Percent },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'seo', label: 'SEO & Indexing', icon: Globe },
    { id: 'settings', label: 'Store Settings', icon: Settings },
  ];

  const m = overviewData?.metrics || {};

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[250px] flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="flex cursor-pointer items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 font-display text-sm font-extrabold text-white">
              MC
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight text-slate-900">MEN&apos;S CHOICE</div>
              <div className="text-[11px] font-medium text-slate-500">Management Console</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="cursor-pointer rounded p-1 text-slate-500 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Core
          </div>
          {navCore.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="px-3 pb-1 pt-5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Management
          </div>
          {navMgmt.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="grid grid-cols-2 gap-2 border-t border-slate-200 p-3">
          <Link
            to="/"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Store
          </Link>
          <button
            type="button"
            onClick={handleStaffLogout}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-6 py-2 max-md:px-4 max-sm:px-3">
          <div className="flex min-w-0 items-center gap-3 max-sm:gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="cursor-pointer rounded-lg p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <span>Admin</span>
                <ChevronRight className="h-3 w-3" />
                <span className="text-slate-700">{TAB_TITLES[activeTab]}</span>
              </div>
              <h1 className="text-lg font-bold leading-tight text-slate-900">{TAB_TITLES[activeTab]}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) {
                    setProdFilters((p) => ({ ...p, search: globalSearch.trim() }));
                    setActiveTab('products');
                  }
                }}
                placeholder="Search products, orders, customers..."
                className="w-64 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs outline-none focus:border-slate-900 focus:bg-white"
              />
            </div>

            <Link
              to="/"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" /> View Store
            </Link>

            <button
              type="button"
              onClick={() => setProductModalId(null)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 max-sm:px-2.5 max-sm:py-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>Add Product</span>
            </button>

            <button
              type="button"
              onClick={() => notify('No critical system errors. Operational database is healthy.')}
              className="relative hidden cursor-pointer rounded-lg p-2 text-slate-600 hover:bg-slate-100 sm:inline-flex"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </button>

            <div className="hidden items-center gap-2.5 border-l border-slate-200 pl-3 sm:flex">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                {(staffUser?.first_name || staffUser?.username || 'A')[0].toUpperCase()}
              </div>
              <div className="leading-tight">
                <div className="text-xs font-bold text-slate-900">
                  {staffUser?.full_name || staffUser?.username || 'Staff Admin'}
                </div>
                <div className="text-[11px] text-slate-500">Administrator</div>
              </div>
            </div>
          </div>
        </header>

        {/* Viewport */}
        <main className="flex-1 p-6 max-md:p-4">
          {tabLoading ? (
            <div className="rounded-xl border border-slate-200 bg-white py-20 text-center text-sm text-slate-500">
              Loading {TAB_TITLES[activeTab]}...
            </div>
          ) : tabError ? (
            <div className="rounded-xl border border-red-200 bg-white p-10 text-center">
              <div className="font-bold text-red-600">Failed to Load Module</div>
              <p className="mt-1 text-sm text-slate-500">{tabError}</p>
              <button
                type="button"
                onClick={loadActiveTab}
                className="mt-4 cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && overviewData && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>Total Products</span>
                        <Box className="h-4 w-4 text-slate-400" />
                      </div>
                      <div className="mt-2 text-2xl font-extrabold text-slate-900">{m.total_products || 0}</div>
                      <div className="mt-1 text-xs text-slate-500">Active in catalogue</div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>Total Orders</span>
                        <ShoppingBag className="h-4 w-4 text-slate-400" />
                      </div>
                      <div className="mt-2 text-2xl font-extrabold text-slate-900">{m.total_orders || 0}</div>
                      <div className="mt-1">
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          {m.pending_orders || 0} Pending
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>Customers</span>
                        <Users className="h-4 w-4 text-slate-400" />
                      </div>
                      <div className="mt-2 text-2xl font-extrabold text-slate-900">{m.total_customers || 0}</div>
                      <div className="mt-1 text-xs text-slate-500">Registered accounts</div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>Verified Paid Revenue</span>
                        <span className="text-sm font-bold text-slate-400">₹</span>
                      </div>
                      <div className="mt-2 text-2xl font-extrabold text-slate-900">
                        ₹{Number(m.sales_revenue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div className="mt-1">
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          {m.confirmed_payments || 0} verified payments
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Charts Row */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr]">
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">Verified Sales Revenue Trend</h3>
                          <p className="text-xs text-slate-500">Real dated payment confirmation timeline</p>
                        </div>
                        <div className="flex gap-1">
                          {[7, 14, 30].map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => setTrendDays(d)}
                              className={`cursor-pointer rounded px-2.5 py-1 text-xs font-semibold ${
                                trendDays === d
                                  ? 'bg-slate-900 text-white'
                                  : 'border border-slate-200 bg-white text-slate-600'
                              }`}
                            >
                              {d}D
                            </button>
                          ))}
                        </div>
                      </div>
                      <SalesTrendChart trendData={overviewData.sales_trend} />
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <h3 className="text-sm font-bold text-slate-900">Order Statuses</h3>
                      <p className="mb-4 text-xs text-slate-500">Fulfillment distribution</p>
                      <div className="space-y-3">
                        {overviewData.status_breakdown.length === 0 || (m.total_orders || 0) === 0 ? (
                          <div className="py-8 text-center text-xs text-slate-400">No order statuses recorded.</div>
                        ) : (
                          overviewData.status_breakdown.map((st) => {
                            const pct = m.total_orders > 0 ? Math.round((st.count / m.total_orders) * 100) : 0;
                            return (
                              <div key={st.status}>
                                <div className="mb-1 flex justify-between text-xs">
                                  <span className="font-semibold text-slate-900">{formatStatusLabel(st.status)}</span>
                                  <span className="text-slate-500">
                                    {st.count} ({pct}%)
                                  </span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                  <div className="h-full rounded-full bg-slate-900" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Recent Orders */}
                  <div className="rounded-xl border border-slate-200 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4 max-sm:px-4">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Recent Orders</h3>
                        <p className="text-xs text-slate-500">Latest store purchases synced directly from database</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View All Orders &rarr;
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                          <tr>
                            <th className="px-5 py-3">Order Number</th>
                            <th className="px-5 py-3">Customer</th>
                            <th className="px-5 py-3">Date</th>
                            <th className="px-5 py-3">Total Amount</th>
                            <th className="px-5 py-3">Payment</th>
                            <th className="px-5 py-3">Status</th>
                            <th className="px-5 py-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {overviewData.recent_orders.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                                No orders recorded yet.
                              </td>
                            </tr>
                          ) : (
                            overviewData.recent_orders.map((o) => (
                              <tr key={o.order_number} className="hover:bg-slate-50/70">
                                <td className="px-5 py-3 font-mono text-xs font-bold">{o.order_number}</td>
                                <td className="px-5 py-3">
                                  <div className="font-semibold">{o.shipping_name || o.user?.username || 'Guest'}</div>
                                  <div className="text-xs text-slate-500">{o.user?.email || o.shipping_phone || ''}</div>
                                </td>
                                <td className="px-5 py-3 text-xs">{formatAdminDate(o.created_at)}</td>
                                <td className="px-5 py-3 font-bold">
                                  ₹{Number(o.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </td>
                                <td className="px-5 py-3"><PaymentBadge status={o.payment_status} /></td>
                                <td className="px-5 py-3"><OrderStatusBadge status={o.status} /></td>
                                <td className="px-5 py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setOrderModalNumber(o.order_number)}
                                    className="cursor-pointer rounded-md border border-slate-200 px-3 py-1 text-xs font-semibold hover:bg-slate-100"
                                  >
                                    Details
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PRODUCTS */}
              {activeTab === 'products' && (
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
                    <div>
                      <h2 className="text-base font-bold">Catalogue Products ({products.length})</h2>
                      <p className="text-xs text-slate-500">Manage items, pricing, inventory variants and media</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProductModalId(null)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Plus className="h-4 w-4" /> Add New Product
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-3 border-b border-slate-200 bg-slate-50 px-6 py-3 max-sm:px-4">
                    <input
                      type="text"
                      value={prodFilters.search}
                      onChange={(e) => setProdFilters((p) => ({ ...p, search: e.target.value }))}
                      placeholder="Search by name, slug..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-slate-900 sm:w-60"
                    />
                    <select
                      value={prodFilters.category}
                      onChange={(e) => setProdFilters((p) => ({ ...p, category: e.target.value }))}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    >
                      <option value="">All Categories</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <select
                      value={prodFilters.status}
                      onChange={(e) => setProdFilters((p) => ({ ...p, status: e.target.value }))}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    >
                      <option value="active">Active Items</option>
                      <option value="archived">Archived Items</option>
                      <option value="all">All Products</option>
                    </select>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Product</th>
                          <th className="px-5 py-3">Category</th>
                          <th className="px-5 py-3">Price</th>
                          <th className="px-5 py-3">Variants / Stock</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {products.map((p) => {
                          const primaryImg = p.images?.find((i) => i.is_primary) || p.images?.[0];
                          const totalStock = (p.variants || []).reduce((acc, v) => acc + (v.stock_quantity || 0), 0);
                          return (
                            <tr key={p.id}>
                              <td className="px-5 py-3">
                                <div className="flex items-center gap-3">
                                  {primaryImg?.image_url ? (
                                    <img src={primaryImg.image_url} alt={p.name} className="h-11 w-9 rounded object-cover" />
                                  ) : (
                                    <div className="flex h-11 w-9 items-center justify-center rounded bg-slate-100 text-xs font-bold text-slate-500">
                                      MC
                                    </div>
                                  )}
                                  <div>
                                    <div className="font-semibold text-slate-900">{p.name}</div>
                                    <div className="font-mono text-[11px] text-slate-400">{p.slug}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-3 text-xs">{p.category_name || p.category?.name || 'Unassigned'}</td>
                              <td className="px-5 py-3 font-bold">₹{Number(p.price).toLocaleString('en-IN')}</td>
                              <td className="px-5 py-3 text-xs">
                                <div><strong>{totalStock}</strong> in stock</div>
                                <div className="text-slate-500">{(p.variants || []).length} variants</div>
                              </td>
                              <td className="px-5 py-3">
                                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${p.is_archived ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-800'}`}>
                                  {p.is_archived ? 'Archived' : 'Active'}
                                </span>
                              </td>
                              <td className="px-5 py-3 text-right">
                                <div className="inline-flex gap-1.5">
                                  <Link
                                    to={`/product?slug=${encodeURIComponent(p.slug)}`}
                                    className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                                  >
                                    Store
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => setProductModalId(p.id)}
                                    className="cursor-pointer rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                                  >
                                    Edit
                                  </button>
                                  {p.is_archived ? (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const res = await fetchWithAuth(`/api/admin/products/${p.id}/`, {
                                          method: 'PATCH',
                                          body: JSON.stringify({ is_archived: false }),
                                        });
                                        if (res.ok) {
                                          notify('Product restored to active catalogue.');
                                          loadActiveTab();
                                        }
                                      }}
                                      className="cursor-pointer rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold"
                                    >
                                      Restore
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (!window.confirm('Archive this product? It will be hidden from customer search.')) return;
                                        const res = await fetchWithAuth(`/api/admin/products/${p.id}/`, { method: 'DELETE' });
                                        if (res.ok) {
                                          notify('Product archived.');
                                          loadActiveTab();
                                        }
                                      }}
                                      className="cursor-pointer rounded border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                                    >
                                      Archive
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 3: CATEGORIES */}
              {activeTab === 'categories' && (
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                    <div>
                      <h2 className="text-base font-bold">Catalogue Categories ({categories.length})</h2>
                      <p className="text-xs text-slate-500">Manage garment collections, slugs, and display hierarchies</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCatModalOpen(true)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Plus className="h-4 w-4" /> Add Category
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Category Name</th>
                          <th className="px-5 py-3">Slug</th>
                          <th className="px-5 py-3">Description</th>
                          <th className="px-5 py-3">Active Products</th>
                          <th className="px-5 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {categories.map((c) => (
                          <tr key={c.id}>
                            <td className="px-5 py-3 font-semibold">{c.name}</td>
                            <td className="px-5 py-3"><code className="rounded bg-slate-100 px-2 py-0.5 text-xs">{c.slug}</code></td>
                            <td className="px-5 py-3 text-xs text-slate-500">{c.description || 'No description provided'}</td>
                            <td className="px-5 py-3 text-xs"><strong>{c.product_count ?? '—'}</strong> items</td>
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setProdFilters((p) => ({ ...p, category: String(c.id) }));
                                  setActiveTab('products');
                                }}
                                className="cursor-pointer rounded border border-slate-200 px-3 py-1 text-xs font-semibold hover:bg-slate-50"
                              >
                                View Products
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: ORDERS */}
              {activeTab === 'orders' && (
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
                    <div>
                      <h2 className="text-base font-bold">Order Management ({orders.length})</h2>
                      <p className="text-xs text-slate-500">Review fulfillments, delivery statuses, and verified payments</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.open(buildApiUrl('/api/admin/export-orders-csv/'), '_blank')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-4 w-4" /> Export Orders CSV
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-3 border-b border-slate-200 bg-slate-50 px-6 py-3 max-sm:px-4">
                    <input
                      type="text"
                      value={ordFilters.search}
                      onChange={(e) => setOrdFilters((p) => ({ ...p, search: e.target.value }))}
                      placeholder="Search order #, customer, phone..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-slate-900 sm:w-60"
                    />
                    <select
                      value={ordFilters.status}
                      onChange={(e) => setOrdFilters((p) => ({ ...p, status: e.target.value }))}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    >
                      <option value="all">All Order Statuses</option>
                      <option value="AWAITING_PAYMENT">Awaiting Payment</option>
                      <option value="PROCESSING">Processing</option>
                      <option value="SHIPPED">Shipped</option>
                      <option value="DELIVERED">Delivered</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                    <select
                      value={ordFilters.payment_status}
                      onChange={(e) => setOrdFilters((p) => ({ ...p, payment_status: e.target.value }))}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    >
                      <option value="all">All Payment Statuses</option>
                      <option value="PAID">Paid (Verified)</option>
                      <option value="PENDING">Pending</option>
                      <option value="FAILED">Failed</option>
                    </select>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Order Number</th>
                          <th className="px-5 py-3">Customer</th>
                          <th className="px-5 py-3">Date</th>
                          <th className="px-5 py-3">Items</th>
                          <th className="px-5 py-3">Total Amount</th>
                          <th className="px-5 py-3">Payment</th>
                          <th className="px-5 py-3">Fulfillment</th>
                          <th className="px-5 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {orders.map((o) => (
                          <tr key={o.order_number} className="hover:bg-slate-50/70">
                            <td className="px-5 py-3 font-mono text-xs font-bold">{o.order_number}</td>
                            <td className="px-5 py-3">
                              <div className="font-semibold">{o.shipping_name || o.user?.username || 'Customer'}</div>
                              <div className="text-xs text-slate-500">{o.user?.email || o.shipping_phone || ''}</div>
                            </td>
                            <td className="px-5 py-3 text-xs">{formatAdminDate(o.created_at)}</td>
                            <td className="px-5 py-3 text-xs">{(o.items || []).length} items</td>
                            <td className="px-5 py-3 font-bold">
                              ₹{Number(o.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="px-5 py-3"><PaymentBadge status={o.payment_status} /></td>
                            <td className="px-5 py-3">
                              <OrderStatusBadge status={o.status} />
                              {o.shiprocket_awb && (
                                <div className="mt-0.5 font-mono text-[11px] text-slate-500">AWB: {o.shiprocket_awb}</div>
                              )}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setOrderModalNumber(o.order_number)}
                                className="cursor-pointer rounded-md border border-slate-200 px-3 py-1 text-xs font-semibold hover:bg-slate-100"
                              >
                                Inspect
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 5: CUSTOMERS */}
              {activeTab === 'customers' && (
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-6 py-4">
                    <h2 className="text-base font-bold">Customer Accounts ({customers.length})</h2>
                    <p className="text-xs text-slate-500">Verified account profiles and purchase history</p>
                  </div>
                  <div className="border-b border-slate-200 bg-slate-50 px-6 py-3 max-sm:px-4">
                    <input
                      type="text"
                      value={custSearch}
                      onChange={(e) => setCustSearch(e.target.value)}
                      placeholder="Search by name, email, phone..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-slate-900 sm:w-72"
                    />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Customer</th>
                          <th className="px-5 py-3">Email</th>
                          <th className="px-5 py-3">Phone</th>
                          <th className="px-5 py-3">Total Orders</th>
                          <th className="px-5 py-3">Verified Spend</th>
                          <th className="px-5 py-3">Registered Date</th>
                          <th className="px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {customers.map((c) => (
                          <tr key={c.id || c.email}>
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                                  {(c.name || 'C')[0].toUpperCase()}
                                </div>
                                <span className="font-semibold">{c.name}</span>
                              </div>
                            </td>
                            <td className="px-5 py-3 text-xs">{c.email}</td>
                            <td className="px-5 py-3 text-xs">{c.phone || '—'}</td>
                            <td className="px-5 py-3 text-xs"><strong>{c.orders_count}</strong> orders</td>
                            <td className="px-5 py-3 font-bold">
                              ₹{Number(c.total_spent).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="px-5 py-3 text-xs">{c.date_joined || '—'}</td>
                            <td className="px-5 py-3">
                              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${c.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                                {c.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 6: INVENTORY */}
              {activeTab === 'inventory' && (
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-6 py-4">
                    <h2 className="text-base font-bold">Inventory Variants ({inventory.length})</h2>
                    <p className="text-xs text-slate-500">Real-time stock quantities, thresholds, and replenishment adjustments</p>
                  </div>
                  <div className="flex flex-wrap gap-3 border-b border-slate-200 bg-slate-50 px-6 py-3 max-sm:px-4">
                    <input
                      type="text"
                      value={invFilters.search}
                      onChange={(e) => setInvFilters((p) => ({ ...p, search: e.target.value }))}
                      placeholder="Search SKU, item, color..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-slate-900 sm:w-60"
                    />
                    <select
                      value={invFilters.status}
                      onChange={(e) => setInvFilters((p) => ({ ...p, status: e.target.value }))}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    >
                      <option value="all">All Stock Variants</option>
                      <option value="low">Low Stock Alerts (&le; Threshold)</option>
                      <option value="out">Out of Stock (Zero Units)</option>
                    </select>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Product Name</th>
                          <th className="px-5 py-3">SKU</th>
                          <th className="px-5 py-3">Size</th>
                          <th className="px-5 py-3">Color</th>
                          <th className="px-5 py-3">Available Units</th>
                          <th className="px-5 py-3">Threshold</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {inventory.map((v) => (
                          <tr key={v.id}>
                            <td className="px-5 py-3 font-semibold">{v.product_name}</td>
                            <td className="px-5 py-3"><code className="rounded bg-slate-100 px-2 py-0.5 text-xs">{v.sku}</code></td>
                            <td className="px-5 py-3"><span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold">{v.size}</span></td>
                            <td className="px-5 py-3 text-xs">{v.color_name || 'Standard'}</td>
                            <td className="px-5 py-3 font-bold">{v.stock_quantity}</td>
                            <td className="px-5 py-3 text-xs">{v.low_stock_threshold}</td>
                            <td className="px-5 py-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  v.is_out_of_stock
                                    ? 'bg-red-100 text-red-800'
                                    : v.is_low_stock
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {v.is_out_of_stock ? 'Out of Stock' : v.is_low_stock ? 'Low Stock' : 'In Stock'}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setStockModal({
                                    id: v.id,
                                    label: `${v.product_name} (${v.size})`,
                                    qty: v.stock_quantity,
                                  });
                                  setAdjQty(String(v.stock_quantity));
                                  setAdjErr('');
                                }}
                                className="cursor-pointer rounded border border-slate-200 px-3 py-1 text-xs font-semibold hover:bg-slate-50"
                              >
                                Adjust
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 7: REVIEWS */}
              {activeTab === 'reviews' && (
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-6 py-4">
                    <h2 className="text-base font-bold">Review Moderation ({reviews.length})</h2>
                    <p className="text-xs text-slate-500">Moderate customer ratings, feedback, and published testimonials</p>
                  </div>
                  <div className="border-b border-slate-200 bg-slate-50 px-6 py-3">
                    <select
                      value={revStatus}
                      onChange={(e) => setRevStatus(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    >
                      <option value="all">All Reviews</option>
                      <option value="pending">Pending Approval</option>
                      <option value="approved">Approved</option>
                    </select>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Product</th>
                          <th className="px-5 py-3">Customer</th>
                          <th className="px-5 py-3">Rating</th>
                          <th className="px-5 py-3">Comment</th>
                          <th className="px-5 py-3">Date</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {reviews.map((r) => (
                          <tr key={r.id}>
                            <td className="px-5 py-3 font-semibold">{r.product_name || r.product?.name || 'Product'}</td>
                            <td className="px-5 py-3 text-xs">{r.user_name || r.user?.username || 'Anonymous'}</td>
                            <td className="px-5 py-3">{'★'.repeat(r.rating || 5)}</td>
                            <td className="max-w-[280px] px-5 py-3 text-xs">
                              <div className="font-semibold text-slate-900">{r.title}</div>
                              <div className="text-slate-500">{r.comment}</div>
                            </td>
                            <td className="px-5 py-3 text-xs">{formatAdminDate(r.created_at)}</td>
                            <td className="px-5 py-3">
                              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${r.is_approved ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                                {r.is_approved ? 'Approved' : 'Pending'}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-right">
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await fetchWithAuth(`/api/admin/reviews/${r.id}/`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ is_approved: !r.is_approved }),
                                    });
                                    if (res.ok) {
                                      notify('Review status updated.');
                                      loadActiveTab();
                                    }
                                  }}
                                  className="cursor-pointer rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold"
                                >
                                  {r.is_approved ? 'Hide' : 'Approve'}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!window.confirm('Permanently remove this customer review?')) return;
                                    const res = await fetchWithAuth(`/api/admin/reviews/${r.id}/`, { method: 'DELETE' });
                                    if (res.ok) {
                                      notify('Review removed.');
                                      loadActiveTab();
                                    }
                                  }}
                                  className="cursor-pointer rounded border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700"
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 8: DISCOUNTS */}
              {activeTab === 'discounts' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h2 className="text-base font-bold">Store Discounts &amp; Promo Codes ({DISCOUNTS_DATA.length})</h2>
                  <p className="mb-4 text-xs text-slate-500">
                    Configured checkout coupon vouchers applied during customer order placement
                  </p>
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Coupon Code</th>
                          <th className="px-4 py-3">Type</th>
                          <th className="px-4 py-3">Value</th>
                          <th className="px-4 py-3">Min. Spend</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Description</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {DISCOUNTS_DATA.map((d) => (
                          <tr key={d.code}>
                            <td className="px-4 py-3">
                              <strong className="rounded bg-slate-100 px-2.5 py-1 font-mono text-xs">{d.code}</strong>
                            </td>
                            <td className="px-4 py-3 text-xs">{d.type}</td>
                            <td className="px-4 py-3 font-bold text-emerald-700">{d.value}</td>
                            <td className="px-4 py-3 text-xs">{d.min_order}</td>
                            <td className="px-4 py-3">
                              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                {d.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500">{d.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 9: REPORTS */}
              {activeTab === 'reports' && reports && (
                <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold">Executive Sales &amp; Inventory Reports</h2>
                      <p className="text-xs text-slate-500">Verified order turnover, top-performing products and stock health</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.open(buildApiUrl('/api/admin/export-orders-csv/'), '_blank')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-4 w-4" /> Export All Orders (CSV)
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <div className="text-xs font-semibold text-slate-500">Total Store Orders</div>
                      <div className="mt-1 text-2xl font-extrabold">{reports.total_orders || 0}</div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <div className="text-xs font-semibold text-slate-500">Verified Paid Sales</div>
                      <div className="mt-1 text-2xl font-extrabold">
                        ₹{Number(reports.verified_paid_sales || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <div className="text-xs font-semibold text-slate-500">Average Order Value</div>
                      <div className="mt-1 text-2xl font-extrabold">
                        ₹
                        {reports.total_orders > 0
                          ? (reports.verified_paid_sales / reports.total_orders).toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })
                          : '0.00'}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-3 text-sm font-bold">Best Selling Garments</h3>
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                          <tr>
                            <th className="px-4 py-3">Product Name</th>
                            <th className="px-4 py-3">Units Ordered</th>
                            <th className="px-4 py-3">Gross Verified Volume</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {(reports.best_selling_products || []).length === 0 ? (
                            <tr>
                              <td colSpan={3} className="py-6 text-center text-xs text-slate-400">
                                No verified sales logged yet.
                              </td>
                            </tr>
                          ) : (
                            (reports.best_selling_products || []).map((p, i) => (
                              <tr key={i}>
                                <td className="px-4 py-3 font-semibold">{p.product_name || p.product__name || 'Product'}</td>
                                <td className="px-4 py-3 text-xs">{p.units_sold || p.total_qty || 0} units</td>
                                <td className="px-4 py-3 font-bold">
                                  ₹{Number(p.gross_sales || p.total_revenue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 10: SEO & INDEXING */}
              {activeTab === 'seo' && seoHealth && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Indexable URLs</div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">
                        {seoHealth.counts?.indexable_urls ?? 0}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Sitemap URL count: {seoHealth.counts?.sitemap_urls ?? 0}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Published Products</div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">
                        {seoHealth.counts?.active_products ?? 0}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        In stock: {seoHealth.counts?.in_stock_products ?? 0} &bull; Archived: {seoHealth.counts?.archived_products ?? 0}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Schema &amp; Duplicate Audit</div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">
                        {(seoHealth.counts?.invalid_schema_count ?? 0) + (seoHealth.counts?.duplicate_descriptions_count ?? 0)}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Invalid schema: {seoHealth.counts?.invalid_schema_count ?? 0} &bull; Dup descriptions: {seoHealth.counts?.duplicate_descriptions_count ?? 0}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Audit Warnings &amp; Links</div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">
                        {(seoHealth.issues || []).length}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Broken images: {seoHealth.counts?.broken_images_count ?? 0} &bull; Missing meta: {seoHealth.counts?.missing_metadata_count ?? 0}
                      </div>
                    </div>
                  </div>

                  {/* Integration Status */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 text-sm font-bold text-slate-900">Search Console, Analytics &amp; Merchant Feed Status</h2>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                        <div className="font-bold text-slate-800">Google Analytics 4 (VITE_GA_MEASUREMENT_ID)</div>
                        <div className="mt-1 text-slate-600">
                          {getAnalyticsMeasurementIdStatus().configured
                            ? `Configured (${getAnalyticsMeasurementIdStatus().maskedId})`
                            : 'Not set in environment (tracking paused safely)'}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                        <div className="font-bold text-slate-800">GSC Verification Meta Token</div>
                        <div className="mt-1 text-slate-600">
                          {String(import.meta.env.VITE_GOOGLE_SITE_VERIFICATION || '').trim()
                            ? 'Configured via VITE_GOOGLE_SITE_VERIFICATION'
                            : 'Not set (DNS TXT or env token pending)'}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                        <div className="font-bold text-slate-800">Merchant Center XML Feed</div>
                        <a
                          href={seoHealth.endpoints?.merchant_feed_xml || '/api/seo/merchant-feed.xml'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                        >
                          Open /api/seo/merchant-feed.xml <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Audit Alerts */}
                  {(seoHealth.issues || []).length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <h2 className="mb-3 text-sm font-bold text-slate-900">Catalog &amp; Indexing Diagnostics</h2>
                      <div className="space-y-2">
                        {seoHealth.issues.map((issue) => (
                          <div
                            key={issue.code}
                            className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                              issue.severity === 'critical'
                                ? 'border-red-200 bg-red-50 text-red-800'
                                : issue.severity === 'warning'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-slate-200 bg-slate-50 text-slate-700'
                            }`}
                          >
                            <span className="mr-2 font-bold uppercase">[{issue.severity}]</span>
                            {issue.message}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* URL Lists */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <div className="border-b border-slate-200 px-5 py-3.5">
                        <h3 className="text-sm font-bold text-slate-900">Indexable Public URLs</h3>
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                        {(seoHealth.indexable_urls || []).map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs">
                            <span className="truncate font-mono text-slate-700">{item.url}</span>
                            <span className="shrink-0 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              {item.type}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <div className="border-b border-slate-200 px-5 py-3.5">
                        <h3 className="text-sm font-bold text-slate-900">Protected Noindex Routes</h3>
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                        {(seoHealth.noindex_routes || []).map((r) => (
                          <div key={r} className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs">
                            <span className="font-mono text-slate-700">{r}</span>
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              noindex, nofollow
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 11: SETTINGS */}
              {activeTab === 'settings' && (
                <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
                  <div>
                    <h2 className="text-base font-bold">Store Configuration &amp; General Settings</h2>
                    <p className="text-xs text-slate-500">
                      Brand identity, currency standards, and payment gateway infrastructure
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Brand Name</label>
                      <input type="text" readOnly value="MEN'S CHOICE" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Primary Currency</label>
                      <input type="text" readOnly value="INR (₹) — Indian Rupee" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Support Email</label>
                      <input type="text" defaultValue="support@menschoice.com" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Contact Phone</label>
                      <input type="text" defaultValue="+91 98765 43210" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <div>
                      <div className="text-sm font-bold">Razorpay Payment Gateway</div>
                      <div className="text-xs text-slate-500">Webhook: /api/payments/webhook/</div>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      Operational (Test Mode)
                    </span>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => notify('Store settings saved successfully.')}
                      className="cursor-pointer rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Save Store Settings
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Product Create/Edit Modal */}
      {productModalId !== undefined && (
        <ProductModal
          productId={productModalId}
          categories={categories}
          onClose={() => setProductModalId(undefined)}
          onSaved={() => {
            setProductModalId(undefined);
            loadActiveTab();
          }}
          notify={notify}
        />
      )}

      {/* Order Detail Modal */}
      {orderModalNumber && (
        <OrderDetailModal
          orderNumber={orderModalNumber}
          onClose={() => setOrderModalNumber(null)}
          onUpdated={() => loadActiveTab()}
          notify={notify}
        />
      )}

      {/* Add Category Modal */}
      {catModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setCatModalOpen(false);
          }}
          className="fixed inset-0 z-[2100] flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-[460px] overflow-y-auto rounded-xl bg-white p-6 shadow-2xl max-sm:p-4">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold">Add New Category</h3>
              <button type="button" onClick={() => setCatModalOpen(false)} className="cursor-pointer p-1">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCategory} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Category Name *</label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Formal Trousers"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Description</label>
                <textarea
                  rows={2}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {catErr && <div className="text-xs text-red-600">{catErr}</div>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCatModalOpen(false)} className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold">
                  Cancel
                </button>
                <button type="submit" disabled={savingCat} className="cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                  {savingCat ? 'Creating...' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjust Modal */}
      {stockModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setStockModal(null);
          }}
          className="fixed inset-0 z-[2100] flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-[440px] overflow-y-auto rounded-xl bg-white p-6 shadow-2xl max-sm:p-4">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold">Adjust Stock Level</h3>
              <button type="button" onClick={() => setStockModal(null)} className="cursor-pointer p-1">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleStockAdjustSubmit} className="space-y-3">
              <p className="text-xs text-slate-500">
                Adjusting inventory for: <strong>{stockModal.label}</strong>
              </p>
              <div>
                <label className="mb-1 block text-xs font-semibold">New Available Quantity *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={adjQty}
                  onChange={(e) => setAdjQty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Reason</label>
                <select
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="RESTOCK">Replenishment / Restock</option>
                  <option value="COUNT_ADJUSTMENT">Physical Inventory Count</option>
                  <option value="DAMAGED">Damaged / Defect Removal</option>
                  <option value="RETURN">Customer Return Restock</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Notes</label>
                <input
                  type="text"
                  value={adjNotes}
                  onChange={(e) => setAdjNotes(e.target.value)}
                  placeholder="e.g. Warehouse rack B4 audit"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {adjErr && <div className="text-xs text-red-600">{adjErr}</div>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setStockModal(null)} className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold">
                  Cancel
                </button>
                <button type="submit" disabled={savingAdj} className="cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                  {savingAdj ? 'Saving...' : 'Apply Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Toast Container */}
      <div className="fixed bottom-6 right-6 z-[3000] flex flex-col gap-2 max-sm:bottom-4 max-sm:left-4 max-sm:right-4">
        {adminToasts.map((t) => (
          <div
            key={t.id}
            className="flex items-center gap-2.5 rounded-lg bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-xl"
          >
            <Check className="h-4 w-4 text-emerald-400" />
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
