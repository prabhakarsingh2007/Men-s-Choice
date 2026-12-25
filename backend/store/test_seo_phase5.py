"""
MEN'S CHOICE — Automated Test Suite for SEO Phase 5:
Google Merchant Center XML product feed and staff-only Admin SEO Health monitor.
"""

import xml.etree.ElementTree as ET
from decimal import Decimal
from django.contrib.auth.models import User
from django.test import TestCase, override_settings
from store.models import Category, Product, ProductImage, ProductVariant


@override_settings(SITE_URL='https://menschoice.kharchagraph.in')
class SeoPhase5MerchantAndMonitorTests(TestCase):
    def setUp(self):
        self.customer = User.objects.create_user(
            username='cust@example.com', email='cust@example.com', password='Password123!'
        )
        self.staff = User.objects.create_user(
            username='staff@example.com', email='staff@example.com', password='Password123!', is_staff=True
        )
        self.cat_jeans = Category.objects.create(
            name='Jeans & Denim',
            slug='jeans-denim',
            description='Selvedge denim collection',
        )
        self.prod_sale = Product.objects.create(
            name='Japanese Selvedge & Indigo Jeans',
            slug='japanese-selvedge-indigo-jeans',
            description='Authentic 14oz shuttle loom selvedge denim crafted for daily wear.',
            price=Decimal('2999.00'),
            original_price=Decimal('3999.00'),
            category=self.cat_jeans,
            is_archived=False,
        )
        ProductImage.objects.create(
            product=self.prod_sale,
            image_url='/src/assets/products/jeans-3.jpg',
            is_primary=True,
        )
        ProductVariant.objects.create(
            product=self.prod_sale,
            size='32',
            color_name='Indigo',
            sku='MC-JNS-32',
            stock_quantity=5,
        )

        self.prod_oos_short = Product.objects.create(
            name='Minimal Shirt',
            slug='minimal-shirt',
            description='Short',  # < 20 chars -> flagged in admin SEO health
            price=Decimal('1499.00'),
            category=self.cat_jeans,
            is_archived=False,
        )
        ProductVariant.objects.create(
            product=self.prod_oos_short,
            size='M',
            color_name='White',
            sku='',
            stock_quantity=0,
        )

        self.prod_archived = Product.objects.create(
            name='Archived Hidden Jacket',
            slug='archived-hidden-jacket',
            description='Must not appear in merchant feed or indexable URLs.',
            price=Decimal('4999.00'),
            category=self.cat_jeans,
            is_archived=True,
        )

    def test_merchant_feed_xml_outputs_valid_rss_excluding_archived(self):
        res = self.client.get(
            '/api/seo/merchant-feed.xml',
            HTTP_ACCEPT='application/xml, text/xml',
        )
        self.assertEqual(res.status_code, 200)
        self.assertIn('application/xml', res['Content-Type'])
        self.assertIn('public', res['Cache-Control'])

        xml_text = res.content.decode('utf-8')
        self.assertNotIn('Archived Hidden Jacket', xml_text)

        root = ET.fromstring(xml_text)
        ns = {'g': 'http://base.google.com/ns/1.0'}
        items = root.findall('./channel/item')
        self.assertEqual(len(items), 2)

        first = items[0]
        self.assertEqual(first.findtext('g:id', namespaces=ns), 'MC-JNS-32')
        self.assertEqual(first.findtext('g:title', namespaces=ns), 'Japanese Selvedge & Indigo Jeans')
        self.assertEqual(
            first.findtext('g:link', namespaces=ns),
            'https://menschoice.kharchagraph.in/product?slug=japanese-selvedge-indigo-jeans',
        )
        self.assertEqual(
            first.findtext('g:image_link', namespaces=ns),
            'https://menschoice.kharchagraph.in/products/jeans-3.jpg',
        )
        self.assertEqual(first.findtext('g:price', namespaces=ns), '3999.00 INR')
        self.assertEqual(first.findtext('g:sale_price', namespaces=ns), '2999.00 INR')
        self.assertEqual(first.findtext('g:availability', namespaces=ns), 'in_stock')
        self.assertEqual(first.findtext('g:brand', namespaces=ns), "MEN'S CHOICE")
        self.assertEqual(first.findtext('g:condition', namespaces=ns), 'new')

        second = items[1]
        self.assertEqual(second.findtext('g:id', namespaces=ns), f'MC-{self.prod_oos_short.id}')
        self.assertEqual(second.findtext('g:availability', namespaces=ns), 'out_of_stock')
        self.assertEqual(second.findtext('g:price', namespaces=ns), '1499.00 INR')
        self.assertIsNone(second.find('g:sale_price', namespaces=ns))

    def test_merchant_feed_empty_catalog_produces_valid_empty_channel(self):
        Product.objects.all().delete()
        res = self.client.get('/api/seo/merchant-feed.xml')
        self.assertEqual(res.status_code, 200)
        root = ET.fromstring(res.content.decode('utf-8'))
        self.assertEqual(len(root.findall('./channel/item')), 0)

    def test_admin_seo_health_requires_staff_and_reports_diagnostics(self):
        anon_res = self.client.get('/api/admin/seo-health/')
        self.assertIn(anon_res.status_code, (401, 403))

        self.client.force_login(self.customer)
        cust_res = self.client.get('/api/admin/seo-health/')
        self.assertEqual(cust_res.status_code, 403)

        self.client.force_login(self.staff)
        staff_res = self.client.get('/api/admin/seo-health/')
        self.assertEqual(staff_res.status_code, 200)
        data = staff_res.json()
        self.assertTrue(data['success'])
        self.assertEqual(data['counts']['active_products'], 2)
        self.assertEqual(data['counts']['archived_products'], 1)
        self.assertEqual(data['counts']['missing_metadata_count'], 1)
        self.assertEqual(data['counts']['missing_image_count'], 1)
        self.assertEqual(data['counts']['missing_sku_count'], 1)
        self.assertEqual(data['counts']['sitemap_urls'], 5)  # /, /shop, 1 cat, 2 active products
        self.assertIn('/checkout', data['noindex_routes'])
        self.assertNotIn('archived-hidden-jacket', str(data['indexable_urls']))
