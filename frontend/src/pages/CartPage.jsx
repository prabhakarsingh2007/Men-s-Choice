import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, RotateCcw, ShieldCheck, Truck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';

export default function CartPage() {
  const navigate = useNavigate();
  const { cart, updateCartQuantity, removeFromCart, clearCart, showToast } = useStore();
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [discountAmount, setDiscountAmount] = useState(0);

  useEffect(() => {
    document.title = "Shopping Bag — MEN'S CHOICE";
  }, []);

  const { items, count, subtotal } = cart;
  const totalPayable = Math.max(0, subtotal - discountAmount);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (code === 'MENSCHOICE10') {
      setDiscountAmount(Math.round(subtotal * 0.1));
      setAppliedCoupon('MENSCHOICE10 (10% OFF)');
      showToast('Coupon MENSCHOICE10 applied! 10% instant discount.', 'success');
    } else if (code) {
      showToast('Invalid promo code. Use "MENSCHOICE10" for 10% OFF.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-6 pb-16 max-md:px-4">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 border-b border-[#E5E7EB] py-4 text-xs text-[#6B7280]">
        <Link to="/" className="hover:text-[#111111]">Home</Link>
        <span>/</span>
        <span className="font-semibold text-[#111111]">Shopping Bag</span>
      </nav>

      <header className="py-7">
        <h1 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight text-[#111111]">
          Shopping Bag
        </h1>
        <p className="mt-1 text-sm text-[#6B7280]">
          {count > 0
            ? `You have ${count} ${count === 1 ? 'item' : 'items'} in your shopping bag.`
            : 'Your bag is empty.'}
        </p>
      </header>

      {items.length === 0 ? (
        <div className="my-8 rounded border border-[#E5E7EB] bg-[#FAFAFA] px-6 py-16 text-center">
          <div className="mb-3 text-5xl">🛍️</div>
          <h2 className="font-display text-2xl font-semibold text-[#111111]">Your bag is empty</h2>
          <p className="mx-auto mt-2 max-w-[420px] text-sm text-[#6B7280]">
            Looks like you haven&apos;t added any denim or menswear items to your shopping bag yet.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex items-center justify-center rounded-xs bg-[#111111] px-8 py-3.5 text-sm font-semibold text-white transition hover:bg-[#2B2B2B]"
          >
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-[1fr_360px] items-start gap-8 max-lg:grid-cols-1">
          {/* Left: Items Table */}
          <div className="overflow-hidden rounded border border-[#E5E7EB] bg-white">
            <div className="grid grid-cols-[2.5fr_1fr_1.1fr_1fr_64px] gap-4 border-b border-[#E5E7EB] bg-[#FAFAFA] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#6B7280] max-md:hidden">
              <span>Item Details</span>
              <span>Price</span>
              <span>Quantity</span>
              <span>Subtotal</span>
              <span className="text-right">Remove</span>
            </div>

            <div className="divide-y divide-[#E5E7EB]">
              {items.map((item) => {
                const slugUrl = `/product?slug=${encodeURIComponent(
                  item.product?.slug || item.slug || item.productId
                )}`;
                return (
                  <div
                    key={item.id}
                    className="grid grid-cols-[2.5fr_1fr_1.1fr_1fr_64px] items-center gap-4 px-5 py-4 max-md:grid-cols-1 max-md:gap-3 max-sm:px-3.5"
                  >
                    <div className="flex items-center gap-4 max-sm:gap-3">
                      <Link to={slugUrl} className="h-24 w-20 shrink-0 overflow-hidden rounded border border-[#E5E7EB] bg-[#F7F7F7] max-sm:h-20 max-sm:w-16">
                        <img
                          src={item.product.images.front}
                          alt={item.product.name}
                          className="h-full w-full object-cover object-top"
                        />
                      </Link>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <Link to={slugUrl} className="text-sm font-semibold text-[#111111] hover:underline">
                          {item.product.name}
                        </Link>
                        <div className="flex flex-wrap gap-2 text-xs text-[#6B7280]">
                          <span>
                            Size: <strong className="text-[#111111]">{item.size}</strong>
                          </span>
                          <span>
                            Color: <strong className="text-[#111111]">{item.color}</strong>
                          </span>
                        </div>
                        {item.product.badge && (
                          <span className="mt-1 inline-flex self-start rounded-xs bg-[#111111] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            {item.product.badge}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-sm font-medium text-[#111111] max-md:flex max-md:justify-between">
                      <span className="hidden text-xs font-normal text-[#6B7280] max-md:inline">Unit Price</span>
                      <span>₹{item.product.currentPrice.toLocaleString('en-IN')}</span>
                    </div>

                    <div className="max-md:flex max-md:items-center max-md:justify-between">
                      <span className="hidden text-xs text-[#6B7280] max-md:inline">Quantity</span>
                      <div className="inline-flex items-center rounded-xs border border-[#E5E7EB] bg-white">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="h-8 w-8 cursor-pointer text-sm font-bold text-[#111111] hover:bg-[#F7F7F7]"
                        >
                          -
                        </button>
                        <input
                          type="text"
                          readOnly
                          value={item.quantity}
                          className="h-8 w-10 border-x border-[#E5E7EB] text-center text-xs font-semibold text-[#111111] outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="h-8 w-8 cursor-pointer text-sm font-bold text-[#111111] hover:bg-[#F7F7F7]"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="text-sm font-bold text-[#111111] max-md:flex max-md:justify-between">
                      <span className="hidden text-xs font-normal text-[#6B7280] max-md:inline">Subtotal</span>
                      <span>₹{item.subtotal.toLocaleString('en-IN')}</span>
                    </div>

                    <div className="text-right">
                      <button
                        type="button"
                        onClick={() => {
                          removeFromCart(item.id);
                          showToast(`${item.product.name} removed from your bag.`, 'info');
                        }}
                        title="Remove item"
                        aria-label={`Remove ${item.product.name}`}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#6B7280] transition hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                      >
                        <X className="h-[18px] w-[18px]" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] bg-[#FAFAFA] px-5 py-3.5">
              <Link
                to="/shop"
                className="inline-flex items-center gap-1.5 rounded-xs border border-[#111111] px-4 py-2 text-xs font-semibold text-[#111111] transition hover:bg-[#111111] hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Continue Shopping
              </Link>
              <button
                type="button"
                onClick={() => {
                  clearCart();
                  showToast('Shopping bag cleared.', 'info');
                }}
                className="cursor-pointer rounded-xs px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2]"
              >
                Clear Bag
              </button>
            </div>
          </div>

          {/* Right: Order Summary */}
          <aside className="flex flex-col gap-5 rounded border border-[#E5E7EB] bg-[#FAFAFA] p-6 max-sm:p-4">
            <h2 className="font-display text-lg font-bold text-[#111111]">Order Summary</h2>

            <div className="space-y-3 border-b border-[#E5E7EB] pb-4 text-sm text-[#6B7280]">
              <div className="flex justify-between">
                <span>
                  Bag Subtotal ({count} {count === 1 ? 'item' : 'items'})
                </span>
                <span className="font-semibold text-[#111111]">₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span>Estimated Shipping</span>
                <span className="font-semibold text-[#16A34A]">Calculated at checkout</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>Promo Discount ({appliedCoupon})</span>
                  <span>-₹{discountAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Estimated Tax &amp; Duties</span>
                <span>Included in prices</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-base font-bold text-[#111111]">
              <span>Total Amount</span>
              <span>₹{totalPayable.toLocaleString('en-IN')}</span>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                Promo Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="e.g. MENSCHOICE10"
                  className="min-w-0 flex-1 rounded-xs border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111111] outline-none focus:border-[#111111]"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="cursor-pointer rounded-xs border border-[#111111] px-4 py-2 text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-white"
                >
                  Apply
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full cursor-pointer rounded-xs bg-[#111111] py-3.5 text-sm font-semibold text-white transition hover:bg-[#2B2B2B]"
            >
              Proceed to Checkout
            </button>

            <div className="flex flex-col gap-1.5 border-t border-[#E5E7EB] pt-4 text-xs text-[#6B7280]">
              <span className="flex items-center gap-1.5">
                <Truck className="h-3.5 w-3.5" /> Free Shipping on Orders Above ₹999
              </span>
              <span className="flex items-center gap-1.5">
                <RotateCcw className="h-3.5 w-3.5" /> 15-Day Easy Doorstep Returns
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" /> 100% Encrypted Checkout
              </span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
