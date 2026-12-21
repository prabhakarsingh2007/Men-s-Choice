"""
Tests for Phase 1 Security & Auth Fixes:
1. Profile update email/phone validation, uniqueness, and username sync
2. AUTH_PASSWORD_VALIDATORS on register and change-password
3. Removal of BasicAuthentication from DRF
4. Accurate StockHistory.new_quantity when duplicate variant lines appear in one order
"""

import base64
from decimal import Decimal
from django.test import TestCase, Client
from django.contrib.auth.models import User
from django.core.cache import cache
from django.urls import reverse

from store.models import Category, Product, ProductVariant, StockHistory


class Phase1SecurityFixesTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()
        self.user1 = User.objects.create_user(
            username='user1@menschoice.in',
            email='user1@menschoice.in',
            password='StrongPassword@2026!',
        )
        self.user2 = User.objects.create_user(
            username='user2@menschoice.in',
            email='user2@menschoice.in',
            password='StrongPassword@2026!',
        )

    def test_profile_patch_rejects_duplicate_and_invalid_email_or_phone(self):
        self.client.force_login(self.user1)

        # Duplicate email
        res_dup = self.client.patch(
            reverse('auth_profile'),
            data={'email': 'USER2@menschoice.in'},
            content_type='application/json',
        )
        self.assertEqual(res_dup.status_code, 400)

        # Invalid email format
        res_bad_email = self.client.patch(
            reverse('auth_profile'),
            data={'email': 'not-an-email'},
            content_type='application/json',
        )
        self.assertEqual(res_bad_email.status_code, 400)

        # Invalid phone
        res_bad_phone = self.client.patch(
            reverse('auth_profile'),
            data={'phone': '12345'},
            content_type='application/json',
        )
        self.assertEqual(res_bad_phone.status_code, 400)

        # Valid email update normalizes and syncs username
        res_ok = self.client.patch(
            reverse('auth_profile'),
            data={'email': '  NewUser1@MensChoice.IN  ', 'phone': '9876543210'},
            content_type='application/json',
        )
        self.assertEqual(res_ok.status_code, 200)
        self.user1.refresh_from_db()
        self.assertEqual(self.user1.email, 'newuser1@menschoice.in')
        self.assertEqual(self.user1.username, 'newuser1@menschoice.in')

    def test_register_and_change_password_enforce_validators(self):
        # Numeric-only password rejected
        res_num = self.client.post(
            reverse('auth_register'),
            data={
                'name': 'Weak User',
                'email': 'WEAK@MensChoice.IN',
                'phone': '9876543210',
                'password': '12345678',
            },
            content_type='application/json',
        )
        self.assertEqual(res_num.status_code, 400)

        # Common password rejected
        res_common = self.client.post(
            reverse('auth_register'),
            data={
                'name': 'Weak User',
                'email': 'weak2@menschoice.in',
                'phone': '9876543210',
                'password': 'password',
            },
            content_type='application/json',
        )
        self.assertEqual(res_common.status_code, 400)

        # Strong password accepted and email normalized
        res_good = self.client.post(
            reverse('auth_register'),
            data={
                'name': 'Strong User',
                'email': 'Strong@MensChoice.IN',
                'phone': '9876543210',
                'password': 'StrongPassword@99!',
            },
            content_type='application/json',
        )
        self.assertEqual(res_good.status_code, 201)
        created = User.objects.get(email='strong@menschoice.in')
        self.assertEqual(created.username, 'strong@menschoice.in')

        # Change password rejects weak numeric password
        res_chg = self.client.post(
            reverse('auth_change_password'),
            data={'old_password': 'StrongPassword@99!', 'new_password': '12345678'},
            content_type='application/json',
        )
        self.assertEqual(res_chg.status_code, 400)

    def test_basic_authentication_is_disabled(self):
        creds = base64.b64encode(b'user1@menschoice.in:StrongPassword@2026!').decode('ascii')
        res = self.client.get(reverse('auth_profile'), HTTP_AUTHORIZATION=f'Basic {creds}')
        self.assertEqual(res.status_code, 401)

    def test_duplicate_variant_lines_record_accurate_stock_history(self):
        cat = Category.objects.create(name='Test Jeans', slug='test-jeans')
        prod = Product.objects.create(name='Selvedge', slug='selvedge', price=Decimal('1500.00'), category=cat)
        variant = ProductVariant.objects.create(product=prod, size='32', color_name='Indigo', stock_quantity=10, sku='SEL-32')

        self.client.force_login(self.user1)
        res = self.client.post(
            reverse('order_create'),
            data={
                'payment_method': 'COD',
                'address': {
                    'full_name': 'User One',
                    'phone': '9876543210',
                    'address_line1': '10 MG Road',
                    'city': 'Bengaluru',
                    'state': 'Karnataka',
                    'pincode': '560001',
                },
                'items': [
                    {'product_id': prod.id, 'size': '32', 'color': 'Indigo', 'quantity': 2},
                    {'product_id': prod.id, 'size': '32', 'color': 'Indigo', 'quantity': 1},
                ],
            },
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 201)
        variant.refresh_from_db()
        self.assertEqual(variant.stock_quantity, 7)

        histories = list(StockHistory.objects.filter(variant=variant).order_by('id'))
        self.assertEqual(len(histories), 2)
        self.assertEqual((histories[0].previous_quantity, histories[0].new_quantity, histories[0].change_amount), (10, 8, -2))
        self.assertEqual((histories[1].previous_quantity, histories[1].new_quantity, histories[1].change_amount), (8, 7, -1))
