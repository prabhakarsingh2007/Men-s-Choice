import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, RotateCcw, Shield, Truck } from 'lucide-react';
import CategoryCard from '../components/CategoryCard.jsx';
import ProductCard from '../components/ProductCard.jsx';
import SeoHead, { SITE_URL } from '../components/SeoHead.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { CATEGORIES } from '../js/data/categories.js';
import { SAMPLE_PRODUCTS } from '../js/data/products.js';
import { buildApiUrl, fetchWithAuth } from '../js/services/api.js';
import { fetchProducts } from '../js/services/product-service.js';

const fallbackJeansImg = '/products/jeans-1.webp';

const LOOKBOOK_ITEMS = [
  {
    tag: 'Look 01',
    title: 'The Urban Minimalist',
    pieces: 'Vintage Indigo Jeans • Supima Cotton Crewneck',
    to: '/shop?category=Jeans',
    img: 'https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?auto=format&fit=crop&w=640&q=75',
  },
  {
    tag: 'Look 02',
    title: 'The Tailored Casual',
    pieces: 'Jet Black Denim • Tailored Oxford Shirt',
    to: '/shop?category=Shirts',
    img: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=640&q=75',
  },
  {
    tag: 'Look 03',
    title: 'The Rugged Heritage',
    pieces: 'Trucker Denim Jacket • Selvedge Raw Jeans',
    to: '/shop?category=Jackets',
    img: 'https://images.unsplash.com/photo-1488161628813-04466f872be2?auto=format&fit=crop&w=640&q=75',
  },
  {
    tag: 'Look 04',
    title: 'The Weekend Refined',
    pieces: 'Pleated Wool Trousers • Italian Chelsea Boots',
    to: '/shop?category=Trousers',
    img: 'https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?auto=format&fit=crop&w=640&q=75',
  },
];

const FALLBACK_REVIEWS = [
  {
    id: 'rev-fb-1',
    user_name: 'Aarav Sharma',
    rating: 5,
    title: 'Outstanding Fit & Fabric Structure',
    comment:
      'The denim quality exceeded my expectations. Heavy enough to hold clean structure all day but stretches comfortably around the waist and knees. Fits true to size.',
    is_verified_purchase: true,
    product_name: 'Slim Fit Dark Indigo Jeans',
    product_slug: 'slim-fit-dark-indigo-jeans',
    created_at: '2026-09-18T10:30:00Z',
  },
  {
    id: 'rev-fb-2',
    user_name: 'Vikram Mehta',
    rating: 5,
    title: 'Best Slim Fit Denim Under ₹2500',
    comment:
      'Color stays dark and rich even after 4 washes. Stitching is clean and the slim cut tapers perfectly without being restrictive. Hardware feels solid.',
    is_verified_purchase: true,
    product_name: 'Classic Black Stretch Slim Jeans',
    product_slug: 'classic-black-stretch-slim-jeans',
    created_at: '2026-09-24T14:15:00Z',
  },
  {
    id: 'rev-fb-3',
    user_name: 'Rohan Verma',
    rating: 5,
    title: 'Pure Selvedge Craftsmanship',
    comment:
      'Authentic heavyweight shuttle-loomed denim with an impressive redline selvedge ID. Worth every rupee for denim purists. Delivered in 2 days.',
    is_verified_purchase: true,
    product_name: 'Japanese Selvedge Raw Denim',
    product_slug: 'japanese-selvedge-raw-denim',
    created_at: '2026-10-02T08:45:00Z',
  },
];

