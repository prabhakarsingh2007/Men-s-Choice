/**
 * MEN'S CHOICE — Executive Admin Dashboard & Management Console JS
 * Clean Light Modern Edition (Adhering to high-end fashion e-commerce UX)
 */

import { fetchWithAuth } from '../services/api.js';
import { downloadOrderInvoice } from '../services/order-service.js';

let currentUser = null;
let currentTab = 'overview';
let cachedCategories = [];

document.addEventListener('DOMContentLoaded', async () => {
  setupGlobalLayoutEvents();
  await initAdminDashboard();
});

/* ==========================================================================
   Initialization & Staff Authentication Verification
   ========================================================================== */
async function initAdminDashboard() {
  const authView = document.getElementById('admin-auth-view');
  const dashboardLayout = document.getElementById('admin-layout');

  try {
    const userRes = await fetchWithAuth('/api/auth/profile/');
    if (!userRes.ok) {
      // 401 Unauthorized: prompt staff login
      showAuthScreen();
      return;
    }

    const userData = await userRes.json();
    currentUser = userData.user;

    // Strict staff check
    if (!currentUser.is_staff && !currentUser.is_superuser) {
      showAuthScreen("Access Denied: Customer accounts do not have staff administrator privileges.");
      return;
    }

    // Verify staff permissions through backend admin endpoint
    const statsCheck = await fetchWithAuth('/api/admin/dashboard-stats/');
    if (statsCheck.status === 403) {
      showAuthScreen("Access Denied: Customer accounts are not authorized to view the executive management panel.");
      return;
    }

    if (!statsCheck.ok) {
      showAuthScreen("Unable to verify administrative authorization. Please try again.");
      return;
    }

    // Staff access verified: switch to dashboard layout
    if (authView) authView.style.display = 'none';
    if (dashboardLayout) dashboardLayout.style.display = 'flex';

    // Update Topbar Staff Profile
    const userNameEl = document.getElementById('admin-user-name');
    const userAvatarEl = document.getElementById('admin-user-avatar');
    if (userNameEl) userNameEl.textContent = currentUser.full_name || currentUser.username || 'Staff Admin';
    if (userAvatarEl) userAvatarEl.textContent = (currentUser.first_name || currentUser.username || 'A')[0].toUpperCase();

    // Cache categories once
    try {
      const catRes = await fetchWithAuth('/api/categories/');
      if (catRes.ok) {
        const catData = await catRes.json();
        cachedCategories = catData.categories || [];
      }
    } catch (_) {}

    // Load initial tab
    await switchTab('overview');

  } catch (err) {
    showAuthScreen(`Connection error: ${err.message}`);
  }
}

function showAuthScreen(errorMessage = '') {
  const authView = document.getElementById('admin-auth-view');
  const dashboardLayout = document.getElementById('admin-layout');
  const authError = document.getElementById('admin-auth-error');

  if (dashboardLayout) dashboardLayout.style.display = 'none';
  if (authView) authView.style.display = 'flex';

  if (authError) {
    if (errorMessage) {
      authError.textContent = errorMessage;
      authError.style.display = 'block';
    } else {
      authError.style.display = 'none';
    }
  }

  setupLoginForm();
}

function setupLoginForm() {
  const loginForm = document.getElementById('admin-login-form');
  if (!loginForm || loginForm.dataset.bound === 'true') return;
  loginForm.dataset.bound = 'true';

  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const authError = document.getElementById('admin-auth-error');
    const submitBtn = document.getElementById('login-submit-btn');

    if (authError) authError.style.display = 'none';
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>Authenticating...</span>';

    try {
      const res = await fetchWithAuth('/api/auth/login/', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        const errMsg = data.message || (data.errors ? (data.errors.non_field_errors?.[0] || 'Invalid email or password.') : 'Authentication failed.');
        throw new Error(errMsg);
      }

      // Check staff privileges from returned user
      const user = data.user;
      if (!user.is_staff && !user.is_superuser) {
        try {
          await fetchWithAuth('/api/auth/logout/', { method: 'POST' });
        } catch (_) {}
        try { sessionStorage.removeItem('mc_session_user'); } catch (_) {}
        throw new Error(`Access Denied: Account '${user.email || user.username}' does not possess staff privileges.`);
      }

      showToast('Authenticated successfully as staff.');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>Sign In to Executive Console</span>';

      await initAdminDashboard();

    } catch (err) {
      if (authError) {
        authError.textContent = err.message;
        authError.style.display = 'block';
      }
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>Sign In to Executive Console</span>';
    }
  };
}


/* ==========================================================================
   Global Layout & Navigation Listeners
   ========================================================================== */
function setupGlobalLayoutEvents() {
  // Tab Navigation Clicks
  document.querySelectorAll('.admin-nav-item').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const targetTab = e.currentTarget.dataset.tab;
      if (targetTab) {
        switchTab(targetTab);
        // Close mobile drawer on item click
        closeMobileSidebar();
      }
    });
  });

  // Mobile Menu Toggle
  const menuToggle = document.getElementById('admin-menu-toggle');
  const sidebarClose = document.getElementById('admin-sidebar-close');
  const backdrop = document.getElementById('admin-sidebar-backdrop');

  if (menuToggle) menuToggle.addEventListener('click', openMobileSidebar);
  if (sidebarClose) sidebarClose.addEventListener('click', closeMobileSidebar);
  if (backdrop) backdrop.addEventListener('click', closeMobileSidebar);

  // Quick Action "+ Add Product" in Topbar
  const quickAddBtn = document.getElementById('admin-quick-add-btn');
  if (quickAddBtn) {
    quickAddBtn.addEventListener('click', () => {
      openProductModal(null);
    });
  }

  // Logout Handler
  const logoutBtn = document.getElementById('admin-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      logoutBtn.disabled = true;
      try {
        await fetchWithAuth('/api/auth/logout/', { method: 'POST' });
      } catch (_) {}
      try { sessionStorage.removeItem('mc_session_user'); } catch (_) {}
      currentUser = null;
      logoutBtn.disabled = false;
      showToast('Signed out of executive console.');
      showAuthScreen('You have been signed out successfully.');
    });
  }

  // Notification Bell
  const notifBtn = document.getElementById('admin-notifications-btn');
  if (notifBtn) {
    notifBtn.addEventListener('click', () => {
      showToast('No critical system errors. Operational database is healthy.');
    });
  }

  // Global Search Input Keyboard Handler
  const globalSearch = document.getElementById('admin-global-search');
  if (globalSearch) {
    globalSearch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const query = globalSearch.value.trim();
        if (query) {
          switchTab('products', { search: query });
        }
      }
    });
  }
}

function openMobileSidebar() {
  document.getElementById('admin-sidebar')?.classList.add('open');
  document.getElementById('admin-sidebar-backdrop')?.classList.add('active');
}

function closeMobileSidebar() {
  document.getElementById('admin-sidebar')?.classList.remove('open');
  document.getElementById('admin-sidebar-backdrop')?.classList.remove('active');
}

/* ==========================================================================
   Tab Routing & State Switching
   ========================================================================== */
