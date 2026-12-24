import { useEffect } from 'react';

/**
 * Sets <meta name="robots" content="noindex, nofollow"> while mounted,
 * clears stale SEO canonical/JSON-LD tags from prior public routes,
 * and restores/removes robots meta cleanly on unmount.
 */
export default function NoIndex({ content = 'noindex, nofollow' }) {
  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]');
    const createdByComponent = !meta;
    const previousContent = meta ? meta.getAttribute('content') : null;

    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', content);

    const canonical = document.head.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.remove();
    }
    document.head.querySelectorAll('script[data-seo-jsonld="true"]').forEach((node) => node.remove());

    return () => {
      if (createdByComponent) {
        meta.remove();
      } else if (previousContent !== null) {
        meta.setAttribute('content', previousContent);
      } else {
        meta.removeAttribute('content');
      }
    };
  }, [content]);

  return null;
}
