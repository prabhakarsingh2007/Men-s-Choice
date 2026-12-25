"""
MEN'S CHOICE — Automated Test Suite for SEO Phase 6:
Duplicate content detection, invalid schema audit, broken local media detection,
empty category flags, and missing DB ALT tracking in AdminSeoHealthView.
"""

from decimal import Decimal
from django.contrib.auth.models import User
from django.test import TestCase, override_settings
from store.models import Category, Product, ProductImage


@override_settings(SITE_URL='https://menschoice.kharchagraph.in')
class SeoPhase6HealthAuditTests(TestCase):
    def setUp(self):
        self.staff = User.objects.create_user(
            username='seo_admin@example.com',
            email='seo_admin@example.com',
            password='Password123!',
            is_staff=True,
        )
        self.cat_jeans = Category.objects.create(name='Jeans', slug='jeans')
        self.cat_empty = Category.objects.create(name='EmptyCategory', slug='empty-category')

        shared_desc = 'Identical long description used to trigger duplicate content detection.'
        self.p1 = Product.objects.create(
            name='Duplicate Denim Title',
            slug='dup-denim-1',
            description=shared_desc,
            price=Decimal('1999.00'),
            category=self.cat_jeans,
            is_archived=False,
        )
        ProductImage.objects.create(
            product=self.p1,
            image_url='/media/products/definitely-missing-file-12345.jpg',
            alt_text='',
            is_primary=True,
        )

        self.p2 = Product.objects.create(
            name='Duplicate Denim Title',
            slug='dup-denim-2',
            description=shared_desc,
            price=Decimal('0.00'),  # Invalid price for Product schema
            category=self.cat_jeans,
            is_archived=False,
        )

    def test_admin_seo_health_flags_duplicates_broken_media_invalid_schema_and_empty_category(self):
        self.client.force_login(self.staff)
        res = self.client.get('/api/admin/seo-health/')
        self.assertEqual(res.status_code, 200)
        data = res.json()
        counts = data['counts']

        self.assertEqual(counts['duplicate_titles_count'], 1)
        self.assertEqual(counts['duplicate_descriptions_count'], 1)
        self.assertEqual(counts['broken_images_count'], 1)
        self.assertEqual(counts['invalid_schema_count'], 1)
        self.assertEqual(counts['empty_categories_count'], 1)
        self.assertEqual(counts['missing_alt_count'], 1)

        issue_codes = {i['code'] for i in data['issues']}
        self.assertIn('duplicate_content', issue_codes)
        self.assertIn('broken_images', issue_codes)
        self.assertIn('invalid_schema', issue_codes)
        self.assertIn('empty_categories', issue_codes)
        self.assertIn('missing_db_alt', issue_codes)
