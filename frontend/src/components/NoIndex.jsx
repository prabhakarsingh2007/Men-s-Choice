import { useEffect } from 'react';

/**
 * Sets <meta name="robots" content="noindex, nofollow"> while mounted
 * and restores/removes it cleanly on unmount so public pages remain indexable.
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
