/**
 * MEN'S CHOICE — Shop Page Controller & Interactive Filter System
 * Phase 12: Integrated with Django DRF Product APIs (/api/products/),
 * full-text search with SKU matching, debouncing, URL state reflection,
 * combined category/fit/size/color/availability/price filters, and pagination.
 */

import { getIcon, initIcons } from '../utils/icons.js';
import { createAnnouncementBar } from '../components/announcement-bar.js';
import { createNavbar } from '../components/navbar.js';
import { createFooter } from '../components/footer.js';
import { createProductCard } from '../components/product-card.js';
import { fetchProducts, debounce } from '../services/product-service.js';
import { openQuickViewModal } from '../components/quickview-modal.js';
import { showToast } from '../components/toast.js';

document.addEventListener('DOMContentLoaded', () => {
  // 1. Mount Announcement Bar, Navbar & Footer
  const announcementMount = document.getElementById('announcement-mount');
  if (announcementMount) announcementMount.appendChild(createAnnouncementBar());

  const navbarMount = document.getElementById('navbar-mount');
  if (navbarMount) navbarMount.appendChild(createNavbar());

  const footerMount = document.getElementById('footer-mount');
  if (footerMount) footerMount.appendChild(createFooter());

  // 2. Inject Static SVG Icons
  const searchIconMount = document.getElementById('search-icon-mount');
  if (searchIconMount) searchIconMount.innerHTML = getIcon('search', { size: 16 });

  const searchClearIconMount = document.getElementById('search-clear-icon-mount');
  if (searchClearIconMount) searchClearIconMount.innerHTML = getIcon('close', { size: 14 });

  const mobileFilterIconMount = document.getElementById('mobile-filter-icon-mount');
  if (mobileFilterIconMount) mobileFilterIconMount.innerHTML = getIcon('filter', { size: 16 });

  const filterDrawerCloseIcon = document.getElementById('filter-drawer-close-icon');
  if (filterDrawerCloseIcon) filterDrawerCloseIcon.innerHTML = getIcon('close', { size: 20 });

  // 3. State Management
  const urlParams = new URLSearchParams(window.location.search);
  
  const parseListParam = (key) => {
    const val = urlParams.get(key);
    if (!val) return [];
    return val.split(',').map(s => s.trim()).filter(Boolean);
  };

  const state = {
    category: urlParams.get('category') || 'Jeans',
    fits: parseListParam('fit'),
    sizes: parseListParam('size'),
    colors: parseListParam('color'),
    availability: urlParams.get('availability') || '',
    minPrice: 500,
    maxPrice: parseInt(urlParams.get('max_price')) || 5000,
    minRating: parseFloat(urlParams.get('rating') || urlParams.get('min_rating')) || 0,
    badge: urlParams.get('badge') || '',
    search: urlParams.get('search') || '',
    sort: urlParams.get('sort') || 'recommended',
    page: parseInt(urlParams.get('page')) || 1,
    pageSize: 8
  };

  // DOM Elements
  const breadcrumbCategory = document.getElementById('mc-breadcrumb-category');
  const shopTitle = document.getElementById('mc-shop-title');
  const shopSubtitle = document.getElementById('mc-shop-subtitle');
  const catTabs = document.querySelectorAll('.mc-cat-tab');
  const fitPillsBar = document.getElementById('mc-fit-pills-bar');
  const fitPills = document.querySelectorAll('.mc-fit-pill');
  const searchInput = document.getElementById('mc-search-input');
  const searchClearBtn = document.getElementById('mc-search-clear-btn');
  const productCount = document.getElementById('mc-product-count');
  const sortSelect = document.getElementById('mc-sort-select');
  const productGrid = document.getElementById('shop-product-grid');
  const paginationEl = document.getElementById('shop-pagination');
  const activeChipsBar = document.getElementById('mc-active-chips-bar');
  const chipsList = document.getElementById('mc-chips-list');
  const clearAllChipsBtn = document.getElementById('mc-clear-all-chips-btn');

  // Sidebar Controls
  const priceSlider = document.getElementById('sidebar-price-slider');
  const priceMaxVal = document.getElementById('sidebar-price-max-val');

  // Initialize Search Input from state
  if (searchInput && state.search) {
    searchInput.value = state.search;
    searchClearBtn?.classList.add('is-visible');
  }

  // 4. URL Reflection Helper
  const syncUrlParams = () => {
    const params = new URLSearchParams();
    if (state.category && state.category !== 'All') params.set('category', state.category);
    if (state.fits.length > 0) params.set('fit', state.fits.join(','));
    if (state.sizes.length > 0) params.set('size', state.sizes.join(','));
    if (state.colors.length > 0) params.set('color', state.colors.join(','));
    if (state.availability) params.set('availability', state.availability);
    if (state.maxPrice < 5000) params.set('max_price', state.maxPrice);
    if (state.minRating > 0) params.set('rating', state.minRating);
    if (state.badge) params.set('badge', state.badge);
    if (state.search) params.set('search', state.search);
    if (state.sort && state.sort !== 'recommended') params.set('sort', state.sort);
    if (state.page > 1) params.set('page', state.page);

    const newQuery = params.toString();
    const newUrl = `${window.location.pathname}${newQuery ? '?' + newQuery : ''}`;
    window.history.replaceState(null, '', newUrl);
  };

  // 5. Main Render Function (Asynchronous with loading state)
  let renderRequestId = 0;

  const render = async () => {
    const currentId = ++renderRequestId;
    syncUrlParams();

    // Show loading skeleton in product grid
    productGrid.innerHTML = Array(4).fill(0).map(() => `
      <div class="mc-product-card" style="opacity: 0.6; pointer-events: none; animation: pulse 1.5s infinite;">
        <div class="mc-card-media" style="background-color: var(--color-bg-soft);"></div>
        <div style="padding: 1rem; display: flex; flex-direction: column; gap: 0.5rem;">
          <div style="height: 14px; width: 40%; background: var(--color-bg-soft); border-radius: 4px;"></div>
          <div style="height: 18px; width: 80%; background: var(--color-bg-soft); border-radius: 4px;"></div>
          <div style="height: 16px; width: 30%; background: var(--color-bg-soft); border-radius: 4px;"></div>
        </div>
      </div>
    `).join('');

    // Query Products from Django Backend
    const queryResult = await fetchProducts(state);
    if (currentId !== renderRequestId) return; // Discard stale responses

    const { products, total, page, totalPages, activeFilterCount } = queryResult;

    // A. Update Header & Breadcrumb
    if (breadcrumbCategory) {
      breadcrumbCategory.textContent = state.search ? `Search: ${state.search}` : state.category;
    }

    if (shopTitle) {
      if (state.search) {
        shopTitle.textContent = `Search results for "${state.search}"`;
      } else if (state.category === 'Jeans') {
        shopTitle.textContent = "Men's Jeans";
      } else if (state.category === 'All') {
        shopTitle.textContent = "Shop Men's Fashion";
      } else {
        shopTitle.textContent = `Men's ${state.category}`;
      }
    }

    if (shopSubtitle) {
      if (state.search) {
        shopSubtitle.textContent = `Showing ${total} items matching your search criteria.`;
      } else if (state.category === 'Jeans') {
        shopSubtitle.textContent = "Find your perfect fit from our premium custom denim collection.";
      } else {
        shopSubtitle.textContent = `Discover premium ${state.category.toLowerCase()} crafted for the modern man.`;
      }
    }

    // B. Show / Hide Jeans Fit Pills Bar
    if (fitPillsBar) {
      fitPillsBar.style.display = state.category === 'Jeans' || state.category === 'All' ? 'block' : 'none';
    }

    // C. Update Category Tabs Active State
    catTabs.forEach(tab => {
      const isSelected = tab.dataset.category === state.category;
      tab.classList.toggle('is-active', isSelected);
    });

    // D. Update Fit Pills Active State
    fitPills.forEach(pill => {
      const isSelected = state.fits.includes(pill.dataset.fit);
      pill.classList.toggle('is-active', isSelected);
    });

    // E. Sync Desktop & Mobile Sidebar Controls UI with state
    syncSidebarControls();

    // F. Render Product Count
    if (productCount) {
      const filterNotice = (state.search || activeFilterCount > 0) ? ' Found' : '';
      productCount.textContent = `${total} ${total === 1 ? 'Product' : 'Products'}${filterNotice}`;
    }

    // G. Render Active Filter Chips
    renderActiveChips();

    // H. Render Product Cards Grid
    productGrid.innerHTML = '';

    if (products.length === 0) {
      // Empty State
      productGrid.innerHTML = `
        <div class="mc-empty-state" style="grid-column: 1 / -1; padding: 4rem 1rem; text-align: center;">
          <div style="font-size: 2.75rem; margin-bottom: 0.75rem;">🔍</div>
          <h3 class="text-h3" style="font-size: 1.5rem; font-weight: 700; margin-bottom: 0.5rem;">No products match your criteria</h3>
          <p class="text-body" style="max-width: 460px; margin: 0 auto 1.25rem; color: var(--color-text-secondary); line-height: 1.6;">
            We couldn't find any products matching your active filters or search terms. Try clearing filters or searching for popular styles like <em>"Slim Fit"</em>, <em>"Indigo"</em>, or SKU <em>"MC-JNS-001"</em>.
          </p>
          <button type="button" class="mc-btn mc-btn-primary mc-btn-md" id="mc-empty-clear-btn">
            Clear All Filters & Reset
          </button>
        </div>
      `;

      const emptyClearBtn = document.getElementById('mc-empty-clear-btn');
      if (emptyClearBtn) {
        emptyClearBtn.addEventListener('click', clearAllFilters);
      }
    } else {
      products.forEach(product => {
        const card = createProductCard(product);

        // Quick View Click Callback
        const quickViewBtn = card.querySelector('[data-action="quickview"]');
        if (quickViewBtn) {
          quickViewBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openQuickViewModal(product);
          });
        }

        // Add to Cart Toast Feedback
        const addCartBtn = card.querySelector('[data-action="add-cart"]');
        if (addCartBtn) {
          addCartBtn.addEventListener('click', () => {
            showToast(`${product.name} added to your cart!`, 'success');
          });
        }

        productGrid.appendChild(card);
      });
    }

    // I. Render Pagination
    renderPagination(page, totalPages);
  };

  // Sync Sidebar Checkboxes and Radios
  const syncSidebarControls = () => {
    document.querySelectorAll('.sidebar-cat-cb').forEach(cb => {
      cb.checked = state.category === 'All' ? false : cb.value.toLowerCase() === state.category.toLowerCase();
    });

    document.querySelectorAll('.sidebar-fit-cb').forEach(cb => {
      cb.checked = state.fits.includes(cb.value);
    });

    document.querySelectorAll('.mc-size-filter-btn').forEach(btn => {
      btn.classList.toggle('is-active', state.sizes.includes(btn.dataset.size));
    });

    document.querySelectorAll('.mc-color-filter-pill').forEach(pill => {
      pill.classList.toggle('is-active', state.colors.includes(pill.dataset.color));
    });

    document.querySelectorAll('.sidebar-avail-radio').forEach(radio => {
      radio.checked = radio.value === state.availability;
    });

    if (priceSlider && priceMaxVal) {
      priceSlider.value = state.maxPrice;
      priceMaxVal.textContent = `₹${state.maxPrice.toLocaleString('en-IN')}`;
    }

    document.querySelectorAll('.sidebar-rating-radio').forEach(radio => {
      radio.checked = parseFloat(radio.value) === state.minRating;
    });

    if (sortSelect) sortSelect.value = state.sort;
  };

  // 6. Render Active Filter Chips
  const renderActiveChips = () => {
    if (!chipsList || !activeChipsBar) return;

    chipsList.innerHTML = '';
    const activeItems = [];

    if (state.category && state.category !== 'All') {
      activeItems.push({ label: `Category: ${state.category}`, type: 'category', value: state.category });
    }

    state.fits.forEach(fit => {
      activeItems.push({ label: `Fit: ${fit}`, type: 'fit', value: fit });
    });

    state.sizes.forEach(sz => {
      activeItems.push({ label: `Size: ${sz}`, type: 'size', value: sz });
    });

    state.colors.forEach(col => {
      activeItems.push({ label: `Color: ${col}`, type: 'color', value: col });
    });

    if (state.availability === 'in_stock') {
      activeItems.push({ label: 'In Stock Only', type: 'availability', value: 'in_stock' });
    }

    if (state.maxPrice < 5000) {
      activeItems.push({ label: `Max ₹${state.maxPrice}`, type: 'maxPrice', value: state.maxPrice });
    }

    if (state.minRating > 0) {
      activeItems.push({ label: `${state.minRating}★ & above`, type: 'minRating', value: state.minRating });
    }

    if (state.search) {
      activeItems.push({ label: `Search: "${state.search}"`, type: 'search', value: state.search });
    }

    if (state.badge) {
      activeItems.push({ label: `Tag: ${state.badge}`, type: 'badge', value: state.badge });
    }

    if (activeItems.length === 0) {
      activeChipsBar.style.display = 'none';
    } else {
      activeChipsBar.style.display = 'flex';
      activeItems.forEach(item => {
        const chip = document.createElement('span');
        chip.className = 'mc-filter-chip';
        chip.innerHTML = `
          <span>${item.label}</span>
          <button type="button" class="mc-chip-remove" aria-label="Remove ${item.label}">
            ${getIcon('close', { size: 12 })}
          </button>
        `;

        chip.querySelector('.mc-chip-remove').addEventListener('click', () => {
          removeFilterItem(item.type, item.value);
        });

        chipsList.appendChild(chip);
      });
    }
  };

  // 7. Remove Single Filter
  const removeFilterItem = (type, value) => {
    if (type === 'category') state.category = 'All';
    if (type === 'fit') state.fits = state.fits.filter(f => f !== value);
    if (type === 'size') state.sizes = state.sizes.filter(s => s !== value);
    if (type === 'color') state.colors = state.colors.filter(c => c !== value);
    if (type === 'availability') state.availability = '';
    if (type === 'maxPrice') state.maxPrice = 5000;
    if (type === 'minRating') state.minRating = 0;
    if (type === 'badge') state.badge = '';
    if (type === 'search') {
      state.search = '';
      if (searchInput) searchInput.value = '';
      if (searchClearBtn) searchClearBtn.classList.remove('is-visible');
    }
    state.page = 1;
    render();
  };

  // 8. Clear All Filters
  const clearAllFilters = () => {
    state.category = 'All';
    state.fits = [];
    state.sizes = [];
    state.colors = [];
    state.availability = '';
    state.minPrice = 500;
    state.maxPrice = 5000;
    state.minRating = 0;
    state.badge = '';
    state.search = '';
    state.page = 1;

    if (searchInput) searchInput.value = '';
    if (searchClearBtn) searchClearBtn.classList.remove('is-visible');

    render();
  };

  if (clearAllChipsBtn) {
    clearAllChipsBtn.addEventListener('click', clearAllFilters);
  }

  // 9. Render Pagination Controls
  const renderPagination = (currentPage, totalPages) => {
    if (!paginationEl) return;
    paginationEl.innerHTML = '';

    if (totalPages <= 1) {
      paginationEl.style.display = 'none';
      return;
    }
    paginationEl.style.display = 'flex';

    // Prev Button
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'mc-page-btn';
    prevBtn.disabled = currentPage === 1;
    prevBtn.innerHTML = `${getIcon('arrow-left', { size: 14 })} Prev`;
    prevBtn.addEventListener('click', () => {
      if (state.page > 1) {
        state.page--;
        render();
        window.scrollTo({ top: 220, behavior: 'smooth' });
      }
    });
    paginationEl.appendChild(prevBtn);

    // Numbered Buttons
    for (let i = 1; i <= totalPages; i++) {
      const pageBtn = document.createElement('button');
      pageBtn.type = 'button';
      pageBtn.className = `mc-page-btn ${i === currentPage ? 'is-active' : ''}`;
      pageBtn.textContent = i;
      pageBtn.addEventListener('click', () => {
        state.page = i;
        render();
        window.scrollTo({ top: 220, behavior: 'smooth' });
      });
      paginationEl.appendChild(pageBtn);
    }

    // Next Button
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'mc-page-btn';
    nextBtn.disabled = currentPage === totalPages;
    nextBtn.innerHTML = `Next ${getIcon('arrow-right', { size: 14 })}`;
    nextBtn.addEventListener('click', () => {
      if (state.page < totalPages) {
        state.page++;
        render();
        window.scrollTo({ top: 220, behavior: 'smooth' });
      }
    });
    paginationEl.appendChild(nextBtn);
  };

  // 10. Event Listeners for Filters & Controls

  // Category Tabs
  catTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      state.category = tab.dataset.category;
      state.page = 1;
      render();
    });
  });

  // Fit Pills
  fitPills.forEach(pill => {
    pill.addEventListener('click', () => {
      const fit = pill.dataset.fit;
      if (state.fits.includes(fit)) {
        state.fits = state.fits.filter(f => f !== fit);
      } else {
        state.fits.push(fit);
      }
      state.page = 1;
      render();
    });
  });

  // Debounced Search Input
  const handleDebouncedSearch = debounce((query) => {
    state.search = query;
    state.page = 1;
    render();
  }, 250);

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      searchClearBtn?.classList.toggle('is-visible', val.length > 0);
      handleDebouncedSearch(val);
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        state.search = searchInput.value.trim();
        state.page = 1;
        render();
      }
    });
  }

  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', () => {
      searchInput.value = '';
      state.search = '';
      state.page = 1;
      searchClearBtn.classList.remove('is-visible');
      render();
    });
  }

  // Sort Dropdown
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.sort = e.target.value;
      state.page = 1;
      render();
    });
  }

  // Desktop & Mobile Sidebar Category Checkboxes
  const bindCategoryCheckboxes = (container) => {
    container.querySelectorAll('.sidebar-cat-cb').forEach(cb => {
      cb.addEventListener('change', (e) => {
        if (e.target.checked) {
          state.category = e.target.value;
        } else if (state.category.toLowerCase() === e.target.value.toLowerCase()) {
          state.category = 'All';
        }
        state.page = 1;
        render();
      });
    });
  };
  bindCategoryCheckboxes(document);

  // Desktop & Mobile Sidebar Fit Checkboxes
  const bindFitCheckboxes = (container) => {
    container.querySelectorAll('.sidebar-fit-cb').forEach(cb => {
      cb.addEventListener('change', (e) => {
        const fit = e.target.value;
        if (e.target.checked) {
          if (!state.fits.includes(fit)) state.fits.push(fit);
        } else {
          state.fits = state.fits.filter(f => f !== fit);
        }
        state.page = 1;
        render();
      });
    });
  };
  bindFitCheckboxes(document);

  // Desktop & Mobile Sidebar Size Buttons
  const bindSizeButtons = (container) => {
    container.querySelectorAll('.mc-size-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const sz = btn.dataset.size;
        if (state.sizes.includes(sz)) {
          state.sizes = state.sizes.filter(s => s !== sz);
        } else {
          state.sizes.push(sz);
        }
        state.page = 1;
        render();
      });
    });
  };
  bindSizeButtons(document);

  // Desktop & Mobile Sidebar Color Pills
  const bindColorPills = (container) => {
    container.querySelectorAll('.mc-color-filter-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        const col = pill.dataset.color;
        if (state.colors.includes(col)) {
          state.colors = state.colors.filter(c => c !== col);
        } else {
          state.colors.push(col);
        }
        state.page = 1;
        render();
      });
    });
  };
  bindColorPills(document);

  // Desktop & Mobile Sidebar Availability Radios
  const bindAvailabilityRadios = (container) => {
    container.querySelectorAll('.sidebar-avail-radio').forEach(radio => {
      radio.addEventListener('change', (e) => {
        if (e.target.checked) {
          state.availability = e.target.value;
          state.page = 1;
          render();
        }
      });
    });
  };
  bindAvailabilityRadios(document);

  // Sidebar Price Slider
  if (priceSlider) {
    priceSlider.addEventListener('input', (e) => {
      state.maxPrice = parseInt(e.target.value);
      if (priceMaxVal) priceMaxVal.textContent = `₹${state.maxPrice.toLocaleString('en-IN')}`;
    });

    priceSlider.addEventListener('change', () => {
      state.page = 1;
      render();
    });
  }

  // Sidebar Rating Radios
  const bindRatingRadios = (container) => {
    container.querySelectorAll('.sidebar-rating-radio').forEach(radio => {
      radio.addEventListener('change', (e) => {
        if (e.target.checked) {
          state.minRating = parseFloat(e.target.value);
          state.page = 1;
          render();
        }
      });
    });
  };
  bindRatingRadios(document);

  // 11. Mobile Filter Drawer Setup
  const mobileTrigger = document.getElementById('mc-mobile-filter-trigger');
  const drawerOverlay = document.getElementById('mc-filter-drawer-overlay');
  const drawerCloseBtn = document.getElementById('mc-filter-drawer-close');
  const drawerBody = document.getElementById('mc-mobile-drawer-body');
  const drawerApplyBtn = document.getElementById('mc-drawer-apply-btn');
  const drawerClearBtn = document.getElementById('mc-drawer-clear-btn');

  if (mobileTrigger && drawerOverlay && drawerBody) {
    const desktopSidebar = document.getElementById('mc-filter-sidebar');
    if (desktopSidebar) {
      drawerBody.innerHTML = desktopSidebar.innerHTML;
      // Re-bind listeners inside mobile drawer
      bindCategoryCheckboxes(drawerBody);
      bindFitCheckboxes(drawerBody);
      bindSizeButtons(drawerBody);
      bindColorPills(drawerBody);
      bindAvailabilityRadios(drawerBody);
      bindRatingRadios(drawerBody);

      const mobileSlider = drawerBody.querySelector('#sidebar-price-slider');
      const mobilePriceMax = drawerBody.querySelector('#sidebar-price-max-val');
      if (mobileSlider) {
        mobileSlider.id = 'mobile-price-slider';
        mobileSlider.addEventListener('input', (e) => {
          state.maxPrice = parseInt(e.target.value);
          if (mobilePriceMax) mobilePriceMax.textContent = `₹${state.maxPrice.toLocaleString('en-IN')}`;
          if (priceMaxVal) priceMaxVal.textContent = `₹${state.maxPrice.toLocaleString('en-IN')}`;
        });
      }
    }

    const openDrawer = () => {
      syncSidebarControls();
      drawerOverlay.classList.add('is-open');
      drawerOverlay.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    };

    const closeDrawer = () => {
      drawerOverlay.classList.remove('is-open');
      drawerOverlay.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    };

    mobileTrigger.addEventListener('click', openDrawer);
    if (drawerCloseBtn) drawerCloseBtn.addEventListener('click', closeDrawer);
    drawerOverlay.addEventListener('click', (e) => {
      if (e.target === drawerOverlay) closeDrawer();
    });

    if (drawerApplyBtn) {
      drawerApplyBtn.addEventListener('click', () => {
        closeDrawer();
        render();
      });
    }

    if (drawerClearBtn) {
      drawerClearBtn.addEventListener('click', () => {
        clearAllFilters();
        closeDrawer();
      });
    }
  }

  // Initial Render
  render();
});