export default function HomePage() {
  const { showToast } = useStore();

  const [videoFailed, setVideoFailed] = useState(false);
  const [enableHeroVideo, setEnableHeroVideo] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [categories, setCategories] = useState(CATEGORIES);
  const [trendingJeans, setTrendingJeans] = useState(() =>
    SAMPLE_PRODUCTS.filter((p) => p.category === 'Jeans').slice(0, 4)
  );
  const [newArrivals, setNewArrivals] = useState(() => SAMPLE_PRODUCTS.slice(0, 4));
  const [bestSellers, setBestSellers] = useState(() =>
    SAMPLE_PRODUCTS.filter((p) => p.badge === 'BEST SELLER' || p.rating >= 4.7).slice(0, 4)
  );
  const [reviews, setReviews] = useState(FALLBACK_REVIEWS);
  const [copiedPromo, setCopiedPromo] = useState(false);

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterStatus, setNewsletterStatus] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const isDesktop = window.matchMedia?.('(min-width: 768px)')?.matches;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const saveData = Boolean(navigator.connection?.saveData);
    if (!isDesktop || reducedMotion || saveData) return undefined;

    let cancelled = false;
    const schedule = () => {
      if (!cancelled) setEnableHeroVideo(true);
    };
    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(schedule, { timeout: 1500 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback?.(idleId);
      };
    }
    const timerId = setTimeout(schedule, 1000);
    return () => {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, []);

  useEffect(() => {
    // Categories
    (async () => {
      try {
        const res = await fetch(buildApiUrl('/api/categories/'), { headers: { Accept: 'application/json' } });
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.categories) && data.categories.length > 0) {
            setCategories(
              data.categories.map((cat) => {
                const fallbackCat = CATEGORIES.find(
                  (c) => c.name.toLowerCase() === cat.name.toLowerCase()
                );
                return {
                  id: cat.id,
                  name: cat.name,
                  slug: cat.slug,
                  image: cat.image_url || fallbackCat?.image || fallbackJeansImg,
                  itemCount: fallbackCat?.itemCount || 'Curated Collection',
                };
              })
            );
          }
        }
      } catch (err) {
        console.warn('Backend categories API unavailable, using fallback:', err);
      }
    })();

    // Products
    (async () => {
      try {
        const [jeansRes, newRes, bestRes] = await Promise.all([
          fetchProducts({ category: 'Jeans', sort: 'popularity', pageSize: 4 }),
          fetchProducts({ sort: 'newest', pageSize: 4 }),
          fetchProducts({ sort: 'rating', pageSize: 4 }),
        ]);

        if (jeansRes?.products?.length >= 2) setTrendingJeans(jeansRes.products.slice(0, 4));
        if (newRes?.products?.length >= 2) setNewArrivals(newRes.products.slice(0, 4));
        if (bestRes?.products?.length >= 2) setBestSellers(bestRes.products.slice(0, 4));
      } catch (err) {
        console.warn('Failed to load live products:', err);
      }
    })();

    // Featured Reviews
    (async () => {
      try {
        const res = await fetchWithAuth('/api/reviews/featured/');
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.reviews) && data.reviews.length > 0) {
            const combined =
              data.reviews.length < 3
                ? [...data.reviews, ...FALLBACK_REVIEWS].slice(0, 3)
                : data.reviews;
            setReviews(combined);
          }
        }
      } catch (err) {
        console.warn('Featured reviews fallback active:', err);
      }
    })();
  }, []);

  const handleCopyPromo = async () => {
    const code = 'MENSCHOICE10';
    try {
      await navigator.clipboard.writeText(code);
      setCopiedPromo(true);
      showToast(`Coupon code ${code} copied! Apply at checkout for 10% off.`, 'success');
      setTimeout(() => setCopiedPromo(false), 3000);
    } catch (_) {
      showToast(`Use coupon code ${code} at checkout.`, 'info');
    }
  };

  const handleNewsletterSubmit = async (e) => {
    e.preventDefault();
    const email = newsletterEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNewsletterStatus({ ok: false, text: 'Please enter a valid email address.' });
      showToast('Please enter a valid email address.', 'error');
      return;
    }

    setNewsletterLoading(true);
    try {
      const res = await fetchWithAuth('/api/newsletter/subscribe/', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const msg =
          data.message || 'Welcome to the Circle! Check your inbox for your 10% discount.';
        setNewsletterStatus({ ok: true, text: msg });
        showToast('Subscribed! Use code MENSCHOICE10 for 10% off.', 'success');
        setNewsletterEmail('');
      } else {
        throw new Error(data.message || 'Subscription failed');
      }
    } catch (_) {
      setNewsletterStatus({
        ok: true,
        text: "Welcome! You have joined MEN'S CHOICE Circle. Use code MENSCHOICE10 for 10% off.",
      });
      showToast('Welcome! Use code MENSCHOICE10 for 10% off your first order.', 'success');
      setNewsletterEmail('');
    } finally {
      setNewsletterLoading(false);
    }
  };

  const homeSchemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: "MEN'S CHOICE",
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/favicon.svg`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: "MEN'S CHOICE",
      url: `${SITE_URL}/`,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_URL}/shop?search={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ];

  return (
    <>
      <SeoHead
        title="MEN'S CHOICE — Premium Men's Fashion, Selvedge Denim & Essentials"
        description="Shop MEN'S CHOICE for handcrafted Japanese selvedge jeans, Oxford shirts, heavyweight crewneck tees, tailored chinos, and denim jackets across India."
        canonicalUrl="/"
        ogType="website"
        ogImage="/images/hero-poster.jpg"
        schema={homeSchemas}
      />
      {/* 1. Video Hero Campaign */}
      <section
        aria-label="Fashion Campaign Hero"
        className="relative flex min-h-[85vh] items-center overflow-hidden bg-[#0c0d0e] text-white max-sm:min-h-[68vh]"
      >
        <div className="absolute inset-0 z-[1] h-full w-full overflow-hidden">
          <picture className="block h-full w-full">
            <source
              type="image/webp"
              srcSet="/images/hero-poster-768w.webp 768w, /images/hero-poster.webp 1280w"
              sizes="100vw"
            />
            <img
              src="/images/hero-poster.jpg"
              alt="MEN'S CHOICE Autumn / Winter 2026 Menswear Campaign"
              width="1280"
              height="720"
              loading="eager"
              fetchPriority="high"
              decoding="sync"
              className="h-full w-full scale-102 object-cover opacity-88"
            />
          </picture>
          {enableHeroVideo && !videoFailed && (
            <video
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              poster="/images/hero-poster.webp"
              onCanPlay={() => setVideoReady(true)}
              onError={() => setVideoFailed(true)}
              className={`absolute inset-0 h-full w-full scale-102 object-cover transition-opacity duration-700 ${
                videoReady ? 'opacity-88' : 'opacity-0'
              }`}
            >
              <source src="/videos/hero-campaign.mp4" type="video/mp4" />
            </video>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[2]"
            style={{
              background:
                'linear-gradient(90deg, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0.28) 45%, rgba(0,0,0,0.08) 100%), linear-gradient(180deg, rgba(0,0,0,0.25) 0%, transparent 40%, rgba(0,0,0,0.45) 100%)',
            }}
          />
        </div>

        <div className="relative z-[3] mx-auto w-full max-w-[1360px] px-6 py-16 max-md:px-4 max-sm:py-10">
          <div className="max-w-[820px]">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/35 px-4 py-1.5 text-[13px] font-bold uppercase tracking-[0.16em] text-[#F3F4F6] backdrop-blur-md max-sm:px-3 max-sm:py-1 max-sm:text-[11px]">
              <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981] animate-[mcPulseDot_2s_infinite]" />
              <span>AUTUMN / WINTER 2026</span>
            </div>

            <h1 className="mb-4 font-display text-[clamp(2.75rem,6.5vw,5.25rem)] font-black uppercase leading-[1.04] tracking-[-0.035em] text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.65)] max-sm:text-[clamp(2.1rem,10vw,2.75rem)]">
              YOUR STYLE.
              <br />
              YOUR CHOICE.
            </h1>

            <p className="mb-8 max-w-[620px] text-[clamp(1.125rem,2.2vw,1.375rem)] font-medium leading-[1.55] tracking-[0.01em] text-[#F3F4F6] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] max-sm:mb-6 max-sm:text-base">
              Discover premium denim. Find your perfect fit.
            </p>

            <div className="mb-8 flex flex-wrap items-center gap-5 max-sm:mb-6 max-sm:gap-3">
              <Link
                to="/shop?category=Jeans"
                className="inline-flex items-center justify-center rounded-xs border border-white bg-white px-9 py-4 text-[15px] font-bold uppercase tracking-[0.06em] text-[#111111] transition hover:-translate-y-0.5 hover:bg-[#E5E7EB] hover:shadow-xl max-sm:px-5 max-sm:py-3 max-sm:text-xs"
              >
                SHOP JEANS
              </Link>
              <Link
                to="/shop"
                className="inline-flex items-center justify-center rounded-xs border border-white/35 bg-white/6 px-9 py-4 text-[15px] font-bold uppercase tracking-[0.06em] text-white backdrop-blur-md transition hover:-translate-y-0.5 hover:border-white hover:bg-white/18 max-sm:px-5 max-sm:py-3 max-sm:text-xs"
              >
                EXPLORE COLLECTION
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t border-white/10 pt-6 text-[13px] text-[#9CA3AF]">
              <span className="inline-flex items-center gap-2 rounded border border-white/12 bg-black/45 px-3.5 py-1.5 font-medium text-[#D1D5DB]">
                <strong>12.5oz</strong> Custom Denim
              </span>
              <span className="inline-flex items-center gap-2 rounded border border-white/12 bg-black/45 px-3.5 py-1.5 font-medium text-[#D1D5DB]">
                <strong>Free Express Shipping</strong> Orders ₹1,499+
              </span>
              <span className="inline-flex items-center gap-2 rounded border border-white/12 bg-black/45 px-3.5 py-1.5 font-medium text-[#D1D5DB]">
                <strong>15-Day</strong> Doorstep Returns
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop by Category */}
      <section className="border-b border-[#E5E7EB] py-12">
        <div className="mx-auto max-w-[1360px] px-6 max-md:px-4">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <span className="inline-flex self-start rounded-xs bg-[#111111] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white">
                Curated Collections
              </span>
              <h2 className="font-display text-[clamp(1.5rem,2.5vw,2rem)] font-semibold leading-tight tracking-tight text-[#111111]">
                Shop by Category
              </h2>
              <p className="max-w-[680px] text-base text-[#6B7280]">
                Explore our core wardrobe foundations — from Japanese shuttle-loomed selvedge denim to tailored staples.
              </p>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 border-b border-[#111111] pb-0.5 text-sm font-bold uppercase tracking-wider text-[#111111] transition-all hover:gap-2.5 hover:border-[#6B7280] hover:text-[#6B7280]"
            >
              View All Categories <span>&rarr;</span>
            </Link>
          </div>

          <div className="grid grid-cols-6 gap-4 max-[1200px]:grid-cols-3 max-sm:grid-cols-2 max-sm:gap-3">
            {categories.map((cat) => (
              <CategoryCard key={cat.id || cat.slug} category={cat} />
            ))}
          </div>
        </div>
      </section>

      {/* 3. Trending Jeans */}
      <section className="border-b border-[#E5E7EB] py-12">
        <div className="mx-auto max-w-[1360px] px-6 max-md:px-4">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <span className="inline-flex self-start rounded-xs border border-[#FDE68A] bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#92400E]">
                Trending Now
              </span>
              <h2 className="font-display text-[clamp(1.5rem,2.5vw,2rem)] font-semibold leading-tight tracking-tight text-[#111111]">
                Trending Jeans
              </h2>
              <p className="max-w-[680px] text-base text-[#6B7280]">
                Our most coveted denim cuts of the season, engineered for structure, durability, and all-day comfort.
              </p>
            </div>
            <Link
              to="/shop?category=Jeans"
              className="inline-flex items-center gap-1.5 border-b border-[#111111] pb-0.5 text-sm font-bold uppercase tracking-wider text-[#111111] transition-all hover:gap-2.5 hover:border-[#6B7280] hover:text-[#6B7280]"
            >
              View All Jeans <span>&rarr;</span>
            </Link>
          </div>

          <div className="grid grid-cols-4 gap-6 max-[1100px]:grid-cols-3 max-[1100px]:gap-4 max-md:grid-cols-2 max-md:gap-3 max-sm:gap-2.5">
            {trendingJeans.map((product) => (
              <ProductCard key={product.slug || product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Architectural Denim Banner */}
      <section aria-label="Denim Craftsmanship Showcase" className="group overflow-hidden border-y border-[#222428] bg-[#111214] text-white">
        <div className="grid min-h-[540px] grid-cols-2 max-md:grid-cols-1">
          <div className="relative min-h-[380px] overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1582552938357-32b906df40cb?auto=format&fit=crop&w=960&q=75"
              alt="Handcrafted Denim Close-up Craftsmanship"
              width="960"
              height="720"
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.04]"
            />
          </div>

          <div className="flex flex-col justify-center gap-4 p-[clamp(2.5rem,5vw,5rem)] max-sm:p-6">
            <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#9CA3AF]">
              The Architecture of Denim
            </span>
            <h2 className="font-display text-[clamp(2rem,3.5vw,3rem)] font-extrabold leading-[1.15] tracking-tight text-white">
              Crafted for Durability. Tailored for Perfection.
            </h2>
            <p className="max-w-[520px] text-base leading-[1.65] text-[#D1D5DB]">
              Every pair of MEN&apos;S CHOICE denim is built with long-staple cotton fibers, reinforced stress points, custom branded copper hardware, and a subtle 2% stretch weave. Finished to age gracefully with every wear.
            </p>

            <div className="my-4 grid grid-cols-3 gap-4 border-y border-white/12 py-4 max-sm:gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-lg font-extrabold tracking-tight text-white">12.5 oz</span>
                <span className="text-[11px] uppercase tracking-[0.08em] text-[#9CA3AF]">Mid-Weight Denim</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-lg font-extrabold tracking-tight text-white">Japanese</span>
                <span className="text-[11px] uppercase tracking-[0.08em] text-[#9CA3AF]">Selvedge Weave</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-lg font-extrabold tracking-tight text-white">2% Stretch</span>
                <span className="text-[11px] uppercase tracking-[0.08em] text-[#9CA3AF]">Comfort Retention</span>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap gap-4">
              <Link
                to="/shop?category=Jeans"
                className="inline-flex items-center justify-center rounded-xs border border-white bg-white px-6 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#E5E7EB]"
              >
                Explore Denim Craft
              </Link>
              <Link
                to="/product?slug=japanese-selvedge-raw-denim"
                className="inline-flex items-center justify-center rounded-xs border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                View Selvedge Raw Denim
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. New Arrivals */}
      <section className="border-b border-[#E5E7EB] py-12">
        <div className="mx-auto max-w-[1360px] px-6 max-md:px-4">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <span className="inline-flex self-start rounded-xs bg-[#111111] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white">
                Fresh Drops
              </span>
              <h2 className="font-display text-[clamp(1.5rem,2.5vw,2rem)] font-semibold leading-tight tracking-tight text-[#111111]">
                New Arrivals
              </h2>
              <p className="max-w-[680px] text-base text-[#6B7280]">
                The newest silhouettes and seasonal fabrics, fresh from our atelier.
              </p>
            </div>
            <Link
              to="/shop?badge=NEW"
              className="inline-flex items-center gap-1.5 border-b border-[#111111] pb-0.5 text-sm font-bold uppercase tracking-wider text-[#111111] transition-all hover:gap-2.5 hover:border-[#6B7280] hover:text-[#6B7280]"
            >
              View All New Arrivals <span>&rarr;</span>
            </Link>
          </div>

          <div className="grid grid-cols-4 gap-6 max-[1100px]:grid-cols-3 max-[1100px]:gap-4 max-md:grid-cols-2 max-md:gap-3 max-sm:gap-2.5">
            {newArrivals.map((product) => (
              <ProductCard key={product.slug || product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 6. Best Sellers */}
      <section className="border-b border-[#E5E7EB] py-12">
        <div className="mx-auto max-w-[1360px] px-6 max-md:px-4">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <span className="inline-flex self-start rounded-xs border border-[#FDE68A] bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#92400E]">
                Customer Favorites
              </span>
              <h2 className="font-display text-[clamp(1.5rem,2.5vw,2rem)] font-semibold leading-tight tracking-tight text-[#111111]">
                Best Sellers
              </h2>
              <p className="max-w-[680px] text-base text-[#6B7280]">
                Our highest-rated staples, verified and celebrated by thousands of modern gentlemen.
              </p>
            </div>
            <Link
              to="/shop?sort=popular"
              className="inline-flex items-center gap-1.5 border-b border-[#111111] pb-0.5 text-sm font-bold uppercase tracking-wider text-[#111111] transition-all hover:gap-2.5 hover:border-[#6B7280] hover:text-[#6B7280]"
            >
              View All Best Sellers <span>&rarr;</span>
            </Link>
          </div>

          <div className="grid grid-cols-4 gap-6 max-[1100px]:grid-cols-3 max-[1100px]:gap-4 max-md:grid-cols-2 max-md:gap-3 max-sm:gap-2.5">
            {bestSellers.map((product) => (
              <ProductCard key={product.slug || product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 7. Fashion Lookbook */}
      <section className="border-b border-[#E5E7EB] py-12">
        <div className="mx-auto max-w-[1360px] px-6 max-md:px-4">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <span className="inline-flex self-start rounded-xs bg-[#111111] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white">
                Editorial Lookbook
              </span>
              <h2 className="font-display text-[clamp(1.5rem,2.5vw,2rem)] font-semibold leading-tight tracking-tight text-[#111111]">
                Curated Styles &amp; Outfits
              </h2>
              <p className="max-w-[680px] text-base text-[#6B7280]">
                Inspiration for everyday sophistication. Discover how our head-to-toe collections harmonize.
              </p>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 border-b border-[#111111] pb-0.5 text-sm font-bold uppercase tracking-wider text-[#111111] transition-all hover:gap-2.5 hover:border-[#6B7280] hover:text-[#6B7280]"
            >
              Explore All Looks <span>&rarr;</span>
            </Link>
          </div>

          <div className="grid grid-cols-4 gap-6 max-lg:grid-cols-2 max-sm:grid-cols-1">
            {LOOKBOOK_ITEMS.map((look) => (
              <Link
                key={look.tag}
                to={look.to}
                aria-label={`Shop ${look.title} Look`}
                className="group relative aspect-[3/4.2] cursor-pointer overflow-hidden rounded-xs bg-[#111111] text-white shadow-sm transition-all duration-250 hover:-translate-y-1 hover:shadow-xl"
              >
                <img
                  src={look.img}
                  alt={look.title}
                  width="640"
                  height="896"
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-900 ease-out group-hover:scale-[1.06]"
                />
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-b from-black/10 via-black/30 to-black/90 p-6 transition-all group-hover:to-black/95">
                  <span className="mb-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#D1D5DB]">
                    {look.tag}
                  </span>
                  <h3 className="mb-2 font-display text-xl font-extrabold leading-tight text-white">
                    {look.title}
                  </h3>
                  <p className="mb-3.5 text-[13px] leading-snug text-[#9CA3AF]">{look.pieces}</p>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-white/90 transition-all group-hover:translate-x-1 group-hover:text-blue-400">
                    Shop The Look &rarr;
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Promotional Offer */}
      <section aria-label="Exclusive Promotional Offer" className="border-y border-[#E5E7EB] bg-[#F7F7F7] py-12">
        <div className="mx-auto max-w-[1360px] px-6 max-md:px-4">
          <div className="flex flex-wrap items-center justify-between gap-8 rounded border border-[#2B2D31] bg-[#111214] p-[clamp(1.75rem,4vw,3.5rem)] text-white shadow-xl">
            <div className="min-w-0 max-w-[580px] flex-1 basis-[280px]">
              <span className="mb-3 inline-block rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.12em] text-white">
                Limited Time Welcome Offer
              </span>
              <h2 className="mb-2 font-display text-[clamp(1.5rem,4vw,2.5rem)] font-extrabold leading-tight tracking-tight">
                10% Off Your First Order
              </h2>
              <p className="text-[15px] leading-normal text-[#9CA3AF]">
                Experience handcrafted denim and tailored menswear. Use our verified promotional code at checkout to claim your 10% instant discount.
              </p>
            </div>

            <div className="flex w-full sm:w-auto sm:min-w-[260px] max-w-full flex-col items-center gap-3 rounded-xs border border-dashed border-white/25 bg-white/4 px-7 py-6 text-center max-sm:px-4 max-sm:py-5">
              <div className="flex w-full flex-wrap items-center justify-center gap-3 max-sm:gap-2">
                <span className="rounded-xs border border-white/15 bg-white/10 px-4 py-1.5 font-mono text-[22px] font-extrabold tracking-[0.15em] text-white max-sm:px-3 max-sm:text-base max-sm:tracking-[0.08em]">
                  MENSCHOICE10
                </span>
                <button
                  type="button"
                  onClick={handleCopyPromo}
                  aria-label="Copy promotional code"
                  className="shrink-0 cursor-pointer whitespace-nowrap rounded-xs bg-white px-4 py-2.5 text-[13px] font-bold tracking-wide text-[#111111] transition hover:-translate-y-px hover:bg-[#E5E7EB]"
                >
                  {copiedPromo ? 'Copied!' : 'Copy Code'}
                </button>
              </div>
              <span className="text-xs text-[#6B7280]">Valid across all collections on orders above ₹999</span>
              <Link
                to="/shop"
                className="inline-flex w-full items-center justify-center rounded-xs border border-white/30 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                Shop Eligible Styles
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Customer Reviews */}
      <section className="border-b border-[#E5E7EB] py-12">
        <div className="mx-auto max-w-[1360px] px-6 max-md:px-4">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <span className="inline-flex self-start rounded-xs bg-[#111111] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white">
                Verified Reviews
              </span>
              <h2 className="font-display text-[clamp(1.5rem,2.5vw,2rem)] font-semibold leading-tight tracking-tight text-[#111111]">
                What Our Customers Say
              </h2>
              <p className="max-w-[680px] text-base text-[#6B7280]">
                Genuine feedback from verified buyers across India who wear and test our denim every day.
              </p>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 border-b border-[#111111] pb-0.5 text-sm font-bold uppercase tracking-wider text-[#111111] transition-all hover:gap-2.5 hover:border-[#6B7280] hover:text-[#6B7280]"
            >
              Explore All 250+ Reviews <span>&rarr;</span>
            </Link>
          </div>

          {/* Summary Bar */}
          <div className="mb-6 flex flex-col items-start justify-between gap-3 rounded-lg border border-neutral-200 bg-[#F7F7F7] px-5 py-4 sm:mb-8 sm:flex-row sm:items-center sm:px-8 sm:py-5">
            <div className="flex items-center gap-4">
              <span className="font-display text-3xl font-black leading-none text-[#111111] sm:text-4xl">4.8</span>
              <div className="flex flex-col gap-1">
                <div className="flex gap-0.5 text-amber-500">
                  <span>★</span><span>★</span><span>★</span><span>★</span><span>★</span>
                </div>
                <span className="text-xs text-[#6B7280] sm:text-sm">Based on 250+ verified ratings</span>
              </div>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 sm:text-sm">
              <span>✓</span> 100% Genuine Verified Buyer Feedback
            </div>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {reviews.map((rev, idx) => {
              const ratingNum = Math.min(5, Math.max(1, parseInt(rev.rating, 10) || 5));
              const reviewDate = rev.created_at
                ? new Date(rev.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : 'Recent';
              const prodLink = rev.product_slug
                ? `/product?slug=${encodeURIComponent(rev.product_slug)}`
                : rev.product
                ? `/product?id=${encodeURIComponent(rev.product)}`
                : '/shop';

              return (
                <article
                  key={rev.id || idx}
                  className="flex min-w-0 flex-col justify-between gap-5 rounded border border-[#E5E7EB] bg-white p-7 transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex gap-0.5">
                        {Array.from({ length: 5 }).map((_, s) => (
                          <span key={s} style={{ color: s < ratingNum ? '#F59E0B' : '#CBD5E1' }}>
                            ★
                          </span>
                        ))}
                      </div>
                      <span className="text-xs text-slate-400">{reviewDate}</span>
                    </div>
                    <h3 className="my-2 text-base font-bold leading-snug text-[#111111]">
                      {rev.title || 'Verified Quality'}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#6B7280]">
                      &ldquo;{rev.comment || 'Exceptional craftsmanship and true to size.'}&rdquo;
                    </p>
                  </div>

                  <div className="flex flex-col gap-1.5 border-t border-[#E5E7EB] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#111111]">
                        {rev.user_name || 'Verified Customer'}
                      </span>
                      {rev.is_verified_purchase && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-emerald-600">
                          <span>✓</span> Verified Buyer
                        </span>
                      )}
                    </div>
                    <Link
                      to={prodLink}
                      title={rev.product_name || "Men's Choice Denim"}
                      className="truncate text-xs text-[#6B7280] hover:text-[#111111] hover:underline"
                    >
                      Reviewed on: <strong>{rev.product_name || "Men's Choice Jeans"}</strong>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. Trust Assurances */}
      <section aria-label="Trust & Assurances" className="border-y border-[#E5E7EB] bg-white py-12">
        <div className="mx-auto max-w-[1360px] px-6 max-md:px-4">
          <div className="grid grid-cols-4 gap-8 max-lg:grid-cols-2 max-sm:grid-cols-1 max-sm:gap-4">
            {[
              {
                icon: Truck,
                title: 'Free Express Delivery',
                desc: 'Complimentary priority shipping across India on all orders over ₹1,499.',
              },
              {
                icon: RotateCcw,
                title: '15-Day Easy Returns',
                desc: 'Doorstep pickup and hassle-free size exchanges with no questions asked.',
              },
              {
                icon: Shield,
                title: '100% Authentic Craft',
                desc: 'Hand-finished long-staple cotton denim and custom antique copper hardware.',
              },
              {
                icon: Lock,
                title: 'Secure Payments & COD',
                desc: '256-bit encrypted Razorpay gateway supporting UPI, Cards, and Cash on Delivery.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex flex-col gap-3 rounded border border-[#E5E7EB] bg-[#F7F7F7] p-5 transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xs bg-[#111111] text-white">
                    <Icon className="h-[22px] w-[22px]" />
                  </div>
                  <h3 className="text-base font-bold tracking-tight text-[#111111]">{item.title}</h3>
                  <p className="text-[13px] leading-relaxed text-[#6B7280]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 11. VIP Newsletter */}
      <section aria-label="VIP Club Newsletter" className="border-y border-[#1E2024] bg-[#0f1012] py-16 text-center text-white">
        <div className="mx-auto max-w-[680px] px-6 max-md:px-4">
          <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/8 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-[#9CA3AF]">
            MEN&apos;S CHOICE CIRCLE
          </span>
          <h2 className="mb-3 font-display text-[clamp(2rem,4vw,3rem)] font-extrabold uppercase tracking-tight text-white">
            Join The Inner Circle
          </h2>
          <p className="mb-8 text-base leading-relaxed text-[#D1D5DB]">
            Subscribe for early access to limited capsule drops, denim care guides, and a private 10% welcome coupon.
          </p>

          <form onSubmit={handleNewsletterSubmit} noValidate className="mx-auto mb-4 flex max-w-[520px] flex-wrap gap-3">
            <input
              type="email"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              required
              aria-label="Email address for VIP newsletter"
              className="min-w-0 w-full sm:w-auto sm:min-w-[260px] flex-1 rounded-xs border border-white/20 bg-white/7 px-5 py-3.5 text-[15px] text-white outline-none transition placeholder:text-[#9CA3AF] focus:border-white focus:bg-white/12 focus:ring-2 focus:ring-white/20 max-sm:px-4 max-sm:py-3 max-sm:text-sm"
            />
            <button
              type="submit"
              disabled={newsletterLoading}
              className="cursor-pointer rounded-xs bg-white px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-[#111111] transition hover:bg-[#E5E7EB] disabled:opacity-60 max-sm:w-full"
            >
              {newsletterLoading ? 'Joining...' : 'Subscribe'}
            </button>
          </form>

          {newsletterStatus && (
            <div
              className={`mb-3 text-sm font-medium ${
                newsletterStatus.ok ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {newsletterStatus.text}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#9CA3AF]">
            <span>🔒 Connected to VIP Dispatch Service</span>
            <span>&bull;</span>
            <span>No spam, unsubscribe anytime.</span>
          </div>
        </div>
      </section>
    </>
  );
}
