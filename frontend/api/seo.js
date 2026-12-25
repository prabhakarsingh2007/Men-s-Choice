import fs from 'node:fs';

const SITE_URL = 'https://menschoice.kharchagraph.in';
const DEFAULT_OG_IMAGE = `${SITE_URL}/images/hero-poster.jpg`;
const DEFAULT_API_BASE = 'https://mens-choice-api.onrender.com/api';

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

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeJsonLd(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function resolveApiBase(rawBase) {
  const cleaned = String(rawBase || DEFAULT_API_BASE).trim().replace(/\/+$/, '');
  if (!cleaned) return DEFAULT_API_BASE;
  try {
    const parsed = new URL(cleaned);
    if (parsed.pathname === '' || parsed.pathname === '/') {
      return `${parsed.origin}/api`;
    }
    return cleaned;
  } catch (_) {
    return DEFAULT_API_BASE;
  }
}

export function toAbsoluteSiteUrl(url) {
  if (!url) return DEFAULT_OG_IMAGE;
  const trimmed = String(url).trim();
  if (trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('http://')) {
    return trimmed.startsWith('http://menschoice.kharchagraph.in')
      ? trimmed.replace('http://', 'https://')
      : trimmed;
  }
  if (trimmed.startsWith('/src/assets/products/')) {
    return `${SITE_URL}${trimmed.replace('/src/assets/products/', '/products/')}`;
  }
  if (trimmed.startsWith('/')) return `${SITE_URL}${trimmed}`;
  return `${SITE_URL}/${trimmed}`;
}

export function loadHtmlTemplate() {
  const candidates = [
    new URL('./_template.html', import.meta.url),
    new URL('../dist/index.html', import.meta.url),
    new URL('../index.html', import.meta.url),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate, 'utf8');
      }
    } catch (_) {
      // Try next fallback template
    }
  }
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>MEN'S CHOICE</title></head><body><div id="root"></div></body></html>`;
}

async function fetchJsonWithTimeout(url, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch (_) {
      json = null;
    }
    return { ok: response.ok, status: response.status, data: json };
  } catch (err) {
    return { ok: false, status: 503, error: err?.name || 'FetchError', data: null };
  } finally {
    clearTimeout(timer);
  }
}

function matchCategoryKey(rawCategory) {
  if (!rawCategory) return 'All';
  const trimmed = String(rawCategory).trim();
  const foundKey = Object.keys(CATEGORY_SEO_META).find(
    (k) => k.toLowerCase() === trimmed.toLowerCase()
  );
  return foundKey || trimmed;
}

