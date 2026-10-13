"""
MEN'S CHOICE — Automated Test Suite for Phase 2J:
1. Checkout Validation & Invalid Product Fallback Elimination
2. API Rate Limiting & Throttling
"""

from decimal import Decimal
from django.test import TestCase, Client, override_settings
from django.contrib.auth.models import User
from django.core.cache import cache
from django.urls import reverse

from store.models import Category, Product, ProductVariant, Order, OrderItem, Cart, CartItem
from store.views import CreateOrderView, LoginView, PasswordResetView, RazorpayWebhookView, ShiprocketWebhookView


class CheckoutValidationTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()

        # 1. Create Catalog
        self.category = Category.objects.create(name='Denim Jeans', slug='denim-jeans')
        self.valid_product = Product.objects.create(
            name='Slim Fit Indigo Denim',
            slug='slim-fit-indigo-denim',
            price=Decimal('1500.00'),
            category=self.category,
            is_archived=False
        )
        self.variant = ProductVariant.objects.create(
            product=self.valid_product,
            size='32',
            color_name='Indigo',
            stock_quantity=20,
            sku='MC-JNS-IND-32'
        )

        self.archived_product = Product.objects.create(
            name='Archived Denim Jacket',
            slug='archived-denim-jacket',
            price=Decimal('2500.00'),
            category=self.category,
            is_archived=True
        )

        self.valid_address_data = {
            'full_name': 'Prabhakar Singh',
            'phone': '9876543210',
            'email': 'shopper@menschoice.in',
            'address_line1': 'Flat 402, Royal Residency',
            'landmark': 'Near City Center',
            'pincode': '110001',
            'city': 'New Delhi',
            'state': 'Delhi',
            'address_type': 'HOME'
        }

    def test_create_order_rejects_missing_product_id(self):
        """Order request with missing product ID must return 400 Bad Request."""
        payload = {
            'email': 'shopper@menschoice.in',
            'payment_method': 'COD',
            'address': self.valid_address_data,
            'items': [
                {'quantity': 1, 'size': '32'}
            ]
        }
        res = self.client.post(reverse('order_create'), data=payload, content_type='application/json')
        self.assertEqual(res.status_code, 400)
        self.assertFalse(res.json().get('success'))
        self.assertIn('Product ID is required', res.json().get('message', ''))
        self.assertEqual(Order.objects.count(), 0)

    def test_create_order_rejects_nonexistent_numeric_product_id(self):
        """
        Submitting an invalid/nonexistent numeric product ID must return 400 Bad Request.
        Must NOT silently select the first product in catalog or create an order.
        """
        payload = {
            'email': 'shopper@menschoice.in',
            'payment_method': 'COD',
            'address': self.valid_address_data,
            'items': [
                {'product_id': 999999, 'quantity': 1, 'size': '32'}
            ]
        }
        res = self.client.post(reverse('order_create'), data=payload, content_type='application/json')
        self.assertEqual(res.status_code, 400)
        data = res.json()
        self.assertFalse(data.get('success'))
        self.assertIn('999999', data.get('message', ''))
        self.assertIn('not found in catalog', data.get('message', ''))

        # Ensure no order was created and no charge was attributed to the existing valid product
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(OrderItem.objects.count(), 0)

    def test_create_order_rejects_malformed_string_product_id(self):
        """
        Submitting a non-existent slug/string ID like 'mc-jackets-001' must return 400.
        Must NOT fall back via category substring matching or pick the first catalog product.
        """
        payload = {
            'email': 'shopper@menschoice.in',
            'payment_method': 'COD',
            'address': self.valid_address_data,
            'items': [
                {'product_id': 'mc-jackets-unknown-999', 'quantity': 1, 'size': '32'}
            ]
        }
        res = self.client.post(reverse('order_create'), data=payload, content_type='application/json')
        self.assertEqual(res.status_code, 400)
        data = res.json()
        self.assertFalse(data.get('success'))
        self.assertIn('mc-jackets-unknown-999', data.get('message', ''))
        self.assertEqual(Order.objects.count(), 0)

    def test_create_order_rejects_archived_product(self):
        """Products marked is_archived=True must be strictly rejected at checkout."""
        payload = {
            'email': 'shopper@menschoice.in',
            'payment_method': 'COD',
            'address': self.valid_address_data,
            'items': [
                {'product_id': self.archived_product.id, 'quantity': 1, 'size': '32'}
            ]
        }
        res = self.client.post(reverse('order_create'), data=payload, content_type='application/json')
        self.assertEqual(res.status_code, 400)
        data = res.json()
        self.assertFalse(data.get('success'))
        self.assertIn('archived', data.get('message', '').lower())
        self.assertEqual(Order.objects.count(), 0)

    def test_create_order_rejects_invalid_or_negative_quantity(self):
        """Non-positive or invalid quantity must return 400 Bad Request."""
        payload = {
            'email': 'shopper@menschoice.in',
            'payment_method': 'COD',
            'address': self.valid_address_data,
            'items': [
                {'product_id': self.valid_product.id, 'quantity': 0, 'size': '32'}
            ]
        }
        res = self.client.post(reverse('order_create'), data=payload, content_type='application/json')
        self.assertEqual(res.status_code, 400)
        self.assertIn('positive integer', res.json().get('message', ''))
        self.assertEqual(Order.objects.count(), 0)

    def test_create_order_multi_item_independent_validation_atomic_rollback(self):
        """
        In a multi-item cart, if any single item is invalid, the entire order is rejected,
        and atomic rollback guarantees no partial order or stock deduction occurs.
        """
        initial_stock = self.variant.stock_quantity
        payload = {
            'email': 'shopper@menschoice.in',
            'payment_method': 'COD',
            'address': self.valid_address_data,
            'items': [
                {'product_id': self.valid_product.id, 'quantity': 1, 'size': '32'},
                {'product_id': 888888, 'quantity': 1, 'size': '32'}  # Invalid second item
            ]
        }
        res = self.client.post(reverse('order_create'), data=payload, content_type='application/json')
        self.assertEqual(res.status_code, 400)
        data = res.json()
        self.assertFalse(data.get('success'))
        self.assertIn('888888', data.get('message', ''))

        # Verify atomic isolation
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(OrderItem.objects.count(), 0)
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock_quantity, initial_stock)

    def test_create_order_calculates_price_strictly_server_side(self):
        """
        Client cannot manipulate unit price or total. Price must be derived
        authoritatively from Product.price in database.
        """
        initial_stock = self.variant.stock_quantity
        payload = {
            'email': 'shopper@menschoice.in',
            'payment_method': 'COD',
            'address': self.valid_address_data,
            'items': [
                {
                    'product_id': self.valid_product.id,
                    'quantity': 2,
                    'size': '32',
                    'price': 1.00,  # Attacker attempt to forge ₹1.00 price
                    'subtotal': 2.00
                }
            ]
        }
        res = self.client.post(reverse('order_create'), data=payload, content_type='application/json')
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertTrue(data.get('success'))

        order = Order.objects.get(order_number=data['order']['order_number'])
        # Authoritative price: 1500.00 * 2 = 3000.00 (qualifies for free delivery >= 999)
        self.assertEqual(order.subtotal, Decimal('3000.00'))
        self.assertEqual(order.delivery_charge, Decimal('0.00'))
        self.assertEqual(order.total_amount, Decimal('3000.00'))

        item = order.items.first()
        self.assertEqual(item.unit_price, Decimal('1500.00'))
        self.assertEqual(item.quantity, 2)

        # Stock correctly deducted
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock_quantity, initial_stock - 2)

    def test_create_order_by_sku_and_slug(self):
        """Valid product lookup works reliably by exact slug or variant SKU."""
        # By Slug
        payload_slug = {
            'email': 'shopper@menschoice.in',
            'payment_method': 'COD',
            'address': self.valid_address_data,
            'items': [{'product_id': 'slim-fit-indigo-denim', 'quantity': 1, 'size': '32'}]
        }
        res = self.client.post(reverse('order_create'), data=payload_slug, content_type='application/json')
        self.assertEqual(res.status_code, 201)

        # By SKU
        payload_sku = {
            'email': 'shopper@menschoice.in',
            'payment_method': 'COD',
            'address': self.valid_address_data,
            'items': [{'product_id': 'MC-JNS-IND-32', 'quantity': 1, 'size': '32'}]
        }
        res2 = self.client.post(reverse('order_create'), data=payload_sku, content_type='application/json')
        self.assertEqual(res2.status_code, 201)


class ApiRateLimitingTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()

        # Create user for auth testing
        self.user = User.objects.create_user(
            username='rate_test_user',
            email='ratetest@menschoice.in',
            password='Password123!'
        )

    def tearDown(self):
        cache.clear()

    def test_login_rate_limiting_enforces_max_five_attempts_per_minute(self):
        """
        LoginView must permit up to 5 requests per minute from an IP,
        and throttle the 6th attempt with HTTP 429 Too Many Requests.
        """
        login_url = reverse('auth_login')
        bad_payload = {'email': 'ratetest@menschoice.in', 'password': 'WrongPassword!'}

        # First 5 requests must be processed normally (rejected with 400 invalid credentials, NOT 429)
        for i in range(5):
            res = self.client.post(login_url, data=bad_payload, content_type='application/json')
            self.assertEqual(res.status_code, 400, f"Attempt {i+1} should return 400 Bad Request, got {res.status_code}")

        # 6th request must trigger 429 Too Many Requests
        throttled_res = self.client.post(login_url, data=bad_payload, content_type='application/json')
        self.assertEqual(throttled_res.status_code, 429, "6th login attempt must be throttled with HTTP 429")
        self.assertIn('detail', throttled_res.json())
        self.assertIn('throttled', throttled_res.json()['detail'].lower())

    def test_password_reset_rate_limiting_enforces_max_five_attempts_per_minute(self):
        """
        PasswordResetView must permit up to 5 requests per minute from an IP,
        and throttle the 6th attempt with HTTP 429 Too Many Requests.
        """
        reset_url = reverse('auth_password_reset')
        payload = {'email': 'ratetest@menschoice.in'}

        # First 5 requests succeed
        for i in range(5):
            res = self.client.post(reset_url, data=payload, content_type='application/json')
            self.assertEqual(res.status_code, 200, f"Attempt {i+1} should return 200 OK")

        # 6th request must trigger 429
        throttled_res = self.client.post(reset_url, data=payload, content_type='application/json')
        self.assertEqual(throttled_res.status_code, 429, "6th password reset attempt must be throttled with HTTP 429")
        self.assertIn('detail', throttled_res.json())

    def test_webhooks_are_exempt_from_throttling(self):
        """
        Payment and Shipping webhook receivers must NOT be rate throttled
        to prevent event drops during traffic bursts.
        """
        self.assertEqual(RazorpayWebhookView.throttle_classes, [])
        self.assertEqual(ShiprocketWebhookView.throttle_classes, [])
