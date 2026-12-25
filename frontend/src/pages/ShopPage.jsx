import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Search, SlidersHorizontal, X } from 'lucide-react';
import ProductCard from '../components/ProductCard.jsx';
import SeoHead, { SITE_URL } from '../components/SeoHead.jsx';
import { fetchProducts } from '../js/services/product-service.js';

const CATEGORY_SEO_META = {
  All: {
    title: "Shop All Men's Fashion, Denim & Essentials — MEN'S CHOICE",
    description:
      "Explore MEN'S CHOICE collections including handcrafted selvedge jeans, Oxford shirts, heavyweight T-shirts, tailored trousers, and outerwear with India-wide shipping.",
  },
  Jeans: {
    title: "Men's Jeans — Handcrafted Selvedge & Tailored Denim | MEN'S CHOICE",
    description:
      "Shop slim, straight, and relaxed fit men's jeans crafted from 12.5oz custom Japanese selvedge and stretch denim at MEN'S CHOICE.",
  },
  Shirts: {
    title: "Men's Shirts — Oxford Cotton & Tailored Casual Shirts | MEN'S CHOICE",
    description:
      "Discover breathable Oxford button-downs and tailored men's shirts crafted from long-staple cotton at MEN'S CHOICE.",
  },
  'T-Shirts': {
    title: "Men's T-Shirts — Heavyweight Crewneck & Supima Tees | MEN'S CHOICE",
    description:
      "Shop heavyweight crewneck and Supima cotton men's T-shirts engineered for clean drape and everyday comfort at MEN'S CHOICE.",
  },
  Trousers: {
    title: "Men's Trousers & Stretch Chinos — Tailored Fits | MEN'S CHOICE",
    description:
      "Browse tailored stretch chinos and formal-casual men's trousers designed for structured all-day comfort at MEN'S CHOICE.",
  },
  Jackets: {
    title: "Men's Jackets — Selvedge Denim & Structured Outerwear | MEN'S CHOICE",
    description:
      "Shop heavyweight trucker denim jackets and seasonal outerwear crafted with antique copper hardware at MEN'S CHOICE.",
  },
  Shoes: {
    title: "Men's Footwear — Minimalist Leather Sneakers & Essentials | MEN'S CHOICE",
    description:
      "Explore clean minimalist men's footwear designed to pair effortlessly with selvedge denim and tailored trousers at MEN'S CHOICE.",
  },
  Accessories: {
    title: "Men's Accessories — Leather Belts & Wardrobe Essentials | MEN'S CHOICE",
    description:
      "Complete your look with handcrafted leather belts and everyday men's accessories from MEN'S CHOICE.",
  },
};

const CATEGORY_GUIDE_COPY = {
  All: {
    heading: "Curated Men's Wardrobe Essentials",
    intro:
      "Built for effortless everyday dressing across India, our collection pairs custom shuttle-loomed selvedge denim with breathable long-staple Oxford shirts, heavyweight Supima tees, and tailored stretch chinos.",
    relatedCategories: ['Jeans', 'Shirts', 'T-Shirts', 'Trousers', 'Jackets'],
  },
  Jeans: {
    heading: "Finding Your Ideal Denim Cut",
    intro:
      "Our jeans are cut from 12.5oz–14oz cotton and subtle 2% stretch weaves to retain structure all day. Pair Slim Fit or Straight Fit selvedge denim with crisp Oxford shirts or heavyweight crewneck tees.",
    relatedCategories: ['Shirts', 'T-Shirts', 'Jackets', 'Trousers'],
  },
  Shirts: {
    heading: "Tailored Oxford & Casual Shirts",
    intro:
      "Designed for breathable versatility from desk to weekend, our long-staple cotton shirts layer cleanly under trucker jackets and pair naturally with indigo denim or stretch chinos.",
    relatedCategories: ['Jeans', 'Trousers', 'Jackets', 'T-Shirts'],
  },
  'T-Shirts': {
    heading: "Heavyweight Crewneck Foundations",
    intro:
      "Knit from dense combed cotton that holds a sharp collar line and structured drape, these tees work solo with tapered jeans or layered beneath unstructured outerwear.",
    relatedCategories: ['Jeans', 'Jackets', 'Trousers', 'Shirts'],
  },
  Trousers: {
    heading: "Structured Chinos & Everyday Tailoring",
    intro:
      "Tailored silhouettes with four-season stretch deliver clean lines for office, travel, and smart-casual evenings when paired with Oxford shirts or minimalist footwear.",
    relatedCategories: ['Shirts', 'Jackets', 'T-Shirts', 'Shoes'],
  },
  Jackets: {
    heading: "Architectural Outerwear & Denim Layers",
    intro:
      "Built with custom hardware and durable weaves designed to break in with character over years of wear alongside selvedge denim and heavyweight tees.",
    relatedCategories: ['Jeans', 'T-Shirts', 'Shirts', 'Trousers'],
  },
  Shoes: {
    heading: "Versatile Menswear Footwear",
    intro:
      "Clean, grounded silhouettes engineered to anchor cuffed selvedge denim and tailored trousers without visual clutter.",
    relatedCategories: ['Jeans', 'Trousers', 'Jackets'],
  },
  Accessories: {
    heading: "Functional Wardrobe Details",
    intro:
      "Durable everyday accents designed to complement custom denim hardware and tailored menswear essentials.",
    relatedCategories: ['Jeans', 'Shirts', 'Trousers'],
  },
};

