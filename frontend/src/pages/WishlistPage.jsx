import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, ShoppingBag, Star, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';

export default function WishlistPage() {
  const { wishlist, addToCart, removeFromWishlist, openQuickView, showToast } = useStore();

  useEffect(() => {
    document.title = "Saved Wishlist — MEN'S CHOICE";
  }, []);

  const items = wishlist.items;
  const count = wishlist.count;

  const handleMoveToCart = (product) => {
    const defaultSize = product.sizes?.[0] || '32';
    const defaultColor = product.colors?.[0] || 'Standard';
    const ok = addToCart(product, defaultSize, defaultColor, 1, true);
    if (!ok) {
      showToast('Could not add this product to cart. Please try again.', 'error');
      return;
    }
    removeFromWishlist(product);
  };

  return (
    <div className="mx-auto max-w-[1360px] px-6 pb-16 max-md:px-4">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 border-b border-[#E5E7EB] py-4 text-xs text-[#6B7280]">
        <Link to="/" className="hover:text-[#111111]">Home</Link>
        <span>/</span>
        <span className="font-semibold text-[#111111]">Wishlist</span>
      </nav>

      <header className="py-7">
        <h1 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight text-[#111111]">
          Saved Wishlist
        </h1>
        <p className="mt-1 text-sm text-[#6B7280]">
          {count > 0
            ? `You have ${count} ${count === 1 ? 'item' : 'items'} saved in your wishlist.`
            : 'Your wishlist is waiting.'}
        </p>
      </header>

      {items.length === 0 ? (
        <div className="my-8 rounded border border-[#E5E7EB] bg-[#FAFAFA] px-6 py-16 text-center">
          <div className="mb-3 text-5xl">🖤</div>
          <h2 className="font-display text-2xl font-semibold text-[#111111]">Your wishlist is waiting</h2>
          <p className="mx-auto mt-2 max-w-[420px] text-sm text-[#6B7280]">
            Save your favorite denim &amp; menswear items to view them later or move them to your bag.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex items-center justify-center rounded-xs bg-[#111111] px-8 py-3.5 text-sm font-semibold text-white transition hover:bg-[#2B2B2B]"
          >
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-6 max-[1100px]:grid-cols-3 max-md:grid-cols-2 max-md:gap-3 max-sm:gap-2.5">
          {items.map((product) => {
            const productUrl = `/product?slug=${encodeURIComponent(product.slug || product.id)}`;
            const fullStars = Math.floor(product.rating || 4.5);
            return (
              <article
                key={product.slug || product.id}
                className="group relative flex min-w-0 flex-col overflow-hidden rounded border border-[#E5E7EB] bg-white transition-all hover:-translate-y-1 hover:shadow-md"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F7F7F7]">
                  <button
                    type="button"
                    onClick={() => {
                      removeFromWishlist(product);
                      showToast('Removed from Wishlist', 'info');
                    }}
                    aria-label={`Remove ${product.name} from wishlist`}
                    className="absolute right-3 top-3 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-black/5 bg-white/90 text-[#DC2626] transition hover:scale-110 hover:bg-white max-sm:right-2 max-sm:top-2 max-sm:h-7 max-sm:w-7"
                  >
                    <Heart className="h-[18px] w-[18px] max-sm:h-3.5 max-sm:w-3.5" fill="currentColor" />
                  </button>

                  <Link to={productUrl} className="block h-full w-full">
                    <img
                      src={product.images?.front}
                      alt={product.name}
                      loading="lazy"
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                    />
                  </Link>

                  <div className="absolute bottom-3 left-3 right-3 z-10 translate-y-2 opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 max-sm:hidden">
                    <button
                      type="button"
                      onClick={() => openQuickView(product)}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xs border border-[#111111] bg-white px-4 py-2 text-xs font-semibold text-[#111111] hover:bg-[#F7F7F7]"
                    >
                      <Eye className="h-4 w-4" />
                      <span>Quick View</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2 p-4 max-sm:gap-1.5 max-sm:p-2.5">
                  <span className="truncate text-[11px] font-medium uppercase tracking-wider text-[#6B7280] max-sm:text-[10px]">
                    {product.category}
                  </span>
                  <h3 className="line-clamp-2 text-[15px] font-semibold text-[#111111] max-sm:text-[13px]">
                    <Link to={productUrl} className="hover:underline">{product.name}</Link>
                  </h3>

                  <div className="flex items-center gap-1 text-xs max-sm:text-[11px]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 max-sm:h-3 max-sm:w-3 ${
                          i < fullStars ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#D1D5DB]'
                        }`}
                      />
                    ))}
                    <span className="ml-1 font-semibold">{Number(product.rating || 4.5).toFixed(1)}</span>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-2 max-sm:gap-1.5">
                    <span className="text-base font-bold text-[#111111] max-sm:text-sm">
                      ₹{Number(product.currentPrice).toLocaleString('en-IN')}
                    </span>
                    {product.originalPrice && product.originalPrice > product.currentPrice && (
                      <span className="text-xs text-[#9CA3AF] line-through max-sm:text-[11px]">
                        ₹{Number(product.originalPrice).toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  <div className="mt-auto flex gap-2 pt-2 max-sm:gap-1.5 max-sm:pt-1">
                    <button
                      type="button"
                      disabled={!product.inStock}
                      onClick={() => handleMoveToCart(product)}
                      className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xs bg-[#111111] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#2B2B2B] disabled:cursor-not-allowed disabled:bg-[#F7F7F7] disabled:text-[#9CA3AF] max-sm:gap-1 max-sm:px-2 max-sm:py-1.5 max-sm:text-[11px]"
                    >
                      <ShoppingBag className="h-4 w-4 max-sm:h-3.5 max-sm:w-3.5" />
                      <span>{product.inStock ? 'Move to Cart' : 'Out of Stock'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        removeFromWishlist(product);
                        showToast('Removed from Wishlist', 'info');
                      }}
                      title="Remove"
                      className="inline-flex cursor-pointer items-center justify-center rounded-xs border border-[#E5E7EB] px-2.5 text-[#6B7280] hover:border-[#DC2626] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
