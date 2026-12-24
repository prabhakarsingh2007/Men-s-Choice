"""
MEN'S CHOICE — Automated Test Suite for SEO Phase 3:
Read-only SEO metadata endpoint, archived product isolation, genuine review aggregation,
and proxied sitemap ALLOWED_HOSTS compatibility.
"""

from decimal import Decimal
from django.contrib.auth.models import User
from django.test import TestCase, override_settings
from store.models import Category, Product, ProductImage, ProductVariant, Review


@override_settings(SITE_URL='https://menschoice.kharchagraph.in')
class SeoMetadataViewTests(TestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(username='rev1@example.com', email='rev1@example.com', password='Password123!')
        self.user2 = User.objects.create_user(username='rev2@example.com', email='rev2@example.com', password='Password123!')

        self.cat_jeans = Category.objects.create(
            name='Jeans',
            slug='jeans',
            description='Tailored Japanese selvedge denim',
            image_url='/products/jeans-1.jpg',
        )
        self.cat_shirts = Category.objects.create(
            name='Shirts',
            slug='shirts',
            description='Oxford cotton shirts',
            image_url='/products/shirt-1.jpg',
        )

        self.active_jeans = Product.objects.create(
            name='Japanese Selvedge Raw Denim',
            slug='japanese-selvedge-raw-denim',
            subtitle='12.5oz Selvedge',
            description='Handcrafted Japanese selvedge denim with 2% stretch.',
            price=Decimal('2999.00'),
            original_price=Decimal('3999.00'),
            category=self.cat_jeans,
            fit='Straight Fit',
            is_featured=True,
            is_archived=False,
        )
        ProductImage.objects.create(
            product=self.active_jeans,
            image_url='/src/assets/products/jeans-3.jpg',
            alt_text='Japanese Selvedge Front',
            is_primary=True,
            display_order=1,
        )
        ProductVariant.objects.create(
            product=self.active_jeans,
            size='32',
            color_name='Indigo',
            sku='MC-JNS-32-IND',
            stock_quantity=8,
        )

        self.no_review_shirt = Product.objects.create(
            name='Oxford Cotton Button-Down Shirt',
            slug='oxford-cotton-button-down-shirt',
            description='Breathable long-staple Oxford cotton shirt.',
            price=Decimal('1799.00'),
            category=self.cat_shirts,
            rating=Decimal('4.5'),
            review_count=12,  # Legacy default on model, 0 actual Review rows
            is_archived=False,
        )
        ProductVariant.objects.create(
            product=self.no_review_shirt,
            size='M',
            color_name='White',
            sku='',
            stock_quantity=0,
        )

        self.archived_product = Product.objects.create(
            name='Archived Hidden Coat',
            slug='archived-hidden-coat',
            description='Should never leak publicly.',
            price=Decimal('5999.00'),
            category=self.cat_jeans,
            is_archived=True,
        )

        Review.objects.create(
            product=self.active_jeans,
            user=self.user1,
            rating=5,
            title='Exceptional denim',
            comment='Heavyweight feel and crisp drape.',
            is_approved=True,
        )
        Review.objects.create(
            product=self.active_jeans,
            user=self.user2,
            rating=1,
            title='Unapproved spam',
            comment='Pending moderation',
            is_approved=False,
        )

    def test_product_seo_meta_returns_real_data_and_approved_reviews_only(self):
        res = self.client.get('/api/seo/meta/?type=product&slug=japanese-selvedge-raw-denim')
        self.assertEqual(res.status_code, 200)
        self.assertIn('public', res['Cache-Control'])

        data = res.json()
        self.assertTrue(data['success'])
        self.assertTrue(data['found'])
        prod = data['product']
        self.assertEqual(prod['name'], 'Japanese Selvedge Raw Denim')
        self.assertEqual(prod['price'], '2999.00')
        self.assertEqual(prod['currency'], 'INR')
        self.assertTrue(prod['in_stock'])
        self.assertEqual(prod['sku'], 'MC-JNS-32-IND')
        self.assertEqual(prod['canonical_url'], 'https://menschoice.kharchagraph.in/product?slug=japanese-selvedge-raw-denim')
        self.assertEqual(prod['primary_image'], 'https://menschoice.kharchagraph.in/products/jeans-3.jpg')
        # Only approved review counted (5.0 / 1 review, unapproved rating=1 excluded)
        self.assertEqual(prod['review_count'], 1)
        self.assertEqual(prod['average_rating'], 5.0)

    def test_product_seo_meta_does_not_fabricate_rating_or_stock_or_sku(self):
        res = self.client.get('/api/seo/meta/?type=product&slug=oxford-cotton-button-down-shirt')
        self.assertEqual(res.status_code, 200)
        prod = res.json()['product']
        self.assertEqual(prod['review_count'], 0)
        self.assertIsNone(prod['average_rating'])
        self.assertFalse(prod['in_stock'])
        self.assertEqual(prod['sku'], '')

    def test_legacy_slug_resolves_to_canonical_product(self):
        res = self.client.get('/api/seo/meta/?type=product&slug=straight-fit-japanese-selvedge-jeans')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['product']['slug'], 'japanese-selvedge-raw-denim')

    def test_archived_and_missing_products_return_404_no_store(self):
        for bad_slug in ('archived-hidden-coat', 'totally-nonexistent-item'):
            res = self.client.get(f'/api/seo/meta/?type=product&slug={bad_slug}')
            self.assertEqual(res.status_code, 404)
            self.assertIn('no-store', res['Cache-Control'])
            body = res.json()
            self.assertFalse(body['found'])
            self.assertTrue(body['noindex'])
            self.assertNotIn('Archived Hidden Coat', str(res.content))

        detail_res = self.client.get('/api/products/archived-hidden-coat/')
        self.assertEqual(detail_res.status_code, 404)

    def test_category_and_home_seo_meta_exclude_archived_products(self):
        cat_res = self.client.get('/api/seo/meta/?type=category&category=Jeans')
        self.assertEqual(cat_res.status_code, 200)
        cat = cat_res.json()['category']
        self.assertEqual(cat['name'], 'Jeans')
        self.assertEqual(cat['product_count'], 1)
        self.assertEqual(cat['canonical_url'], 'https://menschoice.kharchagraph.in/shop?category=Jeans')
        self.assertNotIn('Archived Hidden Coat', str(cat_res.content))

        home_res = self.client.get('/api/seo/meta/?type=home')
        self.assertEqual(home_res.status_code, 200)
        home = home_res.json()['home']
        self.assertGreaterEqual(len(home['categories']), 2)
        self.assertNotIn('Archived Hidden Coat', str(home_res.content))

    def test_sitemap_accepts_forwarded_frontend_host_and_strict_xml_accept_header(self):
        res = self.client.get(
            '/sitemap.xml',
            HTTP_HOST='menschoice.kharchagraph.in',
            HTTP_ACCEPT='application/xml, text/xml;q=0.9',
        )
        self.assertEqual(res.status_code, 200)
        self.assertIn('application/xml', res['Content-Type'])
        self.assertIn(b'japanese-selvedge-raw-denim', res.content)
