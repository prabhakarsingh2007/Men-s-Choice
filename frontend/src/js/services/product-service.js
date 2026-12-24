/**
 * MEN'S CHOICE — Decoupled Product Service Layer
 * Supports Django REST Framework API integration (/api/products/) with local fallback,
 * in-memory query caching, search autocompletion, and normalized product models.
 */

import { SAMPLE_PRODUCTS } from '../data/products.js';
import { buildApiUrl, resolveMediaUrl } from './api.js';

// Cache to prevent duplicate API requests and optimize performance
const apiCache = new Map();
const runtimeProductCache = new Map();
const CACHE_TTL_MS = 60000; // 60 seconds TTL

const LEGACY_SLUG_MAP = {
  'slim-fit-vintage-indigo-jeans': 'slim-fit-dark-indigo-jeans',
  'regular-fit-jet-black-denim': 'classic-black-stretch-slim-jeans',
  'straight-fit-japanese-selvedge-jeans': 'japanese-selvedge-raw-denim',
  'relaxed-fit-light-wash-jeans': 'relaxed-tapered-light-wash-jeans',
  'raw-selvedge-denim-jacket': 'trucker-heavyweight-denim-jacket',
  'tailored-linen-oxford-shirt': 'oxford-cotton-button-down-shirt',
  'heavyweight-supima-cotton-crewneck-tee': 'heavyweight-crewneck-t-shirt',
  'pleated-wool-blend-trousers': 'tailored-stretch-chino-trousers',
};

export function resolveCanonicalSlug(identifier) {
  if (!identifier) return '';
  const trimmed = String(identifier).trim();
  const mapped = LEGACY_SLUG_MAP[trimmed.toLowerCase()];
  return mapped || trimmed;
}

export function cacheProduct(product) {
  if (!product) return null;
  if (product.id) runtimeProductCache.set(String(product.id).trim().toLowerCase(), product);
  if (product.slug) runtimeProductCache.set(String(product.slug).trim().toLowerCase(), product);
  return product;
}

/**
 * Normalizes a product object whether it originates from Django DRF or local SAMPLE_PRODUCTS.
 */
function normalizeMediaUrl(url) {
  if (!url) return '/products/jeans-1.jpg';
  return resolveMediaUrl(url) || '/products/jeans-1.jpg';
}

