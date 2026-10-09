/**
 * MEN'S CHOICE — Executive Admin Dashboard & Inventory Management JS
 */

import { fetchWithAuth } from './services/api.js';

let currentUser = null;
let currentTab = 'overview';
let productsData = [];
let inventoryData = [];
let ordersData = [];
let categoriesData = [];

document.addEventListener('DOMContentLoaded', async () => {
  await initAdminDashboard();
});

async function initAdminDashboard() {
  const container = document.getElementById('tab-pane-container');

  try {
    const userRes = await fetchWithAuth('/api/auth/profile/');
    if (!userRes.ok) {
      renderAccessDenied(container, "Authentication required. Please sign in with a staff account.");
      return;
    }

    const userData = await userRes.json();
    currentUser = userData.user;

    // Check staff permissions from backend test endpoint
    const statsCheck = await fetchWithAuth('/api/admin/dashboard-stats/');
    if (statsCheck.status === 403) {
      renderAccessDenied(container, "Access Denied: Customer accounts are not authorized to view the executive admin dashboard.");
      return;
    }

    if (!statsCheck.ok) {
      renderAccessDenied(container, "Failed to verify admin privileges. Please try again.");
      return;
    }

    // Update Header Staff User Info
    document.getElementById('admin-user-name').textContent = currentUser.full_name || currentUser.username;
    document.getElementById('admin-user-avatar').textContent = (currentUser.first_name || currentUser.username || 'A')[0].toUpperCase();

    // Tab Navigation Event Listeners
    document.querySelectorAll('.admin-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const targetTab = e.currentTarget.dataset.tab;
        switchTab(targetTab);
      });
    });

    // Logout Handler
    document.getElementById('admin-logout-btn').addEventListener('click', async () => {
      await fetchWithAuth('/api/auth/logout/', { method: 'POST' });
      window.location.href = '/login.html';
    });

    // Load initial tab
    await switchTab('overview');

  } catch (err) {
    renderAccessDenied(container, `Error loading portal: ${err.message}`);
  }
}

function renderAccessDenied(container, message) {
  container.innerHTML = `
    <div style="max-width: 500px; margin: 3rem auto; background: #161e2e; border: 1px solid #1f2937; border-radius: 12px; padding: 2.5rem; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="text-align: center; margin-bottom: 1.5rem;">
        <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🔒</div>
        <h2 style="color: #ffffff; font-size: 1.4rem; font-weight: 700; margin-bottom: 0.5rem;">Staff Authentication Required</h2>
        <p style="color: #94a3b8; font-size: 0.875rem;">${message}</p>
      </div>

      <form id="inline-staff-login-form">
        <div class="admin-form-group">
          <label>Staff Email</label>
          <input type="email" id="isl-email" class="admin-input" placeholder="admin@menschoice.com" value="admin@menschoice.com" required />
        </div>

        <div class="admin-form-group">
          <label>Password</label>
          <input type="password" id="isl-password" class="admin-input" placeholder="••••••••" value="adminpassword123" required />
        </div>

        <div id="isl-error" style="color: #f87171; font-size: 0.85rem; margin-bottom: 1rem; display: none;"></div>

        <button type="submit" id="isl-submit-btn" class="admin-btn" style="width: 100%; justify-content: center; padding: 0.75rem; margin-top: 0.5rem;">
          Sign In to Executive Portal
        </button>
      </form>

      <div style="text-align: center; margin-top: 1.5rem; padding-top: 1rem; border-top: 1px solid #1f2937;">
        <a href="/home.html" style="color: #94a3b8; text-decoration: none; font-size: 0.85rem;">← Return to Store Front</a>
      </div>
    </div>
  `;

  document.getElementById('inline-staff-login-form').onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('isl-email').value.trim();
    const password = document.getElementById('isl-password').value;
    const errDiv = document.getElementById('isl-error');
    const submitBtn = document.getElementById('isl-submit-btn');

    errDiv.style.display = 'none';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Authenticating...';

    try {
      const res = await fetchWithAuth('/api/auth/login/', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Authenticated successfully as staff.');
        await initAdminDashboard();
      } else {
        errDiv.textContent = data.message || 'Authentication failed. Please verify credentials.';
        errDiv.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In to Executive Portal';
      }
    } catch (err) {
      errDiv.textContent = err.message || 'Login error occurred.';
      errDiv.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In to Executive Portal';
    }
  };
}


