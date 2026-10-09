/**
 * MEN'S CHOICE — Decoupled Product Service Layer
 * Simulates API behavior (e.g., /api/products/?category=jeans&fit=slim-fit&search=blue)
 * Can be easily swapped with real Django backend API endpoints later.
 */

import { SAMPLE_PRODUCTS } from '../data/products.js';

export function queryProducts(params = {}) {
  const {
    category = 'All',
    fits = [],
    sizes = [],
    colors = [],
    minPrice = 500,
    maxPrice = 5000,
    minRating = 0,
    badge = '',
    search = '',
    sort = 'recommended',
    page = 1,
    pageSize = 12
  } = params;

  let results = [...SAMPLE_PRODUCTS];

  // 1. Category Filter
  if (category && category !== 'All') {
    const catLower = category.toLowerCase();
    results = results.filter(p => p.category.toLowerCase() === catLower);
  }

  // 2. Fits Filter
  if (fits && fits.length > 0) {
    results = results.filter(p => p.fit && fits.includes(p.fit));
  }

  // 3. Sizes Filter
  if (sizes && sizes.length > 0) {
    results = results.filter(p => p.sizes && p.sizes.some(s => sizes.includes(s)));
  }

  // 4. Colors Filter
  if (colors && colors.length > 0) {
    results = results.filter(p => p.colors && p.colors.some(c => colors.includes(c)));
  }

  // 5. Price Range Filter
  results = results.filter(p => p.currentPrice >= minPrice && p.currentPrice <= maxPrice);

  // 6. Rating Filter
  if (minRating > 0) {
    results = results.filter(p => p.rating >= minRating);
  }

  // 7. Badge / Promotion Filter (e.g. SALE)
  if (badge) {
    results = results.filter(p => p.badge === badge || p.secondaryBadge === badge);
  }

  // 8. Search Query Filter
  if (search && search.trim() !== '') {
    const query = search.trim().toLowerCase();
    results = results.filter(p => {
      const nameMatch = p.name.toLowerCase().includes(query);
      const catMatch = p.category.toLowerCase().includes(query);
      const fitMatch = p.fit ? p.fit.toLowerCase().includes(query) : false;
      const descMatch = p.description ? p.description.toLowerCase().includes(query) : false;
      const colorMatch = p.colors ? p.colors.some(c => c.toLowerCase().includes(query)) : false;
      return nameMatch || catMatch || fitMatch || descMatch || colorMatch;
    });
  }

  // 9. Sorting
  switch (sort) {
    case 'newest':
      results.sort((a, b) => (a.badge === 'NEW' ? -1 : 1));
      break;
    case 'price-low':
      results.sort((a, b) => a.currentPrice - b.currentPrice);
      break;
    case 'price-high':
      results.sort((a, b) => b.currentPrice - a.currentPrice);
      break;
    case 'rating':
      results.sort((a, b) => b.rating - a.rating);
      break;
    case 'popular':
      results.sort((a, b) => b.reviewCount - a.reviewCount);
      break;
    case 'recommended':
    default:
      // Default score based on rating + review count
      results.sort((a, b) => (b.rating * b.reviewCount) - (a.rating * a.reviewCount));
      break;
  }

  // Calculate active filter count
  let activeFilterCount = 0;
  if (category && category !== 'All') activeFilterCount++;
  if (fits.length > 0) activeFilterCount += fits.length;
  if (sizes.length > 0) activeFilterCount += sizes.length;
  if (colors.length > 0) activeFilterCount += colors.length;
  if (minPrice > 500 || maxPrice < 5000) activeFilterCount++;
  if (minRating > 0) activeFilterCount++;
  if (search.trim() !== '') activeFilterCount++;

  const total = results.length;
  const totalPages = Math.ceil(total / pageSize) || 1;
  const currentPage = Math.max(1, Math.min(page, totalPages));

  const startIndex = (currentPage - 1) * pageSize;
  const paginatedProducts = results.slice(startIndex, startIndex + pageSize);

  return {
    products: paginatedProducts,
    total,
    page: currentPage,
    pageSize,
    totalPages,
    activeFilterCount
  };
}

export function getProductById(id) {
  if (!id) return null;
  const targetId = String(id).trim().toLowerCase();
  const directMatch = SAMPLE_PRODUCTS.find(p => p.id.toLowerCase() === targetId || p.slug.toLowerCase() === targetId);
  if (directMatch) return directMatch;

  // Handle numeric index mapping (e.g. database ID 1 -> SAMPLE_PRODUCTS[0])
  const numericId = parseInt(targetId, 10);
  if (!isNaN(numericId) && numericId >= 1) {
    const idx = (numericId - 1) % SAMPLE_PRODUCTS.length;
    return SAMPLE_PRODUCTS[idx];
  }
  return null;
}

export function getProductBySlug(slug) {
  if (!slug) return null;
  const targetSlug = String(slug).trim().toLowerCase();
  return SAMPLE_PRODUCTS.find(p => p.slug.toLowerCase() === targetSlug) || null;
}

export function getRelatedProducts(currentProduct, limit = 4) {
  if (!currentProduct) return SAMPLE_PRODUCTS.slice(0, limit);
  const related = SAMPLE_PRODUCTS.filter(p => p.id !== currentProduct.id && p.category === currentProduct.category);
  if (related.length >= limit) return related.slice(0, limit);
  
  // Fill with other top products if not enough in same category
  const others = SAMPLE_PRODUCTS.filter(p => p.id !== currentProduct.id && p.category !== currentProduct.category);
  return [...related, ...others].slice(0, limit);
}