export function normalizeProduct(apiProduct) {
  if (!apiProduct) return null;
  // If already normalized or local format with existing images.front object
  if (apiProduct.currentPrice !== undefined && apiProduct.images && typeof apiProduct.images.front === 'string') {
    return apiProduct;
  }

  const imagesList = apiProduct.images || [];
  const primaryUrl = normalizeMediaUrl(apiProduct.primary_image || imagesList[0]?.image_url || '/products/jeans-1.jpg');
  const imgFront = normalizeMediaUrl(imagesList[0]?.image_url || primaryUrl);
  const imgBack = normalizeMediaUrl(imagesList[1]?.image_url || imgFront);
  const imgSide = normalizeMediaUrl(imagesList[2]?.image_url || imgFront);
  const imgDetail = normalizeMediaUrl(imagesList[3]?.image_url || imgFront);

  const variants = apiProduct.variants || [];
  const sizes = [...new Set(variants.map(v => v.size).filter(Boolean))];
  const colors = [...new Set(variants.map(v => v.color_name).filter(Boolean))];
  const colorHexes = [...new Set(variants.map(v => v.color_hex).filter(Boolean))];
  const sku = variants[0]?.sku || `MC-PRD-${apiProduct.id}`;
  const rawSku = variants.find(v => v.sku)?.sku || '';
  const inStock = variants.length > 0 ? variants.some(v => (v.stock_quantity || 0) > 0) : true;

  const price = parseFloat(apiProduct.price) || 0;
  const origPrice = apiProduct.original_price ? parseFloat(apiProduct.original_price) : price;
  const discount = apiProduct.discount_percent || (origPrice > price ? Math.round(((origPrice - price) / origPrice) * 100) : 0);

  const result = {
    id: String(apiProduct.id || apiProduct.slug),
    slug: apiProduct.slug || String(apiProduct.id || ''),
    name: apiProduct.name,
    category: apiProduct.category_name || (typeof apiProduct.category === 'string' ? apiProduct.category : 'Jeans'),
    sku: sku,
    rawSku: rawSku,
    fromApi: true,
    fit: apiProduct.fit || 'Regular Fit',
    currentPrice: price,
    originalPrice: origPrice,
    discountPercentage: discount,
    rating: parseFloat(apiProduct.rating) || 4.5,
    reviewCount: apiProduct.review_count || 12,
    badge: apiProduct.badge || '',
    secondaryBadge: discount > 0 ? 'SALE' : '',
    inStock: inStock,
    colors: colors.length > 0 ? colors : ['Standard'],
    colorHexes: colorHexes.length > 0 ? colorHexes : ['#1E3A8A'],
    sizes: sizes.length > 0 ? sizes : ['30', '32', '34'],
    description: apiProduct.description || apiProduct.subtitle || '',
    fabricDetails: apiProduct.fabric || '100% Premium Cotton / Denim',
    images: {
      front: imgFront,
      back: imgBack,
      side: imgSide,
      detail: imgDetail
    },
    gallery: imagesList.length > 0 ? imagesList.map((img, idx) => ({
      type: idx === 0 ? 'front' : idx === 1 ? 'back' : idx === 2 ? 'side' : 'detail',
      label: img.alt_text || `Angle ${idx + 1}`,
      url: normalizeMediaUrl(img.image_url)
    })) : [
      { type: 'front', label: 'Front View', url: imgFront },
      { type: 'back', label: 'Back View', url: imgBack }
    ]
  };
  return result;
}

function finalizeNormalizedProduct(apiProduct) {
  return cacheProduct(normalizeProduct(apiProduct));
}

/**
 * Fetch products from Django DRF backend (/api/products/) with filters, search, and pagination.
 */
export async function fetchProducts(params = {}) {
  const {
    category = 'All',
    fits = [],
    sizes = [],
    colors = [],
    minPrice = 500,
    maxPrice = 5000,
    minRating = 0,
    availability = '',
    badge = '',
    search = '',
    sort = 'recommended',
    page = 1,
    pageSize = 12
  } = params;

  // Build query string
  const query = new URLSearchParams();
  if (category && category !== 'All') query.set('category', category);
  if (fits.length > 0) query.set('fit', fits.join(','));
  if (sizes.length > 0) query.set('size', sizes.join(','));
  if (colors.length > 0) query.set('color', colors.join(','));
  if (availability) query.set('availability', availability);
  if (minPrice && minPrice > 500) query.set('min_price', minPrice);
  if (maxPrice && maxPrice < 5000) query.set('max_price', maxPrice);
  if (minRating > 0) query.set('min_rating', minRating);
  if (badge) query.set('badge', badge);
  if (search && search.trim() !== '') query.set('search', search.trim());
  if (sort) query.set('sort', sort);
  query.set('page', page);
  query.set('page_size', pageSize);

  const cacheKey = `/api/products/?${query.toString()}`;
  const now = Date.now();

  // Return cached result if available and fresh
  if (apiCache.has(cacheKey)) {
    const cached = apiCache.get(cacheKey);
    if (now - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }
  }

  try {
    const response = await fetch(buildApiUrl(`/api/products/?${query.toString()}`), {
      headers: { 'Accept': 'application/json' }
    });

    if (!response.ok) {
      throw new Error(`API responded with status ${response.status}`);
    }

    const data = await response.json();
    if (data.success && Array.isArray(data.products)) {
      const normalizedList = data.products.map(finalizeNormalizedProduct).filter(Boolean);
      const result = {
        products: normalizedList,
        total: data.count,
        page: data.page,
        pageSize: data.page_size,
        totalPages: data.total_pages,
        hasNext: data.has_next,
        hasPrev: data.has_prev,
        filters: data.filters || {},
        activeFilterCount: calculateActiveFilterCount(params)
      };

      // Store in memory cache
      apiCache.set(cacheKey, { timestamp: now, data: result });
      return result;
    }
  } catch (error) {
    console.warn('Backend API request failed or offline; using local data fallback:', error);
  }

  // Graceful fallback to local query
  return queryProducts(params);
}