export function injectSeoIntoTemplate(templateHtml, seo) {
  let html = String(templateHtml);

  // Remove existing managed SEO tags so there are zero duplicates
  html = html
    .replace(/<title>[\s\S]*?<\/title>\s*/gi, '')
    .replace(/<meta[^>]+name=["']description["'][^>]*>\s*/gi, '')
    .replace(/<meta[^>]+name=["']robots["'][^>]*>\s*/gi, '')
    .replace(/<link[^>]+rel=["']canonical["'][^>]*>\s*/gi, '')
    .replace(/<meta[^>]+property=["']og:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<meta[^>]+property=["']product:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<meta[^>]+name=["']twitter:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<script[^>]+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi, '');

  const gscToken = String(
    process.env.GOOGLE_SITE_VERIFICATION || process.env.VITE_GOOGLE_SITE_VERIFICATION || ''
  ).trim();

  const headTags = [
    `<title>${escapeHtml(seo.title)}</title>`,
    seo.description
      ? `<meta name="description" content="${escapeHtml(seo.description)}" />`
      : '',
    `<meta name="robots" content="${escapeHtml(seo.robots || 'index, follow')}" />`,
    gscToken
      ? `<meta name="google-site-verification" content="${escapeHtml(gscToken)}" />`
      : '',
    seo.canonicalUrl
      ? `<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`
      : '',
    `<meta property="og:site_name" content="MEN'S CHOICE" />`,
    `<meta property="og:type" content="${escapeHtml(seo.ogType || 'website')}" />`,
    `<meta property="og:title" content="${escapeHtml(seo.ogTitle || seo.title)}" />`,
    seo.ogDescription || seo.description
      ? `<meta property="og:description" content="${escapeHtml(seo.ogDescription || seo.description)}" />`
      : '',
    seo.ogUrl || seo.canonicalUrl
      ? `<meta property="og:url" content="${escapeHtml(seo.ogUrl || seo.canonicalUrl)}" />`
      : '',
    `<meta property="og:image" content="${escapeHtml(toAbsoluteSiteUrl(seo.ogImage || DEFAULT_OG_IMAGE))}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(seo.ogTitle || seo.title)}" />`,
    seo.ogDescription || seo.description
      ? `<meta name="twitter:description" content="${escapeHtml(seo.ogDescription || seo.description)}" />`
      : '',
    `<meta name="twitter:image" content="${escapeHtml(toAbsoluteSiteUrl(seo.ogImage || DEFAULT_OG_IMAGE))}" />`,
  ];

  if (Array.isArray(seo.extraMeta)) {
    for (const item of seo.extraMeta) {
      if (item?.property && item?.content !== undefined && item?.content !== null) {
        headTags.push(
          `<meta property="${escapeHtml(item.property)}" content="${escapeHtml(item.content)}" />`
        );
      }
    }
  }

  const schemas = Array.isArray(seo.schemas) ? seo.schemas.filter(Boolean) : [];
  for (const schemaObj of schemas) {
    headTags.push(
      `<script type="application/ld+json" data-seo-jsonld="true">${safeJsonLd(schemaObj)}</script>`
    );
  }

  const headBlock = `  ${headTags.filter(Boolean).join('\n  ')}\n`;
  if (html.includes('</head>')) {
    html = html.replace('</head>', `${headBlock}</head>`);
  }

  if (seo.rootHtml) {
    html = html.replace('<div id="root"></div>', `<div id="root">${seo.rootHtml}</div>`);
  }

  return html;
}

function buildHomeSeo(apiData) {
  const title = "MEN'S CHOICE — Premium Men's Fashion, Selvedge Denim & Essentials";
  const description =
    "Shop MEN'S CHOICE for handcrafted Japanese selvedge jeans, Oxford shirts, heavyweight crewneck tees, tailored chinos, and denim jackets across India.";

  const categories = apiData?.home?.categories || [];
  const featured = apiData?.home?.featured_products || [];

  const categoryLinksHtml = categories
    .filter((c) => c?.name && c?.url)
    .map(
      (c) =>
        `<li><a href="/shop?category=${encodeURIComponent(c.name)}">${escapeHtml(c.name)}</a></li>`
    )
    .join('');

  const featuredHtml = featured
    .filter((p) => p?.name && p?.slug)
    .map(
      (p) =>
        `<li><a href="/product?slug=${encodeURIComponent(p.slug)}">${escapeHtml(p.name)} — ₹${escapeHtml(p.price)}</a></li>`
    )
    .join('');

  const rootHtml = `
<main class="ssr-seo-shell" style="max-width:1280px;margin:0 auto;padding:24px;font-family:sans-serif">
  <h1>MEN'S CHOICE — Curated Men's Fashion &amp; Handcrafted Denim</h1>
  <p>${escapeHtml(description)}</p>
  <nav aria-label="Primary Categories">
    <ul>${categoryLinksHtml || '<li><a href="/shop">Shop All Collections</a></li><li><a href="/shop?category=Jeans">Jeans</a></li><li><a href="/shop?category=Shirts">Shirts</a></li><li><a href="/shop?category=T-Shirts">T-Shirts</a></li>'}</ul>
  </nav>
  ${featuredHtml ? `<section aria-label="Featured Essentials"><h2>Featured Essentials</h2><ul>${featuredHtml}</ul></section>` : ''}
</main>`.trim();

  return {
    statusCode: 200,
    cacheControl: 'public, s-maxage=300, stale-while-revalidate=600',
    title,
    description,
    canonicalUrl: `${SITE_URL}/`,
    robots: 'index, follow',
    ogType: 'website',
    ogTitle: title,
    ogDescription: description,
    ogUrl: `${SITE_URL}/`,
    ogImage: DEFAULT_OG_IMAGE,
    schemas: [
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
    ],
    rootHtml,
  };
}

function buildShopSeo(rawCategory, apiData) {
  const apiCat = apiData?.category;
  const resolvedName = (apiCat?.name || matchCategoryKey(rawCategory) || 'All').trim();
  const isAll = !resolvedName || resolvedName.toLowerCase() === 'all';
  const preset = CATEGORY_SEO_META[matchCategoryKey(resolvedName)];

  const title =
    preset?.title ||
    `Men's ${resolvedName} Collection — MEN'S CHOICE`;
  const description =
    (apiCat?.description && apiCat.description.trim()) ||
    preset?.description ||
    `Browse premium men's ${resolvedName.toLowerCase()} crafted for tailored fit and everyday comfort at MEN'S CHOICE.`;

  const canonicalPath = isAll ? '/shop' : `/shop?category=${encodeURIComponent(resolvedName)}`;
  const canonicalUrl = `${SITE_URL}${canonicalPath}`;
  const ogImage = apiCat?.image || DEFAULT_OG_IMAGE;

  const products = Array.isArray(apiCat?.products) ? apiCat.products : [];
  const productLinksHtml = products
    .filter((p) => p?.name && p?.slug)
    .map(
      (p) =>
        `<li><a href="/product?slug=${encodeURIComponent(p.slug)}">${escapeHtml(p.name)} — ₹${escapeHtml(p.price)}</a></li>`
    )
    .join('');

  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
    { '@type': 'ListItem', position: 2, name: 'Shop', item: `${SITE_URL}/shop` },
  ];
  if (!isAll) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: resolvedName,
      item: canonicalUrl,
    });
  }

  const rootHtml = `
<main class="ssr-seo-shell" style="max-width:1280px;margin:0 auto;padding:24px;font-family:sans-serif">
  <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/shop">Shop</a>${isAll ? '' : ` / <span>${escapeHtml(resolvedName)}</span>`}</nav>
  <h1>${escapeHtml(isAll ? 'All Collections' : resolvedName)}</h1>
  <p>${escapeHtml(description)}</p>
  ${productLinksHtml ? `<ul>${productLinksHtml}</ul>` : '<p><a href="/shop">Explore catalog</a></p>'}
  <nav aria-label="Explore Collections"><a href="/shop?category=Jeans">Jeans</a> | <a href="/shop?category=Shirts">Shirts</a> | <a href="/shop?category=T-Shirts">T-Shirts</a> | <a href="/shop?category=Trousers">Trousers</a> | <a href="/shop?category=Jackets">Jackets</a></nav>
</main>`.trim();

  return {
    statusCode: 200,
    cacheControl: 'public, s-maxage=300, stale-while-revalidate=600',
    title,
    description,
    canonicalUrl,
    robots: 'index, follow',
    ogType: 'website',
    ogTitle: title,
    ogDescription: description,
    ogUrl: canonicalUrl,
    ogImage,
    schemas: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: isAll ? "Shop All Collections — MEN'S CHOICE" : `Men's ${resolvedName}`,
        description,
        url: canonicalUrl,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems,
      },
    ],
    rootHtml,
  };
}

