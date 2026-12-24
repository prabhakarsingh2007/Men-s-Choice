import { resolveApiBase } from './seo.js';

const SITE_URL = 'https://menschoice.kharchagraph.in';

const FALLBACK_SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${SITE_URL}/shop</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
</urlset>`;

export default async function handler(_req, res) {
  const apiBase = resolveApiBase(process.env.SEO_API_BASE_URL || process.env.VITE_API_BASE_URL);
  const apiOrigin = new URL(apiBase).origin;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const upstream = await fetch(`${apiOrigin}/sitemap.xml`, {
      method: 'GET',
      headers: { Accept: 'application/xml, text/xml;q=0.9, */*;q=0.8' },
      signal: controller.signal,
    });
    const xml = await upstream.text();
    if (upstream.ok && xml.includes('<urlset')) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
      res.end(xml);
      return;
    }
  } catch (_) {
    // Fallback below if backend is cold-starting
  } finally {
    clearTimeout(timer);
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(FALLBACK_SITEMAP);
}
