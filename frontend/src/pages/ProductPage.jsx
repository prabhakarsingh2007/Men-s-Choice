import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Check, ChevronDown, Eye, Heart, RotateCcw, ShieldCheck, ShoppingBag, Star, Truck, X } from 'lucide-react';
import NoIndex from '../components/NoIndex.jsx';
import ProductCard from '../components/ProductCard.jsx';
import SeoHead, { SITE_URL, toAbsoluteSiteUrl } from '../components/SeoHead.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { buildApiUrl, fetchWithAuth } from '../js/services/api.js';
import { fetchProductByIdOrSlug, fetchRelatedProducts } from '../js/services/product-service.js';
import { getProductWebpSrcSet } from '../js/utils/image-utils.js';
import { trackViewItem } from '../js/services/analytics.js';

function formatEstDate(daysAhead = 3) {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysAhead);
  return dt.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
}

export default function ProductPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, isWishlisted, showToast } = useStore();

  const searchParams = new URLSearchParams(location.search);
  const slugOrId = searchParams.get('slug') || searchParams.get('id') || 'slim-fit-dark-indigo-jeans';

  const [loading, setLoading] = useState(true);
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  const [selectedColor, setSelectedColor] = useState('Blue');
  const [selectedSize, setSelectedSize] = useState('');
  const [sizeError, setSizeError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [deliveryExpanded, setDeliveryExpanded] = useState(true);
  const [highlightsExpanded, setHighlightsExpanded] = useState(true);
  const [pincodeOpen, setPincodeOpen] = useState(false);
  const [pincode, setPincode] = useState('');
  const [pincodeLocationLabel, setPincodeLocationLabel] = useState('Location not set');
  const [pincodeActionLabel, setPincodeActionLabel] = useState('Select delivery location');
  const [pincodeMsg, setPincodeMsg] = useState({ type: 'neutral', text: 'Enter pincode to check delivery timeline & COD availability' });
  const [deliveryDateText, setDeliveryDateText] = useState(() => formatEstDate(3));
  const [countdownText, setCountdownText] = useState('Order in --h --m --s');

  const [activeTab, setActiveTab] = useState('description');
  const [reviewsData, setReviewsData] = useState({
    loading: true,
    summary: { average_rating: 4.5, total_reviews: 0, breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } },
    reviews: [],
    user_review: null,
  });

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewFormError, setReviewFormError] = useState('');

  const sizeSectionRef = useRef(null);
  const detailsSectionRef = useRef(null);

  const checkPincode = useCallback(async (pin) => {
    if (!/^\d{6}$/.test(pin)) {
      setPincodeMsg({ type: 'error', text: 'Please enter a valid 6-digit Indian PIN code.' });
      return;
    }
    try {
      localStorage.setItem('mc_delivery_pincode', pin);
    } catch (_) {}
    setPincodeMsg({ type: 'neutral', text: `Checking delivery availability for ${pin}...` });

    try {
      const res = await fetch(
        buildApiUrl(`/api/shipping/check-serviceability/?pincode=${encodeURIComponent(pin)}`)
      );
      const data = await res.json();
      const serviceable = data.is_serviceable ?? data.serviceable;
      if (res.ok && serviceable) {
        const estText =
          data.expected_delivery_range ||
          data.estimated_delivery ||
          data.delivery_estimate_text ||
          data.estimated_delivery_date ||
          formatEstDate(3);
        const codFlag = data.available_couriers?.[0]?.cod_supported ?? data.cod_available;
        const codText = codFlag === false ? 'Prepaid Only' : 'COD Available';
        setDeliveryDateText(estText);
        setPincodeLocationLabel(`Deliver to ${pin}`);
        setPincodeActionLabel('Change');
        setPincodeMsg({ type: 'success', text: `✓ Delivering to ${pin} • ${estText} • ${codText}` });
        return;
      }
      if (res.ok && serviceable === false) {
        setPincodeLocationLabel(`Pincode ${pin}`);
        setPincodeActionLabel('Change');
        setPincodeMsg({ type: 'error', text: `Delivery is currently unavailable for ${pin}.` });
        return;
      }
    } catch (_) {}

    const fallbackDate = formatEstDate(3);
    setDeliveryDateText(fallbackDate);
    setPincodeLocationLabel(`Deliver to ${pin}`);
    setPincodeActionLabel('Change');
    setPincodeMsg({
      type: 'success',
      text: `✓ Delivering to ${pin}: Express Delivery by ${fallbackDate}. COD Available.`,
    });
  }, []);

  const loadReviews = useCallback(async (identifier) => {
    setReviewsData((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetchWithAuth(`/api/products/${identifier}/reviews/`);
      if (!res.ok) {
        setReviewsData((prev) => ({ ...prev, loading: false }));
        return;
      }
      const data = await res.json();
      setReviewsData({
        loading: false,
        summary: data.summary || { average_rating: 4.5, total_reviews: 0, breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } },
        reviews: data.reviews || [],
        user_review: data.user_review || null,
      });
    } catch (err) {
      console.error('Error loading reviews:', err);
      setReviewsData((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  // Load Product & Related
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setActiveImgIdx(0);
    setSelectedSize('');
    setSizeError(false);
    setQuantity(1);
    setActiveTab('description');

    (async () => {
      const prod = await fetchProductByIdOrSlug(slugOrId);
      if (cancelled) return;
      setProduct(prod);
      setLoading(false);

      if (prod) {
        trackViewItem(prod);
        setSelectedColor(prod.colors?.[0] || 'Blue');
        const identifier = prod.slug || prod.id;
        loadReviews(identifier);
        const rel = await fetchRelatedProducts(prod, 4);
        if (!cancelled) setRelated(rel);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slugOrId, loadReviews]);

  // Countdown + saved pincode
  useEffect(() => {
    try {
      const saved = localStorage.getItem('mc_delivery_pincode');
      if (saved && /^\d{6}$/.test(saved)) {
        setPincode(saved);
        checkPincode(saved);
      }
    } catch (_) {}

    const updateCountdown = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      const diff = Math.max(0, Math.floor((end - now) / 1000));
      const h = String(Math.floor(diff / 3600)).padStart(2, '0');
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
      const s = String(diff % 60).padStart(2, '0');
      setCountdownText(`Order in ${h}h ${m}m ${s}s`);
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [checkPincode]);

  const handleOpenReviewModal = async (existing = null) => {
    const authRes = await fetchWithAuth('/api/auth/profile/');
    if (!authRes.ok) {
      showToast('Please sign in to write a review.', 'info');
      setTimeout(() => {
        navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`);
      }, 900);
      return;
    }
    setReviewRating(existing ? existing.rating : 5);
    setReviewTitle(existing?.title || '');
    setReviewComment(existing?.comment || '');
    setReviewFormError('');
    setReviewModalOpen(true);
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewComment.trim()) {
      setReviewFormError('Please write a review comment.');
      return;
    }
    const existing = reviewsData.user_review;
    const identifier = product.slug || product.id;
    const url = existing ? `/api/reviews/${existing.id}/` : `/api/products/${identifier}/reviews/`;
    const method = existing ? 'PATCH' : 'POST';

    const res = await fetchWithAuth(url, {
      method,
      body: JSON.stringify({
        rating: reviewRating,
        title: reviewTitle.trim(),
        comment: reviewComment.trim(),
      }),
    });
    const resData = await res.json();
    if (res.ok) {
      showToast(existing ? 'Review updated successfully.' : 'Review submitted successfully!', 'success');
      setReviewModalOpen(false);
      await loadReviews(identifier);
    } else {
      setReviewFormError(resData.message || 'Failed to submit review.');
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm('Are you sure you want to delete your review?')) return;
    const res = await fetchWithAuth(`/api/reviews/${reviewId}/`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Review deleted successfully.', 'info');
      await loadReviews(product.slug || product.id);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1360px] px-6 py-24 text-center text-sm text-[#6B7280] max-md:px-4">
        Loading product details...
      </div>
    );
  }

  if (!product) {
    return (
      <>
        <NoIndex />
        <SeoHead
          title="Product Not Found — MEN'S CHOICE"
          description="The requested product could not be found at MEN'S CHOICE."
          robots="noindex, nofollow"
        />
        <div className="mx-auto my-12 max-w-[1360px] px-6 max-md:px-4">
          <div className="rounded border border-[#E5E7EB] bg-[#FAFAFA] px-6 py-16 text-center">
            <div className="mb-2 text-5xl">🛍️</div>
            <h1 className="font-display text-2xl font-semibold text-[#111111]">Product Not Found</h1>
            <p className="mx-auto mt-2 max-w-[450px] text-sm text-[#6B7280]">
              The product you requested could not be found or may have been removed from our catalog.
            </p>
            <Link
              to="/shop"
              className="mt-6 inline-flex items-center justify-center rounded-xs bg-[#111111] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2B2B2B]"
            >
              Return to Shop
            </Link>
          </div>
        </div>
      </>
    );
  }

  const gallery = product.gallery?.length
    ? product.gallery
    : [
        { type: 'front', label: 'Front View', url: product.images.front },
        { type: 'back', label: 'Back View', url: product.images.back },
        { type: 'side', label: 'Side Profile', url: product.images.side },
        { type: 'detail', label: 'Detail & Texture', url: product.images.detail },
      ];

  const availableSizes = product.sizes || ['28', '30', '32', '34', '36', '38'];
  const wishlisted = isWishlisted(product);
  const fullStars = Math.floor(product.rating || 4.5);

  const validateAndAdd = (redirectCart = false) => {
    if (!selectedSize) {
      setSizeError(true);
      sizeSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const ok = addToCart(product, selectedSize, selectedColor, quantity, !redirectCart);
    if (!ok) {
      showToast('Could not add this product to cart. Please try again.', 'error');
      return;
    }
    if (redirectCart) {
      navigate('/cart');
      return;
    }
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2000);
  };

  const canonicalSlug = product.slug || product.id;
  const canonicalPath = `/product?slug=${encodeURIComponent(canonicalSlug)}`;
  const canonicalFull = `${SITE_URL}${canonicalPath}`;

  const rawDescSource = (product.description || product.fabricDetails || '').trim();
  const detailSuffix = [product.fit, product.fabricDetails]
    .filter((v) => v && !rawDescSource.toLowerCase().includes(String(v).toLowerCase()))
    .join(' • ');
  const enrichedSource = detailSuffix && rawDescSource.length < 95
    ? `${rawDescSource}${rawDescSource && !rawDescSource.endsWith('.') ? '.' : ''} ${detailSuffix}`.trim()
    : rawDescSource;
  const baseDesc = enrichedSource
    ? enrichedSource.slice(0, 140).trim()
    : `${product.name} in ${product.fit || 'tailored fit'} from ${product.category || "MEN'S CHOICE"}.`;
  const priceText = product.currentPrice ? ` ₹${Math.round(Number(product.currentPrice)).toLocaleString('en-IN')}.` : '';
  const seoDescription = `${baseDesc}${baseDesc.endsWith('.') ? '' : '.'}${priceText}`.slice(0, 160);

  const imageUrls = Array.from(
    new Set(
      [
        product.images?.front,
        ...gallery.map((g) => g?.url),
      ]
        .filter(Boolean)
        .map((u) => toAbsoluteSiteUrl(u))
    )
  );

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: rawDescSource || `${product.name} — ${product.category}`,
    image: imageUrls,
    brand: {
      '@type': 'Brand',
      name: "MEN'S CHOICE",
    },
    category: product.category,
    offers: {
      '@type': 'Offer',
      url: canonicalFull,
      priceCurrency: 'INR',
      price: Number(product.currentPrice || 0).toFixed(2),
      availability: product.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  };

  const realSku = product.rawSku || (!product.fromApi && product.sku ? product.sku : '');
  if (realSku) {
    productSchema.sku = realSku;
  }

  if (!reviewsData.loading && Number(reviewsData.summary?.total_reviews) > 0) {
    productSchema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(reviewsData.summary.average_rating).toFixed(1),
      reviewCount: Number(reviewsData.summary.total_reviews),
    };
  }

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: `${SITE_URL}/shop` },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.category || 'Menswear',
        item: `${SITE_URL}/shop?category=${encodeURIComponent(product.category || 'All')}`,
      },
      { '@type': 'ListItem', position: 4, name: product.name, item: canonicalFull },
    ],
  };

  return (
    <div className="mx-auto max-w-[1360px] px-6 pb-16 max-md:px-4">
      <SeoHead
        title={`${product.name} (${product.category}) — MEN'S CHOICE`}
        description={seoDescription}
        canonicalUrl={canonicalPath}
        robots="index, follow"
        ogType="product"
        ogTitle={`${product.name} — MEN'S CHOICE`}
        ogDescription={seoDescription}
        ogImage={imageUrls[0] || '/images/hero-poster.jpg'}
        schema={[breadcrumbSchema, productSchema]}
      />
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 border-b border-[#E5E7EB] py-4 text-xs text-[#6B7280]">
        <Link to="/" className="hover:text-[#111111]">Home</Link>
        <span>/</span>
        <Link to="/shop" className="hover:text-[#111111]">Shop</Link>
        <span>/</span>
        <Link to={`/shop?category=${encodeURIComponent(product.category)}`} className="hover:text-[#111111]">
          {product.category}
        </Link>
        <span>/</span>
        <span className="font-semibold text-[#111111]">{product.name}</span>
      </nav>

      {/* Main Product Layout */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1.1fr_1fr]">
        {/* Left: Gallery */}
        <div className="flex flex-col gap-3">
          <div
            onClick={() => setLightboxOpen(true)}
            className="group relative aspect-[3/4] cursor-zoom-in overflow-hidden rounded border border-[#E5E7EB] bg-[#F7F7F7]"
          >
            {product.badge && (
              <span className="absolute left-3 top-3 z-10 inline-flex rounded-xs bg-[#111111] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white">
                {product.badge}
              </span>
            )}
            <picture className="block h-full w-full">
              {getProductWebpSrcSet(gallery[activeImgIdx]?.url || product.images.front) && (
                <source
                  type="image/webp"
                  srcSet={getProductWebpSrcSet(gallery[activeImgIdx]?.url || product.images.front)}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
              )}
              <img
                src={gallery[activeImgIdx]?.url || product.images.front}
                alt={`${product.name} — ${product.category} ${gallery[activeImgIdx]?.label || 'Front View'}${product.fit ? ` (${product.fit})` : ''}`}
                width="800"
                height="1067"
                loading="eager"
                fetchPriority="high"
                decoding="sync"
                className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </picture>
            <div className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded bg-black/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs">
              <Eye className="h-3.5 w-3.5" />
              <span>Click to Zoom</span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {gallery.map((item, idx) => (
              <button
                key={`${item.type}-${idx}`}
                type="button"
                onClick={() => setActiveImgIdx(idx)}
                onMouseEnter={() => setActiveImgIdx(idx)}
                className={`aspect-square cursor-pointer overflow-hidden rounded border transition ${
                  idx === activeImgIdx
                    ? 'border-2 border-[#111111]'
                    : 'border-[#E5E7EB] opacity-75 hover:opacity-100'
                }`}
              >
                <picture className="block h-full w-full">
                  {getProductWebpSrcSet(item.url) && (
                    <source type="image/webp" srcSet={getProductWebpSrcSet(item.url)} sizes="140px" />
                  )}
                  <img
                    src={item.url}
                    alt={`${product.name} — ${product.category} ${item.label}`}
                    width="160"
                    height="160"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </picture>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Info & Actions */}
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider">
              <Link
                to={`/shop?category=${encodeURIComponent(product.category)}`}
                className="font-semibold text-[#6B7280] hover:text-[#111111] hover:underline"
              >
                {product.category}
              </Link>
              {product.fit && (
                <span className="rounded bg-[#F7F7F7] px-2 py-0.5 font-semibold text-[#111111]">
                  {product.fit}
                </span>
              )}
            </div>
            <span className="font-mono text-xs text-[#6B7280]">{product.sku || 'SKU: MC-PROD-001'}</span>
          </div>

          <h1 className="font-display text-[clamp(1.65rem,3vw,2.25rem)] font-bold leading-tight text-[#111111]">
            {product.name}
          </h1>

          <div className="flex items-center gap-2 text-sm">
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`h-4 w-4 ${
                    i < fullStars ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#D1D5DB]'
                  }`}
                />
              ))}
            </div>
            <span className="font-bold text-[#111111]">{Number(product.rating || 4.5).toFixed(1)}</span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('reviews');
                detailsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="cursor-pointer text-xs text-[#6B7280] underline hover:text-[#111111]"
            >
              ({product.reviewCount} customer reviews)
            </button>
          </div>

          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-display text-3xl font-extrabold text-[#111111]">
              ₹{Number(product.currentPrice).toLocaleString('en-IN')}
            </span>
            {product.originalPrice && product.originalPrice > product.currentPrice && (
              <span className="text-base text-[#9CA3AF] line-through">
                ₹{Number(product.originalPrice).toLocaleString('en-IN')}
              </span>
            )}
            {product.discountPercentage > 0 && (
              <span className="rounded-xs bg-[#FEF2F2] px-2.5 py-1 text-xs font-bold text-[#DC2626]">
                {product.discountPercentage}% OFF
              </span>
            )}
          </div>

          <p className="text-sm leading-relaxed text-[#6B7280]">
            {product.description ||
              'Premium menswear item crafted with meticulous attention to detail and long-lasting quality.'}
          </p>

          {/* Color Selection */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#111111]">
              Color: <span className="font-medium normal-case text-[#6B7280]">{selectedColor}</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {(product.colors || ['Blue']).map((col, idx) => {
                const hex = product.colorHexes?.[idx] || '#111111';
                const selected = selectedColor === col;
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setSelectedColor(col)}
                    title={col}
                    aria-label={`Color ${col}`}
                    style={{ backgroundColor: hex }}
                    className={`h-8 w-8 cursor-pointer rounded-full border-2 transition ${
                      selected ? 'scale-110 border-[#111111] ring-2 ring-[#111111]/25' : 'border-white shadow-sm'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Size Selection */}
          <div ref={sizeSectionRef} className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                Select Size (Waist):{' '}
                <span className="font-medium normal-case text-[#111111]">
                  {selectedSize ? `Size ${selectedSize}` : 'Select'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="cursor-pointer text-xs font-semibold text-[#111111] underline"
              >
                Size Guide
              </button>
            </div>
            <div className="grid grid-cols-6 gap-2 max-sm:grid-cols-4">
              {availableSizes.map((sz) => {
                const active = selectedSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      setSelectedSize(sz);
                      setSizeError(false);
                    }}
                    className={`cursor-pointer rounded-xs border py-2.5 text-xs font-semibold transition ${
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
            {sizeError && (
              <div className="flex items-center gap-1 text-xs font-medium text-[#DC2626]">
                <X className="h-3.5 w-3.5" />
                <span>Please select a size before adding to cart.</span>
              </div>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-4 pt-1">
            <div className="flex items-center gap-4">
              <span className="text-xs font-bold uppercase tracking-wider text-[#111111]">Quantity:</span>
              <div className="inline-flex items-center rounded-xs border border-[#E5E7EB] bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="h-9 w-9 cursor-pointer font-bold hover:bg-[#F7F7F7]"
                >
                  -
                </button>
                <input
                  type="text"
                  readOnly
                  value={quantity}
                  className="h-9 w-11 border-x border-[#E5E7EB] text-center text-sm font-semibold outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  aria-label="Increase quantity"
                  className="h-9 w-9 cursor-pointer font-bold hover:bg-[#F7F7F7]"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 max-sm:gap-2">
              {product.inStock ? (
                <>
                  <button
                    type="button"
                    onClick={() => validateAndAdd(false)}
                    className={`inline-flex flex-1 min-w-[140px] cursor-pointer items-center justify-center gap-2 rounded-xs border px-6 py-3.5 text-sm font-semibold transition max-sm:px-4 max-sm:py-3 max-sm:text-xs ${
                      addedFeedback
                        ? 'border-[#111111] bg-white text-[#111111]'
                        : 'border-[#111111] bg-[#111111] text-white hover:bg-[#2B2B2B]'
                    }`}
                  >
                    {addedFeedback ? <Check className="h-[18px] w-[18px]" /> : <ShoppingBag className="h-[18px] w-[18px]" />}
                    <span>{addedFeedback ? 'Added to Cart' : 'Add to Cart'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => validateAndAdd(true)}
                    className="inline-flex flex-1 min-w-[120px] cursor-pointer items-center justify-center rounded-xs border border-[#111111] bg-white px-6 py-3.5 text-sm font-semibold text-[#111111] transition hover:bg-[#F7F7F7] max-sm:px-4 max-sm:py-3 max-sm:text-xs"
                  >
                    Buy Now
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled
                  className="flex-1 cursor-not-allowed rounded-xs border border-[#E5E7EB] bg-[#F7F7F7] py-3.5 text-sm font-semibold text-[#9CA3AF]"
                >
                  Out of Stock
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const nowW = toggleWishlist(product);
                  showToast(nowW ? `${product.name} saved to Wishlist!` : 'Removed from Wishlist', 'info');
                }}
                aria-label="Wishlist"
                className={`inline-flex h-[50px] w-[50px] cursor-pointer items-center justify-center rounded-xs border transition ${
                  wishlisted
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                    : 'border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white'
                }`}
              >
                <Heart className="h-5 w-5" fill={wishlisted ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          {/* Delivery Details Card */}
          <div className="mt-2 border-t border-[#E5E7EB] pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#111111]">Delivery details</h3>
              <button
                type="button"
                onClick={() => setDeliveryExpanded((prev) => !prev)}
                aria-expanded={deliveryExpanded}
                aria-label="Toggle delivery details"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md bg-neutral-100 text-neutral-700 transition hover:bg-neutral-200"
              >
                <ChevronDown className={`h-4 w-4 transition-transform ${deliveryExpanded ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {deliveryExpanded && (
              <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
                <button
                  type="button"
                  onClick={() => setPincodeOpen((prev) => !prev)}
                  className="flex w-full cursor-pointer items-center gap-3 border-b border-neutral-100 bg-white px-4 py-3 text-left transition hover:bg-neutral-50"
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                  </span>
                  <span className="min-w-0 flex-1 text-sm text-neutral-800">
                    <span className="font-semibold">{pincodeLocationLabel}</span>
                    <span className="ml-1.5 font-medium text-neutral-600 underline underline-offset-2">
                      {pincodeActionLabel}
                    </span>
                  </span>
                </button>

                {pincodeOpen && (
                  <div className="border-b border-neutral-100 bg-neutral-50 px-4 py-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            checkPincode(pincode.trim());
                          }
                        }}
                        placeholder="Enter 6-digit Pincode (e.g. 560001)"
                        className="min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-[#111111]"
                      />
                      <button
                        type="button"
                        onClick={() => checkPincode(pincode.trim())}
                        className="cursor-pointer rounded-md bg-[#111111] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2B2B2B]"
                      >
                        Check
                      </button>
                    </div>
                    <div
                      className={`mt-2 text-xs font-medium ${
                        pincodeMsg.type === 'success'
                          ? 'text-emerald-700'
                          : pincodeMsg.type === 'error'
                          ? 'text-red-600'
                          : 'text-neutral-600'
                      }`}
                    >
                      {pincodeMsg.text}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3 border-b border-neutral-100 px-4 py-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
                    <Truck className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-neutral-800">
                      Delivery by <strong className="font-bold text-neutral-900">{deliveryDateText}</strong>
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-orange-600">{countdownText}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 px-4 py-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 9l1-5h16l1 5" />
                      <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" />
                      <path d="M9 20v-6h6v6" />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-neutral-900">
                      Sold By <strong className="font-semibold">MEN&apos;S CHOICE</strong>
                    </div>
                    <div className="mt-0.5 text-xs text-neutral-500">
                      4.8★ &bull; Authentic Brand Store &bull; Quality Checked
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
              <div className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-800">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <RotateCcw className="h-3.5 w-3.5" />
                </span>
                15-Day Return
              </div>
              <div className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-800">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  ₹
                </span>
                Cash on Delivery
              </div>
              <div className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-800">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </span>
                Free Delivery ₹999+
              </div>
              <div className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-800">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-neutral-100 text-neutral-700">
                  <Check className="h-3.5 w-3.5" />
                </span>
                100% Original
              </div>
            </div>
          </div>

          {/* Product Highlights */}
          <div className="mt-2 border-t border-[#E5E7EB] pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#111111]">Product highlights</h3>
              <button
                type="button"
                onClick={() => setHighlightsExpanded((prev) => !prev)}
                aria-expanded={highlightsExpanded}
                aria-label="Toggle product highlights"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md bg-neutral-100 text-neutral-700 transition hover:bg-neutral-200"
              >
                <ChevronDown className={`h-4 w-4 transition-transform ${highlightsExpanded ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {highlightsExpanded && (
              <div className="grid grid-cols-2 gap-x-6 gap-y-3.5 text-sm max-[380px]:grid-cols-1">
                <div className="border-b border-neutral-100 pb-2.5">
                  <div className="text-xs text-neutral-500">Color</div>
                  <div className="mt-0.5 font-medium text-neutral-900">
                    {product.colors ? product.colors.join(', ') : 'Standard'}
                  </div>
                </div>
                <div className="border-b border-neutral-100 pb-2.5">
                  <div className="text-xs text-neutral-500">Fabric</div>
                  <div className="mt-0.5 font-medium text-neutral-900">
                    {product.fabricDetails || 'Premium Cotton Blend'}
                  </div>
                </div>
                <div className="border-b border-neutral-100 pb-2.5">
                  <div className="text-xs text-neutral-500">Fit</div>
                  <div className="mt-0.5 font-medium text-neutral-900">{product.fit || 'Regular Fit'}</div>
                </div>
                <div className="border-b border-neutral-100 pb-2.5">
                  <div className="text-xs text-neutral-500">Category</div>
                  <div className="mt-0.5 font-medium text-neutral-900">{product.category || 'Menswear'}</div>
                </div>
                <div className="pb-1">
                  <div className="text-xs text-neutral-500">SKU</div>
                  <div className="mt-0.5 font-mono text-xs font-medium text-neutral-900">
                    {product.sku || `MC-${product.id}`}
                  </div>
                </div>
                <div className="pb-1">
                  <div className="text-xs text-neutral-500">Care</div>
                  <div className="mt-0.5 font-medium text-neutral-900">Machine Wash Cold</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lower Product Tabs */}
      <section ref={detailsSectionRef} className="mt-14 border-t border-[#E5E7EB] pt-8">
        <div role="tablist" className="mb-6 flex flex-wrap gap-2 border-b border-[#E5E7EB] pb-3">
          {[
            { id: 'description', label: 'Description & Details' },
            { id: 'specifications', label: 'Specifications' },
            { id: 'shipping', label: 'Shipping & Returns' },
            { id: 'reviews', label: 'Customer Reviews' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              onClick={() => setActiveTab(tab.id)}
              className={`cursor-pointer rounded-xs px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition ${
                activeTab === tab.id
                  ? 'bg-[#111111] text-white'
                  : 'bg-[#F7F7F7] text-[#111111] hover:bg-[#E5E7EB]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'description' && (
          <div className="max-w-[800px] space-y-4">
            <h3 className="font-display text-xl font-semibold text-[#111111]">Crafted For Modern Elegance</h3>
            <p className="text-sm leading-[1.7] text-[#6B7280]">
              {product.description ||
                'Premium menswear item crafted with long-staple cotton twill and tailored silhouette.'}
            </p>
            <div className="rounded-xs border-l-[3px] border-[#111111] bg-[#F7F7F7] p-5">
              <div className="mb-1 text-sm font-bold text-[#111111]">Fabric &amp; Care Highlights</div>
              <p className="text-sm text-[#6B7280]">
                {product.fabricDetails || '98% Cotton, 2% Spandex. Pre-shrunk with reinforced stress points and custom hardware.'}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'specifications' && (
          <div className="max-w-[700px] overflow-x-auto rounded border border-[#E5E7EB]">
            <table className="w-full border-collapse text-sm">
              <tbody className="divide-y divide-[#E5E7EB]">
                {(
                  product.specifications || [
                    { label: 'Fit Type', value: product.fit || 'Regular Fit' },
                    { label: 'Category', value: product.category },
                    { label: 'Fabric', value: product.fabricDetails || '100% Premium Cotton' },
                    { label: 'Closure', value: 'Button & Zip Fly' },
                    { label: 'Care Instructions', value: 'Machine wash cold inside out' },
                    { label: 'Country of Origin', value: 'India' },
                  ]
                ).map((spec) => (
                  <tr key={spec.label} className="odd:bg-[#FAFAFA]">
                    <td className="w-32 px-3 py-3 font-semibold text-[#111111] sm:w-48 sm:px-4">{spec.label}</td>
                    <td className="px-3 py-3 text-[#6B7280] sm:px-4">{spec.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'shipping' && (
          <div className="max-w-[750px] space-y-5">
            <div>
              <h4 className="mb-1.5 text-base font-semibold text-[#111111]">Domestic Express Delivery</h4>
              <p className="text-sm leading-relaxed text-[#6B7280]">
                Free express shipping on all orders above ₹999 across India. Orders placed before 2:00 PM IST are dispatched on the same business day via air express partners.
              </p>
            </div>
            <div>
              <h4 className="mb-1.5 text-base font-semibold text-[#111111]">Hassle-Free 15-Day Returns &amp; Exchanges</h4>
              <p className="text-sm leading-relaxed text-[#6B7280]">
                We offer doorstep pickup for returns and size exchanges within 15 days of delivery. Items must be unworn, unwashed, and retain original tags and packaging.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="grid grid-cols-[280px_1fr] items-start gap-8 max-md:grid-cols-1">
            <div className="flex flex-col items-center rounded border border-[#E5E7EB] bg-[#F7F7F7] p-6 text-center">
              <div className="font-display text-4xl font-black text-[#111111]">
                {Number(reviewsData.summary.average_rating || 4.5).toFixed(1)}
              </div>
              <div className="my-2 flex gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-4 w-4 ${
                      i < Math.floor(reviewsData.summary.average_rating || 4.5)
                        ? 'fill-[#F59E0B] text-[#F59E0B]'
                        : 'text-[#D1D5DB]'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs text-[#6B7280]">
                Based on {reviewsData.summary.total_reviews} customer reviews
              </span>
              <button
                type="button"
                onClick={() => handleOpenReviewModal(reviewsData.user_review)}
                className="mt-4 w-full cursor-pointer rounded-xs border border-[#111111] px-4 py-2 text-xs font-semibold text-[#111111] transition hover:bg-[#111111] hover:text-white"
              >
                {reviewsData.user_review ? 'Edit Your Review' : 'Write a Review'}
              </button>
            </div>

            <div>
              {/* Rating Breakdown */}
              <div className="mb-6 border-b border-[#E5E7EB] pb-4">
                {[5, 4, 3, 2, 1].map((starCount) => {
                  const cnt = reviewsData.summary.breakdown?.[starCount] || 0;
                  const total = reviewsData.summary.total_reviews || 1;
                  const pct = Math.round((cnt / total) * 100);
                  return (
                    <div key={starCount} className="mb-1.5 flex items-center gap-2 text-xs text-[#6B7280]">
                      <span className="w-7 text-right font-semibold">{starCount}★</span>
                      <div className="h-2 flex-1 overflow-hidden rounded bg-[#F7F7F7]">
                        <div className="h-full bg-[#111111]" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 font-medium">{cnt}</span>
                    </div>
                  );
                })}
              </div>

              {reviewsData.loading ? (
                <div className="py-8 text-center text-sm text-[#6B7280]">Loading customer reviews...</div>
              ) : reviewsData.reviews.length === 0 ? (
                <div className="rounded border border-[#E5E7EB] bg-[#F7F7F7] p-8 text-center">
                  <div className="mb-2 text-3xl">🌟</div>
                  <h4 className="text-base font-semibold text-[#111111]">No customer reviews yet</h4>
                  <p className="mt-1 text-sm text-[#6B7280]">
                    Be the first customer to share your experience with this item!
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {reviewsData.reviews.map((r) => (
                    <div key={r.id} className="rounded border border-[#E5E7EB] bg-[#F7F7F7] p-5">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold text-[#111111]">
                          <span>{r.user_name}</span>
                          {r.is_verified_purchase && (
                            <span className="rounded bg-green-600/10 px-2 py-0.5 text-[11px] font-bold text-[#16A34A]">
                              ✓ Verified Buyer
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[#6B7280]">
                          {new Date(r.created_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <div className="mb-2 flex gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3.5 w-3.5 ${
                              i < r.rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#D1D5DB]'
                            }`}
                          />
                        ))}
                      </div>
                      {r.title && <div className="mb-1 text-sm font-bold text-[#111111]">{r.title}</div>}
                      <p className="text-sm leading-relaxed text-[#6B7280]">{r.comment}</p>
                      {r.is_mine && (
                        <div className="mt-3 flex gap-2 border-t border-dashed border-[#E5E7EB] pt-2.5">
                          <button
                            type="button"
                            onClick={() => handleOpenReviewModal(reviewsData.user_review)}
                            className="cursor-pointer rounded-xs border border-[#111111] bg-white px-3 py-1 text-xs font-semibold text-[#111111]"
                          >
                            Edit Review
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReview(r.id)}
                            className="cursor-pointer rounded-xs border border-[#DC2626] px-3 py-1 text-xs font-semibold text-[#DC2626]"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-14 border-t border-[#E5E7EB] pt-12">
          <div className="mb-8 flex flex-col gap-2">
            <span className="inline-flex self-start rounded-xs bg-[#111111] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white">
              Curated Recommendations
            </span>
            <h2 className="font-display text-2xl font-semibold text-[#111111]">You May Also Like</h2>
            <p className="text-sm text-[#6B7280]">
              Explore related styles and matching denim essentials from our collection.
            </p>
          </div>
          <div className="grid grid-cols-4 gap-6 max-[1100px]:grid-cols-3 max-md:grid-cols-2 max-sm:gap-2.5">
            {related.map((relProd) => (
              <ProductCard key={relProd.slug || relProd.id} product={relProd} />
            ))}
          </div>
        </section>
      )}

      {/* Cross-Category Internal Linking */}
      <nav
        aria-label="Explore Related Collections"
        className="mt-10 flex flex-wrap items-center gap-2 rounded border border-[#E5E7EB] bg-[#FAFAFA] px-5 py-4"
      >
        <span className="mr-1 text-xs font-bold uppercase tracking-wider text-[#6B7280]">
          Explore More:
        </span>
        <Link
          to={`/shop?category=${encodeURIComponent(product.category || 'All')}`}
          className="rounded-xs border border-[#111111] bg-[#111111] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2B2B2B]"
        >
          All {product.category}
        </Link>
        {['Jeans', 'Shirts', 'T-Shirts', 'Trousers', 'Jackets']
          .filter((cat) => cat.toLowerCase() !== String(product.category || '').toLowerCase())
          .map((cat) => (
            <Link
              key={cat}
              to={`/shop?category=${encodeURIComponent(cat)}`}
              className="rounded-xs border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] transition hover:border-[#111111]"
            >
              Men&apos;s {cat}
            </Link>
          ))}
      </nav>

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Size Guide"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSizeGuideOpen(false);
          }}
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div className="relative max-h-[90vh] w-full max-w-[650px] overflow-y-auto rounded bg-white p-5 shadow-2xl sm:p-8">
            <button
              type="button"
              onClick={() => setSizeGuideOpen(false)}
              aria-label="Close size guide"
              className="absolute right-4 top-4 cursor-pointer rounded p-1.5 hover:bg-[#F7F7F7]"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="mb-1 pr-8 font-display text-xl font-semibold text-[#111111]">
              Men&apos;s Denim &amp; Pants Size Guide
            </h3>
            <p className="mb-4 text-xs text-[#6B7280]">
              All measurements are in inches. Measure around your natural waistline where your pants comfortably sit.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F7F7F7] text-xs uppercase text-[#6B7280]">
                  <th className="p-2.5">Tag Size</th>
                  <th className="p-2.5">Waist (in)</th>
                  <th className="p-2.5">Inseam (in)</th>
                  <th className="p-2.5">Hip (in)</th>
                  <th className="p-2.5">Thigh (in)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {[
                  ['28', '28 - 29"', '30"', '35 - 36"', '21"'],
                  ['30', '30 - 31"', '32"', '37 - 38"', '22"'],
                  ['32', '32 - 33"', '32"', '39 - 40"', '23"'],
                  ['34', '34 - 35"', '32"', '41 - 42"', '24"'],
                  ['36', '36 - 37"', '34"', '43 - 44"', '25"'],
                  ['38', '38 - 39"', '34"', '45 - 46"', '26"'],
                ].map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, idx) => (
                      <td key={idx} className="p-2.5 font-medium text-[#111111]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen Image Preview"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/90 p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close fullscreen preview"
            className="absolute right-5 top-5 cursor-pointer rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={gallery[activeImgIdx]?.url || product.images.front}
            alt={`${product.name} — ${product.category} fullscreen view`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[90vw] rounded object-contain"
          />
        </div>
      )}

      {/* Write / Edit Review Modal */}
      {reviewModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setReviewModalOpen(false);
          }}
          className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-[500px] rounded border border-[#E5E7EB] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="font-display text-lg font-bold text-[#111111]">
                {reviewsData.user_review ? 'Edit Your Review' : 'Write a Product Review'}
              </h3>
              <button
                type="button"
                onClick={() => setReviewModalOpen(false)}
                className="cursor-pointer text-xl text-[#6B7280] hover:text-[#111111]"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#111111]">Overall Rating *</label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setReviewRating(s)}
                      className={`cursor-pointer text-2xl ${
                        s <= reviewRating ? 'text-[#EAB308]' : 'text-[#D1D5DB]'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#111111]">Review Title</label>
                <input
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="e.g. Excellent fit and premium fabric!"
                  className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#111111]">Review Details *</label>
                <textarea
                  rows={4}
                  required
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share your experience with fit, comfort, size, and material quality..."
                  className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                />
              </div>

              {reviewFormError && <div className="text-xs font-medium text-[#DC2626]">{reviewFormError}</div>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="cursor-pointer rounded-xs border border-[#111111] px-4 py-2 text-xs font-semibold text-[#111111]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-xs bg-[#111111] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2B2B2B]"
                >
                  {reviewsData.user_review ? 'Update Review' : 'Submit Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