/**
 * Fast search autocompletion helper for the navbar search overlay.
 */
export async function searchProducts(searchTerm, limit = 6) {
  if (!searchTerm || searchTerm.trim().length === 0) return [];
  const q = searchTerm.trim();
  const cacheKey = `search:${q.toLowerCase()}:${limit}`;

  if (apiCache.has(cacheKey)) {
    const cached = apiCache.get(cacheKey);
    if (Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }
  }

  try {
    const response = await fetch(
      buildApiUrl(`/api/products/?search=${encodeURIComponent(q)}&page_size=${limit}`),
      {
      headers: { 'Accept': 'application/json' }
    });
    if (response.ok) {
      const data = await response.json();
      if (data.success && Array.isArray(data.products)) {
        const results = data.products.map(finalizeNormalizedProduct).filter(Boolean);
        apiCache.set(cacheKey, { timestamp: Date.now(), data: results });
        return results;
      }
    }
  } catch (err) {
    console.warn('Navbar search API fetch failed; falling back to local search:', err);
  }

  // Local fallback search
  const local = queryProducts({ search: q, pageSize: limit });
  return local.products;
}

/**
 * Helper to calculate count of active non-default filters.
 */
function calculateActiveFilterCount(params) {
  const {
    category = 'All',
    fits = [],
    sizes = [],
    colors = [],
    availability = '',
    minPrice = 500,
    maxPrice = 5000,
    minRating = 0,
    search = ''
  } = params;

  let count = 0;
  if (category && category !== 'All') count++;
  if (fits.length > 0) count += fits.length;
  if (sizes.length > 0) count += sizes.length;
  if (colors.length > 0) count += colors.length;
  if (availability) count++;
  if (minPrice > 500 || maxPrice < 5000) count++;
  if (minRating > 0) count++;
  if (search && search.trim() !== '') count++;
  return count;
}

/**
 * Synchronous in-memory fallback query (backwards-compatible).
 */
export function queryProducts(params = {}) {
  const {
    category = 'All',
    fits = [],
    sizes = [],
    colors = [],
    minPrice = 500,
    maxPrice = 5000,
    minRating = 0,
    availability = '',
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

  // 5. Availability Filter
  if (availability === 'in_stock') {
    results = results.filter(p => p.inStock);
  } else if (availability === 'out_of_stock') {
    results = results.filter(p => !p.inStock);
  }

  // 6. Price Range Filter
  results = results.filter(p => p.currentPrice >= minPrice && p.currentPrice <= maxPrice);

  // 7. Rating Filter
  if (minRating > 0) {
    results = results.filter(p => p.rating >= minRating);
  }

  // 8. Badge Filter
  if (badge) {
    results = results.filter(p => p.badge === badge || p.secondaryBadge === badge);
  }

  // 9. Search Query Filter (name, category, fit, description, colors, and SKU)
  if (search && search.trim() !== '') {
    const query = search.trim().toLowerCase();
    results = results.filter(p => {
      const nameMatch = p.name.toLowerCase().includes(query);
      const catMatch = p.category.toLowerCase().includes(query);
      const fitMatch = p.fit ? p.fit.toLowerCase().includes(query) : false;
      const descMatch = p.description ? p.description.toLowerCase().includes(query) : false;
      const colorMatch = p.colors ? p.colors.some(c => c.toLowerCase().includes(query)) : false;
      const skuMatch = p.sku ? p.sku.toLowerCase().includes(query) : false;
      return nameMatch || catMatch || fitMatch || descMatch || colorMatch || skuMatch;
    });
  }

  // 10. Sorting
  switch (sort) {
    case 'newest':
      results.sort((a, b) => (a.badge === 'NEW' ? -1 : 1));
      break;
    case 'price-low':
    case 'price-asc':
      results.sort((a, b) => a.currentPrice - b.currentPrice);
      break;
    case 'price-high':
    case 'price-desc':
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
      results.sort((a, b) => (b.rating * b.reviewCount) - (a.rating * a.reviewCount));
      break;
  }

  const activeFilterCount = calculateActiveFilterCount(params);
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
    hasNext: currentPage < totalPages,
    hasPrev: currentPage > 1,
    activeFilterCount
  };
}

