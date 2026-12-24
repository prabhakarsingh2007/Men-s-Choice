"""
MEN'S CHOICE — Automated Test Suite for SEO Phase 1:
Dynamic XML Sitemap crawlability and canonical public URL filtering.
"""

import xml.etree.ElementTree as ET
from decimal import Decimal
from django.test import TestCase, override_settings
from store.models import Category, Product


class SitemapXMLTests(TestCase):
    def setUp(self):
        self.cat_jeans = Category.objects.create(
            name='Jeans',
            slug='jeans',
            description='Premium denim jeans',
        )
        self.cat_shirts = Category.objects.create(
            name='Oxford Shirts',
            slug='oxford-shirts',
            description='Tailored cotton shirts',
        )
        self.active_product = Product.objects.create(
            name='Japanese Selvedge Raw Denim',
            slug='japanese-selvedge-raw-denim',
            price=Decimal('2999.00'),
            category=self.cat_jeans,
            is_archived=False,
        )
        self.archived_product = Product.objects.create(
            name='Archived Legacy Jacket',
            slug='archived-legacy-jacket',
            price=Decimal('3999.00'),
            category=self.cat_jeans,
            is_archived=True,
        )

    @override_settings(SITE_URL='https://menschoice.kharchagraph.in')
    def test_sitemap_returns_valid_xml_with_canonical_public_urls(self):
        res = self.client.get('/sitemap.xml')
        self.assertEqual(res.status_code, 200)
        self.assertIn('application/xml', res['Content-Type'])

        root = ET.fromstring(res.content.decode('utf-8'))
        ns = {'sm': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
        locs = [el.text for el in root.findall('sm:url/sm:loc', ns)]

        self.assertIn('https://menschoice.kharchagraph.in/', locs)
        self.assertIn('https://menschoice.kharchagraph.in/shop', locs)
        self.assertIn('https://menschoice.kharchagraph.in/shop?category=Jeans', locs)
        self.assertIn('https://menschoice.kharchagraph.in/shop?category=Oxford%20Shirts', locs)
        self.assertIn('https://menschoice.kharchagraph.in/product?slug=japanese-selvedge-raw-denim', locs)

        # Archived products and private/admin/checkout routes must never appear
        joined = '\n'.join(locs)
        self.assertNotIn('archived-legacy-jacket', joined)
        for excluded in [
            '/cart',
            '/checkout',
            '/wishlist',
            '/login',
            '/register',
            '/forgot-password',
            '/account',
            '/order-confirmation',
            '/admin-dashboard',
            '/design-system',
            '.html',
        ]:
            self.assertNotIn(excluded, joined)

    def test_sitemap_api_alias_works_with_empty_catalog(self):
        Product.objects.all().delete()
        Category.objects.all().delete()

        res = self.client.get('/api/sitemap.xml')
        self.assertEqual(res.status_code, 200)
        self.assertIn('application/xml', res['Content-Type'])

        root = ET.fromstring(res.content.decode('utf-8'))
        ns = {'sm': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
        locs = [el.text for el in root.findall('sm:url/sm:loc', ns)]
        self.assertEqual(
            locs,
            [
                'https://menschoice.kharchagraph.in/',
                'https://menschoice.kharchagraph.in/shop',
            ],
        )
