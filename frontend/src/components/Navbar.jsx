import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  User,
  X,
} from 'lucide-react';
import logoDesktop from '../assets/logo/logo-desktop.svg';
import logoMobile from '../assets/logo/logo-mobile.svg';
import fallbackJeansImg from '../assets/products/jeans-1.jpg';
import { useStore } from '../context/StoreContext.jsx';
import { logoutUser } from '../js/services/auth-service.js';
import { searchProducts } from '../js/services/product-service.js';

const QUICK_TAGS = [
  { label: 'Slim Fit Jeans', to: '/shop?category=Jeans' },
  { label: 'Denim Jackets', to: '/shop?category=Jackets' },
  { label: 'Oxford Shirts', to: '/shop?category=Shirts' },
  { label: 'Crewneck T-Shirts', to: '/shop?category=T-Shirts' },
  { label: 'Chino Trousers', to: '/shop?category=Trousers' },
  { label: 'New Arrivals', to: '/shop?sort=newest' },
  { label: 'Sale & Offers', to: '/shop?badge=SALE' },
];

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, cart, wishlist } = useStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchError, setSearchError] = useState(false);

  const accountWrapperRef = useRef(null);
  const searchInputRef = useRef(null);

  const isStaff = Boolean(user && (user.is_staff || user.is_superuser));

  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const activeCategory = searchParams.get('category') || '';
  const activeBadge = searchParams.get('badge') || '';

  const pathname = location.pathname;
  const isHome = pathname === '/' || pathname === '/home' || pathname === '/home.html' || pathname === '/index.html';
  const isShop = pathname === '/shop' || pathname === '/shop.html';
  const isWishlist = pathname === '/wishlist' || pathname === '/wishlist.html';
  const isCart = pathname === '/cart' || pathname === '/cart.html';
  const isAccount = ['/account', '/account.html', '/login', '/login.html', '/register', '/register.html', '/forgot-password', '/forgot-password.html'].includes(pathname);

  // Close menus on route change
  useEffect(() => {
    setDrawerOpen(false);
    setSearchOpen(false);
    setAccountOpen(false);
  }, [location.pathname, location.search]);

  // Body scroll lock for drawer/search modal
  useEffect(() => {
    document.body.style.overflow = drawerOpen || searchOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawerOpen, searchOpen]);

  // Focus search input when modal opens
  useEffect(() => {
    if (searchOpen) {
      const timer = setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
  }, [searchOpen]);

  // Global ESC & outside click handlers
  useEffect(() => {
    const onDocClick = (e) => {
      if (accountWrapperRef.current && !accountWrapperRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setDrawerOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Debounced product search
  useEffect(() => {
    const q = searchTerm.trim();
    if (!q) {
      setSearchResults([]);
      setSearching(false);
      setSearchError(false);
      return;
    }

    setSearching(true);
    setSearchError(false);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const matches = await searchProducts(q, 6);
        if (!cancelled) {
          setSearchResults(matches || []);
          setSearching(false);
        }
      } catch (err) {
        console.error('Navbar search error:', err);
        if (!cancelled) {
          setSearchError(true);
          setSearching(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchTerm]);

  const handleLogout = async () => {
    await logoutUser();
    setAccountOpen(false);
    setDrawerOpen(false);
    navigate('/');
    window.location.reload();
  };

  const navLinkClass = (active, isSale = false) =>
    `relative py-2 text-[14px] max-xl:text-[13px] font-medium whitespace-nowrap transition-colors duration-150 after:content-[''] after:absolute after:bottom-0 after:left-0 after:h-[2px] after:transition-all after:duration-250 ${
      isSale
        ? 'text-[#DC2626] after:bg-[#DC2626]'
        : 'text-[#111111] after:bg-[#111111]'
    } ${active ? 'after:w-full' : 'after:w-0 hover:after:w-full'}`;

  return (
    <header className="sticky top-0 z-[1000] border-b border-[#E5E7EB] bg-white/96 backdrop-blur-md transition-all duration-250">
      <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-6 px-6 max-xl:gap-4 max-lg:h-16 max-lg:gap-2 max-md:px-4 max-sm:h-14 max-sm:gap-1 max-sm:px-3">
        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open mobile navigation"
          className="hidden h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded text-[#111111] hover:bg-[#F7F7F7] max-lg:flex max-sm:h-9 max-sm:w-9"
        >
          <Menu className="h-6 w-6 max-sm:h-5 max-sm:w-5" />
        </button>

        {/* Brand Logo */}
        <Link to="/" className="flex min-w-0 shrink-0 items-center" aria-label="MEN'S CHOICE Home">
          <img src={logoDesktop} alt="MEN'S CHOICE" className="block h-[38px] w-auto max-xl:h-[32px] max-lg:hidden" />
          <img src={logoMobile} alt="MEN'S CHOICE" className="hidden h-8 w-auto max-lg:block max-sm:h-6 max-[360px]:max-w-[115px] object-contain" />
        </Link>

        {/* Center Navigation Links */}
        <nav className="flex items-center gap-6 max-xl:gap-3.5 max-lg:hidden" aria-label="Main Navigation">
          <Link to="/" className={navLinkClass(isHome)}>Home</Link>
          <Link to="/shop" className={navLinkClass(isShop && !activeCategory && !activeBadge)}>Shop</Link>
          <Link to="/shop?category=Jeans" className={navLinkClass(isShop && activeCategory === 'Jeans')}>Jeans</Link>
          <Link to="/shop?category=Shirts" className={navLinkClass(isShop && activeCategory === 'Shirts')}>Shirts</Link>
          <Link to="/shop?category=T-Shirts" className={navLinkClass(isShop && activeCategory === 'T-Shirts')}>T-Shirts</Link>
          <Link to="/shop?category=Trousers" className={navLinkClass(isShop && activeCategory === 'Trousers')}>Trousers</Link>
          <Link to="/shop?category=Jackets" className={navLinkClass(isShop && activeCategory === 'Jackets')}>Jackets</Link>
          <Link to="/shop?sort=newest" className={navLinkClass(false)}>New Arrivals</Link>
          <Link to="/shop?badge=SALE" className={navLinkClass(isShop && activeBadge === 'SALE', true)}>Sale</Link>
        </nav>

        {/* Right Action Icons */}
        <div className="flex shrink-0 items-center gap-2 max-sm:gap-0.5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search products"
            title="Search (SKU, brand, style)"
            className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded text-[#111111] transition-colors hover:bg-[#F7F7F7] max-sm:h-9 max-sm:w-9"
          >
            <Search className="h-5 w-5 max-sm:h-[18px] max-sm:w-[18px]" />
          </button>

          <Link
            to="/wishlist"
            aria-label="Wishlist"
            className={`relative flex h-10 w-10 items-center justify-center rounded text-[#111111] transition-colors hover:bg-[#F7F7F7] max-sm:h-9 max-sm:w-9 ${
              isWishlist ? 'bg-[#F7F7F7]' : ''
            }`}
          >
            <Heart className="h-5 w-5 max-sm:h-[18px] max-sm:w-[18px]" />
            {wishlist.count > 0 && (
              <span className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#111111] px-1 text-[10px] font-bold leading-none text-white max-sm:right-1 max-sm:top-1">
                {wishlist.count}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            aria-label="Shopping Cart"
            className={`relative flex h-10 w-10 items-center justify-center rounded text-[#111111] transition-colors hover:bg-[#F7F7F7] max-sm:h-9 max-sm:w-9 ${
              isCart ? 'bg-[#F7F7F7]' : ''
            }`}
          >
            <ShoppingBag className="h-5 w-5 max-sm:h-[18px] max-sm:w-[18px]" />
            {cart.count > 0 && (
              <span className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold leading-none text-white max-sm:right-1 max-sm:top-1">
                {cart.count}
              </span>
            )}
          </Link>

          <div ref={accountWrapperRef} className="relative inline-flex items-center">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAccountOpen((prev) => !prev);
              }}
              aria-label="Account Menu"
              aria-haspopup="true"
              aria-expanded={accountOpen}
              title="Account"
              className={`relative flex h-10 w-10 cursor-pointer items-center justify-center rounded text-[#111111] transition-colors hover:bg-[#F7F7F7] max-sm:h-9 max-sm:w-9 ${
                isAccount ? 'bg-[#F7F7F7]' : ''
              }`}
            >
              <User className="h-5 w-5 max-sm:h-[18px] max-sm:w-[18px]" />
              {isStaff && (
                <span
                  title="Staff Administrator"
                  className="absolute right-[7px] top-[7px] h-[7px] w-[7px] rounded-full border-[1.5px] border-white bg-black"
                />
              )}
            </button>

            {accountOpen && (
              <div
                role="menu"
                className="absolute right-0 top-[calc(100%+8px)] z-[1000] w-[250px] max-w-[calc(100vw-24px)] rounded-md border border-[#E5E7EB] bg-white py-2 shadow-[0_10px_25px_-5px_rgba(15,23,42,0.1),0_8px_10px_-6px_rgba(15,23,42,0.05)] animate-[mcFadeIn_0.15s_ease-out]"
              >
                {user ? (
                  <>
                    <div className="flex flex-col gap-0.5 border-b border-[#E5E7EB] px-4 py-3">
                      <span className="text-sm font-bold leading-tight text-[#111111]">{user.name || user.email}</span>
                      <span className="break-all text-xs leading-tight text-[#6B7280]">{user.email}</span>
                      {isStaff && (
                        <span className="mt-1.5 inline-flex self-start rounded bg-black px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                          Staff Administrator
                        </span>
                      )}
                    </div>
                    <ul className="py-1.5">
                      {isStaff && (
                        <li>
                          <Link
                            to="/admin-dashboard"
                            className="flex items-center gap-2.5 border-l-[3px] border-black bg-[#f8fafc] px-4 py-2.5 text-[13px] font-semibold text-[#0f172a] transition-colors hover:bg-[#f1f5f9]"
                          >
                            <LayoutDashboard className="h-[18px] w-[18px]" />
                            <span>Admin Dashboard</span>
                          </Link>
                        </li>
                      )}
                      <li>
                        <Link to="/account" className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#F7F7F7]">
                          <User className="h-[18px] w-[18px]" />
                          <span>My Account</span>
                        </Link>
                      </li>
                      <li>
                        <Link to="/account?tab=orders" className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#F7F7F7]">
                          <ShoppingBag className="h-[18px] w-[18px]" />
                          <span>My Orders</span>
                        </Link>
                      </li>
                      <li>
                        <Link to="/wishlist" className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#F7F7F7]">
                          <Heart className="h-[18px] w-[18px]" />
                          <span>Wishlist</span>
                        </Link>
                      </li>
                      <li className="my-1.5 h-px bg-[#E5E7EB]" />
                      <li>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-left text-[13px] font-medium text-[#ef4444] transition-colors hover:bg-[#F7F7F7]"
                        >
                          <LogOut className="h-[18px] w-[18px]" />
                          <span>Logout</span>
                        </button>
                      </li>
                    </ul>
                  </>
                ) : (
                  <>
                    <div className="flex flex-col gap-0.5 border-b border-[#E5E7EB] px-4 py-3">
                      <span className="text-sm font-bold leading-tight text-[#111111]">Welcome</span>
                      <span className="text-xs leading-tight text-[#6B7280]">Sign in to manage orders &amp; profile</span>
                    </div>
                    <ul className="py-1.5">
                      <li>
                        <Link to="/login" className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-semibold text-[#111111] transition-colors hover:bg-[#F7F7F7]">
                          <User className="h-[18px] w-[18px]" />
                          <span>Sign In</span>
                        </Link>
                      </li>
                      <li>
                        <Link to="/register" className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#F7F7F7]">
                          <Plus className="h-[18px] w-[18px]" />
                          <span>Create Account</span>
                        </Link>
                      </li>
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Search Modal Overlay */}
      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Product Search"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
          className="fixed inset-0 z-[1020] flex items-start justify-center bg-black/65 px-4 pb-8 pt-[4.5rem] backdrop-blur-[6px] animate-[mcFadeIn_0.2s_ease-out]"
        >
          <div className="flex max-h-[calc(100vh-6rem)] w-full max-w-[680px] flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xl animate-[mcSlideDown_0.2s_ease-out]">
            <div className="flex items-center gap-3 border-b border-[#E5E7EB] bg-white px-5 py-4">
              <div className="flex flex-1 items-center gap-3">
                <Search className="h-5 w-5 shrink-0 text-[#6B7280]" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchTerm.trim()) {
                      setSearchOpen(false);
                      navigate(`/shop?search=${encodeURIComponent(searchTerm.trim())}`);
                    }
                  }}
                  placeholder="Search jeans, shirts, jackets, SKUs (e.g. MC-JNS-001)..."
                  autoComplete="off"
                  spellCheck="false"
                  className="min-w-0 w-full border-none bg-transparent text-[17px] max-sm:text-sm font-medium text-[#111111] outline-none placeholder:font-normal placeholder:text-[#9CA3AF]"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear search input"
                    className="flex cursor-pointer items-center justify-center rounded-full p-1 text-[#9CA3AF] hover:bg-[#F7F7F7] hover:text-[#111111]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="flex cursor-pointer items-center justify-center rounded p-1.5 text-[#6B7280] hover:bg-[#F7F7F7] hover:text-[#111111]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">
              {!searchTerm.trim() ? (
                <div className="flex flex-col gap-2.5">
                  <span className="text-xs font-bold uppercase tracking-[0.08em] text-[#9CA3AF]">
                    Popular Searches &amp; Categories
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_TAGS.map((tag) => (
                      <Link
                        key={tag.label}
                        to={tag.to}
                        className="inline-flex items-center rounded-full border border-[#E5E7EB] bg-[#F7F7F7] px-3 py-1.5 text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111] hover:bg-[#111111] hover:text-white"
                      >
                        {tag.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : searching ? (
                <div className="py-6 text-center text-sm text-[#6B7280]">Searching collection...</div>
              ) : searchError ? (
                <div className="py-6 text-center text-sm text-[#DC2626]">
                  An error occurred while searching. Please try again.
                </div>
              ) : searchResults.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                  <Search className="mb-2 h-9 w-9 text-[#9CA3AF]" />
                  <div className="text-base font-semibold text-[#111111]">No products found for &ldquo;{searchTerm}&rdquo;</div>
                  <div className="max-w-[380px] text-[13px] text-[#6B7280]">
                    We couldn&apos;t find any items matching your search. Try checking your spelling, searching by category, or using a SKU code.
                  </div>
                  <Link
                    to="/shop"
                    className="mt-2 inline-flex items-center justify-center rounded-xs border border-[#111111] px-5 py-2.5 text-sm font-semibold text-[#111111] transition hover:bg-[#111111] hover:text-white"
                  >
                    Browse Full Catalog
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {searchResults.map((p) => {
                    const thumb = p.images?.front || p.gallery?.[0]?.url || fallbackJeansImg;
                    return (
                      <Link
                        key={p.slug || p.id}
                        to={`/product?slug=${encodeURIComponent(p.slug || p.id)}`}
                        className="flex items-center gap-4 rounded border border-transparent p-2.5 transition-colors hover:border-[#E5E7EB] hover:bg-[#F7F7F7]"
                      >
                        <img src={thumb} alt={p.name} className="h-16 w-[52px] shrink-0 rounded-xs bg-[#F7F7F7] object-cover" loading="lazy" />
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="truncate text-[15px] font-semibold text-[#111111]">{p.name}</span>
                          <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                            <span>{p.category}</span>
                            {p.sku && (
                              <span className="rounded border border-[#E5E7EB] bg-[#F7F7F7] px-1.5 py-0.5 font-mono">
                                {p.sku}
                              </span>
                            )}
                            {p.fit && <span>&bull; {p.fit}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 text-sm font-bold text-[#111111]">
                          <span>₹{Math.round(p.currentPrice).toLocaleString('en-IN')}</span>
                          {p.originalPrice && p.originalPrice > p.currentPrice && (
                            <span className="text-xs font-normal text-[#9CA3AF] line-through">
                              ₹{Math.round(p.originalPrice).toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      </Link>
                    );
                  })}

                  <Link
                    to={`/shop?search=${encodeURIComponent(searchTerm.trim())}`}
                    className="mt-2 flex items-center justify-center gap-2 rounded-xs bg-[#111111] p-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    <span>View all results for &ldquo;{searchTerm}&rdquo;</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#E5E7EB] bg-[#F7F7F7] px-5 py-2.5 text-xs text-[#9CA3AF]">
              <span>Tip: Search by product name, category, or SKU</span>
              <span>ESC to close &bull; ENTER to view all</span>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Slide-In Navigation Drawer */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
          className="fixed inset-0 z-[2000] bg-black/50 backdrop-blur-[2px] animate-[mcFadeIn_0.2s_ease-out]"
        >
          <div className="fixed inset-y-0 left-0 z-[2001] flex w-[320px] max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] p-5">
              <img src={logoMobile} alt="MEN'S CHOICE" className="h-7 w-auto" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded text-[#111111] hover:bg-[#F7F7F7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-5">
              <div className="px-2 pb-3">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setSearchOpen(true);
                  }}
                  className="flex w-full cursor-pointer items-center justify-start gap-2.5 rounded-xs border border-[#111111] px-4 py-2.5 text-sm font-medium text-[#6B7280] hover:bg-[#111111] hover:text-white"
                >
                  <Search className="h-4 w-4" />
                  <span>Search products &amp; SKUs...</span>
                </button>
              </div>

              {[
                { label: 'Home', to: '/' },
                { label: 'Shop All', to: '/shop' },
                { label: 'Jeans', to: '/shop?category=Jeans' },
                { label: 'Shirts', to: '/shop?category=Shirts' },
                { label: 'T-Shirts', to: '/shop?category=T-Shirts' },
                { label: 'Trousers', to: '/shop?category=Trousers' },
                { label: 'Jackets', to: '/shop?category=Jackets' },
              ].map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className="flex items-center justify-between rounded-xs px-2 py-3 text-base font-medium text-[#111111] transition-colors hover:bg-[#F7F7F7]"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ))}

              <Link to="/cart" className="flex items-center justify-between rounded-xs px-2 py-3 text-base font-medium text-[#111111] hover:bg-[#F7F7F7]">
                <span>Shopping Cart</span>
                <ShoppingBag className="h-4 w-4" />
              </Link>
              <Link to="/wishlist" className="flex items-center justify-between rounded-xs px-2 py-3 text-base font-medium text-[#111111] hover:bg-[#F7F7F7]">
                <span>Wishlist</span>
                <Heart className="h-4 w-4" />
              </Link>
              <Link to="/shop?sort=newest" className="flex items-center justify-between rounded-xs px-2 py-3 text-base font-medium text-[#111111] hover:bg-[#F7F7F7]">
                <span>New Arrivals</span>
                <span className="inline-flex items-center rounded-xs bg-[#111111] px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-white">NEW</span>
              </Link>
              <Link to="/shop?badge=SALE" className="flex items-center justify-between rounded-xs px-2 py-3 text-base font-semibold text-[#DC2626] hover:bg-[#F7F7F7]">
                <span>Sale &amp; Offers</span>
                <span className="inline-flex items-center rounded-xs bg-[#DC2626] px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-white">HOT</span>
              </Link>

              <div className="mt-3 border-t border-[#E5E7EB] pt-3">
                {user ? (
                  <>
                    <div className="flex items-center justify-between px-2 pb-2 text-[13px] font-semibold text-[#111111]">
                      <span>Hi, {user.name || user.email}</span>
                      {isStaff && (
                        <span className="rounded-xs bg-[#111111] px-1.5 py-0.5 text-[10px] font-bold text-white">STAFF</span>
                      )}
                    </div>
                    {isStaff && (
                      <Link
                        to="/admin-dashboard"
                        className="flex items-center justify-between border-l-[3px] border-black bg-black/5 px-2 py-3 text-base font-semibold text-[#111111]"
                      >
                        <span className="flex items-center gap-2">
                          <LayoutDashboard className="h-4 w-4" />
                          <span>Admin Dashboard</span>
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    )}
                    <Link to="/account" className="flex items-center justify-between rounded-xs px-2 py-3 text-base font-medium text-[#111111] hover:bg-[#F7F7F7]">
                      <span>My Account</span>
                      <User className="h-4 w-4" />
                    </Link>
                    <Link to="/account?tab=orders" className="flex items-center justify-between rounded-xs px-2 py-3 text-base font-medium text-[#111111] hover:bg-[#F7F7F7]">
                      <span>My Orders</span>
                      <ShoppingBag className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xs px-2 py-3 text-left text-base font-medium text-[#ef4444] hover:bg-[#F7F7F7]"
                    >
                      <span>Logout</span>
                      <LogOut className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <Link to="/login" className="flex items-center justify-between rounded-xs px-2 py-3 text-base font-medium text-[#111111] hover:bg-[#F7F7F7]">
                    <span>Sign In / Register</span>
                    <User className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-[#E5E7EB] bg-[#F7F7F7] p-5">
              <div className="text-[13px] font-medium text-[#6B7280]">Quick Assurances</div>
              <div className="flex flex-col gap-1.5 text-xs text-[#111111]">
                <span className="flex items-center gap-1.5"><Truck className="h-3.5 w-3.5" /> Free Shipping Above ₹999</span>
                <span className="flex items-center gap-1.5"><RotateCcw className="h-3.5 w-3.5" /> Easy 15-Day Free Returns</span>
                <span className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" /> 100% Encrypted Checkout</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