const CATEGORIES_LIST = ['All', 'Jeans', 'T-Shirts', 'Shirts', 'Trousers', 'Jackets', 'Shoes', 'Accessories'];
const SIDEBAR_CATEGORIES = ['Jeans', 'T-Shirts', 'Shirts', 'Trousers', 'Jackets', 'Shoes'];
const FIT_OPTIONS = ['Slim Fit', 'Regular Fit', 'Straight Fit', 'Relaxed Fit', 'Skinny Fit', 'Tapered Fit', 'Baggy Fit'];
const SIZE_OPTIONS = ['28', '30', '32', '34', '36', 'S', 'M', 'L', 'XL'];
const COLOR_OPTIONS = [
  { name: 'Indigo', hex: '#1E3A8A' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Light Blue', hex: '#60A5FA' },
  { name: 'Black', hex: '#111827' },
  { name: 'White', hex: '#FFFFFF', border: true },
  { name: 'Beige', hex: '#D4B996' },
];

function parseListParam(params, key) {
  const val = params.get(key);
  if (!val) return [];
  return val.split(',').map((s) => s.trim()).filter(Boolean);
}

export default function ShopPage() {
  const location = useLocation();

  const [filters, setFilters] = useState(() => {
    const urlParams = new URLSearchParams(location.search);
    return {
      category: urlParams.get('category') || 'All',
      fits: parseListParam(urlParams, 'fit'),
      sizes: parseListParam(urlParams, 'size'),
      colors: parseListParam(urlParams, 'color'),
      availability: urlParams.get('availability') || '',
      minPrice: 500,
      maxPrice: parseInt(urlParams.get('max_price'), 10) || 5000,
      minRating: parseFloat(urlParams.get('rating') || urlParams.get('min_rating')) || 0,
      badge: urlParams.get('badge') || '',
      search: urlParams.get('search') || '',
      sort: urlParams.get('sort') || 'recommended',
      page: parseInt(urlParams.get('page'), 10) || 1,
      pageSize: 8,
    };
  });

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState({ products: [], total: 0, page: 1, totalPages: 1, activeFilterCount: 0 });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Sync URL query navigation into filter state (e.g., Navbar links & pagination Links)
  useEffect(() => {
    const urlParams = new URLSearchParams(location.search);
    const nextSearch = urlParams.get('search') || '';
    setSearchDraft(nextSearch);
    setFilters({
      category: urlParams.get('category') || 'All',
      fits: parseListParam(urlParams, 'fit'),
      sizes: parseListParam(urlParams, 'size'),
      colors: parseListParam(urlParams, 'color'),
      availability: urlParams.get('availability') || '',
      minPrice: 500,
      maxPrice: parseInt(urlParams.get('max_price'), 10) || 5000,
      minRating: parseFloat(urlParams.get('rating') || urlParams.get('min_rating')) || 0,
      badge: urlParams.get('badge') || '',
      search: nextSearch,
      sort: urlParams.get('sort') || 'recommended',
      page: parseInt(urlParams.get('page'), 10) || 1,
      pageSize: 8,
    });
  }, [location.search]);

  // Debounce search draft
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => (prev.search === searchDraft ? prev : { ...prev, search: searchDraft, page: 1 }));
    }, 260);
    return () => clearTimeout(timer);
  }, [searchDraft]);

  // Fetch products on filter change
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchProducts(filters).then((res) => {
      if (!cancelled) {
        setResult(res);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [filters]);

  const toggleArrayFilter = (key, val) => {
    setFilters((prev) => {
      const exists = prev[key].includes(val);
      return {
        ...prev,
        [key]: exists ? prev[key].filter((x) => x !== val) : [...prev[key], val],
        page: 1,
      };
    });
  };

  const clearAllFilters = () => {
    setSearchDraft('');
    setFilters({
      category: 'All',
      fits: [],
      sizes: [],
      colors: [],
      availability: '',
      minPrice: 500,
      maxPrice: 5000,
      minRating: 0,
      badge: '',
      search: '',
      sort: 'recommended',
      page: 1,
      pageSize: 8,
    });
  };

  const activeChips = useMemo(() => {
    const chips = [];
    if (filters.category && filters.category !== 'All') {
      chips.push({ label: `Category: ${filters.category}`, remove: () => setFilters((p) => ({ ...p, category: 'All', page: 1 })) });
    }
    filters.fits.forEach((fit) =>
      chips.push({ label: `Fit: ${fit}`, remove: () => toggleArrayFilter('fits', fit) })
    );
    filters.sizes.forEach((sz) =>
      chips.push({ label: `Size: ${sz}`, remove: () => toggleArrayFilter('sizes', sz) })
    );
    filters.colors.forEach((col) =>
      chips.push({ label: `Color: ${col}`, remove: () => toggleArrayFilter('colors', col) })
    );
    if (filters.availability === 'in_stock') {
      chips.push({ label: 'In Stock Only', remove: () => setFilters((p) => ({ ...p, availability: '', page: 1 })) });
    }
    if (filters.maxPrice < 5000) {
      chips.push({ label: `Max ₹${filters.maxPrice}`, remove: () => setFilters((p) => ({ ...p, maxPrice: 5000, page: 1 })) });
    }
    if (filters.minRating > 0) {
      chips.push({ label: `${filters.minRating}★ & above`, remove: () => setFilters((p) => ({ ...p, minRating: 0, page: 1 })) });
    }
    if (filters.search) {
      chips.push({
        label: `Search: "${filters.search}"`,
        remove: () => {
          setSearchDraft('');
          setFilters((p) => ({ ...p, search: '', page: 1 }));
        },
      });
    }
    if (filters.badge) {
      chips.push({ label: `Tag: ${filters.badge}`, remove: () => setFilters((p) => ({ ...p, badge: '', page: 1 })) });
    }
    return chips;
  }, [filters]);

  const titleText = filters.search
    ? `Search results for "${filters.search}"`
    : filters.category === 'Jeans'
    ? "Men's Jeans"
    : filters.category === 'All'
    ? "Shop Men's Fashion"
    : `Men's ${filters.category}`;

  const subtitleText = filters.search
    ? `Showing ${result.total} items matching your search criteria.`
    : filters.category === 'Jeans'
    ? 'Find your perfect fit from our premium custom denim collection.'
    : `Discover premium ${filters.category.toLowerCase()} crafted for the modern man.`;

  const renderFilterSections = () => (
    <div className="space-y-6">
      {/* Category */}
      <div className="border-b border-[#E5E7EB] pb-5">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-[#111111]">Category</h3>
        <div className="flex flex-col gap-2">
          {SIDEBAR_CATEGORIES.map((cat) => {
            const checked = filters.category !== 'All' && filters.category.toLowerCase() === cat.toLowerCase();
            return (
              <label key={cat} className="flex cursor-pointer items-center gap-2.5 text-sm text-[#374151] hover:text-[#111111]">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setFilters((p) => ({
                      ...p,
                      category: checked ? 'All' : cat,
                      page: 1,
                    }))
                  }
                  className="h-4 w-4 rounded border-[#D1D5DB] accent-[#111111]"
                />
                <span>{cat}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Fit Type */}
      <div className="border-b border-[#E5E7EB] pb-5">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-[#111111]">Fit Type</h3>
        <div className="flex flex-col gap-2">
          {FIT_OPTIONS.map((fit) => (
            <label key={fit} className="flex cursor-pointer items-center gap-2.5 text-sm text-[#374151] hover:text-[#111111]">
              <input
                type="checkbox"
                checked={filters.fits.includes(fit)}
                onChange={() => toggleArrayFilter('fits', fit)}
                className="h-4 w-4 rounded border-[#D1D5DB] accent-[#111111]"
              />
              <span>{fit}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Size */}
      <div className="border-b border-[#E5E7EB] pb-5">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-[#111111]">Size</h3>
        <div className="grid grid-cols-3 gap-2">
          {SIZE_OPTIONS.map((sz) => {
            const active = filters.sizes.includes(sz);
            return (
              <button
                key={sz}
                type="button"
                onClick={() => toggleArrayFilter('sizes', sz)}
                className={`cursor-pointer rounded-xs border py-1.5 text-xs font-semibold transition ${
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

      {/* Color */}
      <div className="border-b border-[#E5E7EB] pb-5">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-[#111111]">Color</h3>
        <div className="flex flex-wrap gap-2">
          {COLOR_OPTIONS.map((col) => {
            const active = filters.colors.includes(col.name);
            return (
              <button
                key={col.name}
                type="button"
                onClick={() => toggleArrayFilter('colors', col.name)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'border-[#111111] bg-[#111111] text-white'
                    : 'border-[#E5E7EB] bg-white text-[#111111] hover:border-[#111111]'
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full ${col.border ? 'border border-[#D1D5DB]' : ''}`}
                  style={{ backgroundColor: col.hex }}
                />
                <span>{col.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Availability */}
      <div className="border-b border-[#E5E7EB] pb-5">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-[#111111]">Availability</h3>
        <div className="flex flex-col gap-2">
          {[
            { label: 'All Items', value: '' },
            { label: 'In Stock Only', value: 'in_stock' },
          ].map((opt) => (
            <label key={opt.label} className="flex cursor-pointer items-center gap-2.5 text-sm text-[#374151]">
              <input
                type="radio"
                name="availability-filter"
                checked={filters.availability === opt.value}
                onChange={() => setFilters((p) => ({ ...p, availability: opt.value, page: 1 }))}
                className="h-4 w-4 accent-[#111111]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="border-b border-[#E5E7EB] pb-5">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-[#111111]">Price Range</h3>
        <input
          type="range"
          min={500}
          max={5000}
          step={100}
          value={filters.maxPrice}
          onChange={(e) => setFilters((p) => ({ ...p, maxPrice: parseInt(e.target.value, 10), page: 1 }))}
          className="w-full accent-[#111111]"
        />
        <div className="mt-1.5 flex justify-between text-xs font-medium text-[#6B7280]">
          <span>₹500</span>
          <span className="font-bold text-[#111111]">₹{filters.maxPrice.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Rating */}
      <div>
        <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-[#111111]">Rating</h3>
        <div className="flex flex-col gap-2">
          {[4, 3, 2].map((r) => (
            <label key={r} className="flex cursor-pointer items-center gap-2.5 text-sm text-[#374151]">
              <input
                type="radio"
                name="rating-filter"
                checked={filters.minRating === r}
                onChange={() => setFilters((p) => ({ ...p, minRating: r, page: 1 }))}
                className="h-4 w-4 accent-[#111111]"
              />
              <span>{r}★ &amp; above</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  const seoMeta = useMemo(() => {
    const activeCat = filters.category && filters.category !== 'All' ? filters.category : 'All';
    const catKey =
      Object.keys(CATEGORY_SEO_META).find((k) => k.toLowerCase() === activeCat.toLowerCase()) || activeCat;
    const baseMeta = CATEGORY_SEO_META[catKey] || {
      title: `Men's ${activeCat} — Shop Premium ${activeCat} Online | MEN'S CHOICE`,
      description: `Shop premium men's ${activeCat.toLowerCase()} from MEN'S CHOICE. Crafted with tailored fits and fast Pan-India delivery.`,
    };

    const canonicalPath =
      activeCat !== 'All' ? `/shop?category=${encodeURIComponent(activeCat)}` : '/shop';
    const canonicalFull = `${SITE_URL}${canonicalPath}`;

    const isSearch = Boolean(filters.search && filters.search.trim());
    const pageTitle = isSearch
      ? `Search "${filters.search.trim()}" — Shop | MEN'S CHOICE`
      : baseMeta.title;
    const pageDescription = isSearch
      ? `Search results for ${filters.search.trim()} in the MEN'S CHOICE collection.`
      : baseMeta.description;

    const breadcrumbItems = [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: `${SITE_URL}/shop` },
    ];
    if (activeCat !== 'All') {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: 3,
        name: activeCat,
        item: canonicalFull,
      });
    }

    const itemListElements = (!isSearch && Array.isArray(result.products) ? result.products : [])
      .filter((p) => p?.slug && p?.name)
      .slice(0, 8)
      .map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `${SITE_URL}/product?slug=${encodeURIComponent(p.slug)}`,
        name: p.name,
      }));

    const collectionSchema = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: activeCat === 'All' ? "Shop Men's Fashion" : `Men's ${activeCat}`,
      description: baseMeta.description,
      url: canonicalFull,
    };
    if (itemListElements.length > 0) {
      collectionSchema.mainEntity = {
        '@type': 'ItemList',
        itemListElement: itemListElements,
      };
    }

    const schemas = [
      collectionSchema,
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems,
      },
    ];

    return {
      title: pageTitle,
      description: pageDescription,
      canonicalUrl: canonicalPath,
      robots: isSearch ? 'noindex, follow' : 'index, follow',
      schemas,
    };
  }, [filters.category, filters.search, result.products]);

  const buildPageLink = (targetPage) => {
    const q = new URLSearchParams();
    if (filters.category && filters.category !== 'All') q.set('category', filters.category);
    if (filters.fits.length > 0) q.set('fit', filters.fits.join(','));
    if (filters.sizes.length > 0) q.set('size', filters.sizes.join(','));
    if (filters.colors.length > 0) q.set('color', filters.colors.join(','));
    if (filters.availability) q.set('availability', filters.availability);
    if (filters.maxPrice < 5000) q.set('max_price', String(filters.maxPrice));
    if (filters.minRating > 0) q.set('rating', String(filters.minRating));
    if (filters.badge) q.set('badge', filters.badge);
    if (filters.search) q.set('search', filters.search);
    if (filters.sort && filters.sort !== 'recommended') q.set('sort', filters.sort);
    if (targetPage > 1) q.set('page', String(targetPage));
    const qs = q.toString();
    return qs ? `/shop?${qs}` : '/shop';
  };

  return (
    <div className="mx-auto max-w-[1360px] px-6 pb-16 max-md:px-4">
      <SeoHead
        title={seoMeta.title}
        description={seoMeta.description}
        canonicalUrl={seoMeta.canonicalUrl}
        robots={seoMeta.robots}
        ogType="website"
        ogImage="/images/hero-poster.jpg"
        schema={seoMeta.schemas}
      />
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 border-b border-[#E5E7EB] py-4 text-xs text-[#6B7280]">
        <Link to="/" className="hover:text-[#111111]">Home</Link>
        <span>/</span>
        <Link to="/shop" className="hover:text-[#111111]">Shop</Link>
        <span>/</span>
        <span className="font-semibold text-[#111111]">
          {filters.search ? `Search: ${filters.search}` : filters.category}
        </span>
      </nav>

      {/* Header */}
      <header className="py-7">
        <h1 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight text-[#111111]">
          {titleText}
        </h1>
        <p className="mt-1.5 text-sm text-[#6B7280]">{subtitleText}</p>
      </header>

      {/* Category Tabs */}
      <nav aria-label="Category Navigation" className="mb-5 flex gap-2 overflow-x-auto border-b border-[#E5E7EB] pb-3">
        {CATEGORIES_LIST.map((cat) => {
          const active = filters.category === cat;
          const catHref = cat === 'All' ? '/shop' : `/shop?category=${encodeURIComponent(cat)}`;
          return (
            <Link
              key={cat}
              to={catHref}
              className={`cursor-pointer whitespace-nowrap rounded-xs px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${
                active
                  ? 'bg-[#111111] text-white'
                  : 'bg-[#F7F7F7] text-[#111111] hover:bg-[#E5E7EB]'
              }`}
            >
              {cat}
            </Link>
          );
        })}
      </nav>

      {/* Jeans Fit Filter Bar */}
      {(filters.category === 'Jeans' || filters.category === 'All') && (
        <div className="mb-6 rounded border border-[#E5E7EB] bg-[#FAFAFA] p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-2 text-xs font-bold uppercase tracking-wider text-[#6B7280]">Filter by Fit:</span>
            {FIT_OPTIONS.map((fit) => {
              const active = filters.fits.includes(fit);
              return (
                <button
                  key={fit}
                  type="button"
                  onClick={() => toggleArrayFilter('fits', fit)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#E5E7EB] bg-white text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  {fit}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Controls Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4 max-sm:gap-3">
        <div className="relative flex w-full max-w-[340px] items-center max-sm:max-w-full">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#9CA3AF]" />
          <input
            type="search"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Search jeans, shirts, jackets..."
            aria-label="Search products"
            className="w-full rounded-xs border border-[#E5E7EB] bg-white py-2 pl-9 pr-8 text-sm text-[#111111] outline-none focus:border-[#111111]"
          />
          {searchDraft && (
            <button
              type="button"
              onClick={() => setSearchDraft('')}
              aria-label="Clear search"
              className="absolute right-2.5 cursor-pointer text-[#9CA3AF] hover:text-[#111111]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="hidden cursor-pointer items-center gap-2 rounded-xs border border-[#111111] px-4 py-2 text-xs font-semibold text-[#111111] max-lg:inline-flex"
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Filter &amp; Refine</span>
        </button>

        <div className="flex items-center gap-4 max-sm:w-full max-sm:justify-between">
          <span className="text-xs font-medium text-[#6B7280]">
            {result.total} {result.total === 1 ? 'Product' : 'Products'}
            {filters.search || result.activeFilterCount > 0 ? ' Found' : ''}
          </span>
          <div className="flex items-center gap-2">
            <label htmlFor="mc-sort-select" className="text-xs text-[#6B7280]">Sort by:</label>
            <select
              id="mc-sort-select"
              value={filters.sort}
              onChange={(e) => setFilters((p) => ({ ...p, sort: e.target.value, page: 1 }))}
              className="rounded-xs border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] outline-none focus:border-[#111111]"
            >
              <option value="recommended">Recommended</option>
              <option value="newest">Newest</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
              <option value="popular">Most Popular</option>
            </select>
          </div>
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeChips.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2 rounded border border-[#E5E7EB] bg-[#F7F7F7] px-4 py-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">Active Filters:</span>
          {activeChips.map((chip) => (
            <span
              key={chip.label}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D1D5DB] bg-white px-2.5 py-1 text-xs font-medium text-[#111111]"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                onClick={chip.remove}
                aria-label={`Remove ${chip.label}`}
                className="cursor-pointer text-[#6B7280] hover:text-[#111111]"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-auto cursor-pointer text-xs font-bold text-[#DC2626] underline"
          >
            Clear All
          </button>
        </div>
      )}

      {/* Main Grid: Sidebar + Products */}
      <div className="grid grid-cols-[260px_1fr] items-start gap-8 max-lg:grid-cols-1">
        <aside className="rounded border border-[#E5E7EB] bg-white p-5 max-lg:hidden">
          {renderFilterSections()}
        </aside>

        <section>
          {loading ? (
            <div className="grid grid-cols-4 gap-6 max-[1100px]:grid-cols-3 max-md:grid-cols-2 max-sm:gap-2.5">
              {[0, 1, 2, 3].map((k) => (
                <div key={k} className="animate-pulse overflow-hidden rounded border border-[#E5E7EB] bg-white">
                  <div className="aspect-[3/4] bg-[#F7F7F7]" />
                  <div className="space-y-2 p-4">
                    <div className="h-3.5 w-2/5 rounded bg-[#F7F7F7]" />
                    <div className="h-4 w-4/5 rounded bg-[#F7F7F7]" />
                    <div className="h-4 w-1/3 rounded bg-[#F7F7F7]" />
                  </div>
                </div>
              ))}
            </div>
          ) : result.products.length === 0 ? (
            <div className="rounded border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-16 text-center">
              <div className="mb-3 text-4xl">🔍</div>
              <h3 className="font-display text-2xl font-bold text-[#111111]">No products match your criteria</h3>
              <p className="mx-auto mb-5 mt-2 max-w-[460px] text-sm leading-relaxed text-[#6B7280]">
                We couldn&apos;t find any products matching your active filters or search terms. Try clearing filters or searching for popular styles like <em>&ldquo;Slim Fit&rdquo;</em>, <em>&ldquo;Indigo&rdquo;</em>, or SKU <em>&ldquo;MC-JNS-001&rdquo;</em>.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="cursor-pointer rounded-xs border border-[#111111] bg-[#111111] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#2B2B2B]"
              >
                Clear All Filters &amp; Reset
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-6 max-[1100px]:grid-cols-3 max-[1100px]:gap-4 max-md:grid-cols-2 max-md:gap-3 max-sm:gap-2.5">
              {result.products.map((product) => (
                <ProductCard key={product.slug || product.id} product={product} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {result.totalPages > 1 && (
            <nav aria-label="Shop Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
              {result.page === 1 ? (
                <span className="inline-flex cursor-not-allowed items-center gap-1 rounded-xs border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] opacity-40">
                  <ArrowLeft className="h-3.5 w-3.5" /> Prev
                </span>
              ) : (
                <Link
                  to={buildPageLink(Math.max(1, result.page - 1))}
                  onClick={() => window.scrollTo({ top: 180, behavior: 'smooth' })}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xs border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] hover:border-[#111111]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Prev
                </Link>
              )}

              {Array.from({ length: result.totalPages }).map((_, idx) => {
                const pageNum = idx + 1;
                return (
                  <Link
                    key={pageNum}
                    to={buildPageLink(pageNum)}
                    aria-current={pageNum === result.page ? 'page' : undefined}
                    onClick={() => window.scrollTo({ top: 180, behavior: 'smooth' })}
                    className={`cursor-pointer rounded-xs border px-3.5 py-2 text-xs font-semibold transition ${
                      pageNum === result.page
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#E5E7EB] bg-white text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    {pageNum}
                  </Link>
                );
              })}

              {result.page === result.totalPages ? (
                <span className="inline-flex cursor-not-allowed items-center gap-1 rounded-xs border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] opacity-40">
                  Next <ArrowRight className="h-3.5 w-3.5" />
                </span>
              ) : (
                <Link
                  to={buildPageLink(Math.min(result.totalPages, result.page + 1))}
                  onClick={() => window.scrollTo({ top: 180, behavior: 'smooth' })}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xs border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] hover:border-[#111111]"
                >
                  Next <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </nav>
          )}

          {/* Category Editorial Intro & Cross-Category Internal Links */}
          {!filters.search && (() => {
            const guide = CATEGORY_GUIDE_COPY[filters.category] || CATEGORY_GUIDE_COPY.All;
            return (
              <section
                aria-label="Collection Styling Guide and Related Categories"
                className="mt-10 rounded border border-[#E5E7EB] bg-[#FAFAFA] p-6 max-sm:p-4"
              >
                <h2 className="font-display text-lg font-bold text-[#111111]">{guide.heading}</h2>
                <p className="mt-2 max-w-[780px] text-sm leading-relaxed text-[#6B7280]">{guide.intro}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                    Explore Collections:
                  </span>
                  {guide.relatedCategories.map((relCat) => (
                    <Link
                      key={relCat}
                      to={`/shop?category=${encodeURIComponent(relCat)}`}
                      className="rounded-xs border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] transition hover:border-[#111111]"
                    >
                      Men&apos;s {relCat}
                    </Link>
                  ))}
                </div>
              </section>
            );
          })()}
        </section>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter Products"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
          className="fixed inset-0 z-[2000] flex justify-end bg-black/50 backdrop-blur-xs"
        >
          <div className="flex h-full w-full max-w-[340px] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] p-4">
              <h3 className="text-lg font-semibold text-[#111111]">Filter &amp; Refine</h3>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close filters"
                className="cursor-pointer rounded p-1.5 hover:bg-[#F7F7F7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">{renderFilterSections()}</div>

            <div className="flex gap-3 border-t border-[#E5E7EB] p-4">
              <button
                type="button"
                onClick={clearAllFilters}
                className="flex-1 cursor-pointer rounded-xs border border-[#111111] py-2.5 text-xs font-semibold text-[#111111]"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex-1 cursor-pointer rounded-xs bg-[#111111] py-2.5 text-xs font-semibold text-white"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