function buildProductNotFoundSeo(reasonText) {
  return {
    statusCode: 404,
    cacheControl: 'no-store',
    title: "Product Not Found — MEN'S CHOICE",
    description:
      "This product is unavailable or no longer listed on MEN'S CHOICE. Browse our active collections.",
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogTitle: "Product Not Found — MEN'S CHOICE",
    ogDescription: reasonText || "Explore active MEN'S CHOICE menswear collections.",
    ogUrl: `${SITE_URL}/shop`,
    ogImage: DEFAULT_OG_IMAGE,
    schemas: [],
    rootHtml: `
<main class="ssr-seo-shell" style="max-width:960px;margin:0 auto;padding:48px 24px;font-family:sans-serif;text-align:center">
  <h1>Product Not Found</h1>
  <p>${escapeHtml(reasonText || 'The requested item is unavailable or has been archived.')}</p>
  <p><a href="/shop">Continue Shopping</a></p>
</main>`.trim(),
  };
}

function buildProductSeo(prod) {
  const category = prod.category || 'Menswear';
  const rawDescSource = (prod.description || prod.subtitle || prod.fabric || '').trim();
  const detailSuffix = [prod.fit, prod.fabric]
    .filter((v) => v && !rawDescSource.toLowerCase().includes(String(v).toLowerCase()))
    .join(' • ');
  const enrichedSource = detailSuffix && rawDescSource.length < 95
    ? `${rawDescSource}${rawDescSource && !rawDescSource.endsWith('.') ? '.' : ''} ${detailSuffix}`.trim()
    : rawDescSource;
  const baseDesc = enrichedSource
    ? enrichedSource.slice(0, 140).trim()
    : `${prod.name} in ${prod.fit || 'tailored fit'} from ${category}.`;
  const priceNumber = Number(prod.price || 0);
  const priceFormatted = Math.round(priceNumber).toLocaleString('en-IN');
  const priceText = priceNumber > 0 ? ` ₹${priceFormatted}.` : '';
  const seoDescription = `${baseDesc}${baseDesc.endsWith('.') ? '' : '.'}${priceText}`.slice(0, 160);

  const images = Array.isArray(prod.images) && prod.images.length > 0
    ? prod.images.map(toAbsoluteSiteUrl)
    : [toAbsoluteSiteUrl(prod.primary_image || '/products/jeans-1.jpg')];

  const canonicalUrl = prod.canonical_url || `${SITE_URL}/product?slug=${encodeURIComponent(prod.slug)}`;
  const availabilityUrl = prod.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock';

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: prod.name,
    description: rawDescSource || `${prod.name} — ${category}`,
    image: images,
    brand: {
      '@type': 'Brand',
      name: "MEN'S CHOICE",
    },
    category,
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: prod.currency || 'INR',
      price: priceNumber.toFixed(2),
      availability: availabilityUrl,
      itemCondition: 'https://schema.org/NewCondition',
    },
  };

  if (prod.sku) {
    productSchema.sku = prod.sku;
  }

  if (Number(prod.review_count) > 0 && prod.average_rating !== null && prod.average_rating !== undefined) {
    productSchema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(prod.average_rating).toFixed(1),
      reviewCount: Number(prod.review_count),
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
        name: category,
        item: `${SITE_URL}/shop?category=${encodeURIComponent(category)}`,
      },
      { '@type': 'ListItem', position: 4, name: prod.name, item: canonicalUrl },
    ],
  };

  const stockLabel = prod.in_stock ? 'In Stock' : 'Out of Stock';
  const rootHtml = `
<main class="ssr-seo-shell" style="max-width:1280px;margin:0 auto;padding:24px;font-family:sans-serif">
  <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/shop">Shop</a> / <a href="/shop?category=${encodeURIComponent(category)}">${escapeHtml(category)}</a> / <span>${escapeHtml(prod.name)}</span></nav>
  <h1>${escapeHtml(prod.name)}</h1>
  <p>Category: ${escapeHtml(category)} | Price: ₹${escapeHtml(priceFormatted)} | ${escapeHtml(stockLabel)}</p>
  <img src="${escapeHtml(images[0])}" alt="${escapeHtml(prod.name)} — ${escapeHtml(category)}" style="max-width:480px;height:auto" />
  <p>${escapeHtml(rawDescSource || `${prod.name} from MEN'S CHOICE.`)}</p>
  <nav aria-label="Related Collections"><a href="/shop?category=${encodeURIComponent(category)}">All ${escapeHtml(category)}</a> | <a href="/shop?category=Jeans">Jeans</a> | <a href="/shop?category=Shirts">Shirts</a></nav>