export async function fetchProductByIdOrSlug(idOrSlug) {
  if (!idOrSlug) return null;
  const key = resolveCanonicalSlug(idOrSlug);
  const cacheKey = `detail:${key.toLowerCase()}`;
  const now = Date.now();

  if (apiCache.has(cacheKey)) {
    const cached = apiCache.get(cacheKey);
    if (now - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }
  }

  try {
    const response = await fetch(buildApiUrl(`/api/products/${encodeURIComponent(key)}/`), {
      headers: { 'Accept': 'application/json' }
    });
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`API responded with status ${response.status}`);
    }
    const data = await response.json();
    if (data.success && data.product) {
      const normalized = finalizeNormalizedProduct(data.product);
      apiCache.set(cacheKey, { timestamp: now, data: normalized });
      return normalized;
    }
  } catch (err) {
    console.warn('Product detail API fetch failed; falling back to cache/local data:', err);
  }

  return getProductById(key);
}

export async function fetchRelatedProducts(currentProduct, limit = 4) {
  if (!currentProduct) return [];
  try {
    const categoryQuery = currentProduct.category ? `&category=${encodeURIComponent(currentProduct.category)}` : '';
    const response = await fetch(
      buildApiUrl(`/api/products/?page_size=${limit + 2}${categoryQuery}`),
      {
      headers: { 'Accept': 'application/json' }
    });
    if (response.ok) {
      const data = await response.json();
      if (data.success && Array.isArray(data.products)) {
        const filtered = data.products
          .map(finalizeNormalizedProduct)
          .filter(p => p && p.slug !== currentProduct.slug && String(p.id) !== String(currentProduct.id))
          .slice(0, limit);
        if (filtered.length > 0) return filtered;
      }
    }
  } catch (err) {
    console.warn('Related products API fetch failed; using local fallback:', err);
  }
  return getRelatedProducts(currentProduct, limit);
}

export function getProductById(id) {
  if (!id) return null;
  const targetId = resolveCanonicalSlug(id).toLowerCase();
  const cachedMatch = runtimeProductCache.get(targetId);
  if (cachedMatch) return cachedMatch;

  return SAMPLE_PRODUCTS.find(p => p.id.toLowerCase() === targetId || p.slug.toLowerCase() === targetId) || null;
}

export function getProductBySlug(slug) {
  if (!slug) return null;
  const targetSlug = resolveCanonicalSlug(slug).toLowerCase();
  const cachedMatch = runtimeProductCache.get(targetSlug);
  if (cachedMatch) return cachedMatch;

  return SAMPLE_PRODUCTS.find(p => p.slug.toLowerCase() === targetSlug) || null;
}

export function getRelatedProducts(currentProduct, limit = 4) {
  if (!currentProduct) return SAMPLE_PRODUCTS.slice(0, limit);
  const related = SAMPLE_PRODUCTS.filter(p => p.id !== currentProduct.id && p.category === currentProduct.category);
  if (related.length >= limit) return related.slice(0, limit);
  
  const others = SAMPLE_PRODUCTS.filter(p => p.id !== currentProduct.id && p.category !== currentProduct.category);
  return [...related, ...others].slice(0, limit);
}

/**
 * Standard utility to debounce callback execution.
 */
export function debounce(fn, delay = 300) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}
