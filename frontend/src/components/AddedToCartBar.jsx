import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import fallbackJeansImg from '../assets/products/jeans-1.jpg';
import { useStore } from '../context/StoreContext.jsx';

export default function AddedToCartBar() {
  const { addedToCartInfo, closeAddedToCartBar } = useStore();
  const [fallbackSrc, setFallbackSrc] = useState(null);

  useEffect(() => {
    setFallbackSrc(null);
    if (!addedToCartInfo) return;
    const timer = setTimeout(() => {
      closeAddedToCartBar();
    }, 4000);
    return () => clearTimeout(timer);
  }, [addedToCartInfo, closeAddedToCartBar]);

  if (!addedToCartInfo?.product) return null;

  const { product } = addedToCartInfo;
  const thumb =
    fallbackSrc ||
    product.primary_image ||
    product.images?.front ||
    (Array.isArray(product.images) ? product.images[0]?.image_url : null) ||
    product.gallery?.[0]?.url ||
    fallbackJeansImg;

  const priceNum = Number(product.currentPrice ?? product.price ?? 0) || 0;

  return (
    <div
      id="mc-added-to-cart-bar"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-5 left-1/2 z-[2500] w-[min(640px,calc(100%-24px))] -translate-x-1/2 rounded-xl border border-green-300 bg-[#F0FDF4] px-4 py-3 shadow-[0_14px_34px_rgba(0,0,0,0.16)] animate-[mcSlideUp_0.25s_ease-out]"
    >
      <div className="relative flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center sm:gap-3.5">
        <div className="flex min-w-0 flex-1 items-center gap-3 pr-7 sm:pr-0">
          <span
            className="inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-green-600 text-white"
            aria-hidden="true"
          >
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          </span>
          <img
            src={thumb}
            alt={product.name || 'Product'}
            onError={() => setFallbackSrc(fallbackJeansImg)}
            className="h-12 w-11 shrink-0 rounded-md border border-green-200 bg-white object-cover"
          />
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="text-xs font-bold leading-tight text-green-800 sm:text-[13px]">
              Added to Cart!
            </div>
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="truncate text-sm font-semibold text-gray-900">
                {product.name || 'Product'}
              </span>
              <span className="shrink-0 whitespace-nowrap text-sm font-bold text-green-700">
                ₹{priceNum.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          <Link
            to="/cart"
            onClick={closeAddedToCartBar}
            className="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-md border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-900 transition hover:-translate-y-px hover:bg-gray-50 sm:flex-none sm:text-[13px]"
          >
            View Cart
          </Link>
          <Link
            to="/checkout"
            onClick={closeAddedToCartBar}
            className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-blue-600 bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:-translate-y-px hover:bg-blue-700 sm:flex-none sm:text-[13px]"
          >
            <span>Order Now</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>
          <button
            type="button"
            onClick={closeAddedToCartBar}
            aria-label="Close notification"
            className="absolute -right-0.5 -top-0.5 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-green-800 transition hover:bg-green-600/15 sm:static"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