</main>`.trim();

  return {
    statusCode: 200,
    cacheControl: 'public, s-maxage=300, stale-while-revalidate=600',
    title: `${prod.name} (${category}) — MEN'S CHOICE`,
    description: seoDescription,
    canonicalUrl,
    robots: 'index, follow',
    ogType: 'product',
    ogTitle: `${prod.name} — MEN'S CHOICE`,
    ogDescription: seoDescription,
    ogUrl: canonicalUrl,
    ogImage: images[0],
    extraMeta: [
      { property: 'product:price:amount', content: priceNumber.toFixed(2) },
      { property: 'product:price:currency', content: prod.currency || 'INR' },
    ],
    schemas: [breadcrumbSchema, productSchema],
    rootHtml,
  };
}

function buildNotFoundPageSeo() {
  return {
    statusCode: 404,
    cacheControl: 'no-store',
    title: "Page Not Found — MEN'S CHOICE",
    description: "The requested page could not be found on MEN'S CHOICE.",
    canonicalUrl: null,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogTitle: "Page Not Found — MEN'S CHOICE",
    ogDescription: "The page you are looking for could not be found on MEN'S CHOICE.",
    ogUrl: `${SITE_URL}/`,
    ogImage: DEFAULT_OG_IMAGE,
    schemas: [],
    rootHtml: `
<main class="ssr-seo-shell" style="max-width:960px;margin:0 auto;padding:48px 24px;font-family:sans-serif;text-align:center">
  <h1>Page Not Found</h1>
  <p>We could not find the page you requested. Explore our latest collections below.</p>
  <p><a href="/">Back to Home</a> | <a href="/shop">Shop All Products</a></p>
</main>`.trim(),
  };
}

