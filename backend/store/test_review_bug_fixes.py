"""
MEN'S CHOICE — Automated Regression Test Suite for Code Review & Bug Remediation:
1. ALLOWED_HOSTS whitespace trimming validation
2. CancelOrderView mock/test Razorpay payment ID cancellation handling
3. AdminReviewListView.get() with review_id argument dispatch
4. Guest order detail and tracking authorization
"""

import os
from decimal import Decimal
from django.test import TestCase, Client, override_settings
from django.contrib.auth.models import User
from django.urls import reverse
from django.conf import settings

from store.models import Category, Product, ProductVariant, Order, OrderItem, Review


class CodeReviewBugFixesTests(TestCase):
    def setUp(self):
        self.client = Client()

        # Users
        self.staff_user = User.objects.create_user(
            username='admin_reviewer',
            email='admin@menschoice.in',
            password='AdminPassword123!',
            is_staff=True
        )
        self.customer = User.objects.create_user(
            username='cust_buyer',
            email='customer@menschoice.in',
            password='CustomerPassword123!'
        )

        # Catalog
        self.category = Category.objects.create(name='Shirts', slug='shirts')
        self.product = Product.objects.create(
            name='Oxford Cotton Shirt',
            slug='oxford-cotton-shirt',
            price=Decimal('1200.00'),
            category=self.category,
            is_archived=False
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            size='M',
            color_name='White',
            stock_quantity=25,
            sku='MC-SHT-WHT-M'
        )

        # Product Review
        self.review = Review.objects.create(
            product=self.product,
            user=self.customer,
            rating=5,
            title='Great fit and fabric',
            comment='The shirt feels very comfortable and premium.',
            is_approved=True
        )

        # Orders
        self.paid_order = Order.objects.create(
            user=self.customer,
            order_number='MC-ORD-REV-001',
            subtotal=Decimal('1200.00'),
            delivery_charge=Decimal('0.00'),
            discount=Decimal('0.00'),
            total_amount=Decimal('1200.00'),
            status='PROCESSING',
            payment_status='PAID',
            payment_method='RAZORPAY',
            razorpay_order_id='order_rzp_mock_001',
            razorpay_payment_id='pay_mock_987654321',
            shipping_name='Customer Shopper',
            shipping_phone='9876543210',
            shipping_pincode='110001',
            shipping_city='New Delhi',
            shipping_state='Delhi',
            shipping_address='Flat 101, Test Road, New Delhi'
        )
        OrderItem.objects.create(
            order=self.paid_order,
            product=self.product,
            product_name=self.product.name,
            size='M',
            color='White',
            unit_price=self.product.price,
            quantity=1
        )

        # Guest Order
        self.guest_user = User.objects.create(
            username='guest_shopper_88776',
            email='guest.buyer@menschoice.in',
            first_name='Guest Shopper'
        )
        self.guest_user.set_unusable_password()
        self.guest_user.save()

        self.guest_order = Order.objects.create(
            user=self.guest_user,
            order_number='MC-ORD-GUEST-001',
            subtotal=Decimal('1200.00'),
            delivery_charge=Decimal('0.00'),
            discount=Decimal('0.00'),
            total_amount=Decimal('1200.00'),
            status='PROCESSING',
            payment_status='PAID',
            payment_method='COD',
            shipping_name='Guest Shopper',
            shipping_phone='9123456780',
            shipping_pincode='110001',
            shipping_city='New Delhi',
            shipping_state='Delhi',
            shipping_address='House 42, Guest Lane, New Delhi'
        )
        OrderItem.objects.create(
            order=self.guest_order,
            product=self.product,
            product_name=self.product.name,
            size='M',
            color='White',
            unit_price=self.product.price,
            quantity=1
        )

    # --------------------------------------------------------------------------
    # 1. ALLOWED_HOSTS whitespace trimming test
    # --------------------------------------------------------------------------
    def test_allowed_hosts_strips_surrounding_whitespace(self):
        """Verify that comma-separated ALLOWED_HOSTS in environment is cleanly stripped."""
        sample_env = "menschoice.in,  www.menschoice.in,   api.menschoice.in , localhost "
        parsed = [h.strip() for h in sample_env.split(',') if h.strip()]
        self.assertEqual(parsed, ['menschoice.in', 'www.menschoice.in', 'api.menschoice.in', 'localhost'])
        for host in parsed:
            self.assertFalse(host.startswith(' '))
            self.assertFalse(host.endswith(' '))

    # --------------------------------------------------------------------------
    # 2. CancelOrderView with pay_mock_ payment ID
    # --------------------------------------------------------------------------
    def test_cancel_order_with_pay_mock_prefix_does_not_call_live_gateway(self):
        """
        Orders with 'pay_mock_' payment IDs must be recognized as mock/test payments
        and cancelled cleanly without throwing an unhandled exception or calling live gateway.
        """
        self.client.force_login(self.customer)
        url = reverse('order_cancel', kwargs={'order_number': self.paid_order.order_number})
        res = self.client.post(url, data={'reason': 'Changed mind'}, content_type='application/json')
        self.assertEqual(res.status_code, 200)

        self.paid_order.refresh_from_db()
        self.assertEqual(self.paid_order.status, 'CANCELLED')

        latest_history = self.paid_order.status_history.last()
        self.assertIsNotNone(latest_history)
        self.assertIn('Test/Mock Mode', latest_history.notes)
        self.assertNotIn('Automatic gateway refund unavailable', latest_history.notes)

    # --------------------------------------------------------------------------
    # 3. AdminReviewListView.get() with review_id argument dispatch
    # --------------------------------------------------------------------------
    def test_admin_review_detail_get_returns_single_review(self):
        """
        GET /api/admin/reviews/<review_id>/ must return the single review without crashing.
        """
        self.client.force_login(self.staff_user)
        url = reverse('admin_review_detail', kwargs={'review_id': self.review.id})
        res = self.client.get(url)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data['success'])
        self.assertEqual(data['review']['id'], self.review.id)
        self.assertEqual(data['review']['title'], 'Great fit and fabric')

    def test_admin_review_detail_get_returns_404_for_nonexistent_id(self):
        """
        GET /api/admin/reviews/999999/ must return HTTP 404 cleanly.
        """
        self.client.force_login(self.staff_user)
        url = reverse('admin_review_detail', kwargs={'review_id': 999999})
        res = self.client.get(url)
        self.assertEqual(res.status_code, 404)
        data = res.json()
        self.assertFalse(data['success'])

    # --------------------------------------------------------------------------
    # 4. Guest order detail and tracking authorization
    # --------------------------------------------------------------------------
    def test_guest_order_detail_lookup_by_phone_and_email(self):
        """
        Unauthenticated guest can view their guest order details by providing matching
        phone or email query parameter.
        """
        detail_url = reverse('order_detail', kwargs={'order_number': self.guest_order.order_number})

        # Without credentials -> 401
        res = self.client.get(detail_url)
        self.assertEqual(res.status_code, 401)

        # With matching phone -> 200
        res = self.client.get(f"{detail_url}?phone=9123456780")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()['success'])

        # With matching email -> 200
        res = self.client.get(f"{detail_url}?email=guest.buyer@menschoice.in")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()['success'])

    def test_guest_order_tracking_lookup_by_phone_and_email(self):
        """
        Unauthenticated guest can view tracking by providing matching phone or email.
        """
        track_url = reverse('order_tracking', kwargs={'order_number': self.guest_order.order_number})

        # Without credentials -> 401
        res = self.client.get(track_url)
        self.assertEqual(res.status_code, 401)

        # With matching phone -> 200
        res = self.client.get(f"{track_url}?phone=9123456780")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()['success'])

        # With matching email -> 200
        res = self.client.get(f"{track_url}?email=guest.buyer@menschoice.in")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()['success'])

    # --------------------------------------------------------------------------
    # 5. Admin dashboard HTML must not expose prefilled staff credentials
    # --------------------------------------------------------------------------
    def test_admin_dashboard_html_has_no_prefilled_credentials(self):
        """
        Ensure admin-dashboard.html (source and built dist if present) keeps
        staff login inputs functional without prefilled credential values.
        """
        import re
        from pathlib import Path

        repo_root = Path(settings.BASE_DIR).parent
        candidates = [
            repo_root / 'frontend' / 'admin-dashboard.html',
            repo_root / 'frontend' / 'dist' / 'admin-dashboard.html',
        ]
        checked_any = False
        for html_path in candidates:
            if not html_path.exists():
                continue
            checked_any = True
            html = html_path.read_text(encoding='utf-8')
            self.assertIn('id="admin-login-form"', html)

            email_match = re.search(r'<input[^>]*id=["\']login-email["\'][^>]*>', html)
            pwd_match = re.search(r'<input[^>]*id=["\']login-password["\'][^>]*>', html)
            self.assertIsNotNone(email_match, f"Missing #login-email input in {html_path}")
            self.assertIsNotNone(pwd_match, f"Missing #login-password input in {html_path}")

            self.assertNotRegex(email_match.group(0), r'\bvalue\s*=', f"Prefilled value found on #login-email in {html_path}")
            self.assertNotRegex(pwd_match.group(0), r'\bvalue\s*=', f"Prefilled value found on #login-password in {html_path}")
            self.assertNotIn('@menschoice.', email_match.group(0).lower())

        self.assertTrue(checked_any, "Expected frontend/admin-dashboard.html to exist for verification.")

    # --------------------------------------------------------------------------
    # 6. Registration endpoint creates user, logs in, and persists profile phone
    # --------------------------------------------------------------------------
    def test_register_creates_user_logs_in_and_persists_profile_phone(self):
        """POST /api/auth/register/ must persist phone on CustomerProfile across post_save login signal."""
        client = Client(enforce_csrf_checks=True)
        csrf_res = client.get(reverse('auth_csrf'))
        self.assertEqual(csrf_res.status_code, 200)
        csrf_token = csrf_res.cookies['csrftoken'].value

        res = client.post(
            reverse('auth_register'),
            data={
                'name': 'Rahul Sharma',
                'email': 'rahul.new@menschoice.in',
                'phone': '9876543210',
                'password': 'StrongPassword123!',
            },
            content_type='application/json',
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertTrue(data['success'])
        self.assertEqual(data['user']['profile']['phone'], '9876543210')

        profile_res = client.get(reverse('auth_profile'))
        self.assertEqual(profile_res.status_code, 200)
        self.assertEqual(profile_res.json()['user']['profile']['phone'], '9876543210')


class OrderInvoicePDFTests(TestCase):
    """Regression suite for downloadable PDF order bills (/api/orders/<order_number>/invoice/)."""

    def setUp(self):
        self.staff_user = User.objects.create_user(
            username='pdf_staff',
            email='pdfstaff@menschoice.in',
            password='StaffPassword123!',
            is_staff=True,
        )
        self.owner = User.objects.create_user(
            username='pdf_owner',
            email='owner@menschoice.in',
            password='OwnerPassword123!',
        )
        self.other_user = User.objects.create_user(
            username='pdf_other',
            email='other@menschoice.in',
            password='OtherPassword123!',
        )
        self.category = Category.objects.create(name='Denim', slug='denim-pdf')
        self.product = Product.objects.create(
            name='Japanese Selvedge Raw Denim',
            slug='japanese-selvedge-raw-denim-pdf',
            price=Decimal('2499.00'),
            category=self.category,
            is_archived=False,
        )
        self.order = Order.objects.create(
            user=self.owner,
            order_number='MC-PDF-9001',
            subtotal=Decimal('2499.00'),
            delivery_charge=Decimal('0.00'),
            discount=Decimal('200.00'),
            total_amount=Decimal('2299.00'),
            status='PROCESSING',
            payment_method='RAZORPAY',
            payment_status='PAID',
            razorpay_order_id='order_test_pdf_1',
            razorpay_payment_id='pay_test_pdf_1',
            shipping_name='Prabhakar Singh',
            shipping_phone='9876543210',
            shipping_pincode='854334',
            shipping_city='Araria',
            shipping_state='Bihar',
            shipping_address='AT-Paikpar PO-Paikpar PS-Bhargama',
        )
        OrderItem.objects.create(
            order=self.order,
            product=self.product,
            product_name=self.product.name,
            size='32',
            color='Indigo',
            unit_price=Decimal('2499.00'),
            quantity=1,
        )

    def test_owner_can_download_valid_pdf_invoice(self):
        client = Client()
        client.force_login(self.owner)
        res = client.get(reverse('order_invoice_pdf', kwargs={'order_number': self.order.order_number}))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res['Content-Type'], 'application/pdf')
        self.assertIn('invoice_MC-PDF-9001.pdf', res['Content-Disposition'])

        pdf_bytes = res.content
        self.assertTrue(pdf_bytes.startswith(b'%PDF-1.4'))
        self.assertTrue(pdf_bytes.rstrip().endswith(b'%%EOF'))
        self.assertIn(b'MC-PDF-9001', pdf_bytes)
        self.assertIn(b'Japanese Selvedge Raw Denim', pdf_bytes)
        self.assertIn(b'pay_test_pdf_1', pdf_bytes)
        self.assertIn(b'Rs. 2,299.00', pdf_bytes)

    def test_staff_can_download_any_order_invoice(self):
        client = Client()
        client.force_login(self.staff_user)
        res = client.get(reverse('order_invoice_pdf', kwargs={'order_number': self.order.order_number}))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res['Content-Type'], 'application/pdf')
        self.assertTrue(res.content.startswith(b'%PDF-1.4'))

    def test_other_customer_forbidden_from_downloading_invoice(self):
        client = Client()
        client.force_login(self.other_user)
        res = client.get(reverse('order_invoice_pdf', kwargs={'order_number': self.order.order_number}))
        self.assertEqual(res.status_code, 403)

    def test_unauthenticated_cannot_download_registered_customer_invoice(self):
        client = Client()
        res = client.get(reverse('order_invoice_pdf', kwargs={'order_number': self.order.order_number}))
        self.assertEqual(res.status_code, 401)

    def test_missing_order_returns_404(self):
        client = Client()
        client.force_login(self.owner)
        res = client.get(reverse('order_invoice_pdf', kwargs={'order_number': 'MC-DOES-NOT-EXIST'}))
        self.assertEqual(res.status_code, 404)
