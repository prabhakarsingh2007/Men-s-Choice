import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Heart, ShoppingBag, Star, Truck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';

export default function QuickViewModal() {
  const navigate = useNavigate();
  const { quickViewProduct, closeQuickView, addToCart, toggleWishlist, isWishlisted, showToast } = useStore();

  const product = quickViewProduct;
  const gallery = product?.gallery?.length
    ? product.gallery
    : product
    ? [
        { type: 'front', label: 'Front', url: product.images?.front },
        { type: 'back', label: 'Back', url: product.images?.back },
        { type: 'side', label: 'Side', url: product.images?.side },
        { type: 'detail', label: 'Detail', url: product.images?.detail },
      ]
    : [];

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState('Standard');
  const [selectedSize, setSelectedSize] = useState('32');
  const [countdown, setCountdown] = useState('Order in --h --m --s');

  useEffect(() => {
    if (!product) return;
    setActiveImgIdx(0);
    setSelectedColor(product.colors?.[0] || 'Blue');
    setSelectedSize(product.sizes?.[1] || product.sizes?.[0] || '32');
  }, [product]);

  useEffect(() => {
    if (!product) return;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeQuickView();
    };
    document.addEventListener('keydown', onKeyDown);

    const updateCountdown = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      const diff = Math.max(0, Math.floor((end - now) / 1000));
      const h = String(Math.floor(diff / 3600)).padStart(2, '0');
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
      const s = String(diff % 60).padStart(2, '0');
      setCountdown(`Order in ${h}h ${m}m ${s}s`);
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);

    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKeyDown);
      clearInterval(timer);
    };
  }, [product, closeQuickView]);

  if (!product) return null;

  const deliveryDt = new Date();
  deliveryDt.setDate(deliveryDt.getDate() + 3);
  const deliveryDateLabel = deliveryDt.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  const fullStars = Math.floor(product.rating || 4.5);
  const wishlisted = isWishlisted(product);

  const handleAdd = () => {
    const ok = addToCart(product, selectedSize, selectedColor, 1, true);
    if (!ok) {
      showToast('Could not add this product to cart. Please try again.', 'error');
      return;
    }
    closeQuickView();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Quick View: ${product.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeQuickView();
      }}
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs animate-[mcFadeIn_0.2s_ease-out]"
    >
      <div className="relative max-h-[90vh] w-full max-w-[920px] overflow-y-auto rounded bg-white p-4 shadow-2xl sm:p-6 md:p-8">
        <button
          type="button"
          onClick={closeQuickView}
          aria-label="Close modal"
          className="absolute right-4 top-4 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#111111] transition hover:bg-[#111111] hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          {/* Media Gallery */}
          <div className="flex flex-col gap-3">
            <div className="relative aspect-[3/4] overflow-hidden rounded border border-[#E5E7EB] bg-[#F7F7F7]">
              <img
                src={gallery[activeImgIdx]?.url || product.images?.front}
                alt={product.name}
                className="h-full w-full object-cover object-top"
              />
              {product.badge && (
                <span className="absolute left-3 top-3 inline-flex rounded-xs bg-[#111111] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white">
                  {product.badge}
                </span>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2">
              {gallery.map((item, idx) => (
                <button
                  key={`${item.type}-${idx}`}
                  type="button"
                  onClick={() => setActiveImgIdx(idx)}
                  className={`aspect-square cursor-pointer overflow-hidden rounded border transition ${
                    idx === activeImgIdx ? 'border-2 border-[#111111]' : 'border-[#E5E7EB] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={item.url} alt={item.label} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Info & Selectors */}
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.08em]">
              <span className="font-semibold text-[#6B7280]">{product.category}</span>
              {product.fit && (
                <span className="rounded bg-[#F7F7F7] px-2 py-0.5 font-medium text-[#111111]">
                  {product.fit}
                </span>
              )}
            </div>

            <h2 className="font-display text-2xl font-bold leading-tight text-[#111111]">{product.name}</h2>

            <div className="flex items-center gap-2 text-xs">
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-3.5 w-3.5 ${
                      i < fullStars ? 'fill-[#F59E0B] text-[#F59E0B]' : 'fill-transparent text-[#D1D5DB]'
                    }`}
                  />
                ))}
              </div>
              <span className="font-semibold text-[#111111]">{Number(product.rating || 4.5).toFixed(1)}</span>
              <span className="text-[#6B7280]">({product.reviewCount} customer reviews)</span>
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="font-display text-2xl font-bold text-[#111111]">
                ₹{Number(product.currentPrice).toLocaleString('en-IN')}
              </span>
              {product.originalPrice && product.originalPrice > product.currentPrice && (
                <span className="text-sm text-[#9CA3AF] line-through">
                  ₹{Number(product.originalPrice).toLocaleString('en-IN')}
                </span>
              )}
              {product.discountPercentage > 0 && (
                <span className="rounded-xs bg-[#FEF2F2] px-2 py-0.5 text-xs font-bold text-[#DC2626]">
                  {product.discountPercentage}% OFF
                </span>
              )}
            </div>

            <p className="text-sm leading-relaxed text-[#6B7280]">
              {product.description ||
                'Premium menswear item crafted with meticulous attention to detail and long-lasting quality.'}
            </p>

            {/* Color Selector */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                Color: <span className="font-bold text-[#111111]">{selectedColor}</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {(product.colors || ['Blue']).map((col, idx) => {
                  const hex = product.colorHexes?.[idx] || '#111111';
                  const isSelected = selectedColor === col;
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSelectedColor(col)}
                      title={col}
                      aria-label={`Color ${col}`}
                      style={{ backgroundColor: hex }}
                      className={`h-7 w-7 cursor-pointer rounded-full border-2 transition ${
                        isSelected ? 'scale-110 border-[#111111] ring-2 ring-[#111111]/25' : 'border-white shadow-sm'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Size Selector */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  Size: <span className="font-bold text-[#111111]">{selectedSize}</span>
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                {(product.sizes || ['30', '32', '34', '36']).map((sz) => {
                  const active = selectedSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(sz)}
                      className={`min-w-[44px] cursor-pointer rounded-xs border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#E5E7EB] bg-white text-[#111111] hover:border-[#111111]'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-1">
              {product.inStock ? (
                <button
                  type="button"
                  onClick={handleAdd}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xs border border-[#111111] bg-[#111111] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#2B2B2B]"
                >
                  <ShoppingBag className="h-[18px] w-[18px]" />
                  <span>Add to Cart</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex flex-1 cursor-not-allowed items-center justify-center rounded-xs border border-[#E5E7EB] bg-[#F7F7F7] px-6 py-3.5 text-sm font-semibold text-[#9CA3AF]"
                >
                  Out of Stock
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const now = toggleWishlist(product);
                  showToast(now ? 'Added to Wishlist' : 'Removed from Wishlist', 'info');
                }}
                title="Add to Wishlist"
                className={`inline-flex cursor-pointer items-center justify-center rounded-xs border px-4 py-3.5 transition ${
                  wishlisted
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                    : 'border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white'
                }`}
              >
                <Heart className="h-[18px] w-[18px]" fill={wishlisted ? 'currentColor' : 'none'} />
              </button>
            </div>

            {/* Delivery Info Card */}
            <div className="mt-1 overflow-hidden rounded-lg border border-neutral-200 bg-white">
              <div className="flex items-center gap-2.5 border-b border-neutral-100 px-3 py-2.5">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-neutral-100 text-neutral-700">
                  <Truck className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1 text-xs">
                  <div className="text-neutral-800">
                    Delivery by <strong className="font-bold text-neutral-900">{deliveryDateLabel}</strong>
                  </div>
                  <div className="font-semibold text-orange-600">{countdown}</div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 px-3 py-2 text-xs text-neutral-700">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-neutral-100 text-neutral-700">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 9l1-5h16l1 5" />
                    <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" />
                    <path d="M9 20v-6h6v6" />
                  </svg>
                </span>
                <span>
                  Sold By <strong className="text-neutral-900">MEN&apos;S CHOICE</strong> &bull; 4.8★
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px] font-medium text-neutral-700">
              <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1">15-Day Return</span>
              <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1">Cash on Delivery</span>
              <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1">Free Delivery ₹999+</span>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
              <button
                type="button"
                onClick={() => {
                  closeQuickView();
                  navigate(`/product?slug=${encodeURIComponent(product.slug || product.id)}`);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-2 text-xs font-semibold text-[#111111] transition hover:bg-[#F7F7F7]"
              >
                <span>View Full Product Details</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <span className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
                <Truck className="h-3.5 w-3.5" /> In Stock &bull; Ships Tomorrow
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