export async function renderSeoHtml(reqQuery = {}) {
  const apiBase = resolveApiBase(process.env.SEO_API_BASE_URL || process.env.VITE_API_BASE_URL);
  const route = String(reqQuery.route || 'home').trim().toLowerCase();
  const templateHtml = loadHtmlTemplate();

  let seo;
  if (route === 'notfound') {
    seo = buildNotFoundPageSeo();
  } else if (route === 'shop') {
    const category = String(reqQuery.category || 'All').trim();
    const apiRes = await fetchJsonWithTimeout(
      `${apiBase}/seo/meta/?type=category&category=${encodeURIComponent(category)}`,
      4000
    );
    seo = buildShopSeo(category, apiRes.ok ? apiRes.data : null);
  } else if (route === 'product') {
    const slug = String(reqQuery.slug || '').trim();
    const id = String(reqQuery.id || '').trim();
    if (!slug && !id) {
      seo = buildProductNotFoundSeo('No product identifier was specified.');
    } else {
      const param = slug ? `slug=${encodeURIComponent(slug)}` : `id=${encodeURIComponent(id)}`;
      const apiRes = await fetchJsonWithTimeout(`${apiBase}/seo/meta/?type=product&${param}`, 5000);
      if (apiRes.ok && apiRes.data?.found && apiRes.data?.product) {
        seo = buildProductSeo(apiRes.data.product);
      } else if (apiRes.status === 404) {
        seo = buildProductNotFoundSeo(apiRes.data?.message);
      } else {
        // Upstream cold-start/transient error: return 200 uncached shell so client SPA can still recover cleanly
        seo = {
          statusCode: 200,
          cacheControl: 'no-store',
          title: "MEN'S CHOICE — Handcrafted Menswear & Denim",
          description: "Shop handcrafted men's fashion and denim at MEN'S CHOICE.",
          canonicalUrl: slug ? `${SITE_URL}/product?slug=${encodeURIComponent(slug)}` : `${SITE_URL}/shop`,
          robots: 'noindex, follow',
          ogType: 'website',
          ogTitle: "MEN'S CHOICE",
          ogDescription: "Shop handcrafted men's fashion and denim at MEN'S CHOICE.",
          ogUrl: slug ? `${SITE_URL}/product?slug=${encodeURIComponent(slug)}` : `${SITE_URL}/shop`,
          ogImage: DEFAULT_OG_IMAGE,
          schemas: [],
          rootHtml: '',
        };
      }
    }
  } else {
    const apiRes = await fetchJsonWithTimeout(`${apiBase}/seo/meta/?type=home`, 4000);
    seo = buildHomeSeo(apiRes.ok ? apiRes.data : null);
  }

  return {
    statusCode: seo.statusCode,
    cacheControl: seo.cacheControl,
    html: injectSeoIntoTemplate(templateHtml, seo),
  };
}

export default async function handler(req, res) {
  try {
    const result = await renderSeoHtml(req.query || {});
    res.statusCode = result.statusCode;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', result.cacheControl);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(result.html);
  } catch (_) {
    const fallback = loadHtmlTemplate();
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(fallback);
  }
}
