import React, { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Eye, Heart, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import { getProductWebpSrcSet } from '../js/utils/image-utils.js';

function ProductCard({ product }) {
  const { addToCart, toggleWishlist, isWishlisted, openQuickView, showToast } = useStore();

  const galleryItems = product.gallery?.length
    ? product.gallery
    : [
        { type: 'front', label: 'Front', url: product.images.front },
        { type: 'back', label: 'Back', url: product.images.back },
        { type: 'side', label: 'Side', url: product.images.side },
        { type: 'detail', label: 'Detail', url: product.images.detail },
      ];

  const [activeAngleIdx, setActiveAngleIdx] = useState(0);
  const [imgSrc, setImgSrc] = useState(galleryItems[0]?.url || product.images?.front);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const wishlisted = isWishlisted(product);
  const productUrl = `/product?slug=${encodeURIComponent(product.slug || product.id)}`;
  const fullStars = Math.floor(product.rating || 4.5);

  const badgeStyle = (badge) => {
    if (badge === 'SALE') return 'bg-[#DC2626] text-white border-[#DC2626]';
    if (badge === 'BEST SELLER') return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
    if (badge === 'OUT OF STOCK') return 'bg-[#F7F7F7] text-[#6B7280] border-[#E5E7EB]';
    return 'bg-[#111111] text-white border-[#111111]';
  };

  const handleAngleChange = (idx, url) => {
    setActiveAngleIdx(idx);
    setImgSrc(url);
  };

  const handleWishlistClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const nowWishlisted = toggleWishlist(product);
    showToast(nowWishlisted ? `${product.name} saved to Wishlist!` : 'Removed from Wishlist', 'info');
  };

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const defaultSize = product.sizes?.[0] || '32';
    const defaultColor = product.colors?.[0] || 'Standard';
    const ok = addToCart(product, defaultSize, defaultColor, 1, true);
    if (!ok) {
      showToast('Could not add this product to cart. Please try again.', 'error');
      return;
    }
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1500);
  };

  const handleQuickView = (e) => {
    e.preventDefault();
    e.stopPropagation();
    openQuickView(product);
  };

  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded border border-[#E5E7EB] bg-white transition-all duration-250 hover:-translate-y-1 hover:border-[#D1D5DB] hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)]">
      {/* Media Container */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F7F7F7]">
        {/* Badges */}
        <div className="absolute left-3 top-3 z-10 flex flex-col gap-1.5 max-sm:left-2 max-sm:top-2 max-sm:gap-1">
          {product.badge && (
            <span className={`inline-flex items-center justify-center rounded-xs border px-2.5 py-1 text-[11px] font-bold uppercase leading-none tracking-[0.08em] whitespace-nowrap max-sm:px-1.5 max-sm:py-0.5 max-sm:text-[9px] ${badgeStyle(product.badge)}`}>
              {product.badge}
            </span>
          )}
          {product.secondaryBadge && product.badge !== product.secondaryBadge && (
            <span className="inline-flex items-center justify-center rounded-xs border border-[#DC2626] bg-[#DC2626] px-2.5 py-1 text-[11px] font-bold uppercase leading-none tracking-[0.08em] text-white whitespace-nowrap max-sm:px-1.5 max-sm:py-0.5 max-sm:text-[9px]">
              {product.secondaryBadge}
            </span>
          )}
        </div>

        {/* Wishlist Heart */}
        <button
          type="button"
          onClick={handleWishlistClick}
          aria-label={`Save ${product.name} to wishlist`}
          className={`absolute right-3 top-3 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-black/5 bg-white/90 backdrop-blur-xs transition-all duration-150 hover:scale-110 hover:bg-white hover:text-[#DC2626] max-sm:right-2 max-sm:top-2 max-sm:h-7 max-sm:w-7 ${
            wishlisted ? 'text-[#DC2626]' : 'text-[#111111]'
          }`}
        >
          <Heart className="h-[18px] w-[18px] max-sm:h-3.5 max-sm:w-3.5" fill={wishlisted ? 'currentColor' : 'none'} />
        </button>

        {/* Product Image */}
        <Link to={productUrl} aria-label={`View ${product.name} details`} className="block h-full w-full">
          <picture className="block h-full w-full">
            {getProductWebpSrcSet(imgSrc) && (
              <source
                type="image/webp"
                srcSet={getProductWebpSrcSet(imgSrc)}
                sizes="(max-width: 640px) 48vw, (max-width: 1100px) 32vw, 24vw"
              />
            )}
            <img
              src={imgSrc}
              alt={`${product.name} — ${product.category}${product.fit ? ` (${product.fit})` : ''}, ${galleryItems[activeAngleIdx]?.type || 'front'} view`}
              width="480"
              height="640"
              loading="lazy"
              decoding="async"
              onError={() => setImgSrc('/products/jeans-1.jpg')}
              className="block h-full w-full object-cover object-top transition-all duration-500 ease-out group-hover:scale-[1.04]"
            />
          </picture>
        </Link>

        {/* Multi-angle switcher dots */}
        <div
          className="absolute bottom-14 left-0 right-0 z-10 flex justify-center gap-1.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 max-sm:hidden"
          role="tablist"
          aria-label="Product angles"
        >
          {galleryItems.map((item, idx) => (
            <button
              key={`${item.type}-${idx}`}
              type="button"
              onMouseEnter={() => handleAngleChange(idx, item.url)}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleAngleChange(idx, item.url);
              }}
              title={item.label}
              aria-label={item.label}
              className={`h-[7px] w-[7px] cursor-pointer rounded-full border transition-all ${
                idx === activeAngleIdx
                  ? 'scale-125 border-[#111111] bg-[#111111]'
                  : 'border-black/20 bg-white/60'
              }`}
            />
          ))}
        </div>

        {/* Quick View Button */}
        <div className="absolute bottom-3 left-3 right-3 z-10 translate-y-2 opacity-0 transition-all duration-250 group-hover:translate-y-0 group-hover:opacity-100 max-sm:hidden">
          <button
            type="button"
            onClick={handleQuickView}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xs border border-[#111111] bg-white px-4 py-2 text-xs font-semibold tracking-wide text-[#111111] transition hover:-translate-y-px hover:bg-[#F7F7F7]"
          >
            <Eye className="h-4 w-4" />
            <span>Quick View</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2 p-4 max-sm:gap-1.5 max-sm:p-2.5">
        <span className="truncate text-[11px] font-medium uppercase tracking-[0.08em] text-[#6B7280] max-sm:text-[10px]">
          {product.category}
        </span>

        <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-[#111111] max-sm:text-[13px]">
          <Link to={productUrl} className="hover:underline">
            {product.name}
          </Link>
        </h3>

        <div className="flex items-center gap-1.5 text-xs max-sm:gap-1 max-sm:text-[11px]">
          <div className="flex items-center gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className={`h-[13px] w-[13px] max-sm:h-3 max-sm:w-3 ${
                  i < fullStars ? 'fill-[#F59E0B] text-[#F59E0B]' : 'fill-transparent text-[#D1D5DB]'
                }`}
              />
            ))}
          </div>
          <span className="font-semibold text-[#111111]">{Number(product.rating || 4.5).toFixed(1)}</span>
          <span className="text-[#6B7280]">({product.reviewCount})</span>
        </div>

        <div className="flex flex-wrap items-baseline gap-2 pt-0.5 max-sm:gap-1.5">
          <span className="text-base font-bold text-[#111111] max-sm:text-sm">
            ₹{Number(product.currentPrice).toLocaleString('en-IN')}
          </span>
          {product.originalPrice && product.originalPrice > product.currentPrice && (
            <span className="text-[13px] text-[#9CA3AF] line-through max-sm:text-[11px]">
              ₹{Number(product.originalPrice).toLocaleString('en-IN')}
            </span>
          )}
          {product.discountPercentage > 0 && (
            <span className="rounded-xs bg-[#FEF2F2] px-1.5 py-0.5 text-[11px] font-bold text-[#DC2626] max-sm:px-1 max-sm:text-[10px]">
              {product.discountPercentage}% OFF
            </span>
          )}
        </div>

        <div className="mt-auto pt-2 max-sm:pt-1">
          {product.inStock ? (
            <button
              type="button"
              onClick={handleAddToCart}
              className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xs border px-4 py-2 text-xs font-semibold tracking-wide transition-all max-sm:gap-1.5 max-sm:px-2 max-sm:py-1.5 max-sm:text-[11px] ${
                addedFeedback
                  ? 'border-[#111111] bg-white text-[#111111]'
                  : 'border-[#111111] bg-[#111111] text-white hover:-translate-y-px hover:bg-[#2B2B2B]'
              }`}
            >
              {addedFeedback ? (
                <>
                  <Check className="h-4 w-4 max-sm:h-3.5 max-sm:w-3.5" />
                  <span>Added!</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4 max-sm:h-3.5 max-sm:w-3.5" />
                  <span>Add to Cart</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex w-full cursor-not-allowed items-center justify-center rounded-xs border border-[#E5E7EB] bg-[#F7F7F7] px-4 py-2 text-xs font-semibold text-[#9CA3AF] max-sm:px-2 max-sm:py-1.5 max-sm:text-[11px]"
            >
              Out of Stock
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default memo(ProductCard);
