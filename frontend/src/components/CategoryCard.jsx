import React, { memo, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { resolveMediaUrl } from '../js/services/api.js';
import { getProductWebpSrcSet } from '../js/utils/image-utils.js';

const CATEGORY_FALLBACK_IMAGES = {
  jeans: '/products/jeans-1.jpg',
  shirts: '/products/shirt-1.jpg',
  't-shirts': '/products/tshirt-1.jpg',
  tshirts: '/products/tshirt-1.jpg',
  trousers: '/products/trouser-1.jpg',
  jackets: '/products/jacket-1.jpg',
  shoes: '/products/trouser-1.jpg',
};

function resolveCategoryImage(rawUrl, name) {
  const key = String(name || '').trim().toLowerCase();
  const fallback = CATEGORY_FALLBACK_IMAGES[key] || '/products/jeans-1.jpg';
  if (!rawUrl) return fallback;
  return resolveMediaUrl(rawUrl) || fallback;
}

function CategoryCard({ category }) {
  const key = String(category.name || '').trim().toLowerCase();
  const localFallback = CATEGORY_FALLBACK_IMAGES[key] || '/products/jeans-1.jpg';
  const [imgSrc, setImgSrc] = useState(() => resolveCategoryImage(category.image, category.name));

  useEffect(() => {
    setImgSrc(resolveCategoryImage(category.image, category.name));
  }, [category.image, category.name]);

  return (
    <Link
      to={`/shop?category=${encodeURIComponent(category.name)}`}
      aria-label={`Shop ${category.name}`}
      className="group relative flex aspect-[4/5] cursor-pointer flex-col justify-end overflow-hidden rounded border border-[#E5E7EB] bg-[#F7F7F7] transition-all duration-250 hover:-translate-y-1 hover:border-[#D1D5DB] hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)]"
    >
      <picture className="pointer-events-none absolute inset-0 block h-full w-full">
        {getProductWebpSrcSet(imgSrc) && (
          <source
            type="image/webp"
            srcSet={getProductWebpSrcSet(imgSrc)}
            sizes="(max-width: 640px) 48vw, (max-width: 1200px) 32vw, 16vw"
          />
        )}
        <img
          src={imgSrc}
          alt={`${category.name} menswear collection`}
          width="400"
          height="500"
          loading="lazy"
          decoding="async"
          onError={() => {
            if (imgSrc !== localFallback) {
              setImgSrc(localFallback);
            }
          }}
          className="h-full w-full object-cover object-top transition-transform duration-600 ease-out will-change-transform group-hover:scale-108"
        />
      </picture>
      <div className="absolute inset-0 z-[1] bg-gradient-to-b from-black/5 via-black/35 to-black/75 transition-all duration-300 group-hover:to-black/85" />
      <div className="relative z-[2] flex w-full items-center justify-between px-4 py-5">
        <div className="flex flex-col gap-0.5">
          <h3 className="font-display text-lg font-bold leading-tight tracking-tight text-white">
            {category.name}
          </h3>
          <span className="text-[11px] uppercase tracking-[0.05em] text-white/75">
            {category.itemCount}
          </span>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-[4px] transition-all duration-250 group-hover:translate-x-1 group-hover:bg-white group-hover:text-[#111111]">
          <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
}

export default memo(CategoryCard);
