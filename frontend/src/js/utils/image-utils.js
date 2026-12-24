const LOCAL_PRODUCT_WEBMAP_BASES = new Set([
  'jacket-1',
  'jeans-1',
  'jeans-2',
  'jeans-3',
  'jeans-4',
  'shirt-1',
  'trouser-1',
  'tshirt-1',
]);

/**
 * Returns WebP srcSet string when pointing to one of the locally shipped
 * /products/<name>.jpg assets; returns null for remote or uploaded /media/ URLs.
 */
export function getProductWebpSrcSet(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const normalized = rawUrl.trim().replace('/src/assets/products/', '/products/');
  const match = normalized.match(/^\/products\/([a-z0-9_-]+)\.(jpe?g|png|webp)(?:\?.*)?$/i);
  if (!match) return null;
  const base = match[1].toLowerCase();
  if (!LOCAL_PRODUCT_WEBMAP_BASES.has(base)) return null;
  return `/products/${base}-480w.webp 480w, /products/${base}.webp 800w`;
}