async function switchTab(tabName) {
  currentTab = tabName;
  document.querySelectorAll('.admin-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  const container = document.getElementById('tab-pane-container');
  container.innerHTML = '<div style="text-align: center; padding: 3rem; color: #94a3b8;">Loading data...</div>';

  if (tabName === 'overview') {
    await renderOverviewTab(container);
  } else if (tabName === 'products') {
    await renderProductsTab(container);
  } else if (tabName === 'inventory') {
    await renderInventoryTab(container);
  } else if (tabName === 'orders') {
    await renderOrdersTab(container);
  } else if (tabName === 'reports') {
    await renderReportsTab(container);
  }
}

/* ==========================================================================
   1. OVERVIEW TAB
   ========================================================================== */
async function renderOverviewTab(container) {
  const res = await fetchWithAuth('/api/admin/dashboard-stats/');
  if (!res.ok) {
    container.innerHTML = `<div class="admin-card">Failed to load stats.</div>`;
    return;
  }

  const data = await res.json();
  const m = data.metrics;
  const salesTrend = data.sales_trend || [];
  const statusBreakdown = data.status_breakdown || [];

  container.innerHTML = `
    <div class="admin-page-title">
      <span>Executive Overview & Key Metrics</span>
      <span style="font-size: 0.85rem; color: #94a3b8; font-weight: normal;">Real-time database sync</span>
    </div>

    <!-- Summary KPI Cards -->
    <div class="admin-metrics-grid">
      <div class="admin-card">
        <div class="admin-card-header">
          <span>Total Products</span>
          <div class="admin-card-icon blue">📦</div>
        </div>
        <div class="admin-card-value">${m.total_products}</div>
        <div class="admin-card-sub">Active catalogue items</div>
      </div>

      <div class="admin-card">
        <div class="admin-card-header">
          <span>Low-Stock Alerts</span>
          <div class="admin-card-icon amber">⚠️</div>
        </div>
        <div class="admin-card-value">${m.low_stock_products}</div>
        <div class="admin-card-sub">Variants below threshold</div>
      </div>

      <div class="admin-card">
        <div class="admin-card-header">
          <span>Out-of-Stock</span>
          <div class="admin-card-icon red">🚫</div>
        </div>
        <div class="admin-card-value">${m.out_of_stock_products}</div>
        <div class="admin-card-sub">Variants zero quantity</div>
      </div>

      <div class="admin-card">
        <div class="admin-card-header">
          <span>Total Orders</span>
          <div class="admin-card-icon purple">🚚</div>
        </div>
        <div class="admin-card-value">${m.total_orders}</div>
        <div class="admin-card-sub">${m.pending_orders} pending fulfillment</div>
      </div>

      <div class="admin-card">
        <div class="admin-card-header">
          <span>Confirmed Paid Sales</span>
          <div class="admin-card-icon green">💰</div>
        </div>
        <div class="admin-card-value">₹${m.sales_revenue.toLocaleString('en-IN')}</div>
        <div class="admin-card-sub">From ${m.confirmed_payments} verified paid orders</div>
      </div>
    </div>

    <!-- Charts Section -->
    <div class="admin-charts-grid">
      <div class="admin-chart-box">
        <div class="admin-chart-title">
          <span>📈 Verified Sales Revenue Trend</span>
        </div>
        <div class="admin-chart-container">
          ${renderSalesTrendChart(salesTrend)}
        </div>
      </div>

      <div class="admin-chart-box">
        <div class="admin-chart-title">
          <span>📊 Order Status Distribution</span>
        </div>
        <div class="admin-chart-container">
          ${renderOrderStatusBreakdown(statusBreakdown)}
        </div>
      </div>
    </div>
  `;
}

function renderSalesTrendChart(salesTrend) {
  if (!salesTrend || salesTrend.length === 0) {
    return `
      <div class="admin-empty-state">
        <div class="admin-empty-icon">📊</div>
        <div class="admin-empty-text">No verified sales data recorded yet</div>
        <p style="font-size: 0.8rem; color: #64748b; margin-top: 0.25rem;">Chart populates automatically when orders reach verified payment status.</p>
      </div>
    `;
  }

  const maxVal = Math.max(...salesTrend.map(d => d.amount), 100);
  const barWidth = Math.max(12, Math.floor(300 / salesTrend.length));

  return `
    <div style="width: 100%; overflow-x: auto;">
      <svg width="100%" height="180" viewBox="0 0 400 180" preserveAspectRatio="none" style="display: block;">
        ${salesTrend.map((d, idx) => {
          const height = Math.max(10, (d.amount / maxVal) * 130);
          const x = 30 + idx * (360 / salesTrend.length);
          const y = 150 - height;
          return `
            <rect x="${x}" y="${y}" width="${barWidth}" height="${height}" rx="4" fill="url(#blueGrad)" />
            <text x="${x + barWidth / 2}" y="170" fill="#94a3b8" font-size="10" text-anchor="middle">${d.date.slice(5)}</text>
            <text x="${x + barWidth / 2}" y="${y - 6}" fill="#cbd5e1" font-size="10" font-weight="bold" text-anchor="middle">₹${Math.round(d.amount)}</text>
          `;
        }).join('')}
        <defs>
          <linearGradient id="blueGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3b82f6" />
            <stop offset="100%" stop-color="#1d4ed8" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  `;
}

function renderOrderStatusBreakdown(statusBreakdown) {
  if (!statusBreakdown || statusBreakdown.length === 0) {
    return `<div class="admin-empty-state"><div class="admin-empty-text">No order statuses recorded</div></div>`;
  }

  const total = statusBreakdown.reduce((acc, curr) => acc + curr.count, 0);

  return `
    <div style="width: 100%;">
      ${statusBreakdown.map(item => {
        const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
        let colorClass = 'info';
        if (item.status === 'DELIVERED') colorClass = 'success';
        if (item.status === 'CANCELLED') colorClass = 'danger';
        if (item.status === 'PROCESSING') colorClass = 'amber';

        return `
          <div style="margin-bottom: 0.85rem;">
            <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 0.25rem;">
              <span class="admin-badge ${colorClass}">${item.status}</span>
              <span style="color: #cbd5e1; font-weight: bold;">${item.count} orders (${pct}%)</span>
            </div>
            <div style="background: #0b0f19; height: 8px; border-radius: 4px; overflow: hidden;">
              <div style="background: currentColor; width: ${pct}%; height: 100%; border-radius: 4px;" class="admin-badge ${colorClass}"></div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

/* ==========================================================================
   2. PRODUCTS TAB
   ========================================================================== */
async function renderProductsTab(container) {
  const [prodRes, catRes] = await Promise.all([
    fetchWithAuth('/api/admin/products/?status=all'),
    fetchWithAuth('/api/admin/categories/')
  ]);

  if (prodRes.ok) {
    const d = await prodRes.json();
    productsData = d.products || [];
  }
  if (catRes.ok) {
    const c = await catRes.json();
    categoriesData = c.categories || [];
  }

  container.innerHTML = `
    <div class="admin-page-title">
      <span>Product Catalogue Management</span>
      <button class="admin-btn" id="open-add-product-btn">+ Add New Product</button>
    </div>

    <!-- Filter Bar -->
    <div class="admin-controls-bar">
      <div class="admin-search-box">
        <svg width="18" height="18" fill="none" stroke="#94a3b8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        <input type="text" id="product-search-input" placeholder="Search by name or slug..." />
      </div>

      <select id="product-cat-filter" class="admin-select">
        <option value="">All Categories</option>
        ${categoriesData.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
      </select>

      <select id="product-status-filter" class="admin-select">
        <option value="active">Active Products</option>
        <option value="archived">Archived Products</option>
        <option value="all">All Products</option>
      </select>
    </div>

    <!-- Products Table -->
    <div class="admin-table-wrapper">
      <table class="admin-table" id="products-table">
        <thead>
          <tr>
            <th>Product</th>
            <th>Category</th>
            <th>Price</th>
            <th>Variants</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="products-tbody">
          ${renderProductRows(productsData)}
        </tbody>
      </table>
    </div>
  `;

  // Bind Events
  document.getElementById('open-add-product-btn').addEventListener('click', () => openProductModal());
  document.getElementById('product-search-input').addEventListener('input', filterProductsList);
  document.getElementById('product-cat-filter').addEventListener('change', filterProductsList);
  document.getElementById('product-status-filter').addEventListener('change', filterProductsList);

  bindProductTableActions();
}

function renderProductRows(products) {
  if (!products || products.length === 0) {
    return `<tr><td colspan="6" class="admin-empty-state"><div class="admin-empty-text">No products found matching filters</div></td></tr>`;
  }

  return products.map(p => {
    const isArchived = p.is_archived;
    const varCount = p.variants ? p.variants.length : 0;
    const imgUrl = p.primary_image || '/src/assets/products/jeans-1.jpg';

    return `
      <tr data-id="${p.id}">
        <td>
          <div style="display: flex; align-items: center; gap: 0.85rem;">
            <img src="${imgUrl}" alt="${p.name}" style="width: 44px; height: 44px; object-fit: cover; border-radius: 6px; background: #1f2937;" />
            <div>
              <div style="font-weight: 700; color: #ffffff;">${p.name}</div>
              <div style="font-size: 0.75rem; color: #64748b;">Slug: ${p.slug}</div>
            </div>
          </div>
        </td>
        <td><span class="admin-badge neutral">${p.category_name || 'Uncategorized'}</span></td>
        <td>
          <div style="font-weight: bold; color: #4ade80;">₹${parseFloat(p.price).toFixed(2)}</div>
          ${p.original_price ? `<div style="font-size: 0.75rem; color: #64748b; text-decoration: line-through;">₹${parseFloat(p.original_price).toFixed(2)}</div>` : ''}
        </td>
        <td><span class="admin-badge info">${varCount} variants</span></td>
        <td>${isArchived ? '<span class="admin-badge danger">Archived</span>' : '<span class="admin-badge success">Active</span>'}</td>
        <td>
          <div style="display: flex; gap: 0.4rem;">
            <button class="admin-btn admin-btn-secondary admin-btn-sm btn-edit-prod" data-id="${p.id}">Edit</button>
            <button class="admin-btn admin-btn-secondary admin-btn-sm btn-img-prod" data-id="${p.id}">Images</button>
            <button class="admin-btn admin-btn-secondary admin-btn-sm btn-archive-prod" data-id="${p.id}">${isArchived ? 'Unarchive' : 'Archive'}</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function filterProductsList() {
  const search = document.getElementById('product-search-input').value.toLowerCase().trim();
  const catId = document.getElementById('product-cat-filter').value;
  const statusVal = document.getElementById('product-status-filter').value;

  const filtered = productsData.filter(p => {
    const matchesSearch = !search || p.name.toLowerCase().includes(search) || p.slug.toLowerCase().includes(search);
    const matchesCat = !catId || String(p.category) === String(catId);
    let matchesStatus = true;
    if (statusVal === 'active') matchesStatus = !p.is_archived;
    if (statusVal === 'archived') matchesStatus = p.is_archived;
    return matchesSearch && matchesCat && matchesStatus;
  });

  document.getElementById('products-tbody').innerHTML = renderProductRows(filtered);
  bindProductTableActions();
}

function bindProductTableActions() {
  document.querySelectorAll('.btn-edit-prod').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const pId = e.currentTarget.dataset.id;
      const prod = productsData.find(p => String(p.id) === String(pId));
      if (prod) openProductModal(prod);
    });
  });

  document.querySelectorAll('.btn-img-prod').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const pId = e.currentTarget.dataset.id;
      const prod = productsData.find(p => String(p.id) === String(pId));
      if (prod) openImageUploadModal(prod);
    });
  });

  document.querySelectorAll('.btn-archive-prod').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const pId = e.currentTarget.dataset.id;
      const prod = productsData.find(p => String(p.id) === String(pId));
      if (!prod) return;

      const newArchiveState = !prod.is_archived;
      const res = await fetchWithAuth(`/api/admin/products/${pId}/`, {
        method: 'PATCH',
        body: JSON.stringify({ is_archived: newArchiveState })
      });

      if (res.ok) {
        showToast(newArchiveState ? `Product '${prod.name}' archived.` : `Product '${prod.name}' unarchived.`);
        await renderProductsTab(document.getElementById('tab-pane-container'));
      }
    });
  });
}

function openProductModal(prod = null) {
  const isEdit = !!prod;
  const mount = document.getElementById('admin-modal-mount');

  mount.innerHTML = `
    <div class="admin-modal-overlay active">
      <div class="admin-modal">
        <div class="admin-modal-header">
          <div class="admin-modal-title">${isEdit ? 'Edit Product' : 'Add New Product'}</div>
          <button class="admin-modal-close" id="close-modal-btn">&times;</button>
        </div>
        <form id="product-form">
          <div class="admin-form-group">
            <label>Product Name *</label>
            <input type="text" class="admin-input" id="pf-name" value="${prod ? prod.name : ''}" required />
          </div>

          <div class="admin-form-row">
            <div class="admin-form-group">
              <label>Price (₹) *</label>
              <input type="number" step="0.01" class="admin-input" id="pf-price" value="${prod ? prod.price : ''}" required />
            </div>
            <div class="admin-form-group">
              <label>Original Price (₹)</label>
              <input type="number" step="0.01" class="admin-input" id="pf-orig-price" value="${prod && prod.original_price ? prod.original_price : ''}" />
            </div>
          </div>

          <div class="admin-form-row">
            <div class="admin-form-group">
              <label>Category *</label>
              <select class="admin-select" id="pf-category" required style="width: 100%;">
                ${categoriesData.map(c => `<option value="${c.id}" ${prod && prod.category === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
              </select>
            </div>
            <div class="admin-form-group">
              <label>Badge</label>
              <input type="text" class="admin-input" id="pf-badge" placeholder="e.g. SALE, NEW" value="${prod ? (prod.badge || '') : ''}" />
            </div>
          </div>

          <div class="admin-form-group">
            <label>Description</label>
            <textarea class="admin-textarea" id="pf-desc" rows="3">${prod ? (prod.description || '') : ''}</textarea>
          </div>

          <div class="admin-form-row" style="margin-top: 0.5rem;">
            <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
              <input type="checkbox" id="pf-featured" ${prod && prod.is_featured ? 'checked' : ''} />
              <span>Featured Product</span>
            </label>
            <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
              <input type="checkbox" id="pf-trending" ${prod && prod.is_trending ? 'checked' : ''} />
              <span>Trending</span>
            </label>
            <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
              <input type="checkbox" id="pf-bestseller" ${prod && prod.is_best_seller ? 'checked' : ''} />
              <span>Best Seller</span>
            </label>
          </div>

          <div id="pf-error" style="color: #f87171; font-size: 0.85rem; margin-top: 1rem; display: none;"></div>

          <div style="display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1.5rem;">
            <button type="button" class="admin-btn admin-btn-secondary" id="cancel-modal-btn">Cancel</button>
            <button type="submit" class="admin-btn">${isEdit ? 'Save Changes' : 'Create Product'}</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById('close-modal-btn').onclick = closeModal;
  document.getElementById('cancel-modal-btn').onclick = closeModal;

  document.getElementById('product-form').onsubmit = async (e) => {
    e.preventDefault();
    const errorDiv = document.getElementById('pf-error');
    errorDiv.style.display = 'none';

    const payload = {
      name: document.getElementById('pf-name').value.trim(),
      price: document.getElementById('pf-price').value,
      original_price: document.getElementById('pf-orig-price').value || null,
      category: document.getElementById('pf-category').value,
      badge: document.getElementById('pf-badge').value.trim(),
      description: document.getElementById('pf-desc').value.trim(),
      is_featured: document.getElementById('pf-featured').checked,
      is_trending: document.getElementById('pf-trending').checked,
      is_best_seller: document.getElementById('pf-bestseller').checked,
    };

    const url = isEdit ? `/api/admin/products/${prod.id}/` : '/api/admin/products/';
    const method = isEdit ? 'PATCH' : 'POST';

    const res = await fetchWithAuth(url, {
      method,
      body: JSON.stringify(payload)
    });

    const resData = await res.json();
    if (res.ok) {
      showToast(isEdit ? 'Product updated successfully.' : 'Product created successfully.');
      closeModal();
      await renderProductsTab(document.getElementById('tab-pane-container'));
    } else {
      errorDiv.textContent = resData.message || JSON.stringify(resData.errors || 'Save failed.');
      errorDiv.style.display = 'block';
    }
  };
}

function openImageUploadModal(prod) {
  const mount = document.getElementById('admin-modal-mount');

  mount.innerHTML = `
    <div class="admin-modal-overlay active">
      <div class="admin-modal">
        <div class="admin-modal-header">
          <div class="admin-modal-title">Upload Image — ${prod.name}</div>
          <button class="admin-modal-close" id="close-modal-btn">&times;</button>
        </div>

        <form id="image-upload-form" enctype="multipart/form-data">
          <div class="admin-form-group">
            <label>Select Image File (JPG, PNG, WEBP <= 5MB) *</label>
            <input type="file" id="img-file-input" accept="image/jpeg,image/png,image/webp" class="admin-input" required />
          </div>

          <div class="admin-form-group">
            <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
              <input type="checkbox" id="img-is-primary" />
              <span>Set as primary thumbnail image</span>
            </label>
          </div>

          <div id="img-upload-error" style="color: #f87171; font-size: 0.85rem; margin-top: 1rem; display: none;"></div>

          <div style="display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1.5rem;">
            <button type="button" class="admin-btn admin-btn-secondary" id="cancel-modal-btn">Cancel</button>
            <button type="submit" class="admin-btn">Upload Image</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById('close-modal-btn').onclick = closeModal;
  document.getElementById('cancel-modal-btn').onclick = closeModal;

  document.getElementById('image-upload-form').onsubmit = async (e) => {
    e.preventDefault();
    const errorDiv = document.getElementById('img-upload-error');
    errorDiv.style.display = 'none';

    const fileInput = document.getElementById('img-file-input');
    if (!fileInput.files || fileInput.files.length === 0) {
      errorDiv.textContent = 'Please choose an image file.';
      errorDiv.style.display = 'block';
      return;
    }

    const formData = new FormData();
    formData.append('image', fileInput.files[0]);
    formData.append('is_primary', document.getElementById('img-is-primary').checked);

    const res = await fetchWithAuth(`/api/admin/products/${prod.id}/images/`, {
      method: 'POST',
      body: formData
    });

    const data = await res.json();
    if (res.ok) {
      showToast('Product image uploaded successfully.');
      closeModal();
      await renderProductsTab(document.getElementById('tab-pane-container'));
    } else {
      errorDiv.textContent = data.message || 'Image upload failed.';
      errorDiv.style.display = 'block';
    }
  };
}

/* ==========================================================================
   3. INVENTORY & STOCK TAB
   ========================================================================== */
async function renderInventoryTab(container) {
  const [invRes, histRes] = await Promise.all([
    fetchWithAuth('/api/admin/inventory/'),
    fetchWithAuth('/api/admin/inventory/history/')
  ]);

  if (invRes.ok) {
    const d = await invRes.json();
    inventoryData = d.inventory || [];
  }
  const historyData = histRes.ok ? (await histRes.json()).history || [] : [];

  container.innerHTML = `
    <div class="admin-page-title">
      <span>Inventory & Stock Management</span>
    </div>

    <!-- Filter Bar -->
    <div class="admin-controls-bar">
      <div class="admin-search-box">
        <svg width="18" height="18" fill="none" stroke="#94a3b8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        <input type="text" id="inv-search-input" placeholder="Search SKU, product name or color..." />
      </div>

      <select id="inv-status-filter" class="admin-select">
        <option value="all">All Inventory Statuses</option>
        <option value="low">Low Stock Alerts</option>
        <option value="out">Out of Stock Only</option>
      </select>
    </div>

    <!-- Inventory Table -->
    <div class="admin-table-wrapper" style="margin-bottom: 2rem;">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Product & Variant</th>
            <th>SKU</th>
            <th>Size</th>
            <th>Color</th>
            <th>Stock Qty</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="inventory-tbody">
          ${renderInventoryRows(inventoryData)}
        </tbody>
      </table>
    </div>

    <!-- Stock Change Audit History -->
    <div class="admin-chart-box">
      <div class="admin-chart-title">
        <span>📜 Recent Stock Adjustment Audit Logs</span>
      </div>
      <div class="admin-table-wrapper">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Staff User</th>
              <th>Product / Variant</th>
              <th>Prev Qty</th>
              <th>New Qty</th>
              <th>Change</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            ${renderStockHistoryRows(historyData)}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('inv-search-input').addEventListener('input', filterInventoryList);
  document.getElementById('inv-status-filter').addEventListener('change', filterInventoryList);

  bindInventoryTableActions();
}

function renderInventoryRows(inventory) {
  if (!inventory || inventory.length === 0) {
    return `<tr><td colspan="7" class="admin-empty-state"><div class="admin-empty-text">No inventory items found matching filters</div></td></tr>`;
  }

  return inventory.map(item => {
    let statusBadge = '<span class="admin-badge success">In Stock</span>';
    if (item.is_out_of_stock) {
      statusBadge = '<span class="admin-badge danger">Out of Stock</span>';
    } else if (item.is_low_stock) {
      statusBadge = '<span class="admin-badge warning">Low Stock</span>';
    }

    return `
      <tr data-id="${item.id}">
        <td style="font-weight: 700; color: #ffffff;">${item.product_name}</td>
        <td><code style="background: #0b0f19; padding: 0.2rem 0.4rem; border-radius: 4px; color: #38bdf8;">${item.sku || 'N/A'}</code></td>
        <td><span class="admin-badge info">${item.size}</span></td>
        <td>${item.color_name}</td>
        <td style="font-weight: bold; font-size: 1rem; color: ${item.stock_quantity === 0 ? '#f87171' : '#ffffff'};">${item.stock_quantity}</td>
        <td>${statusBadge}</td>
        <td>
          <button class="admin-btn admin-btn-sm btn-adjust-stock" data-id="${item.id}" data-name="${item.product_name} (${item.size})" data-qty="${item.stock_quantity}">Adjust Stock</button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderStockHistoryRows(history) {
  if (!history || history.length === 0) {
    return `<tr><td colspan="7" class="admin-empty-state"><div class="admin-empty-text">No stock changes recorded yet</div></td></tr>`;
  }

  return history.map(h => {
    const isIncrease = h.change_amount > 0;
    const deltaBadge = isIncrease 
      ? `<span style="color: #4ade80; font-weight: bold;">+${h.change_amount}</span>`
      : `<span style="color: #f87171; font-weight: bold;">${h.change_amount}</span>`;

    const dateStr = new Date(h.created_at).toLocaleString();

    return `
      <tr>
        <td style="font-size: 0.775rem; color: #94a3b8;">${dateStr}</td>
        <td><span class="admin-badge neutral">${h.staff_name}</span></td>
        <td style="color: #ffffff; font-weight: 600;">${h.product_name} (${h.variant_info})</td>
        <td>${h.previous_quantity}</td>
        <td>${h.new_quantity}</td>
        <td>${deltaBadge}</td>
        <td style="color: #cbd5e1;">${h.reason}</td>
      </tr>
    `;
  }).join('');
}

function filterInventoryList() {
  const search = document.getElementById('inv-search-input').value.toLowerCase().trim();
  const statusVal = document.getElementById('inv-status-filter').value;

  const filtered = inventoryData.filter(item => {
    const matchesSearch = !search || 
      item.product_name.toLowerCase().includes(search) || 
      (item.sku && item.sku.toLowerCase().includes(search)) ||
      item.color_name.toLowerCase().includes(search) ||
      item.size.toLowerCase().includes(search);

    let matchesStatus = true;
    if (statusVal === 'low') matchesStatus = item.is_low_stock;
    if (statusVal === 'out') matchesStatus = item.is_out_of_stock;

    return matchesSearch && matchesStatus;
  });

  document.getElementById('inventory-tbody').innerHTML = renderInventoryRows(filtered);
  bindInventoryTableActions();
}

function bindInventoryTableActions() {
  document.querySelectorAll('.btn-adjust-stock').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const vId = e.currentTarget.dataset.id;
      const vName = e.currentTarget.dataset.name;
      const currentQty = e.currentTarget.dataset.qty;
      openStockAdjustModal(vId, vName, currentQty);
    });
  });
}

function openStockAdjustModal(variantId, variantName, currentQty) {
  const mount = document.getElementById('admin-modal-mount');

  mount.innerHTML = `
    <div class="admin-modal-overlay active">
      <div class="admin-modal">
        <div class="admin-modal-header">
          <div class="admin-modal-title">Adjust Variant Stock</div>
          <button class="admin-modal-close" id="close-modal-btn">&times;</button>
        </div>

        <form id="stock-adjust-form">
          <div style="background: #0b0f19; padding: 0.85rem; border-radius: 6px; margin-bottom: 1.25rem;">
            <div style="font-weight: 700; color: #ffffff;">${variantName}</div>
            <div style="font-size: 0.85rem; color: #94a3b8; margin-top: 0.2rem;">Current Stock: <strong style="color: #4ade80;">${currentQty} units</strong></div>
          </div>

          <div class="admin-form-group">
            <label>New Stock Quantity *</label>
            <input type="number" min="0" class="admin-input" id="sa-new-qty" value="${currentQty}" required />
          </div>

          <div class="admin-form-group">
            <label>Reason for Adjustment *</label>
            <select class="admin-select" id="sa-reason" required style="width: 100%;">
              <option value="Restock / Purchase Order">Restock / Purchase Order</option>
              <option value="Audit Stock Correction">Audit Stock Correction</option>
              <option value="Customer Return Stock Restored">Customer Return Stock Restored</option>
              <option value="Damaged / Written-off Stock">Damaged / Written-off Stock</option>
            </select>
          </div>

          <div id="sa-error" style="color: #f87171; font-size: 0.85rem; margin-top: 1rem; display: none;"></div>

          <div style="display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1.5rem;">
            <button type="button" class="admin-btn admin-btn-secondary" id="cancel-modal-btn">Cancel</button>
            <button type="submit" class="admin-btn">Save Stock Adjustment</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById('close-modal-btn').onclick = closeModal;
  document.getElementById('cancel-modal-btn').onclick = closeModal;

  document.getElementById('stock-adjust-form').onsubmit = async (e) => {
    e.preventDefault();
    const errorDiv = document.getElementById('sa-error');
    errorDiv.style.display = 'none';

    const newQty = document.getElementById('sa-new-qty').value;
    const reason = document.getElementById('sa-reason').value;

    const res = await fetchWithAuth('/api/admin/inventory/adjust/', {
      method: 'POST',
      body: JSON.stringify({
        variant_id: variantId,
        new_quantity: parseInt(newQty, 10),
        reason
      })
    });

    const data = await res.json();
    if (res.ok) {
      showToast(`Stock updated to ${newQty} units.`);
      closeModal();
      await renderInventoryTab(document.getElementById('tab-pane-container'));
    } else {
      errorDiv.textContent = data.message || 'Failed to adjust stock.';
      errorDiv.style.display = 'block';
    }
  };
}

/* ==========================================================================
   4. ORDERS TAB
   ========================================================================== */
async function renderOrdersTab(container) {
  const res = await fetchWithAuth('/api/admin/orders/');
  if (res.ok) {
    const d = await res.json();
    ordersData = d.orders || [];
  }

  container.innerHTML = `
    <div class="admin-page-title">
      <span>Customer Order Fulfillment</span>
    </div>

    <!-- Filter Bar -->
    <div class="admin-controls-bar">
      <div class="admin-search-box">
        <svg width="18" height="18" fill="none" stroke="#94a3b8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        <input type="text" id="order-search-input" placeholder="Search order #, customer name or phone..." />
      </div>

      <select id="order-status-filter" class="admin-select">
        <option value="all">All Order Statuses</option>
        <option value="AWAITING_PAYMENT">Awaiting Payment</option>
        <option value="PROCESSING">Processing</option>
        <option value="SHIPPED">Shipped</option>
        <option value="DELIVERED">Delivered</option>
        <option value="CANCELLED">Cancelled</option>
      </select>

      <select id="order-payment-filter" class="admin-select">
        <option value="all">All Payment Statuses</option>
        <option value="PAID">Paid Only</option>
        <option value="UNPAID">Unpaid Only</option>
        <option value="FAILED">Failed Payment</option>
      </select>
    </div>

    <!-- Orders Table -->
    <div class="admin-table-wrapper">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Order #</th>
            <th>Date</th>
            <th>Customer</th>
            <th>Total Amount</th>
            <th>Payment Status</th>
            <th>Order Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="orders-tbody">
          ${renderOrderRows(ordersData)}
        </tbody>
      </table>
    </div>
  `;

  document.getElementById('order-search-input').addEventListener('input', filterOrdersList);
  document.getElementById('order-status-filter').addEventListener('change', filterOrdersList);
  document.getElementById('order-payment-filter').addEventListener('change', filterOrdersList);

  bindOrdersTableActions();
}

function renderOrderRows(orders) {
  if (!orders || orders.length === 0) {
    return `<tr><td colspan="7" class="admin-empty-state"><div class="admin-empty-text">No orders found matching filters</div></td></tr>`;
  }

  return orders.map(o => {
    let pBadge = '<span class="admin-badge danger">UNPAID</span>';
    if (o.payment_status === 'PAID') pBadge = '<span class="admin-badge success">PAID</span>';
    if (o.payment_status === 'FAILED') pBadge = '<span class="admin-badge danger">FAILED</span>';

    let oBadge = '<span class="admin-badge info">' + o.status + '</span>';
    if (o.status === 'DELIVERED') oBadge = '<span class="admin-badge success">DELIVERED</span>';
    if (o.status === 'CANCELLED') oBadge = '<span class="admin-badge danger">CANCELLED</span>';
    if (o.status === 'PROCESSING') oBadge = '<span class="admin-badge warning">PROCESSING</span>';

    const dateStr = new Date(o.created_at).toLocaleDateString();

    return `
      <tr>
        <td style="font-weight: 700; color: #ffffff;">${o.order_number}</td>
        <td style="font-size: 0.8rem; color: #94a3b8;">${dateStr}</td>
        <td>
          <div style="font-weight: 600; color: #ffffff;">${o.shipping_name}</div>
          <div style="font-size: 0.75rem; color: #64748b;">${o.customer_email || o.shipping_phone}</div>
        </td>
        <td style="font-weight: bold; color: #4ade80;">₹${parseFloat(o.total_amount).toFixed(2)}</td>
        <td>${pBadge}</td>
        <td>${oBadge}</td>
        <td>
          <button class="admin-btn admin-btn-secondary admin-btn-sm btn-view-order" data-number="${o.order_number}">Manage Order</button>
        </td>
      </tr>
    `;
  }).join('');
}

function filterOrdersList() {
  const search = document.getElementById('order-search-input').value.toLowerCase().trim();
  const statusVal = document.getElementById('order-status-filter').value;
  const payVal = document.getElementById('order-payment-filter').value;

  const filtered = ordersData.filter(o => {
    const matchesSearch = !search ||
      o.order_number.toLowerCase().includes(search) ||
      o.shipping_name.toLowerCase().includes(search) ||
      (o.customer_email && o.customer_email.toLowerCase().includes(search)) ||
      o.shipping_phone.includes(search);

    const matchesStatus = statusVal === 'all' || o.status === statusVal;
    const matchesPay = payVal === 'all' || o.payment_status === payVal;

    return matchesSearch && matchesStatus && matchesPay;
  });

  document.getElementById('orders-tbody').innerHTML = renderOrderRows(filtered);
  bindOrdersTableActions();
}

function bindOrdersTableActions() {
  document.querySelectorAll('.btn-view-order').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const orderNum = e.currentTarget.dataset.number;
      const order = ordersData.find(o => o.order_number === orderNum);
      if (order) openOrderDetailsModal(order);
    });
  });
}

function openOrderDetailsModal(order) {
  const mount = document.getElementById('admin-modal-mount');

  mount.innerHTML = `
    <div class="admin-modal-overlay active">
      <div class="admin-modal" style="max-width: 750px;">
        <div class="admin-modal-header">
          <div>
            <div class="admin-modal-title">Order Details #${order.order_number}</div>
            <div style="font-size: 0.8rem; color: #94a3b8; margin-top: 0.2rem;">Placed on ${new Date(order.created_at).toLocaleString()}</div>
          </div>
          <button class="admin-modal-close" id="close-modal-btn">&times;</button>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.25rem;">
          <!-- Shipping Snapshot -->
          <div style="background: #0b0f19; padding: 1rem; border-radius: 8px; font-size: 0.85rem;">
            <div style="font-weight: 700; color: #ffffff; margin-bottom: 0.5rem; text-transform: uppercase; font-size: 0.75rem; letter-spacing: 0.05em;">Shipping Address Snapshot</div>
            <div style="color: #ffffff; font-weight: 600;">${order.shipping_name}</div>
            <div style="color: #94a3b8;">${order.shipping_phone}</div>
            <div style="color: #cbd5e1; margin-top: 0.35rem;">${order.shipping_address}</div>
          </div>

          <!-- Payment Info -->
          <div style="background: #0b0f19; padding: 1rem; border-radius: 8px; font-size: 0.85rem;">
            <div style="font-weight: 700; color: #ffffff; margin-bottom: 0.5rem; text-transform: uppercase; font-size: 0.75rem; letter-spacing: 0.05em;">Payment Details</div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 0.35rem;">
              <span style="color: #94a3b8;">Payment Method:</span>
              <span style="color: #ffffff; font-weight: 600;">${order.payment_method}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 0.35rem;">
              <span style="color: #94a3b8;">Payment Status:</span>
              <span style="font-weight: bold; color: ${order.payment_status === 'PAID' ? '#4ade80' : '#f87171'};">${order.payment_status}</span>
            </div>
            ${order.razorpay_payment_id ? `<div style="font-size: 0.75rem; color: #64748b; margin-top: 0.35rem;">Ref: ${order.razorpay_payment_id}</div>` : ''}
          </div>
        </div>

        <!-- Order Items Table -->
        <div style="margin-bottom: 1.25rem;">
          <div style="font-weight: 700; color: #ffffff; margin-bottom: 0.5rem; font-size: 0.85rem; text-transform: uppercase;">Items Ordered</div>
          <div style="background: #0b0f19; border-radius: 8px; padding: 0.75rem;">
            ${(order.items || []).map(item => `
              <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1f2937; padding: 0.5rem 0;">
                <div>
                  <div style="font-weight: 600; color: #ffffff;">${item.product_name}</div>
                  <div style="font-size: 0.75rem; color: #94a3b8;">Size: ${item.size} | Color: ${item.color} | Qty: ${item.quantity}</div>
                </div>
                <div style="font-weight: bold; color: #4ade80;">₹${parseFloat(item.subtotal).toFixed(2)}</div>
              </div>
            `).join('')}
            <div style="display: flex; justify-content: space-between; margin-top: 0.75rem; font-weight: bold; font-size: 1rem; color: #ffffff;">
              <span>Total Amount:</span>
              <span style="color: #4ade80;">₹${parseFloat(order.total_amount).toFixed(2)}</span>
            </div>
          </div>
        </div>

        <!-- Update Order Status Form -->
        <form id="update-order-status-form" style="background: #111827; border: 1px solid #374151; padding: 1rem; border-radius: 8px;">
          <div style="font-weight: 700; color: #ffffff; margin-bottom: 0.75rem; font-size: 0.9rem;">Update Order Fulfillment Status</div>
          <div class="admin-form-row">
            <div class="admin-form-group">
              <label>Target Status *</label>
              <select class="admin-select" id="os-status" required style="width: 100%;">
                <option value="AWAITING_PAYMENT" ${order.status === 'AWAITING_PAYMENT' ? 'selected' : ''}>Awaiting Payment</option>
                <option value="PROCESSING" ${order.status === 'PROCESSING' ? 'selected' : ''}>Processing</option>
                <option value="SHIPPED" ${order.status === 'SHIPPED' ? 'selected' : ''}>Shipped</option>
                <option value="DELIVERED" ${order.status === 'DELIVERED' ? 'selected' : ''}>Delivered</option>
                <option value="CANCELLED" ${order.status === 'CANCELLED' ? 'selected' : ''}>Cancelled</option>
              </select>
            </div>
            <div class="admin-form-group">
              <label>Fulfillment Notes</label>
              <input type="text" class="admin-input" id="os-notes" placeholder="Tracking # or dispatch notes..." />
            </div>
          </div>

          <div id="os-error" style="color: #f87171; font-size: 0.85rem; margin-top: 0.5rem; display: none;"></div>

          <div style="display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1rem;">
            <button type="button" class="admin-btn admin-btn-secondary" id="cancel-modal-btn">Close</button>
            <button type="submit" class="admin-btn">Update Status</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById('close-modal-btn').onclick = closeModal;
  document.getElementById('cancel-modal-btn').onclick = closeModal;

  document.getElementById('update-order-status-form').onsubmit = async (e) => {
    e.preventDefault();
    const errorDiv = document.getElementById('os-error');
    errorDiv.style.display = 'none';

    const newStatus = document.getElementById('os-status').value;
    const notes = document.getElementById('os-notes').value.trim();

    const res = await fetchWithAuth(`/api/admin/orders/${order.order_number}/status/`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus, notes })
    });

    const data = await res.json();
    if (res.ok) {
      showToast(`Order #${order.order_number} status updated to ${newStatus}.`);
      closeModal();
      await renderOrdersTab(document.getElementById('tab-pane-container'));
    } else {
      errorDiv.textContent = data.message || 'Failed to update order status.';
      errorDiv.style.display = 'block';
    }
  };
}

