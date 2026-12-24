import { useEffect } from 'react';

export const SITE_URL = 'https://menschoice.kharchagraph.in';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/images/hero-poster.jpg`;

export function toAbsoluteSiteUrl(pathOrUrl) {
  if (!pathOrUrl) return `${SITE_URL}/`;
  const trimmed = String(pathOrUrl).trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${SITE_URL}${normalizedPath}`;
}

function upsertMetaTag(attrKey, attrVal, content) {
  const selector = `meta[${attrKey}="${attrVal}"]`;
  const existing = document.head.querySelector(selector);
  if (!content) {
    if (existing) {
      existing.remove();
    }
    return;
  }
  const el = existing || document.createElement('meta');
  el.setAttribute(attrKey, attrVal);
  el.setAttribute('content', content);
  el.setAttribute('data-seo-managed', 'true');
  if (!existing) {
    document.head.appendChild(el);
  }
}

function upsertCanonicalLink(href) {
  const existing = document.head.querySelector('link[rel="canonical"]');
  if (!href) {
    if (existing) {
      existing.remove();
    }
    return;
  }
  const el = existing || document.createElement('link');
  el.setAttribute('rel', 'canonical');
  el.setAttribute('href', href);
  el.setAttribute('data-seo-managed', 'true');
  if (!existing) {
    document.head.appendChild(el);
  }
}

/**
 * Manages per-route document title, meta description, canonical URL, robots directive,
 * Open Graph, Twitter Card tags, and JSON-LD structured data without duplicates.
 */
export default function SeoHead({
  title,
  description,
  canonicalUrl,
  robots = 'index, follow',
  ogType = 'website',
  ogTitle,
  ogDescription,
  ogImage = DEFAULT_OG_IMAGE,
  twitterCard = 'summary_large_image',
  schema = null,
}) {
  const schemaSerialized = schema ? JSON.stringify(schema) : '';

  useEffect(() => {
    if (title) {
      document.title = title;
    }

    const resolvedCanonical = canonicalUrl ? toAbsoluteSiteUrl(canonicalUrl) : '';
    const resolvedOgImage = ogImage ? toAbsoluteSiteUrl(ogImage) : DEFAULT_OG_IMAGE;
    const finalOgTitle = ogTitle || title || "MEN'S CHOICE";
    const finalOgDescription = ogDescription || description || '';

    upsertMetaTag('name', 'description', description);
    upsertMetaTag('name', 'robots', robots);
    upsertCanonicalLink(resolvedCanonical);

    // Open Graph
    upsertMetaTag('property', 'og:site_name', "MEN'S CHOICE");
    upsertMetaTag('property', 'og:type', ogType);
    upsertMetaTag('property', 'og:title', finalOgTitle);
    upsertMetaTag('property', 'og:description', finalOgDescription);
    upsertMetaTag('property', 'og:url', resolvedCanonical);
    upsertMetaTag('property', 'og:image', resolvedOgImage);

    // Twitter Card
    upsertMetaTag('name', 'twitter:card', twitterCard);
    upsertMetaTag('name', 'twitter:title', finalOgTitle);
    upsertMetaTag('name', 'twitter:description', finalOgDescription);
    upsertMetaTag('name', 'twitter:image', resolvedOgImage);

    // Clear previously injected JSON-LD scripts
    document.head.querySelectorAll('script[data-seo-jsonld="true"]').forEach((node) => node.remove());

    if (schemaSerialized) {
      try {
        const parsed = JSON.parse(schemaSerialized);
        const schemas = Array.isArray(parsed) ? parsed.filter(Boolean) : [parsed];
        schemas.forEach((item) => {
          const script = document.createElement('script');
          script.setAttribute('type', 'application/ld+json');
          script.setAttribute('data-seo-jsonld', 'true');
          script.textContent = JSON.stringify(item);
          document.head.appendChild(script);
        });
      } catch (err) {
        console.warn('Invalid JSON-LD schema skipped:', err);
      }
    }

    return () => {
      document.head.querySelectorAll('script[data-seo-jsonld="true"]').forEach((node) => node.remove());
    };
  }, [
    title,
    description,
    canonicalUrl,
    robots,
    ogType,
    ogTitle,
    ogDescription,
    ogImage,
    twitterCard,
    schemaSerialized,
  ]);

  return null;
}