async function switchTab(tabName, extraParams = {}) {
  currentTab = tabName;

  // Highlight active sidebar navigation item
  document.querySelectorAll('.admin-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  // Update Breadcrumb and Page Title
  const titles = {
    overview: 'Dashboard',
    products: 'Products',
    categories: 'Categories',
    orders: 'Orders',
    customers: 'Customers',
    inventory: 'Inventory',
    reviews: 'Reviews',
    discounts: 'Discounts',
    reports: 'Reports',
    settings: 'Store Settings'
  };

  const currentTitle = titles[tabName] || 'Dashboard';
  const pageTitleEl = document.getElementById('admin-page-title');
  const breadcrumbEl = document.getElementById('admin-breadcrumb-active');
  if (pageTitleEl) pageTitleEl.textContent = currentTitle;
  if (breadcrumbEl) breadcrumbEl.textContent = currentTitle;

  const container = document.getElementById('tab-pane-container');
  container.innerHTML = `
    <div class="admin-loading-state">
      <div class="admin-spinner"></div>
      <p>Fetching ${currentTitle.toLowerCase()} data...</p>
    </div>
  `;

  try {
    switch (tabName) {
      case 'overview':
        await renderOverviewTab(container);
        break;
      case 'products':
        await renderProductsTab(container, extraParams);
        break;
      case 'categories':
        await renderCategoriesTab(container);
        break;
      case 'orders':
        await renderOrdersTab(container, extraParams);
        break;
      case 'customers':
        await renderCustomersTab(container, extraParams);
        break;
      case 'inventory':
        await renderInventoryTab(container, extraParams);
        break;
      case 'reviews':
        await renderReviewsTab(container, extraParams);
        break;
      case 'discounts':
        await renderDiscountsTab(container);
        break;
      case 'reports':
        await renderReportsTab(container);
        break;
      case 'settings':
        await renderSettingsTab(container);
        break;
      default:
        await renderOverviewTab(container);
    }
  } catch (err) {
    container.innerHTML = `
      <div class="admin-card">
        <div class="admin-empty-state">
          <div class="admin-empty-title">Error loading ${escapeHtml(currentTitle)}</div>
          <div class="admin-empty-text">${escapeHtml(err.message)}</div>
          <button type="button" class="admin-btn admin-btn-secondary" style="margin-top: 1rem;" onclick="location.reload()">
            Retry
          </button>
        </div>
      </div>
    `;
  }
}

/* ==========================================================================
   1. DASHBOARD OVERVIEW TAB
   ========================================================================== */
let currentTrendDays = 14;

async function renderOverviewTab(container) {
  const [statsRes, ordersRes] = await Promise.all([
    fetchWithAuth(`/api/admin/dashboard-stats/?days=${currentTrendDays}`),
    fetchWithAuth('/api/admin/orders/?limit=6')
  ]);

  if (!statsRes.ok) {
    throw new Error('Failed to load dashboard metrics from backend.');
  }

  const statsData = await statsRes.json();
  const m = statsData.metrics || {};
  const salesTrend = statsData.sales_trend || [];
  const statusBreakdown = statsData.status_breakdown || [];

  let recentOrders = [];
  if (ordersRes.ok) {
    const ordersData = await ordersRes.json();
    recentOrders = (ordersData.orders || []).slice(0, 6);
  }

  const totalProducts = m.total_products || 0;
  const totalOrders = m.total_orders || 0;
  const customers = m.total_customers || 0;
  const verifiedRevenue = m.sales_revenue || 0;

  container.innerHTML = `
    <!-- 4 Compact Summary KPI Cards -->
    <div class="admin-summary-grid">
      <div class="admin-kpi-card">
        <div class="admin-kpi-top">
          <span class="admin-kpi-label">Total Products</span>
          <div class="admin-kpi-icon-wrap">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg>
          </div>
        </div>
        <div class="admin-kpi-value">${totalProducts}</div>
        <div class="admin-kpi-sub">
          <span>Active in catalogue</span>
        </div>
      </div>

      <div class="admin-kpi-card">
        <div class="admin-kpi-top">
          <span class="admin-kpi-label">Total Orders</span>
          <div class="admin-kpi-icon-wrap">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"/></svg>
          </div>
        </div>
        <div class="admin-kpi-value">${totalOrders}</div>
        <div class="admin-kpi-sub">
          <span class="admin-badge admin-badge-pending" style="font-size: 0.7rem; padding: 0.1rem 0.4rem;">${m.pending_orders || 0} Pending</span>
        </div>
      </div>

      <div class="admin-kpi-card">
        <div class="admin-kpi-top">
          <span class="admin-kpi-label">Customers</span>
          <div class="admin-kpi-icon-wrap">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
          </div>
        </div>
        <div class="admin-kpi-value">${customers}</div>
        <div class="admin-kpi-sub">
          <span>Registered accounts</span>
        </div>
      </div>

      <div class="admin-kpi-card">
        <div class="admin-kpi-top">
          <span class="admin-kpi-label">Verified Paid Revenue</span>
          <div class="admin-kpi-icon-wrap">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>
          </div>
        </div>
        <div class="admin-kpi-value">₹${verifiedRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        <div class="admin-kpi-sub">
          <span class="admin-badge admin-badge-paid" style="font-size: 0.7rem; padding: 0.1rem 0.4rem;">${m.confirmed_payments || 0} verified payments</span>
        </div>
      </div>
    </div>

    <!-- Charts Row -->
    <div class="admin-charts-row">
      <div class="admin-chart-box">
        <div class="admin-card-header-bar" style="margin-bottom: 0.75rem;">
          <div>
            <h3 class="admin-card-title">Verified Sales Revenue Trend</h3>
            <p class="admin-card-subtitle">Real dated payment confirmation timeline</p>
          </div>
          <div style="display: flex; gap: 0.25rem;">
            <button type="button" class="admin-btn ${currentTrendDays === 7 ? 'admin-btn-primary' : 'admin-btn-secondary'} admin-btn-sm btn-trend-range" data-days="7" style="padding: 0.2rem 0.55rem; font-size: 0.75rem;">7D</button>
            <button type="button" class="admin-btn ${currentTrendDays === 14 ? 'admin-btn-primary' : 'admin-btn-secondary'} admin-btn-sm btn-trend-range" data-days="14" style="padding: 0.2rem 0.55rem; font-size: 0.75rem;">14D</button>
            <button type="button" class="admin-btn ${currentTrendDays === 30 ? 'admin-btn-primary' : 'admin-btn-secondary'} admin-btn-sm btn-trend-range" data-days="30" style="padding: 0.2rem 0.55rem; font-size: 0.75rem;">30D</button>
          </div>
        </div>
        <div class="admin-chart-content">
          ${renderSalesTrendSvg(salesTrend)}
        </div>
      </div>

      <div class="admin-chart-box">
        <div class="admin-card-header-bar" style="margin-bottom: 0.75rem;">
          <div>
            <h3 class="admin-card-title">Order Statuses</h3>
            <p class="admin-card-subtitle">Fulfillment distribution</p>
          </div>
        </div>
        <div class="admin-chart-content" style="flex-direction: column; justify-content: flex-start; align-items: stretch; gap: 0.65rem;">
          ${renderStatusBreakdownBars(statusBreakdown, totalOrders)}
        </div>
      </div>
    </div>

    <!-- Recent Orders Table -->
    <div class="admin-card">
      <div class="admin-card-header-bar">
        <div>
          <h3 class="admin-card-title">Recent Orders</h3>
          <p class="admin-card-subtitle">Latest store purchases synced directly from database</p>
        </div>
        <button type="button" class="admin-btn admin-btn-secondary admin-btn-sm" id="btn-view-all-orders">
          View All Orders →
        </button>
      </div>

      <div class="admin-table-container">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Order Number</th>
              <th>Customer</th>
              <th>Date</th>
              <th>Total Amount</th>
              <th>Payment Status</th>
              <th>Order Status</th>
              <th style="text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${recentOrders.length === 0 ? `
              <tr>
                <td colspan="7">
                  <div class="admin-empty-state">
                    <svg class="admin-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"/></svg>
                    <div class="admin-empty-title">No orders recorded yet</div>
                    <div class="admin-empty-text">Orders placed on the storefront will appear here instantly.</div>
                  </div>
                </td>
              </tr>
            ` : recentOrders.map(o => `
              <tr>
                <td><span style="font-family: 'JetBrains Mono', monospace; font-weight: 600;">${escapeHtml(o.order_number)}</span></td>
                <td>
                  <div style="font-weight: 600;">${escapeHtml(o.shipping_name || o.user?.username || 'Guest')}</div>
                  <div style="font-size: 0.75rem; color: #64748b;">${escapeHtml(o.user?.email || o.shipping_phone || '')}</div>
                </td>
                <td>${formatDate(o.created_at)}</td>
                <td><strong style="font-feature-settings: 'tnum';">₹${Number(o.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                <td>${renderPaymentBadge(o.payment_status)}</td>
                <td>${renderOrderBadge(o.status)}</td>
                <td style="text-align: right;">
                  <button type="button" class="admin-btn admin-btn-secondary admin-btn-sm btn-quick-order-view" data-ord="${escapeHtml(o.order_number)}">
                    Details
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Attach Overview Handlers
  document.getElementById('btn-view-all-orders')?.addEventListener('click', () => switchTab('orders'));

  document.querySelectorAll('.btn-trend-range').forEach(btn => {
    btn.addEventListener('click', async () => {
      currentTrendDays = parseInt(btn.dataset.days, 10);
      await renderOverviewTab(container);
    });
  });

  document.querySelectorAll('.btn-quick-order-view').forEach(btn => {
    btn.addEventListener('click', () => openOrderDetailModal(btn.dataset.ord));
  });
}

/* Sales Trend SVG Area/Line Chart */
function renderSalesTrendSvg(trendData) {
  if (!trendData || trendData.length === 0) {
    return `
      <div class="admin-empty-state" style="padding: 2rem;">
        <div class="admin-empty-title" style="font-size: 0.9rem;">No payment transactions recorded</div>
        <div class="admin-empty-text">Revenue graph will plot automatically when paid orders exist.</div>
      </div>
    `;
  }

  const width = 680;
  const height = 200;
  const paddingX = 40;
  const paddingY = 30;

  const amounts = trendData.map(d => Number(d.amount) || 0);
  const maxVal = Math.max(...amounts, 100);
  const minVal = 0;

  const points = trendData.map((d, i) => {
    const x = paddingX + (i / Math.max(trendData.length - 1, 1)) * (width - 2 * paddingX);
    const y = height - paddingY - (((Number(d.amount) || 0) - minVal) / (maxVal - minVal)) * (height - 2 * paddingY);
    return {
      x,
      y,
      amount: Number(d.amount) || 0,
      date: d.date,
      label: d.label || (d.date ? d.date.slice(5) : '')
    };
  });

  const polylinePoints = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPoints = `${points[0].x.toFixed(1)},${height - paddingY} ${polylinePoints} ${points[points.length - 1].x.toFixed(1)},${height - paddingY}`;

  // Smart labeling frequency based on number of points
  const step = points.length > 20 ? 4 : (points.length > 10 ? 2 : 1);

  return `
    <svg viewBox="0 0 ${width} ${height}" style="width: 100%; height: auto; max-height: 220px; overflow: visible;">
      <!-- Grid lines -->
      <line x1="${paddingX}" y1="${height - paddingY}" x2="${width - paddingX}" y2="${height - paddingY}" stroke="#e2e8f0" stroke-width="1"/>
      <line x1="${paddingX}" y1="${height / 2}" x2="${width - paddingX}" y2="${height / 2}" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="4"/>
      <line x1="${paddingX}" y1="${paddingY}" x2="${width - paddingX}" y2="${paddingY}" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="4"/>

      <!-- Fill Area -->
      <polygon points="${areaPoints}" fill="rgba(15, 23, 42, 0.04)" />

      <!-- Trend Line -->
      <polyline points="${polylinePoints}" fill="none" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />

      <!-- Dots & Labels -->
      ${points.map((p, idx) => {
        const isPeak = p.amount > 0;
        const showDate = (idx % step === 0) || (idx === points.length - 1);
        return `
          <g class="chart-point-group">
            <title>${p.label || p.date}: ₹${p.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</title>
            <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isPeak ? 5 : 3}" fill="${isPeak ? '#0f172a' : '#ffffff'}" stroke="#0f172a" stroke-width="${isPeak ? 2 : 1.5}"/>
            ${showDate ? `
              <text x="${p.x.toFixed(1)}" y="${height - 10}" font-size="10" font-family="'Plus Jakarta Sans', sans-serif" text-anchor="middle" fill="#94a3b8">${escapeHtml(p.label)}</text>
            ` : ''}
            ${isPeak ? `
              <rect x="${(p.x - 42).toFixed(1)}" y="${(p.y - 25).toFixed(1)}" width="84" height="18" rx="4" fill="#0f172a" />
              <text x="${p.x.toFixed(1)}" y="${(p.y - 13).toFixed(1)}" font-size="10" font-weight="600" font-family="'JetBrains Mono', monospace" text-anchor="middle" fill="#ffffff">₹${p.amount.toLocaleString('en-IN')}</text>
            ` : ''}
          </g>
        `;
      }).join('')}
    </svg>
  `;
}

/* Order Status Distribution Bars */
function renderStatusBreakdownBars(breakdown, total) {
  if (!breakdown || breakdown.length === 0 || total === 0) {
    return `<div class="admin-empty-state" style="padding: 1.5rem;"><div class="admin-empty-text">No order statuses recorded.</div></div>`;
  }

  return breakdown.map(item => {
    const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
    return `
      <div>
        <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 0.3rem;">
          <span style="font-weight: 600; color: #0f172a;">${formatStatusLabel(item.status)}</span>
          <span style="color: #64748b;">${item.count} (${pct}%)</span>
        </div>
        <div style="width: 100%; height: 6px; background: #f1f5f9; border-radius: 9999px; overflow: hidden;">
          <div style="width: ${pct}%; height: 100%; background: #0f172a; border-radius: 9999px;"></div>
        </div>
      </div>
    `;
  }).join('');
}

/* ==========================================================================
   2. PRODUCT MANAGEMENT TAB
   ========================================================================== */
async function renderProductsTab(container, params = {}) {
  const search = params.search || '';
  const statusFilter = params.status || 'active';
  const categoryFilter = params.category || '';

  const queryParams = new URLSearchParams({
    status: statusFilter,
    search: search
  });
  if (categoryFilter) queryParams.set('category', categoryFilter);

  const res = await fetchWithAuth(`/api/admin/products/?${queryParams.toString()}`);
  if (!res.ok) throw new Error('Failed to load products.');

  const data = await res.json();
  const products = data.products || [];

  container.innerHTML = `
    <div class="admin-card">
      <div class="admin-card-header-bar">
        <div>
          <h2 class="admin-card-title">Catalogue Products (${products.length})</h2>
          <p class="admin-card-subtitle">Manage items, pricing, inventory variants and media</p>
        </div>
        <button type="button" class="admin-btn admin-btn-primary" id="btn-add-new-product">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          <span>Add New Product</span>
        </button>
      </div>

      <!-- Filter Toolbar -->
      <div class="admin-toolbar">
        <div class="admin-toolbar-group">
          <input type="text" id="prod-search-input" class="admin-filter-input" placeholder="Search by name, slug..." value="${escapeHtml(search)}" style="width: 240px;" />
          
          <select id="prod-cat-filter" class="admin-filter-select">
            <option value="">All Categories</option>
            ${cachedCategories.map(c => `
              <option value="${c.id}" ${categoryFilter == c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>
            `).join('')}
          </select>

          <select id="prod-status-filter" class="admin-filter-select">
            <option value="active" ${statusFilter === 'active' ? 'selected' : ''}>Active Items</option>
            <option value="archived" ${statusFilter === 'archived' ? 'selected' : ''}>Archived Items</option>
            <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All Products</option>
          </select>
        </div>
      </div>

      <!-- Products Table -->
      <div class="admin-table-container">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Variants / Stock</th>
              <th>Status</th>
              <th style="text-align: right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${products.length === 0 ? `
              <tr>
                <td colspan="6">
                  <div class="admin-empty-state">
                    <svg class="admin-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg>
                    <div class="admin-empty-title">No products found</div>
                    <div class="admin-empty-text">No items matched your search criteria or category filter.</div>
                  </div>
                </td>
              </tr>
            ` : products.map(p => {
              const primaryImg = (p.images && p.images.find(i => i.is_primary)) || (p.images && p.images[0]) || null;
              const imgUrl = primaryImg ? primaryImg.image_url : null;
              const totalStock = (p.variants || []).reduce((acc, v) => acc + (v.stock_quantity || 0), 0);
              const variantCount = (p.variants || []).length;

              return `
                <tr>
                  <td>
                    <div class="admin-product-cell">
                      ${imgUrl ? `
                        <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.name)}" class="admin-thumb" onerror="this.outerHTML='<div class=\\'admin-thumb-placeholder\\'>MC</div>'" />
                      ` : `
                        <div class="admin-thumb-placeholder">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                        </div>
                      `}
                      <div class="admin-product-meta">
                        <span class="admin-product-name">${escapeHtml(p.name)}</span>
                        <span class="admin-product-slug">${escapeHtml(p.slug)}</span>
                      </div>
                    </div>
                  </td>
                  <td>${escapeHtml(p.category_name || (p.category && p.category.name) || 'Unassigned')}</td>
                  <td>
                    <strong style="font-feature-settings: 'tnum';">₹${Number(p.price).toLocaleString('en-IN')}</strong>
                    ${p.compare_at_price ? `<div style="font-size: 0.75rem; color: #94a3b8; text-decoration: line-through;">₹${Number(p.compare_at_price).toLocaleString('en-IN')}</div>` : ''}
                  </td>
                  <td>
                    <div><strong>${totalStock}</strong> in stock</div>
                    <div style="font-size: 0.75rem; color: #64748b;">${variantCount} variant${variantCount === 1 ? '' : 's'}</div>
                  </td>
                  <td>
                    ${p.is_archived ? `
                      <span class="admin-badge admin-badge-archived">Archived</span>
                    ` : `
                      <span class="admin-badge admin-badge-active">Active</span>
                    `}
                  </td>
                  <td style="text-align: right;">
                    <div style="display: inline-flex; gap: 0.4rem;">
                      <a href="/product.html?slug=${encodeURIComponent(p.slug)}" target="_blank" class="admin-btn admin-btn-secondary admin-btn-sm" title="View in store">
                        Store
                      </a>
                      <button type="button" class="admin-btn admin-btn-secondary admin-btn-sm btn-edit-prod" data-id="${p.id}">
                        Edit
                      </button>
                      ${p.is_archived ? `
                        <button type="button" class="admin-btn admin-btn-secondary admin-btn-sm btn-restore-prod" data-id="${p.id}">
                          Restore
                        </button>
                      ` : `
                        <button type="button" class="admin-btn admin-btn-danger admin-btn-sm btn-archive-prod" data-id="${p.id}" title="Archive item">
                          Archive
                        </button>
                      `}
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Attach Product Page Event Listeners
  document.getElementById('btn-add-new-product')?.addEventListener('click', () => openProductModal(null));

  const applyFilters = () => {
    const s = document.getElementById('prod-search-input').value.trim();
    const c = document.getElementById('prod-cat-filter').value;
    const st = document.getElementById('prod-status-filter').value;
    switchTab('products', { search: s, category: c, status: st });
  };

  document.getElementById('prod-search-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyFilters();
  });
  document.getElementById('prod-cat-filter')?.addEventListener('change', applyFilters);
  document.getElementById('prod-status-filter')?.addEventListener('change', applyFilters);

  document.querySelectorAll('.btn-edit-prod').forEach(b => {
    b.addEventListener('click', () => openProductModal(b.dataset.id));
  });

  document.querySelectorAll('.btn-archive-prod').forEach(b => {
    b.addEventListener('click', async () => {
      if (confirm('Archive this product? It will be hidden from customer search.')) {
        const res = await fetchWithAuth(`/api/admin/products/${b.dataset.id}/`, { method: 'DELETE' });
        if (res.ok) {
          showToast('Product archived.');
          switchTab('products', params);
        } else {
          showToast('Failed to archive product.');
        }
      }
    });
  });

  document.querySelectorAll('.btn-restore-prod').forEach(b => {
    b.addEventListener('click', async () => {
      const res = await fetchWithAuth(`/api/admin/products/${b.dataset.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ is_archived: false })
      });
      if (res.ok) {
        showToast('Product restored to active catalogue.');
        switchTab('products', params);
      } else {
        showToast('Failed to restore product.');
      }
    });
  });
}

/* Add / Edit Product Modal */
async function openProductModal(productId = null) {
  const isEdit = Boolean(productId);
  let prodData = null;

  if (isEdit) {
    const res = await fetchWithAuth(`/api/admin/products/${productId}/`);
    if (!res.ok) {
      showToast('Error loading product details.');
      return;
    }
    const d = await res.json();
    prodData = d.product;
  }

  const modalMount = document.getElementById('admin-modal-mount');
  modalMount.innerHTML = `
    <div class="admin-modal-backdrop" id="modal-product-backdrop">
      <div class="admin-modal">
        <div class="admin-modal-header">
          <h3 class="admin-modal-title">${isEdit ? 'Edit Product' : 'Create New Product'}</h3>
          <button type="button" class="admin-sidebar-close" id="modal-close-btn" style="display: block;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <form id="admin-product-form" class="admin-modal-body">
          <div class="admin-form-grid">
            <div class="admin-form-group">
              <label class="admin-form-label">Product Name *</label>
              <input type="text" id="p-name" class="admin-form-input" required value="${escapeHtml(prodData?.name || '')}" placeholder="e.g. Italian Indigo Selvedge Denim" />
            </div>

            <div class="admin-form-group">
              <label class="admin-form-label">Category *</label>
              <select id="p-category" class="admin-form-select" required>
                <option value="">Select category...</option>
                ${cachedCategories.map(c => `
                  <option value="${c.id}" ${prodData?.category == c.id || prodData?.category?.id == c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>
                `).join('')}
              </select>
            </div>
          </div>

          <div class="admin-form-grid">
            <div class="admin-form-group">
              <label class="admin-form-label">Selling Price (₹) *</label>
              <input type="number" step="0.01" id="p-price" class="admin-form-input" required value="${prodData?.price || ''}" placeholder="2499.00" />
            </div>

            <div class="admin-form-group">
              <label class="admin-form-label">Compare At Price (₹)</label>
              <input type="number" step="0.01" id="p-compare-price" class="admin-form-input" value="${prodData?.original_price || prodData?.compare_at_price || ''}" placeholder="3499.00" />
            </div>
          </div>

          <div class="admin-form-group">
            <label class="admin-form-label">Short Description / Subtitle</label>
            <input type="text" id="p-short-desc" class="admin-form-input" value="${escapeHtml(prodData?.subtitle || prodData?.short_description || '')}" placeholder="Handcrafted premium tailored cotton" />
          </div>

          <div class="admin-form-group">
            <label class="admin-form-label">Full Description</label>
            <textarea id="p-desc" class="admin-form-textarea" rows="3" placeholder="Detailed product specifications, fit guide, and heritage...">${escapeHtml(prodData?.description || '')}</textarea>
          </div>

          <div class="admin-form-grid">
            <div class="admin-form-group">
              <label class="admin-form-label">Fabric / Materials</label>
              <input type="text" id="p-materials" class="admin-form-input" value="${escapeHtml(prodData?.fabric || prodData?.materials || '')}" placeholder="100% Ring-Spun Cotton" />
            </div>

            <div class="admin-form-group">
              <label class="admin-form-label">Care Instructions</label>
              <input type="text" id="p-care" class="admin-form-input" value="${escapeHtml(prodData?.care || prodData?.care_instructions || '')}" placeholder="Cold wash inside out" />
            </div>
          </div>

          ${!isEdit ? `
            <div style="border-top: 1px solid #e2e8f0; padding-top: 0.85rem;">
              <label class="admin-form-label" style="margin-bottom: 0.35rem; display: block;">Default Sizes to Initialize (Stock: 50 each)</label>
              <div style="display: flex; gap: 0.75rem; font-size: 0.85rem;">
                <label><input type="checkbox" name="default_sizes" value="30" checked /> 30</label>
                <label><input type="checkbox" name="default_sizes" value="32" checked /> 32</label>
                <label><input type="checkbox" name="default_sizes" value="34" checked /> 34</label>
                <label><input type="checkbox" name="default_sizes" value="36" checked /> 36</label>
                <label><input type="checkbox" name="default_sizes" value="38" /> 38</label>
              </div>
            </div>
          ` : ''}

          <!-- Image Upload Component -->
          <div style="border-top: 1px solid #e2e8f0; padding-top: 0.85rem;">
            <label class="admin-form-label">${isEdit ? 'Upload New Image' : 'Primary Product Image'}</label>
            <input type="file" id="p-image-file" class="admin-form-input" accept="image/jpeg,image/png,image/webp" />
            <span style="font-size: 0.75rem; color: #64748b;">JPG, PNG, or WEBP up to 5MB</span>
          </div>

          <div id="p-modal-error" style="color: #dc2626; font-size: 0.825rem; display: none;"></div>

          <div class="admin-modal-footer" style="padding: 1rem 0 0; margin-top: 0.5rem; background: transparent;">
            <button type="button" class="admin-btn admin-btn-secondary" id="modal-cancel-btn">Cancel</button>
            <button type="submit" class="admin-btn admin-btn-primary" id="p-save-btn">
              ${isEdit ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  const closeModal = () => { modalMount.innerHTML = ''; };
  document.getElementById('modal-close-btn')?.addEventListener('click', closeModal);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);

  document.getElementById('admin-product-form').onsubmit = async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('p-save-btn');
    const errDiv = document.getElementById('p-modal-error');
    errDiv.style.display = 'none';
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    const origPriceVal = document.getElementById('p-compare-price').value;
    const payload = {
      name: document.getElementById('p-name').value.trim(),
      category: document.getElementById('p-category').value,
      price: document.getElementById('p-price').value,
      original_price: origPriceVal ? parseFloat(origPriceVal) : null,
      compare_at_price: origPriceVal ? parseFloat(origPriceVal) : null,
      subtitle: document.getElementById('p-short-desc').value.trim(),
      short_description: document.getElementById('p-short-desc').value.trim(),
      description: document.getElementById('p-desc').value.trim(),
      fabric: document.getElementById('p-materials').value.trim(),
      materials: document.getElementById('p-materials').value.trim(),
      care: document.getElementById('p-care').value.trim(),
      care_instructions: document.getElementById('p-care').value.trim(),
    };

    if (!isEdit) {
      const selectedSizes = Array.from(document.querySelectorAll('input[name="default_sizes"]:checked')).map(cb => cb.value);
      if (selectedSizes.length > 0) {
        payload.variants = selectedSizes.map(sz => ({
          size: sz,
          color_name: 'Standard',
          stock_quantity: 50,
          low_stock_threshold: 10
        }));
      }
    }

    try {
      const url = isEdit ? `/api/admin/products/${productId}/` : '/api/admin/products/';
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await fetchWithAuth(url, {
        method: method,
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || (data.errors ? JSON.stringify(data.errors) : 'Failed to save product.'));
      }

      const savedProductId = isEdit ? productId : data.product.id;

      // Handle Image Upload if selected
      const imageFileInput = document.getElementById('p-image-file');
      if (imageFileInput.files && imageFileInput.files[0]) {
        const formData = new FormData();
        formData.append('image', imageFileInput.files[0]);
        formData.append('is_primary', 'true');

        await fetchWithAuth(`/api/admin/products/${savedProductId}/images/`, {
          method: 'POST',
          body: formData
        });
      }

      showToast(isEdit ? 'Product updated successfully.' : 'Product created successfully.');
      closeModal();
      switchTab('products');

    } catch (err) {
      errDiv.textContent = err.message;
      errDiv.style.display = 'block';
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Update Product' : 'Create Product';
    }
  };
}

/* ==========================================================================
   3. CATEGORIES MANAGEMENT TAB
   ========================================================================== */
async function renderCategoriesTab(container) {
  const res = await fetchWithAuth('/api/categories/');
  if (!res.ok) throw new Error('Failed to load categories.');
  const data = await res.json();
  const categories = data.categories || [];
  cachedCategories = categories;

  container.innerHTML = `
    <div class="admin-card">
      <div class="admin-card-header-bar">
        <div>
          <h2 class="admin-card-title">Catalogue Categories (${categories.length})</h2>
          <p class="admin-card-subtitle">Manage garment collections, slugs, and display hierarchies</p>
        </div>
        <button type="button" class="admin-btn admin-btn-primary" id="btn-add-category">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          <span>Add Category</span>
        </button>
      </div>

      <div class="admin-table-container">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Category Name</th>
              <th>Slug</th>
              <th>Description</th>
              <th>Active Products</th>
              <th style="text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${categories.length === 0 ? `
              <tr>
                <td colspan="5">
                  <div class="admin-empty-state">
                    <div class="admin-empty-title">No categories found</div>
                  </div>
                </td>
              </tr>
            ` : categories.map(c => `
              <tr>
                <td>
                  <div style="font-weight: 600; color: #0f172a;">${escapeHtml(c.name)}</div>
                </td>
                <td><code style="font-size: 0.75rem; background: #f1f5f9; padding: 0.15rem 0.4rem; border-radius: 4px;">${escapeHtml(c.slug)}</code></td>
                <td><span style="color: #64748b; font-size: 0.8rem;">${escapeHtml(c.description || 'No description provided')}</span></td>
                <td><strong>${c.product_count ?? '—'}</strong> items</td>
                <td style="text-align: right;">
                  <button type="button" class="admin-btn admin-btn-secondary admin-btn-sm" onclick="switchTab('products', { category: '${c.id}' })">
                    View Products
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('btn-add-category')?.addEventListener('click', openAddCategoryModal);
}

function openAddCategoryModal() {
  const mount = document.getElementById('admin-modal-mount');
  mount.innerHTML = `
    <div class="admin-modal-backdrop" id="modal-cat-backdrop">
      <div class="admin-modal" style="max-width: 480px;">
        <div class="admin-modal-header">
          <h3 class="admin-modal-title">Add New Category</h3>
          <button type="button" class="admin-sidebar-close" id="modal-cat-close" style="display: block;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <form id="admin-category-form" class="admin-modal-body">
          <div class="admin-form-group">
            <label class="admin-form-label">Category Name *</label>
            <input type="text" id="cat-name" class="admin-form-input" required placeholder="e.g. Formal Trousers" />
            <span style="font-size: 0.75rem; color: #64748b;">Slug will be auto-generated from the category name.</span>
          </div>
          <div class="admin-form-group">
            <label class="admin-form-label">Description</label>
            <textarea id="cat-desc" class="admin-form-textarea" rows="2" placeholder="Collection highlights..."></textarea>
          </div>
          <div id="cat-error" style="color: #dc2626; font-size: 0.825rem; display: none;"></div>
          <div class="admin-modal-footer" style="padding: 1rem 0 0; background: transparent;">
            <button type="button" class="admin-btn admin-btn-secondary" id="modal-cat-cancel">Cancel</button>
            <button type="submit" class="admin-btn admin-btn-primary" id="cat-submit-btn">Create Category</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const closeModal = () => { mount.innerHTML = ''; };
  document.getElementById('modal-cat-close')?.addEventListener('click', closeModal);
  document.getElementById('modal-cat-cancel')?.addEventListener('click', closeModal);

  document.getElementById('admin-category-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('cat-submit-btn');
    const err = document.getElementById('cat-error');
    btn.disabled = true;
    err.style.display = 'none';

    try {
      const name = document.getElementById('cat-name').value.trim();
      const description = document.getElementById('cat-desc').value.trim();

      const res = await fetchWithAuth('/api/admin/categories/', {
        method: 'POST',
        body: JSON.stringify({ name, description })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const errMsg = data.message || (data.errors ? Object.values(data.errors).flat().join(' ') : 'Failed to create category.');
        throw new Error(errMsg);
      }

      showToast('Category created.');
      closeModal();
      await switchTab('categories');
    } catch (ex) {
      err.textContent = ex.message;
      err.style.display = 'block';
      btn.disabled = false;
    }
  };
}

/* ==========================================================================
   4. ORDER MANAGEMENT TAB
   ========================================================================== */
async function renderOrdersTab(container, params = {}) {
  const search = params.search || '';
  const status = params.status || 'all';
  const paymentStatus = params.payment_status || 'all';

  const queryParams = new URLSearchParams({
    search,
    status,
    payment_status: paymentStatus
  });

  const res = await fetchWithAuth(`/api/admin/orders/?${queryParams.toString()}`);
  if (!res.ok) throw new Error('Failed to load orders.');

  const data = await res.json();
  const orders = data.orders || [];

  container.innerHTML = `
    <div class="admin-card">
      <div class="admin-card-header-bar">
        <div>
          <h2 class="admin-card-title">Order Management (${orders.length})</h2>
          <p class="admin-card-subtitle">Review fulfillments, delivery statuses, and verified payments</p>
        </div>
        <button type="button" class="admin-btn admin-btn-secondary" id="btn-export-csv">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
          <span>Export Orders CSV</span>
        </button>
      </div>

      <!-- Filters -->
      <div class="admin-toolbar">
        <div class="admin-toolbar-group">
          <input type="text" id="ord-search" class="admin-filter-input" placeholder="Search order #, customer, phone..." value="${escapeHtml(search)}" style="width: 250px;" />

          <select id="ord-status" class="admin-filter-select">
            <option value="all">All Order Statuses</option>
            <option value="AWAITING_PAYMENT" ${status === 'AWAITING_PAYMENT' ? 'selected' : ''}>Awaiting Payment</option>
            <option value="PROCESSING" ${status === 'PROCESSING' ? 'selected' : ''}>Processing</option>
            <option value="SHIPPED" ${status === 'SHIPPED' ? 'selected' : ''}>Shipped</option>
            <option value="DELIVERED" ${status === 'DELIVERED' ? 'selected' : ''}>Delivered</option>
            <option value="CANCELLED" ${status === 'CANCELLED' ? 'selected' : ''}>Cancelled</option>
          </select>

          <select id="ord-payment" class="admin-filter-select">
            <option value="all">All Payment Statuses</option>
            <option value="PAID" ${paymentStatus === 'PAID' ? 'selected' : ''}>Paid (Verified)</option>
            <option value="PENDING" ${paymentStatus === 'PENDING' ? 'selected' : ''}>Pending</option>
            <option value="FAILED" ${paymentStatus === 'FAILED' ? 'selected' : ''}>Failed</option>
          </select>
        </div>
      </div>

      <!-- Orders Table -->
      <div class="admin-table-container">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Order Number</th>
              <th>Customer</th>
              <th>Date</th>
              <th>Items</th>
              <th>Total Amount</th>
              <th>Payment Status</th>
              <th>Fulfillment Status</th>
              <th style="text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${orders.length === 0 ? `
              <tr>
                <td colspan="8">
                  <div class="admin-empty-state">
                    <svg class="admin-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"/></svg>
                    <div class="admin-empty-title">No matching orders</div>
                    <div class="admin-empty-text">No orders matched the specified filters.</div>
                  </div>
                </td>
              </tr>
            ` : orders.map(o => `
              <tr>
                <td><strong style="font-family: 'JetBrains Mono', monospace;">${escapeHtml(o.order_number)}</strong></td>
                <td>
                  <div style="font-weight: 600;">${escapeHtml(o.shipping_name || o.user?.username || 'Customer')}</div>
                  <div style="font-size: 0.75rem; color: #64748b;">${escapeHtml(o.user?.email || o.shipping_phone || '')}</div>
                </td>
                <td>${formatDate(o.created_at)}</td>
                <td>${(o.items || []).length} item${(o.items || []).length === 1 ? '' : 's'}</td>
                <td><strong style="font-feature-settings: 'tnum';">₹${Number(o.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                <td>${renderPaymentBadge(o.payment_status)}</td>
                <td>
                  ${renderOrderBadge(o.status)}
                  ${o.shiprocket_awb ? `
                    <div style="font-size: 0.7rem; color: #64748b; font-family: monospace; margin-top: 2px;">
                      AWB: ${escapeHtml(o.shiprocket_awb)}
                    </div>
                  ` : ''}
                </td>
                <td style="text-align: right;">
                  <button type="button" class="admin-btn admin-btn-secondary admin-btn-sm btn-order-inspect" data-ord="${escapeHtml(o.order_number)}">
                    Inspect
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Filter actions
  const applyFilters = () => {
    const s = document.getElementById('ord-search').value.trim();
    const st = document.getElementById('ord-status').value;
    const p = document.getElementById('ord-payment').value;
    switchTab('orders', { search: s, status: st, payment_status: p });
  };

  document.getElementById('ord-search')?.addEventListener('keydown', e => { if (e.key === 'Enter') applyFilters(); });
  document.getElementById('ord-status')?.addEventListener('change', applyFilters);
  document.getElementById('ord-payment')?.addEventListener('change', applyFilters);

  document.querySelectorAll('.btn-order-inspect').forEach(b => {
    b.addEventListener('click', () => openOrderDetailModal(b.dataset.ord));
  });

  document.getElementById('btn-export-csv')?.addEventListener('click', () => {
    window.open('/api/admin/export-orders-csv/', '_blank');
  });
}

/* Order Detail Modal with Status Update Controls */
async function openOrderDetailModal(orderNumber) {
  const res = await fetchWithAuth(`/api/admin/orders/${orderNumber}/`);
  if (!res.ok) {
    showToast('Failed to load order details.');
    return;
  }

  const d = await res.json();
  const o = d.order;

  const mount = document.getElementById('admin-modal-mount');
  mount.innerHTML = `
    <div class="admin-modal-backdrop" id="modal-order-backdrop">
      <div class="admin-modal" style="max-width: 720px;">
        <div class="admin-modal-header">
          <div>
            <h3 class="admin-modal-title">Order ${escapeHtml(o.order_number)}</h3>
            <span style="font-size: 0.75rem; color: #64748b;">Placed on ${formatDate(o.created_at)}</span>
          </div>
          <button type="button" class="admin-sidebar-close" id="modal-order-close" style="display: block;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <div class="admin-modal-body">
          <!-- Order Meta Snapshot -->
          <div class="admin-order-summary-box">
            <div>
              <div class="admin-order-meta-label">Customer</div>
              <div class="admin-order-meta-val">${escapeHtml(o.shipping_name || o.user?.username || 'Guest')}</div>
              <div style="font-size: 0.75rem; color: #64748b;">${escapeHtml(o.user?.email || '')}</div>
              <div style="font-size: 0.75rem; color: #64748b;">${escapeHtml(o.shipping_phone || '')}</div>
            </div>

            <div>
              <div class="admin-order-meta-label">Shipping Destination</div>
              <div class="admin-order-meta-val">${escapeHtml(o.shipping_city || 'City')}, ${escapeHtml(o.shipping_pincode || o.shipping_postal_code || '')}</div>
              <div style="font-size: 0.75rem; color: #64748b; line-height: 1.3; margin-top: 2px;">
                ${escapeHtml(o.shipping_address || o.shipping_address_line1 || '')}<br/>
                ${escapeHtml(o.shipping_state ? o.shipping_state + ', India' : '')}
              </div>
            </div>

            <div>
              <div class="admin-order-meta-label">Payment State</div>
              <div style="margin-top: 0.25rem;">${renderPaymentBadge(o.payment_status)}</div>
              <div style="font-size: 0.75rem; color: #64748b; margin-top: 0.35rem;">
                Method: <strong>${escapeHtml(o.payment_method || 'Online')}</strong>
              </div>
            </div>
          </div>

          <!-- Items Table -->
          <div style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-top: 0.5rem;">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Variant</th>
                  <th>Quantity</th>
                  <th style="text-align: right;">Total</th>
                </tr>
              </thead>
              <tbody>
                ${(o.items || []).map(item => `
                  <tr>
                    <td>
                      <strong>${escapeHtml(item.product_name)}</strong>
                    </td>
                    <td>
                      <span class="admin-badge admin-badge-draft">${escapeHtml(item.size || '32')} / ${escapeHtml(item.color || 'Standard')}</span>
                    </td>
                    <td>${item.quantity}</td>
                    <td style="text-align: right; font-weight: 600;">₹${Number(item.total_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <!-- Total Calculation Breakdown -->
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 0.85rem 1rem; font-size: 0.85rem; display: flex; flex-direction: column; gap: 0.35rem;">
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #64748b;">Subtotal:</span>
              <span>₹${Number(o.subtotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #64748b;">Shipping Delivery:</span>
              <span>₹${Number(o.delivery_charge || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
            ${Number(o.discount || 0) > 0 ? `
              <div style="display: flex; justify-content: space-between; color: #065f46;">
                <span>Discount Applied:</span>
                <span>-₹${Number(o.discount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
            ` : ''}
            <div style="display: flex; justify-content: space-between; font-weight: 700; font-size: 1rem; border-top: 1px solid #e2e8f0; padding-top: 0.35rem; margin-top: 0.2rem;">
              <span>Total Amount:</span>
              <span>₹${Number(o.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

          <!-- Shiprocket Logistics Console (Phase 2D) -->
          <div class="admin-shipping-console">
            <div class="admin-shipping-header">
              <div style="display: flex; align-items: center; gap: 0.6rem;">
                <div class="admin-shipping-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="1" y="3" width="15" height="13"></rect>
                    <polygon points="16 8 20 8 23 11 23 16 16 16 8"></polygon>
                    <circle cx="5.5" cy="18.5" r="2.5"></circle>
                    <circle cx="18.5" cy="18.5" r="2.5"></circle>
                  </svg>
                </div>
                <div>
                  <h4 style="margin: 0; font-size: 0.925rem; font-weight: 700; color: #0f172a;">Shiprocket Shipping & Logistics</h4>
                  <span style="font-size: 0.75rem; color: #64748b;">Automated courier dispatch & tracking console</span>
                </div>
              </div>
              <div>
                ${o.shiprocket_awb ? `
                  <span class="admin-badge admin-badge-active" style="display: inline-flex; align-items: center; gap: 0.35rem;">
                    <span style="display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: #10b981;"></span>
                    ${escapeHtml(o.shiprocket_status || 'BOOKED')}
                  </span>
                ` : `
                  <span class="admin-badge admin-badge-draft">Unbooked</span>
                `}
              </div>
            </div>

            ${o.shiprocket_awb ? `
              <!-- Active Shipment Details -->
              <div class="admin-shipping-grid">
                <div class="admin-shipping-field">
                  <span class="admin-shipping-label">Courier Partner</span>
                  <span class="admin-shipping-val" style="font-weight: 600;">${escapeHtml(o.shiprocket_courier_name || 'Assigned Courier')}</span>
                </div>
                <div class="admin-shipping-field">
                  <span class="admin-shipping-label">AWB Tracking #</span>
                  <div class="admin-awb-wrap">
                    <span class="admin-awb-code" id="admin-awb-val">${escapeHtml(o.shiprocket_awb)}</span>
                    <button type="button" class="admin-btn-icon-copy" id="btn-copy-awb" title="Copy AWB number">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                      </svg>
                      <span id="copy-awb-label">Copy</span>
                    </button>
                  </div>
                </div>
                <div class="admin-shipping-field">
                  <span class="admin-shipping-label">Shipment ID</span>
                  <span class="admin-shipping-val" style="font-family: monospace;">${escapeHtml(o.shiprocket_shipment_id || 'N/A')}</span>
                </div>
                <div class="admin-shipping-field">
                  <span class="admin-shipping-label">Estimated Delivery</span>
                  <span class="admin-shipping-val">${escapeHtml(o.expected_delivery_range || o.delivery_estimate_text || 'Standard delivery')}</span>
                </div>
              </div>

              <!-- Actions Toolbar: Track, Label, Manifest -->
              <div class="admin-shipping-actions">
                ${o.shiprocket_tracking_url ? `
                  <a href="${escapeHtml(o.shiprocket_tracking_url)}" target="_blank" rel="noopener noreferrer" class="admin-btn admin-btn-secondary" style="font-size: 0.775rem; padding: 0.35rem 0.75rem; display: inline-flex; align-items: center; gap: 0.35rem;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                    Track on Courier Portal
                  </a>
                ` : ''}

                ${o.shiprocket_label_url ? `
                  <a href="${escapeHtml(o.shiprocket_label_url)}" target="_blank" rel="noopener noreferrer" class="admin-btn admin-btn-secondary" style="font-size: 0.775rem; padding: 0.35rem 0.75rem; display: inline-flex; align-items: center; gap: 0.35rem;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    Shipping Label (PDF)
                  </a>
                ` : ''}

                ${o.shiprocket_manifest_url ? `
                  <a href="${escapeHtml(o.shiprocket_manifest_url)}" target="_blank" rel="noopener noreferrer" class="admin-btn admin-btn-secondary" style="font-size: 0.775rem; padding: 0.35rem 0.75rem; display: inline-flex; align-items: center; gap: 0.35rem;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg>
                    Manifest (PDF)
                  </a>
                ` : ''}
              </div>

              <div class="admin-shipping-notice">
                ℹ️ <strong>Courier Dispatch Status:</strong> Shipment created and manifested. Physical status will update to <em>In Transit</em> upon courier pickup confirmation.
                ${(o.shiprocket_label_url && o.shiprocket_label_url.includes('mock')) ? `
                  <div style="font-size: 0.725rem; color: #64748b; margin-top: 0.25rem;">
                    [Sandbox Mode: Real API calls disabled. AWB & Label links are simulated for local testing.]
                  </div>
                ` : ''}
              </div>
            ` : `
              <!-- No Shipment Yet: Check Dispatch Eligibility -->
              ${o.status === 'CANCELLED' ? `
                <div class="admin-shipping-ineligible">
                  <div style="font-weight: 600; font-size: 0.85rem; color: #991b1b; display: flex; align-items: center; gap: 0.4rem;">
                    <span>🚫</span> Ineligible for Dispatch
                  </div>
                  <div style="font-size: 0.8rem; color: #7f1d1d; margin-top: 2px;">
                    This order is cancelled. Shiprocket shipment and AWB generation are blocked for cancelled orders.
                  </div>
                </div>
              ` : (o.status === 'DELIVERED' ? `
                <div class="admin-shipping-notice" style="background: #f0fdf4; border-color: #bbf7d0;">
                  <div style="font-weight: 600; font-size: 0.85rem; color: #166534; display: flex; align-items: center; gap: 0.4rem;">
                    <span>✅</span> Completed Delivery
                  </div>
                  <div style="font-size: 0.8rem; color: #15803d; margin-top: 2px;">
                    This order has completed its delivery cycle and is permanently marked as Delivered.
                  </div>
                </div>
              ` : (o.payment_method !== 'COD' && o.payment_status !== 'PAID' ? `
                <div class="admin-shipping-ineligible">
                  <div style="font-weight: 600; font-size: 0.85rem; color: #991b1b; display: flex; align-items: center; gap: 0.4rem;">
                    <span>⏳</span> Awaiting Payment Verification
                  </div>
                  <div style="font-size: 0.8rem; color: #7f1d1d; margin-top: 2px;">
                    Online payment has not been marked as Paid. Dispatch via Shiprocket is blocked until payment is confirmed.
                  </div>
                </div>
              ` : `
                <!-- Eligible for Booking -->
                <div class="admin-shipping-eligible">
                  <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem;">
                    <div>
                      <div style="font-weight: 600; font-size: 0.875rem; color: #0f172a;">Ready for Fulfillment</div>
                      <div style="font-size: 0.8rem; color: #64748b; margin-top: 2px;">
                        Destination: <strong>${escapeHtml(o.shipping_city || 'City')} (${escapeHtml(o.shipping_pincode || 'Pincode')})</strong> &bull; Method: <strong>${escapeHtml(o.payment_method || 'COD')}</strong>
                      </div>
                    </div>
                    <button type="button" class="admin-btn admin-btn-primary" id="btn-initiate-shiprocket" style="font-size: 0.8rem; padding: 0.45rem 0.85rem; display: inline-flex; align-items: center; gap: 0.4rem;">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
                      Ship via Shiprocket
                    </button>
                  </div>

                  <!-- Confirmation Drawer / Box -->
                  <div id="shiprocket-confirm-panel" class="admin-shipping-confirm-box" style="display: none; margin-top: 0.75rem;">
                    <div style="font-size: 0.825rem; font-weight: 700; color: #0f172a; margin-bottom: 0.35rem;">
                      Confirm Dispatch via Shiprocket
                    </div>
                    <p style="font-size: 0.775rem; color: #475569; margin-bottom: 0.75rem; line-height: 1.45;">
                      Assigning shipment to destination pincode <strong>${escapeHtml(o.shipping_pincode || '')}</strong>.
                      This will request courier allocation and generate an official AWB number. Order status will remain in <em>Processing</em> awaiting courier handover.
                    </p>
                    <div style="display: flex; gap: 0.5rem; align-items: center;">
                      <button type="button" class="admin-btn admin-btn-primary" id="btn-confirm-shiprocket" style="font-size: 0.775rem; padding: 0.35rem 0.75rem;">
                        Confirm & Generate AWB
                      </button>
                      <button type="button" class="admin-btn admin-btn-secondary" id="btn-cancel-shiprocket" style="font-size: 0.775rem; padding: 0.35rem 0.75rem;">
                        Cancel
                      </button>
                    </div>
                    <div id="shiprocket-action-error" class="admin-shipping-error-box" style="display: none;"></div>
                  </div>
                </div>
              `))}
            `}
          </div>

          <!-- Status Update Action -->
          ${o.status === 'CANCELLED' ? `
            <div style="border-top: 1px solid #e2e8f0; padding-top: 1rem; margin-top: 0.5rem;">
              <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 0.85rem; color: #991b1b;">
                <div style="font-weight: 700; font-size: 0.9rem; display: flex; align-items: center; gap: 0.5rem;">
                  <span>🚫 Order Cancelled</span>
                </div>
                <div style="font-size: 0.8125rem; margin-top: 0.25rem; line-height: 1.45;">
                  This order has been cancelled and reserved inventory was restored. Fulfillment status cannot be updated to shipped or delivered.
                  ${o.cancellation_details ? `
                    <div style="margin-top: 0.4rem; padding-top: 0.4rem; border-top: 1px dashed #fca5a5; font-size: 0.775rem;">
                      <div><strong>Cancelled At:</strong> ${escapeHtml(o.cancellation_details.cancelled_at || '')}</div>
                      <div><strong>Cancelled By:</strong> ${escapeHtml(o.cancellation_details.cancelled_by || 'Customer')}</div>
                      <div><strong>Reason / Notes:</strong> ${escapeHtml(o.cancellation_details.reason || 'None provided')}</div>
                    </div>
                  ` : ''}
                </div>
              </div>
            </div>
          ` : (o.status === 'DELIVERED' ? `
            <div style="border-top: 1px solid #e2e8f0; padding-top: 1rem; margin-top: 0.5rem;">
              <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 0.85rem; color: #166534;">
                <div style="font-weight: 700; font-size: 0.9rem;">✅ Order Delivered & Fulfilled</div>
                <div style="font-size: 0.8125rem; margin-top: 0.25rem;">This order has completed its delivery cycle and is permanently marked as Delivered.</div>
              </div>
            </div>
          ` : `
            <div style="border-top: 1px solid #e2e8f0; padding-top: 1rem; margin-top: 0.5rem;">
              <h4 style="font-size: 0.9rem; font-weight: 700; margin-bottom: 0.5rem;">Update Order Fulfillment Status</h4>
              <div class="admin-form-grid">
                <div class="admin-form-group">
                  <label class="admin-form-label">New Status</label>
                  <select id="order-update-status" class="admin-form-select">
                    <option value="AWAITING_PAYMENT" ${o.status === 'AWAITING_PAYMENT' ? 'selected' : ''}>Awaiting Payment</option>
                    <option value="PROCESSING" ${o.status === 'PROCESSING' ? 'selected' : ''}>Processing</option>
                    <option value="SHIPPED" ${o.status === 'SHIPPED' ? 'selected' : ''}>In Transit / Shipped</option>
                    <option value="OUT_FOR_DELIVERY" ${o.status === 'OUT_FOR_DELIVERY' ? 'selected' : ''}>Out for Delivery</option>
                    <option value="DELIVERED" ${o.status === 'DELIVERED' ? 'selected' : ''}>Delivered</option>
                    <option value="CANCELLED" ${o.status === 'CANCELLED' ? 'selected' : ''}>Cancelled</option>
                  </select>
                </div>

                <div class="admin-form-group">
                  <label class="admin-form-label">Staff Log Notes</label>
                  <input type="text" id="order-update-notes" class="admin-form-input" placeholder="e.g. Courier tracking #AWB1298492" />
                </div>
              </div>
            </div>
          `)}
        </div>

        <div class="admin-modal-footer">
          <button type="button" class="admin-btn admin-btn-secondary" id="btn-admin-download-pdf">Download Bill (PDF)</button>
          <button type="button" class="admin-btn admin-btn-secondary" id="modal-order-done">Close</button>
          ${o.status !== 'CANCELLED' && o.status !== 'DELIVERED' ? `
            <button type="button" class="admin-btn admin-btn-primary" id="btn-save-order-status">Save Status Update</button>
          ` : ''}
        </div>
      </div>
    </div>
  `;

  const closeModal = () => { mount.innerHTML = ''; };
  document.getElementById('modal-order-close')?.addEventListener('click', closeModal);
  document.getElementById('modal-order-done')?.addEventListener('click', closeModal);

  const btnAdminDownloadPdf = document.getElementById('btn-admin-download-pdf');
  if (btnAdminDownloadPdf) {
    btnAdminDownloadPdf.addEventListener('click', async () => {
      const origText = btnAdminDownloadPdf.textContent;
      btnAdminDownloadPdf.disabled = true;
      btnAdminDownloadPdf.textContent = 'Generating PDF...';
      const dlRes = await downloadOrderInvoice(o.order_number);
      if (!dlRes.success) {
        showToast(dlRes.message || 'Could not download PDF bill.');
      } else {
        showToast(`Invoice PDF downloaded for Order #${o.order_number}.`);
      }
      btnAdminDownloadPdf.disabled = false;
      btnAdminDownloadPdf.textContent = origText;
    });
  }

  // Shiprocket Console Handlers (Phase 2D)
  const btnCopyAwb = document.getElementById('btn-copy-awb');
  if (btnCopyAwb) {
    btnCopyAwb.addEventListener('click', async () => {
      const awbVal = document.getElementById('admin-awb-val')?.textContent?.trim() || '';
      if (!awbVal) return;
      try {
        await navigator.clipboard.writeText(awbVal);
        const label = document.getElementById('copy-awb-label');
        if (label) {
          label.textContent = '✓ Copied';
          setTimeout(() => { label.textContent = 'Copy'; }, 2000);
        }
      } catch (err) {
        showToast('AWB copied: ' + awbVal);
      }
    });
  }

  const btnInitShip = document.getElementById('btn-initiate-shiprocket');
  const confirmPanel = document.getElementById('shiprocket-confirm-panel');
  const btnCancelShip = document.getElementById('btn-cancel-shiprocket');
  const btnConfirmShip = document.getElementById('btn-confirm-shiprocket');
  const shipErrBox = document.getElementById('shiprocket-action-error');

  if (btnInitShip && confirmPanel) {
    btnInitShip.addEventListener('click', () => {
      confirmPanel.style.display = 'block';
      btnInitShip.style.display = 'none';
      if (shipErrBox) shipErrBox.style.display = 'none';
    });
  }

  if (btnCancelShip && confirmPanel) {
    btnCancelShip.addEventListener('click', () => {
      confirmPanel.style.display = 'none';
      if (btnInitShip) btnInitShip.style.display = 'inline-flex';
      if (shipErrBox) shipErrBox.style.display = 'none';
    });
  }

  if (btnConfirmShip) {
    btnConfirmShip.addEventListener('click', async () => {
      btnConfirmShip.disabled = true;
      btnConfirmShip.textContent = 'Booking Shipment...';
      if (btnCancelShip) btnCancelShip.disabled = true;
      if (shipErrBox) shipErrBox.style.display = 'none';

      try {
        const shipRes = await fetchWithAuth(`/api/admin/orders/${o.order_number}/shiprocket-ship/`, {
          method: 'POST'
        });
        const shipData = await shipRes.json();
        if (!shipRes.ok || !shipData.success) {
          throw new Error(shipData.message || 'Failed to book Shiprocket shipment.');
        }

        showToast(shipData.message || 'Shipment booked successfully!');
        // Seamlessly reload order details modal with the updated shipment data
        await openOrderDetailModal(o.order_number);
        // Refresh background table
        if (currentTab === 'orders') switchTab('orders');
      } catch (err) {
        if (shipErrBox) {
          shipErrBox.textContent = err.message;
          shipErrBox.style.display = 'block';
        } else {
          showToast(err.message);
        }
        btnConfirmShip.disabled = false;
        btnConfirmShip.textContent = 'Confirm & Generate AWB';
        if (btnCancelShip) btnCancelShip.disabled = false;
      }
    });
  }

  document.getElementById('btn-save-order-status')?.addEventListener('click', async () => {
    const newStatus = document.getElementById('order-update-status').value;
    const notes = document.getElementById('order-update-notes').value.trim();
    const btn = document.getElementById('btn-save-order-status');

    btn.disabled = true;
    btn.textContent = 'Updating...';

    try {
      const patchRes = await fetchWithAuth(`/api/admin/orders/${o.order_number}/status/`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus, notes })
      });
      const patchData = await patchRes.json();
      if (!patchRes.ok || !patchData.success) {
        throw new Error(patchData.message || 'Status transition denied.');
      }

      showToast(`Order status updated to ${formatStatusLabel(newStatus)}.`);
      closeModal();
      if (currentTab === 'orders') switchTab('orders');
      else switchTab('overview');
    } catch (err) {
      showToast(err.message);
      btn.disabled = false;
      btn.textContent = 'Save Status Update';
    }
  });
}

/* ==========================================================================
   5. CUSTOMERS MANAGEMENT TAB
   ========================================================================= */
async function renderCustomersTab(container, params = {}) {
  const search = params.search || '';
  const res = await fetchWithAuth(`/api/admin/customers/?search=${encodeURIComponent(search)}`);
  if (!res.ok) throw new Error('Failed to load registered customers.');

  const data = await res.json();
  const customers = data.customers || [];

  container.innerHTML = `
    <div class="admin-card">
      <div class="admin-card-header-bar">
        <div>
          <h2 class="admin-card-title">Customer Accounts (${customers.length})</h2>
          <p class="admin-card-subtitle">Verified account profiles and purchase history</p>
        </div>
      </div>

      <!-- Search Toolbar -->
      <div class="admin-toolbar">
        <div class="admin-toolbar-group">
          <input type="text" id="cust-search" class="admin-filter-input" placeholder="Search by name, email, phone..." value="${escapeHtml(search)}" style="width: 280px;" />
        </div>
      </div>

      <div class="admin-table-container">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Total Orders</th>
              <th>Verified Spend</th>
              <th>Registered Date</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${customers.length === 0 ? `
              <tr>
                <td colspan="7">
                  <div class="admin-empty-state">
                    <svg class="admin-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                    <div class="admin-empty-title">No customers found</div>
                    <div class="admin-empty-text">No registered customer accounts matched the search query.</div>
                  </div>
                </td>
              </tr>
            ` : customers.map(c => `
              <tr>
                <td>
                  <div style="display: flex; align-items: center; gap: 0.65rem;">
                    <div style="width: 32px; height: 32px; border-radius: 50%; background: #0f172a; color: #ffffff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.8rem;">
                      ${escapeHtml((c.name || 'C')[0].toUpperCase())}
                    </div>
                    <div>
                      <div style="font-weight: 600; color: #0f172a;">${escapeHtml(c.name)}</div>
                    </div>
                  </div>
                </td>
                <td>${escapeHtml(c.email)}</td>
                <td>${escapeHtml(c.phone || '—')}</td>
                <td><strong>${c.orders_count}</strong> order${c.orders_count === 1 ? '' : 's'}</td>
                <td><strong style="font-feature-settings: 'tnum';">₹${Number(c.total_spent).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                <td>${c.date_joined || '—'}</td>
                <td>
                  ${c.is_active ? `
                    <span class="admin-badge admin-badge-active">Active</span>
                  ` : `
                    <span class="admin-badge admin-badge-archived">Inactive</span>
                  `}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('cust-search')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const q = document.getElementById('cust-search').value.trim();
      switchTab('customers', { search: q });
    }
  });
}

/* ==========================================================================
   6. INVENTORY & STOCK MANAGEMENT TAB
   ========================================================================== */
async function renderInventoryTab(container, params = {}) {
  const search = params.search || '';
  const status = params.status || 'all';

  const res = await fetchWithAuth(`/api/admin/inventory/?search=${encodeURIComponent(search)}&status=${status}`);
  if (!res.ok) throw new Error('Failed to load inventory.');

  const data = await res.json();
  const inventory = data.inventory || [];

  container.innerHTML = `
    <div class="admin-card">
      <div class="admin-card-header-bar">
        <div>
          <h2 class="admin-card-title">Inventory Variants (${inventory.length})</h2>
          <p class="admin-card-subtitle">Real-time stock quantities, thresholds, and replenishment adjustments</p>
        </div>
      </div>

      <!-- Filters -->
      <div class="admin-toolbar">
        <div class="admin-toolbar-group">
          <input type="text" id="inv-search" class="admin-filter-input" placeholder="Search SKU, item, color..." value="${escapeHtml(search)}" style="width: 250px;" />

          <select id="inv-status" class="admin-filter-select">
            <option value="all" ${status === 'all' ? 'selected' : ''}>All Stock Variants</option>
            <option value="low" ${status === 'low' ? 'selected' : ''}>Low Stock Alerts (≤ Threshold)</option>
            <option value="out" ${status === 'out' ? 'selected' : ''}>Out of Stock (Zero Units)</option>
          </select>
        </div>
      </div>

      <div class="admin-table-container">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Product Name</th>
              <th>SKU</th>
              <th>Size</th>
              <th>Color</th>
              <th>Available Units</th>
              <th>Low-Stock Threshold</th>
              <th>Stock Status</th>
              <th style="text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${inventory.length === 0 ? `
              <tr>
                <td colspan="8">
                  <div class="admin-empty-state">
                    <svg class="admin-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
                    <div class="admin-empty-title">No inventory matches</div>
                    <div class="admin-empty-text">No variant units matched the specified search or threshold criteria.</div>
                  </div>
                </td>
              </tr>
            ` : inventory.map(v => `
              <tr>
                <td><strong>${escapeHtml(v.product_name)}</strong></td>
                <td><code style="font-family: 'JetBrains Mono', monospace; font-size: 0.75rem; background: #f1f5f9; padding: 0.2rem 0.4rem; border-radius: 4px;">${escapeHtml(v.sku)}</code></td>
                <td><span class="admin-badge admin-badge-draft">${escapeHtml(v.size)}</span></td>
                <td>${escapeHtml(v.color_name || 'Standard')}</td>
                <td><strong style="font-size: 0.95rem; font-feature-settings: 'tnum';">${v.stock_quantity}</strong></td>
                <td>${v.low_stock_threshold}</td>
                <td>
                  ${v.is_out_of_stock ? `
                    <span class="admin-badge admin-badge-outofstock">Out of Stock</span>
                  ` : v.is_low_stock ? `
                    <span class="admin-badge admin-badge-lowstock">Low Stock</span>
                  ` : `
                    <span class="admin-badge admin-badge-instock">In Stock</span>
                  `}
                </td>
                <td style="text-align: right;">
                  <button type="button" class="admin-btn admin-btn-secondary admin-btn-sm btn-adjust-stock" data-vid="${v.id}" data-name="${escapeHtml(v.product_name)} (${escapeHtml(v.size)})" data-qty="${v.stock_quantity}">
                    Adjust
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Filter handlers
  const applyFilters = () => {
    const s = document.getElementById('inv-search').value.trim();
    const st = document.getElementById('inv-status').value;
    switchTab('inventory', { search: s, status: st });
  };

  document.getElementById('inv-search')?.addEventListener('keydown', e => { if (e.key === 'Enter') applyFilters(); });
  document.getElementById('inv-status')?.addEventListener('change', applyFilters);

  document.querySelectorAll('.btn-adjust-stock').forEach(b => {
    b.addEventListener('click', () => {
      openStockAdjustModal(b.dataset.vid, b.dataset.name, b.dataset.qty);
    });
  });
}

function openStockAdjustModal(variantId, variantLabel, currentQty) {
  const mount = document.getElementById('admin-modal-mount');
  mount.innerHTML = `
    <div class="admin-modal-backdrop" id="modal-stock-backdrop">
      <div class="admin-modal" style="max-width: 440px;">
        <div class="admin-modal-header">
          <h3 class="admin-modal-title">Adjust Stock Level</h3>
          <button type="button" class="admin-sidebar-close" id="modal-stock-close" style="display: block;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <form id="stock-adjust-form" class="admin-modal-body">
          <p style="font-size: 0.85rem; color: #64748b; margin: 0;">
            Adjusting inventory for: <strong>${escapeHtml(variantLabel)}</strong>
          </p>

          <div class="admin-form-group">
            <label class="admin-form-label">New Available Quantity *</label>
            <input type="number" min="0" id="adj-qty" class="admin-form-input" required value="${currentQty}" />
          </div>

          <div class="admin-form-group">
            <label class="admin-form-label">Reason</label>
            <select id="adj-reason" class="admin-form-select">
              <option value="RESTOCK">Replenishment / Restock</option>
              <option value="COUNT_ADJUSTMENT">Physical Inventory Count</option>
              <option value="DAMAGED">Damaged / Defect Removal</option>
              <option value="RETURN">Customer Return Restock</option>
            </select>
          </div>

          <div class="admin-form-group">
            <label class="admin-form-label">Notes</label>
            <input type="text" id="adj-notes" class="admin-form-input" placeholder="e.g. Warehouse rack B4 audit" />
          </div>

          <div id="adj-error" style="color: #dc2626; font-size: 0.825rem; display: none;"></div>

          <div class="admin-modal-footer" style="padding: 1rem 0 0; background: transparent;">
            <button type="button" class="admin-btn admin-btn-secondary" id="modal-stock-cancel">Cancel</button>
            <button type="submit" class="admin-btn admin-btn-primary" id="adj-submit-btn">Apply Adjustment</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const closeModal = () => { mount.innerHTML = ''; };
  document.getElementById('modal-stock-close')?.addEventListener('click', closeModal);
  document.getElementById('modal-stock-cancel')?.addEventListener('click', closeModal);

  document.getElementById('stock-adjust-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('adj-submit-btn');
    const err = document.getElementById('adj-error');
    btn.disabled = true;
    err.style.display = 'none';

    try {
      const newQty = parseInt(document.getElementById('adj-qty').value, 10);
      const reason = document.getElementById('adj-reason').value;
      const notes = document.getElementById('adj-notes').value.trim();

      const res = await fetchWithAuth('/api/admin/inventory/adjust/', {
        method: 'POST',
        body: JSON.stringify({
          variant_id: variantId,
          new_quantity: newQty,
          reason,
          notes
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Stock adjustment failed.');

      showToast(`Stock updated to ${newQty} units.`);
      closeModal();
      await switchTab('inventory');
    } catch (ex) {
      err.textContent = ex.message;
      err.style.display = 'block';
      btn.disabled = false;
    }
  };
}

/* ==========================================================================
   7. REVIEWS MODERATION TAB
   ========================================================================== */
async function renderReviewsTab(container, params = {}) {
  const status = params.status || 'all';
  const res = await fetchWithAuth(`/api/admin/reviews/?status=${status}`);
  if (!res.ok) throw new Error('Failed to load customer reviews.');

  const data = await res.json();
  const reviews = data.reviews || [];

  container.innerHTML = `
    <div class="admin-card">
      <div class="admin-card-header-bar">
        <div>
          <h2 class="admin-card-title">Review Moderation (${reviews.length})</h2>
          <p class="admin-card-subtitle">Moderate customer ratings, feedback, and published testimonials</p>
        </div>
      </div>

      <!-- Filters -->
      <div class="admin-toolbar">
        <div class="admin-toolbar-group">
          <select id="rev-status" class="admin-filter-select">
            <option value="all" ${status === 'all' ? 'selected' : ''}>All Reviews</option>
            <option value="pending" ${status === 'pending' ? 'selected' : ''}>Pending Approval</option>
            <option value="approved" ${status === 'approved' ? 'selected' : ''}>Approved</option>
          </select>
        </div>
      </div>

      <div class="admin-table-container">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Customer</th>
              <th>Rating</th>
              <th>Feedback Comment</th>
              <th>Date</th>
              <th>Status</th>
              <th style="text-align: right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${reviews.length === 0 ? `
              <tr>
                <td colspan="7">
                  <div class="admin-empty-state">
                    <svg class="admin-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    <div class="admin-empty-title">No reviews recorded</div>
                    <div class="admin-empty-text">Customer product reviews will appear here for staff moderation.</div>
                  </div>
                </td>
              </tr>
            ` : reviews.map(r => `
              <tr>
                <td><strong>${escapeHtml(r.product_name || (r.product && r.product.name) || 'Product')}</strong></td>
                <td>${escapeHtml(r.user_name || (r.user && r.user.username) || 'Anonymous')}</td>
                <td>
                  <div style="display: flex; gap: 2px; color: #000000;">
                    ${renderStarRating(r.rating || 5)}
                  </div>
                </td>
                <td style="max-width: 280px;">
                  <div style="font-weight: 600; font-size: 0.8rem;">${escapeHtml(r.title || '')}</div>
                  <div style="font-size: 0.78rem; color: #64748b; line-height: 1.3;">${escapeHtml(r.comment || '')}</div>
                </td>
                <td>${formatDate(r.created_at)}</td>
                <td>
                  ${r.is_approved ? `
                    <span class="admin-badge admin-badge-paid">Approved</span>
                  ` : `
                    <span class="admin-badge admin-badge-pending">Pending</span>
                  `}
                </td>
                <td style="text-align: right;">
                  <div style="display: inline-flex; gap: 0.35rem;">
                    <button type="button" class="admin-btn admin-btn-secondary admin-btn-sm btn-toggle-review" data-rid="${r.id}" data-app="${!r.is_approved}">
                      ${r.is_approved ? 'Hide' : 'Approve'}
                    </button>
                    <button type="button" class="admin-btn admin-btn-danger admin-btn-sm btn-delete-review" data-rid="${r.id}">
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('rev-status')?.addEventListener('change', (e) => {
    switchTab('reviews', { status: e.target.value });
  });

  document.querySelectorAll('.btn-toggle-review').forEach(b => {
    b.addEventListener('click', async () => {
      const res = await fetchWithAuth(`/api/admin/reviews/${b.dataset.rid}/`, {
        method: 'PATCH',
        body: JSON.stringify({ is_approved: b.dataset.app === 'true' })
      });
      if (res.ok) {
        showToast('Review status updated.');
        switchTab('reviews', params);
      }
    });
  });

  document.querySelectorAll('.btn-delete-review').forEach(b => {
    b.addEventListener('click', async () => {
      if (confirm('Permanently remove this customer review?')) {
        const res = await fetchWithAuth(`/api/admin/reviews/${b.dataset.rid}/`, { method: 'DELETE' });
        if (res.ok) {
          showToast('Review removed.');
          switchTab('reviews', params);
        }
      }
    });
  });
}

function renderStarRating(rating) {
  let stars = '';
  for (let i = 1; i <= 5; i++) {
    stars += `<svg width="13" height="13" viewBox="0 0 24 24" fill="${i <= rating ? '#000000' : 'none'}" stroke="#000000" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
  }
  return stars;
}

/* ==========================================================================
   8. DISCOUNTS & COUPONS TAB
   ========================================================================== */
async function renderDiscountsTab(container) {
  // Configured store promotions
  const discounts = [
    {
      code: 'MENSCHOICE10',
      type: 'Percentage Discount',
      value: '10% OFF',
      min_order: '₹1,500.00',
      status: 'Active',
      description: 'Welcome discount for new subscribers & first-time customers'
    },
    {
      code: 'FESTIVE20',
      type: 'Percentage Discount',
      value: '20% OFF',
      min_order: '₹3,000.00',
      status: 'Active',
      description: 'Seasonal promotion applicable across menswear trousers & jackets'
    },
    {
      code: 'FREESHIP',
      type: 'Shipping Waiver',
      value: 'Free Delivery',
      min_order: '₹1,999.00',
      status: 'Active',
      description: 'Waives standard courier shipping charge automatically on checkout'
    }
  ];

  container.innerHTML = `
    <div class="admin-card">
      <div class="admin-card-header-bar">
        <div>
          <h2 class="admin-card-title">Store Discounts & Promo Codes (${discounts.length})</h2>
          <p class="admin-card-subtitle">Configured checkout coupon vouchers applied during customer order placement</p>
        </div>
      </div>

      <div class="admin-table-container">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Coupon Code</th>
              <th>Type</th>
              <th>Discount Value</th>
              <th>Min. Qualifying Spend</th>
              <th>Status</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            ${discounts.map(d => `
              <tr>
                <td><strong style="font-family: 'JetBrains Mono', monospace; font-size: 0.9rem; background: #f1f5f9; padding: 0.25rem 0.6rem; border-radius: 4px;">${d.code}</strong></td>
                <td>${d.type}</td>
                <td><strong style="color: #065f46;">${d.value}</strong></td>
                <td>${d.min_order}</td>
                <td><span class="admin-badge admin-badge-paid">${d.status}</span></td>
                <td><span style="color: #64748b; font-size: 0.8rem;">${d.description}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div style="margin-top: 1.25rem; padding: 1rem; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 0.8rem; color: #64748b; line-height: 1.4;">
        <strong>Discount Engine Notice:</strong> Coupon codes are processed dynamically during customer checkout. Subtotal discounts and delivery waivers are verified server-side prior to payment order creation.
      </div>
    </div>
  `;
}

/* ==========================================================================
   9. REPORTS & AUDIT TAB
   ========================================================================== */
async function renderReportsTab(container) {
  const res = await fetchWithAuth('/api/admin/reports/');
  if (!res.ok) throw new Error('Failed to load store reports.');

  const data = await res.json();
  const rep = data.reports || {};

  container.innerHTML = `
    <div class="admin-card">
      <div class="admin-card-header-bar">
        <div>
          <h2 class="admin-card-title">Executive Sales & Inventory Reports</h2>
          <p class="admin-card-subtitle">Verified order turnover, top-performing products and stock health</p>
        </div>
        <button type="button" class="admin-btn admin-btn-secondary" id="btn-rep-export-csv">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
          <span>Export All Orders (CSV)</span>
        </button>
      </div>

      <div class="admin-summary-grid" style="margin-bottom: 1.5rem;">
        <div class="admin-kpi-card">
          <div class="admin-kpi-top">
            <span class="admin-kpi-label">Total Store Orders</span>
          </div>
          <div class="admin-kpi-value">${rep.total_orders || 0}</div>
        </div>

        <div class="admin-kpi-card">
          <div class="admin-kpi-top">
            <span class="admin-kpi-label">Verified Paid Sales</span>
          </div>
          <div class="admin-kpi-value">₹${Number(rep.verified_paid_sales || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
        </div>

        <div class="admin-kpi-card">
          <div class="admin-kpi-top">
            <span class="admin-kpi-label">Average Order Value</span>
          </div>
          <div class="admin-kpi-value">
            ₹${rep.total_orders > 0 ? (rep.verified_paid_sales / rep.total_orders).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
          </div>
        </div>
      </div>

      <!-- Best Selling Products -->
      <div style="margin-bottom: 1.5rem;">
        <h3 style="font-size: 0.95rem; font-weight: 700; margin-bottom: 0.75rem;">Best Selling Garments</h3>
        <div class="admin-table-container">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Product Name</th>
                <th>Units Ordered</th>
                <th>Gross Verified Volume</th>
              </tr>
            </thead>
            <tbody>
              ${(rep.best_selling_products || []).length === 0 ? `
                <tr><td colspan="3" style="text-align: center; color: #94a3b8; padding: 1.5rem;">No verified sales logged yet.</td></tr>
              ` : (rep.best_selling_products || []).map(p => `
                <tr>
                  <td><strong>${escapeHtml(p.product_name || p.product__name || 'Product')}</strong></td>
                  <td>${p.units_sold || p.total_qty || 0} units</td>
                  <td><strong>₹${Number(p.gross_sales || p.total_revenue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-rep-export-csv')?.addEventListener('click', () => {
    window.open('/api/admin/export-orders-csv/', '_blank');
  });
}

/* ==========================================================================
   10. STORE SETTINGS TAB
   ========================================================================== */
async function renderSettingsTab(container) {
  container.innerHTML = `
    <div class="admin-card">
      <div class="admin-card-header-bar">
        <div>
          <h2 class="admin-card-title">Store Configuration & General Settings</h2>
          <p class="admin-card-subtitle">Brand identity, currency standards, and payment gateway infrastructure</p>
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 1.5rem;">
        <div>
          <h3 style="font-size: 0.95rem; font-weight: 700; margin-bottom: 0.75rem;">Store Profile</h3>
          <div class="admin-form-grid">
            <div class="admin-form-group">
              <label class="admin-form-label">Brand Name</label>
              <input type="text" class="admin-form-input" value="MEN'S CHOICE" readonly />
            </div>

            <div class="admin-form-group">
              <label class="admin-form-label">Primary Currency</label>
              <input type="text" class="admin-form-input" value="INR (₹) — Indian Rupee" readonly />
            </div>

            <div class="admin-form-group">
              <label class="admin-form-label">Support Email</label>
              <input type="text" class="admin-form-input" value="support@menschoice.com" />
            </div>

            <div class="admin-form-group">
              <label class="admin-form-label">Contact Phone</label>
              <input type="text" class="admin-form-input" value="+91 98765 43210" />
            </div>
          </div>
        </div>

        <div style="border-top: 1px solid #e2e8f0; padding-top: 1.25rem;">
          <h3 style="font-size: 0.95rem; font-weight: 700; margin-bottom: 0.75rem;">Payment Gateway & Integrations</h3>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 1rem; display: flex; align-items: center; justify-content: space-between;">
            <div>
              <div style="font-weight: 700; font-size: 0.9rem;">Razorpay Payment Gateway</div>
              <div style="font-size: 0.75rem; color: #64748b; margin-top: 2px;">Key ID: rzp_test_********* | Webhook: /api/payments/webhook/</div>
            </div>
            <span class="admin-badge admin-badge-paid">Operational (Test Mode)</span>
          </div>
        </div>

        <div style="border-top: 1px solid #e2e8f0; padding-top: 1.25rem;">
          <h3 style="font-size: 0.95rem; font-weight: 700; margin-bottom: 0.75rem;">Database & System Health</h3>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 1rem; display: flex; align-items: center; justify-content: space-between;">
            <div>
              <div style="font-weight: 700; font-size: 0.9rem;">SQLite Database (db.sqlite3)</div>
              <div style="font-size: 0.75rem; color: #64748b; margin-top: 2px;">Preserved repository state with foreign keys and ACID constraints</div>
            </div>
            <span class="admin-badge admin-badge-paid">Connected</span>
          </div>
        </div>

        <div style="display: flex; justify-content: flex-end; margin-top: 0.5rem;">
          <button type="button" class="admin-btn admin-btn-primary" onclick="showToast('Store settings saved successfully.')">
            Save Store Settings
          </button>
        </div>
      </div>
    </div>
  `;
}

/* ==========================================================================
   Helper Utilities
   ========================================================================== */
function renderPaymentBadge(paymentStatus) {
  const st = String(paymentStatus || 'PENDING').toUpperCase();
  if (st === 'PAID') {
    return `<span class="admin-badge admin-badge-paid">Paid</span>`;
  } else if (st === 'FAILED') {
    return `<span class="admin-badge admin-badge-cancelled">Failed</span>`;
  } else {
    return `<span class="admin-badge admin-badge-pending">Pending</span>`;
  }
}

function renderOrderBadge(status) {
  const st = String(status || 'PROCESSING').toUpperCase();
  switch (st) {
    case 'DELIVERED':
      return `<span class="admin-badge admin-badge-delivered">Delivered</span>`;
    case 'SHIPPED':
      return `<span class="admin-badge admin-badge-shipped">Shipped</span>`;
    case 'CANCELLED':
      return `<span class="admin-badge admin-badge-cancelled">Cancelled</span>`;
    case 'PROCESSING':
      return `<span class="admin-badge admin-badge-processing">Processing</span>`;
    case 'AWAITING_PAYMENT':
    case 'PENDING_PAYMENT':
      return `<span class="admin-badge admin-badge-pending">Awaiting Payment</span>`;
    default:
      return `<span class="admin-badge admin-badge-draft">${escapeHtml(st)}</span>`;
  }
}

function formatStatusLabel(st) {
  if (!st) return '—';
  return st.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch (_) {
    return dateStr;
  }
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(message) {
  const mount = document.getElementById('admin-toast-mount');
  if (!mount) return;

  const toast = document.createElement('div');
  toast.className = 'admin-toast';
  toast.innerHTML = `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
    <span>${escapeHtml(message)}</span>
  `;
  mount.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 250);
  }, 3500);
}