/* ==========================================================================
   5. REPORTS & EXPORT TAB
   ========================================================================== */
async function renderReportsTab(container) {
  const res = await fetchWithAuth('/api/admin/reports/');
  const data = res.ok ? (await res.json()).reports : {};

  const bestSellers = data.best_selling_products || [];
  const lowStockItems = data.low_stock_variants || [];

  container.innerHTML = `
    <div class="admin-page-title">
      <span>Executive Business Analytics & Export</span>
      <a href="/api/admin/export-orders-csv/" target="_blank" class="admin-btn">
        <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
        Export Orders CSV
      </a>
    </div>

    <!-- Summary Banner -->
    <div class="admin-metrics-grid" style="grid-template-columns: repeat(2, 1fr);">
      <div class="admin-card">
        <div class="admin-card-header">
          <span>Verified Paid Revenue</span>
          <div class="admin-card-icon green">💰</div>
        </div>
        <div class="admin-card-value">₹${(data.verified_paid_sales || 0).toLocaleString('en-IN')}</div>
        <div class="admin-card-sub">Calculated strictly from verified successful payment records</div>
      </div>

      <div class="admin-card">
        <div class="admin-card-header">
          <span>Total Orders Recorded</span>
          <div class="admin-card-icon blue">📦</div>
        </div>
        <div class="admin-card-value">${data.total_orders || 0}</div>
        <div class="admin-card-sub">All order states</div>
      </div>
    </div>

    <!-- Best Sellers & Low Stock Reports -->
    <div class="admin-charts-grid">
      <!-- Best Selling Products -->
      <div class="admin-chart-box">
        <div class="admin-chart-title">
          <span>🔥 Top 10 Best Selling Products</span>
        </div>
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Product Name</th>
                <th>Units Sold</th>
                <th>Revenue Generated</th>
              </tr>
            </thead>
            <tbody>
              ${bestSellers.length > 0 ? bestSellers.map(b => `
                <tr>
                  <td style="font-weight: 700; color: #ffffff;">${b.product_name}</td>
                  <td><span class="admin-badge info">${b.total_qty} units</span></td>
                  <td style="font-weight: bold; color: #4ade80;">₹${parseFloat(b.total_revenue || 0).toFixed(2)}</td>
                </tr>
              `).join('') : '<tr><td colspan="3" class="admin-empty-state">No paid sales recorded yet</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Inventory Low Stock Warning -->
      <div class="admin-chart-box">
        <div class="admin-chart-title">
          <span>⚠️ Low Stock & Out-of-Stock Items</span>
        </div>
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Product / SKU</th>
                <th>Size</th>
                <th>Stock Qty</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${lowStockItems.length > 0 ? lowStockItems.map(l => `
                <tr>
                  <td style="font-weight: 600; color: #ffffff;">${l.product_name} <br/><small style="color:#64748b;">${l.sku}</small></td>
                  <td>${l.size}</td>
                  <td style="font-weight: bold; color: ${l.stock_quantity === 0 ? '#f87171' : '#fbbf24'};">${l.stock_quantity}</td>
                  <td>${l.is_out_of_stock ? '<span class="admin-badge danger">Out of Stock</span>' : '<span class="admin-badge warning">Low Stock</span>'}</td>
                </tr>
              `).join('') : '<tr><td colspan="4" class="admin-empty-state">All inventory variants are healthy!</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* ==========================================================================
   UTILITY & TOAST HELPERS
   ========================================================================== */
function closeModal() {
  const mount = document.getElementById('admin-modal-mount');
  mount.innerHTML = '';
}

function showToast(msg) {
  const mount = document.getElementById('admin-toast-mount');
  const toast = document.createElement('div');
  toast.style.cssText = `
    position: fixed;
    bottom: 2rem;
    right: 2rem;
    background: #111827;
    border: 1px solid #4ade80;
    color: #ffffff;
    padding: 0.85rem 1.25rem;
    border-radius: 8px;
    box-shadow: 0 10px 25px rgba(0,0,0,0.5);
    z-index: 2000;
    font-weight: 600;
    font-size: 0.875rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  `;
  toast.innerHTML = `<span>✅</span> <span>${msg}</span>`;
  mount.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3500);
}
