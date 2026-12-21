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

from store.models import Category, Product, ProductVariant, Address, Order, OrderItem, Cart, CartItem
from store.views import CreateOrderView, LoginView, PasswordResetView, RazorpayWebhookView, ShiprocketWebhookView


class CheckoutValidationTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()
        self.shopper = User.objects.create_user(
            username='checkout_shopper@menschoice.in',
            email='checkout_shopper@menschoice.in',
            password='strongpassword123',
        )
        self.client.force_login(self.shopper)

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

    def test_guest_cannot_create_order_returns_401(self):
        """Unauthenticated visitors must be rejected with 401 when attempting to place an order."""
        guest_client = Client()
        payload = {
            'email': 'guest_blocked@menschoice.in',
            'payment_method': 'COD',
            'address': self.valid_address_data,
            'items': [{'product_id': self.valid_product.id, 'quantity': 1, 'size': '32', 'color': 'Indigo'}],
        }
        res = guest_client.post(reverse('order_create'), data=payload, content_type='application/json')
        self.assertEqual(res.status_code, 401)
        self.assertFalse(User.objects.filter(email='guest_blocked@menschoice.in').exists())
        self.assertEqual(Order.objects.count(), 0)

    def test_guest_cannot_use_saved_address_id_even_with_owner_email(self):
        """Unauthenticated guest supplying an existing user's email and address_id must be rejected."""
        guest_client = Client()
        owner = User.objects.create_user(username='owner@menschoice.in', email='owner@menschoice.in', password='pw')
        saved_addr = Address.objects.create(
            user=owner,
            full_name='Owner User',
            phone='9876543210',
            address_line1='42 Heritage Road',
            city='Mumbai',
            state='Maharashtra',
            pincode='400001',
        )
        payload = {
            'email': 'owner@menschoice.in',
            'payment_method': 'COD',
            'address_id': saved_addr.id,
            'items': [{'product_id': self.valid_product.id, 'quantity': 1, 'size': '32'}],
        }
        res = guest_client.post(reverse('order_create'), data=payload, content_type='application/json')
        self.assertEqual(res.status_code, 401)
        self.assertEqual(Order.objects.count(), 0)

    def test_guest_address_id_with_unknown_email_creates_no_stray_user_or_order(self):
        """Unauthenticated guest passing address_id with a new email fails closed before creating a User."""
        guest_client = Client()
        owner = User.objects.create_user(username='addr_owner@menschoice.in', email='addr_owner@menschoice.in', password='pw')
        saved_addr = Address.objects.create(
            user=owner,
            full_name='Addr Owner',
            phone='9876543210',
            address_line1='10 Park Lane',
            city='Delhi',
            state='Delhi',
            pincode='110001',
        )
        payload = {
            'email': 'stranger@menschoice.in',
            'payment_method': 'COD',
            'address_id': saved_addr.id,
            'items': [{'product_id': self.valid_product.id, 'quantity': 1, 'size': '32'}],
        }
        res = guest_client.post(reverse('order_create'), data=payload, content_type='application/json')
        self.assertEqual(res.status_code, 401)
        self.assertFalse(User.objects.filter(email='stranger@menschoice.in').exists())
        self.assertEqual(Order.objects.count(), 0)

    def test_authenticated_user_cannot_use_other_users_or_malformed_address_id(self):
        """Authenticated user cannot use another user's address_id or malformed address_id."""
        owner = User.objects.create_user(username='victim@menschoice.in', email='victim@menschoice.in', password='pw')
        other_addr = Address.objects.create(
            user=owner,
            full_name='Victim User',
            phone='9876543210',
            address_line1='99 Secret Ave',
            city='Pune',
            state='Maharashtra',
            pincode='411001',
        )
        attacker = User.objects.create_user(username='attacker@menschoice.in', email='attacker@menschoice.in', password='pw')
        self.client.force_login(attacker)

        res_other = self.client.post(
            reverse('order_create'),
            data={
                'payment_method': 'COD',
                'address_id': other_addr.id,
                'items': [{'product_id': self.valid_product.id, 'quantity': 1, 'size': '32'}],
            },
            content_type='application/json',
        )
        self.assertEqual(res_other.status_code, 404)

        res_bad = self.client.post(
            reverse('order_create'),
            data={
                'payment_method': 'COD',
                'address_id': 'not-an-int',
                'items': [{'product_id': self.valid_product.id, 'quantity': 1, 'size': '32'}],
            },
            content_type='application/json',
        )
        self.assertEqual(res_bad.status_code, 404)
        self.assertEqual(Order.objects.count(), 0)

    def test_authenticated_user_can_use_own_saved_address_id(self):
        """Authenticated user can check out using their own saved address_id."""
        customer = User.objects.create_user(username='cust@menschoice.in', email='cust@menschoice.in', password='pw')
        own_addr = Address.objects.create(
            user=customer,
            full_name='Customer One',
            phone='9876543210',
            address_line1='77 Main St',
            city='Bengaluru',
            state='Karnataka',
            pincode='560001',
        )
        self.client.force_login(customer)
        res = self.client.post(
            reverse('order_create'),
            data={
                'payment_method': 'COD',
                'address_id': own_addr.id,
                'items': [{'product_id': self.valid_product.id, 'quantity': 1, 'size': '32'}],
            },
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Order.objects.count(), 1)
        order = Order.objects.first()
        self.assertEqual(order.user, customer)
        self.assertEqual(order.shipping_address, '77 Main St, Bengaluru, Karnataka - 560001 (HOME)')

    def _create_multicolor_shirt(self, black_stock=0, blue_stock=5):
        shirt = Product.objects.create(
            name='Dual Color Oxford Shirt',
            slug='dual-color-oxford-shirt',
            price=Decimal('1200.00'),
            category=self.category,
            is_archived=False,
        )
        black_var = ProductVariant.objects.create(
            product=shirt,
            size='32',
            color_name='Black',
            stock_quantity=black_stock,
            sku='MC-OXF-BLK-32',
        )
        blue_var = ProductVariant.objects.create(
            product=shirt,
            size='32',
            color_name='Blue',
            stock_quantity=blue_stock,
            sku='MC-OXF-BLU-32',
        )
        return shirt, black_var, blue_var

    def test_color_aware_stock_check_rejects_out_of_stock_or_missing_color(self):
        """Out-of-stock or non-existent color variants must be rejected without cross-deducting another color."""
        shirt, black_var, blue_var = self._create_multicolor_shirt(black_stock=0, blue_stock=5)

        res_oos = self.client.post(
            reverse('order_create'),
            data={
                'email': 'shopper@menschoice.in',
                'payment_method': 'COD',
                'address': self.valid_address_data,
                'items': [{'product_id': shirt.id, 'quantity': 1, 'size': '32', 'color': 'Black'}],
            },
            content_type='application/json',
        )
        self.assertEqual(res_oos.status_code, 400)
        self.assertEqual(Order.objects.count(), 0)

        res_missing = self.client.post(
            reverse('order_create'),
            data={
                'email': 'shopper@menschoice.in',
                'payment_method': 'COD',
                'address': self.valid_address_data,
                'items': [{'product_id': shirt.id, 'quantity': 1, 'size': '32', 'color': 'Olive'}],
            },
            content_type='application/json',
        )
        self.assertEqual(res_missing.status_code, 400)
        self.assertEqual(Order.objects.count(), 0)

        black_var.refresh_from_db()
        blue_var.refresh_from_db()
        self.assertEqual(black_var.stock_quantity, 0)
        self.assertEqual(blue_var.stock_quantity, 5)

    def test_color_aware_checkout_deducts_and_customer_cancel_restores_exact_color(self):
        """Checkout and customer cancellation must deduct and restore stock on the exact ordered color."""
        shirt, black_var, blue_var = self._create_multicolor_shirt(black_stock=0, blue_stock=5)
        customer = User.objects.create_user(username='c_color@menschoice.in', email='c_color@menschoice.in', password='pw')
        self.client.force_login(customer)

        res = self.client.post(
            reverse('order_create'),
            data={
                'payment_method': 'COD',
                'address': self.valid_address_data,
                'items': [{'product_id': shirt.id, 'quantity': 2, 'size': '32', 'color': 'blue'}],
            },
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 201)
        order_number = res.json()['order']['order_number']

        black_var.refresh_from_db()
        blue_var.refresh_from_db()
        self.assertEqual(black_var.stock_quantity, 0)
        self.assertEqual(blue_var.stock_quantity, 3)

        cancel_res = self.client.post(
            reverse('order_cancel', kwargs={'order_number': order_number}),
            data={'reason': 'Size change'},
            content_type='application/json',
        )
        self.assertEqual(cancel_res.status_code, 200)

        black_var.refresh_from_db()
        blue_var.refresh_from_db()
        self.assertEqual(black_var.stock_quantity, 0)
        self.assertEqual(blue_var.stock_quantity, 5)

    def test_admin_cancel_restores_exact_color_variant_stock(self):
        """Staff order cancellation must restore stock on the exact ordered color variant."""
        shirt, black_var, blue_var = self._create_multicolor_shirt(black_stock=1, blue_stock=5)

        res = self.client.post(
            reverse('order_create'),
            data={
                'email': 'shopper@menschoice.in',
                'payment_method': 'COD',
                'address': self.valid_address_data,
                'items': [{'product_id': shirt.id, 'quantity': 2, 'size': '32', 'color': 'Blue'}],
            },
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 201)
        order_number = res.json()['order']['order_number']

        blue_var.refresh_from_db()
        self.assertEqual(blue_var.stock_quantity, 3)

        staff = User.objects.create_user(username='staff_clr', email='staffclr@menschoice.in', password='pw', is_staff=True)
        self.client.force_login(staff)
        admin_res = self.client.patch(
            reverse('admin_order_status_update', kwargs={'order_number': order_number}),
            data={'status': 'CANCELLED', 'notes': 'Cancelled by staff'},
            content_type='application/json',
        )
        self.assertEqual(admin_res.status_code, 200)

        black_var.refresh_from_db()
        blue_var.refresh_from_db()
        self.assertEqual(black_var.stock_quantity, 1)
        self.assertEqual(blue_var.stock_quantity, 5)

    def test_duplicate_same_variant_lines_in_order_respect_combined_stock(self):
        """Multiple lines targeting the same (product, size, color) must enforce combined stock atomically."""
        shirt, black_var, blue_var = self._create_multicolor_shirt(black_stock=10, blue_stock=5)

        res = self.client.post(
            reverse('order_create'),
            data={
                'email': 'shopper@menschoice.in',
                'payment_method': 'COD',
                'address': self.valid_address_data,
                'items': [
                    {'product_id': shirt.id, 'quantity': 3, 'size': '32', 'color': 'Blue'},
                    {'product_id': shirt.id, 'quantity': 3, 'size': '32', 'color': 'Blue'},
                ],
            },
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Order.objects.count(), 0)
        blue_var.refresh_from_db()
        self.assertEqual(blue_var.stock_quantity, 5)

    def test_slug_supported_across_cart_wishlist_admin_and_order_serializer(self):
        """Cart, wishlist, admin product endpoints, and OrderItemSerializer must support product slugs."""
        # 1. Cart add via slug (invalid qty cleanly returns 400, valid slug succeeds)
        bad_qty = self.client.post(
            reverse('cart_add'),
            data={'product_id': self.valid_product.slug, 'quantity': 'abc'},
            content_type='application/json',
        )
        self.assertEqual(bad_qty.status_code, 400)

        cart_res = self.client.post(
            reverse('cart_add'),
            data={'product_id': self.valid_product.slug, 'size': '32', 'color': 'Standard', 'quantity': 1},
            content_type='application/json',
        )
        self.assertEqual(cart_res.status_code, 200)
        self.assertEqual(cart_res.json()['cart']['total_items'], 1)

        # 2. Wishlist toggle via slug + OrderItemSerializer includes product & product_slug
        customer = User.objects.create_user(username='slug_cust', email='slugcust@menschoice.in', password='pw')
        self.client.force_login(customer)
        wl_res = self.client.post(
            reverse('wishlist_toggle'),
            data={'product_id': self.valid_product.slug},
            content_type='application/json',
        )
        self.assertEqual(wl_res.status_code, 200)
        self.assertTrue(wl_res.json()['is_in_wishlist'])

        order_res = self.client.post(
            reverse('order_create'),
            data={
                'payment_method': 'COD',
                'address': self.valid_address_data,
                'items': [{'product_id': self.valid_product.slug, 'quantity': 1, 'size': '32'}],
            },
            content_type='application/json',
        )
        self.assertEqual(order_res.status_code, 201)
        order_item = order_res.json()['order']['items'][0]
        self.assertEqual(order_item['product'], self.valid_product.id)
        self.assertEqual(order_item['product_slug'], self.valid_product.slug)

        # 3. Admin product detail accepts slug
        staff = User.objects.create_user(username='slug_staff', email='slugstaff@menschoice.in', password='pw', is_staff=True)
        self.client.force_login(staff)
        admin_res = self.client.get(reverse('admin_product_detail', kwargs={'pk_or_slug': self.valid_product.slug}))
        self.assertEqual(admin_res.status_code, 200)
        self.assertEqual(admin_res.json()['product']['slug'], self.valid_product.slug)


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
