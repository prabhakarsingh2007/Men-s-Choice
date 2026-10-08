/**
 * MEN'S CHOICE — Category Card Component Renderer
 */

import { getIcon } from '../icons.js';

export function createCategoryCard(category) {
  const card = document.createElement('a');
  card.href = `/shop.html?category=${encodeURIComponent(category.name)}`;
  card.className = 'mc-category-card';
  card.dataset.category = category.slug;
  card.setAttribute('aria-label', `Shop ${category.name}`);

  card.innerHTML = `
    <img src="${category.image}" alt="${category.name} collection" class="mc-category-img" loading="lazy" />
    <div class="mc-category-overlay"></div>
    <div class="mc-category-content">
      <div class="mc-category-info">
        <h4 class="mc-category-name">${category.name}</h4>
        <span class="mc-category-count">${category.itemCount}</span>
      </div>
      <div class="mc-category-arrow" aria-hidden="true">
        ${getIcon('arrow-right', { size: 16 })}
      </div>
    </div>
  `;

  return card;
}
