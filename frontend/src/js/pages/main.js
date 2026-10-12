/**
 * MEN'S CHOICE — Design System & Component Library Controller
 * Mounts components, handles interactions, and displays design specifications
 */

import { ICONS, getIcon, initIcons } from '../utils/icons.js';
import { SAMPLE_PRODUCTS } from '../data/products.js';
import { CATEGORIES } from '../data/categories.js';
import { createAnnouncementBar } from '../components/announcement-bar.js';
import { createNavbar } from '../components/navbar.js';
import { createProductCard } from '../components/product-card.js';
import { createCategoryCard } from '../components/category-card.js';
import { createFooter } from '../components/footer.js';

document.addEventListener('DOMContentLoaded', () => {
  // 1. Mount Top Announcement Bar
  const announcementMount = document.getElementById('announcement-mount');
  if (announcementMount) {
    announcementMount.appendChild(createAnnouncementBar());
  }

  // 2. Mount Main Navbar Component
  const navbarMount = document.getElementById('navbar-mount');
  if (navbarMount) {
    navbarMount.appendChild(createNavbar());
  }

  // 3. Render Lucide Icons Grid
  const iconGrid = document.getElementById('icon-system-grid');
  if (iconGrid) {
    Object.keys(ICONS).forEach(iconName => {
      const card = document.createElement('div');
      card.className = 'icon-card';
      card.innerHTML = `
        <div style="color: var(--color-primary);">${getIcon(iconName, { size: 24 })}</div>
        <span class="icon-card-name">${iconName}</span>
      `;
      iconGrid.appendChild(card);
    });
  }

  // 4. Mount Product Cards Grid
  const productGrid = document.getElementById('product-cards-grid');
  if (productGrid) {
    SAMPLE_PRODUCTS.forEach(product => {
      const card = createProductCard(product);
      productGrid.appendChild(card);
    });
  }

  // 5. Mount Category Cards Grid
  const categoryGrid = document.getElementById('category-cards-grid');
  if (categoryGrid) {
    CATEGORIES.forEach(category => {
      const card = createCategoryCard(category);
      categoryGrid.appendChild(card);
    });
  }

  // 6. Mount Multi-Image Architecture Inspector (Jeans product demonstration)
  const jeansMultiImgMount = document.getElementById('jeans-multi-image-demo');
  if (jeansMultiImgMount) {
    const jeans = SAMPLE_PRODUCTS[0]; // Slim Fit Indigo Jeans
    jeansMultiImgMount.innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1.25rem; width: 100%;">
        ${jeans.gallery.map(item => `
          <div style="border: 1px solid var(--color-border); border-radius: var(--radius-xs); overflow: hidden; background: #fff;">
            <div style="aspect-ratio: 3/4; overflow: hidden; position: relative;">
              <img src="${item.url}" alt="${jeans.name} - ${item.label}" style="width: 100%; height: 100%; object-fit: cover;" />
              <span style="position: absolute; bottom: 8px; left: 8px; background: rgba(17,17,17,0.85); color: #fff; font-size: 0.6875rem; font-weight: 600; padding: 0.2rem 0.5rem; border-radius: 2px;">
                ${item.label}
              </span>
            </div>
            <div style="padding: 0.75rem; font-size: 0.75rem; color: var(--color-text-secondary); display: flex; justify-content: space-between;">
              <span>Angle: <strong>${item.type}</strong></span>
              <span>1 Product ID: <code>${jeans.id}</code></span>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  // 7. Mount Footer Component
  const footerMount = document.getElementById('footer-mount');
  if (footerMount) {
    footerMount.appendChild(createFooter());
  }

  // 8. Interactive Password Visibility Toggle
  const togglePasswordBtn = document.getElementById('toggle-password-demo');
  const passwordInput = document.getElementById('input-password-demo');
  if (togglePasswordBtn && passwordInput) {
    togglePasswordBtn.addEventListener('click', () => {
      const isPassword = passwordInput.type === 'password';
      passwordInput.type = isPassword ? 'text' : 'password';
      togglePasswordBtn.innerHTML = isPassword ? getIcon('eye-off', { size: 18 }) : getIcon('eye', { size: 18 });
    });
  }

  // 9. Viewport Size Tracker for Responsive Foundation Verification
  const viewportIndicator = document.getElementById('viewport-size-display');
  const updateViewportIndicator = () => {
    if (viewportIndicator) {
      const width = window.innerWidth;
      let label = 'Desktop (1440px+)';
      if (width <= 480) label = 'Mobile (390px - 480px)';
      else if (width <= 768) label = 'Tablet (768px)';
      else if (width <= 1100) label = 'Small Desktop';
      viewportIndicator.textContent = `${width}px — ${label}`;
    }
  };
  window.addEventListener('resize', updateViewportIndicator);
  updateViewportIndicator();

  // 10. Initialize static data-icon elements
  initIcons(document);
});
