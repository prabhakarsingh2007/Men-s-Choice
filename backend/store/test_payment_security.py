"""
MEN'S CHOICE — Automated Test Suite for Phase 2H: Payment and Security Remediation

Covers:
1. CSRF Protection:
   - SafeSessionAuthentication enforcement on unsafe methods (POST, PATCH, DELETE).
   - Valid CSRF token in X-CSRFToken header accepted.
   - Missing or invalid CSRF token strictly rejected with 403 Forbidden.
   - Safe GET requests allowed without CSRF token.
   - Unauthenticated/guest endpoints function correctly.
   - External webhooks do not enforce CSRF or require session authentication.
2. Razorpay Payment Verification & Security:
   - Server-side HMAC SHA256 signature verification.
   - Independent verification of payment amount and currency against server-side order total.
   - Rejection of tampered amounts / currencies.
   - Idempotent handling of duplicate payment verifications and webhook events.
   - Safe refund/reconciliation path for delayed webhooks on cancelled orders (never reopening to PROCESSING).
   - Elimination of dummy order ID fallbacks on gateway failure.
3. Shipment Tracking Safety:
   - Strict separation of mock and live tracking data.
   - Prevention of fabricated live AWB, label, or tracking URLs.
"""

import hmac
import hashlib
from decimal import Decimal
from unittest.mock import patch, MagicMock

from django.test import TestCase, Client, override_settings
from django.contrib.auth.models import User
from django.urls import reverse

from store.models import Category, Product, ProductVariant, Order, OrderItem, OrderStatusHistory
from store.shiprocket import get_shiprocket_service, MockShiprocketService, LiveShiprocketService

TEST_RZP_KEY_ID = 'rzp_test_unit_suite_key'
TEST_RZP_KEY_SECRET = 'unit_suite_razorpay_secret_value'
TEST_RZP_WEBHOOK_SECRET = 'unit_suite_webhook_secret_value'


@override_settings(
    RAZORPAY_KEY_ID=TEST_RZP_KEY_ID,
    RAZORPAY_KEY_SECRET=TEST_RZP_KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET=TEST_RZP_WEBHOOK_SECRET,
)
class PaymentAndSecurityTests(TestCase):
    def setUp(self):
        # 1. Create Test Users
        self.user = User.objects.create_user(
            username='auth_shopper_01',
            email='shopper1@menschoice.in',
            password='testpassword123'
        )
        self.staff_user = User.objects.create_user(
            username='staff_admin_01',
            email='staff1@menschoice.in',
            password='testpassword123',
            is_staff=True
        )

        # 2. Create Catalog & Active Order
        self.category = Category.objects.create(name='Denim Jeans', slug='denim-jeans')
        self.product = Product.objects.create(
            name='Vintage Denim Jean',
            slug='vintage-denim-jean',
            price=Decimal('1500.00'),
            category=self.category
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            size='32',
            stock_quantity=20
        )

        self.order = Order.objects.create(
            user=self.user,
            order_number='MC-ORD-SEC-001',
            subtotal=Decimal('1500.00'),
            delivery_charge=Decimal('0.00'),
            discount=Decimal('0.00'),
            total_amount=Decimal('1500.00'),
            status='PENDING_PAYMENT',
            payment_status='UNPAID',
            payment_method='RAZORPAY',
            razorpay_order_id='order_rzp_mock_123',
            shipping_name='Auth Shopper',
            shipping_phone='9876543210',
            shipping_pincode='560001',
            shipping_city='Bengaluru',
            shipping_state='Karnataka',
            shipping_address='Indiranagar 100ft Rd'
        )

        OrderItem.objects.create(
            order=self.order,
            product=self.product,
            product_name=self.product.name,
            size='32',
            color='Indigo',
            quantity=1,
            unit_price=Decimal('1500.00')
        )

    # ==========================================================================
    # PRIORITY 1: CSRF PROTECTION TESTS
    # ==========================================================================

    def test_csrf_token_endpoint_provides_valid_token(self):
        """GET /api/auth/csrf/ returns a valid token and sets csrftoken cookie."""
        client = Client(enforce_csrf_checks=True)
        res = client.get(reverse('auth_csrf'))
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()['success'])
        self.assertTrue(res.json()['csrfToken'])
        self.assertIn('csrftoken', client.cookies)

    def test_authenticated_post_without_csrf_is_rejected(self):
        """Session-authenticated unsafe request without X-CSRFToken is strictly rejected (403 Forbidden)."""
        client = Client(enforce_csrf_checks=True)
        logged_in = client.login(username='auth_shopper_01', password='testpassword123')
        self.assertTrue(logged_in)

        # Attempt state-changing profile PATCH without CSRF header
        res = client.patch(
            reverse('auth_profile'),
            data={'name': 'Tampered Name'},
            content_type='application/json'
        )
        self.assertEqual(res.status_code, 403)
        self.assertIn('csrf', res.json().get('detail', '').lower())

    def test_authenticated_post_with_valid_csrf_succeeds(self):
        """Session-authenticated unsafe request with valid X-CSRFToken succeeds (200 OK)."""
        client = Client(enforce_csrf_checks=True)
        # Establish session & CSRF cookie
        csrf_res = client.get(reverse('auth_csrf'))
        token = csrf_res.json()['csrfToken']

        logged_in = client.login(username='auth_shopper_01', password='testpassword123')
        self.assertTrue(logged_in)

        # Refresh token post-login as Django rotates CSRF tokens on login
        token = client.cookies['csrftoken'].value

        res = client.patch(
            reverse('auth_profile'),
            data={'name': 'Verified Name'},
            content_type='application/json',
            HTTP_X_CSRFTOKEN=token
        )
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()['success'])

    def test_authenticated_safe_get_does_not_require_csrf(self):
        """GET requests for session-authenticated users succeed without CSRF token."""
        client = Client(enforce_csrf_checks=True)
        client.login(username='auth_shopper_01', password='testpassword123')

        res = client.get(reverse('auth_profile'))
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()['success'])

    def test_unauthenticated_public_endpoint_accessible_without_csrf(self):
        """Public catalog endpoints do not require CSRF token or session."""
        client = Client(enforce_csrf_checks=True)
        res = client.get(reverse('product_list'))
        self.assertEqual(res.status_code, 200)

    # ==========================================================================
    # PRIORITY 2: RAZORPAY PAYMENT VERIFICATION TESTS
    # ==========================================================================

    def test_create_razorpay_order_fails_safely_on_gateway_error(self):
        """Gateway failure does NOT manufacture a dummy order ID; returns 502 error."""
        with patch('razorpay.Client') as mock_client_cls:
            mock_client = MagicMock()
            mock_client.order.create.side_effect = Exception("Gateway unreachable (timeout)")
            mock_client_cls.return_value = mock_client

            self.client.force_login(self.user)
            res = self.client.post(reverse('create_razorpay_order'), data={'order_number': self.order.order_number})

            self.assertEqual(res.status_code, 502)
            self.assertFalse(res.json()['success'])
            self.assertIn('failed', res.json()['message'].lower())

            # Verify order record was NOT populated with a fake/dummy order ID
            self.order.refresh_from_db()
            self.assertNotEqual(self.order.razorpay_order_id, f"order_test_{self.order.order_number}")

    def test_verify_payment_invalid_signature_rejected(self):
        """Invalid HMAC signature is rejected (400 Bad Request) and marks payment FAILED."""
        self.client.force_login(self.user)
        payload = {
            'order_number': self.order.order_number,
            'razorpay_order_id': self.order.razorpay_order_id,
            'razorpay_payment_id': 'pay_mock_invalid_sig',
            'razorpay_signature': 'invalid_forged_hex_signature_9999'
        }
        res = self.client.post(reverse('verify_razorpay_payment'), data=payload)
        self.assertEqual(res.status_code, 400)
        self.assertFalse(res.json()['success'])
        self.assertIn('signature', res.json()['message'].lower())

        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, 'FAILED')

    def test_verify_payment_valid_signature_and_verified_amount_succeeds(self):
        """Valid HMAC signature and matching verified entity amount transitions order to PAID."""
        key_secret = TEST_RZP_KEY_SECRET
        rzp_order_id = self.order.razorpay_order_id
        rzp_payment_id = 'pay_mock_valid_12345'
        msg = f"{rzp_order_id}|{rzp_payment_id}".encode('utf-8')
        valid_sig = hmac.new(key_secret.encode('utf-8'), msg, hashlib.sha256).hexdigest()

        with patch('razorpay.Client') as mock_client_cls:
            mock_client = MagicMock()
            mock_client.payment.fetch.return_value = {
                'id': rzp_payment_id,
                'order_id': rzp_order_id,
                'amount': 150000,  # 1500.00 INR in paise
                'currency': 'INR',
                'status': 'captured'
            }
            mock_client_cls.return_value = mock_client

            self.client.force_login(self.user)
            payload = {
                'order_number': self.order.order_number,
                'razorpay_order_id': rzp_order_id,
                'razorpay_payment_id': rzp_payment_id,
                'razorpay_signature': valid_sig
            }
            res = self.client.post(reverse('verify_razorpay_payment'), data=payload)
            self.assertEqual(res.status_code, 200)
            self.assertTrue(res.json()['success'])

            self.order.refresh_from_db()
            self.assertEqual(self.order.payment_status, 'PAID')
            self.assertEqual(self.order.status, 'PROCESSING')
            self.assertEqual(self.order.razorpay_payment_id, rzp_payment_id)

    def test_verify_payment_tampered_amount_rejected(self):
        """Gateway reporting tampered amount (e.g. ₹1 instead of ₹1500) is rejected as FAILED."""
        key_secret = TEST_RZP_KEY_SECRET
        rzp_order_id = self.order.razorpay_order_id
        rzp_payment_id = 'pay_mock_tampered_amount'
        msg = f"{rzp_order_id}|{rzp_payment_id}".encode('utf-8')
        valid_sig = hmac.new(key_secret.encode('utf-8'), msg, hashlib.sha256).hexdigest()

        with patch('razorpay.Client') as mock_client_cls:
            mock_client = MagicMock()
            mock_client.payment.fetch.return_value = {
                'id': rzp_payment_id,
                'order_id': rzp_order_id,
                'amount': 100,  # Only 100 paise (₹1.00) instead of 150000 paise
                'currency': 'INR',
                'status': 'captured'
            }
            mock_client_cls.return_value = mock_client

            self.client.force_login(self.user)
            payload = {
                'order_number': self.order.order_number,
                'razorpay_order_id': rzp_order_id,
                'razorpay_payment_id': rzp_payment_id,
                'razorpay_signature': valid_sig
            }
            res = self.client.post(reverse('verify_razorpay_payment'), data=payload)
            self.assertEqual(res.status_code, 400)
            self.assertFalse(res.json()['success'])
            self.assertIn('amount mismatch', res.json()['message'].lower())

            self.order.refresh_from_db()
            self.assertEqual(self.order.payment_status, 'FAILED')

    def test_verify_payment_idempotency_on_already_paid_order(self):
        """Duplicate verification request on an already PAID order returns 200 idempotently."""
        self.order.payment_status = 'PAID'
        self.order.save()

        self.client.force_login(self.user)
        payload = {
            'order_number': self.order.order_number,
            'razorpay_order_id': self.order.razorpay_order_id,
            'razorpay_payment_id': 'pay_mock_any_id',
            'razorpay_signature': 'any_sig'
        }
        res = self.client.post(reverse('verify_razorpay_payment'), data=payload)
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()['success'])
        self.assertIn('already verified', res.json()['message'].lower())

    def test_verify_payment_cannot_reopen_cancelled_order(self):
        """Payment verification cannot be processed for a cancelled order."""
        self.order.status = 'CANCELLED'
        self.order.save()

        self.client.force_login(self.user)
        payload = {
            'order_number': self.order.order_number,
            'razorpay_order_id': self.order.razorpay_order_id,
            'razorpay_payment_id': 'pay_mock_any',
            'razorpay_signature': 'any_sig'
        }
        res = self.client.post(reverse('verify_razorpay_payment'), data=payload)
        self.assertEqual(res.status_code, 400)
        self.assertIn('cancelled', res.json()['message'].lower())

    def test_webhook_delayed_event_does_not_reopen_cancelled_order(self):
        """Delayed payment webhook for a CANCELLED order keeps status CANCELLED and flags refund."""
        self.order.status = 'CANCELLED'
        self.order.payment_status = 'UNPAID'
        self.order.save()

        webhook_secret = TEST_RZP_WEBHOOK_SECRET
        raw_body = '{"event":"payment.captured","payload":{"payment":{"entity":{"order_id":"order_rzp_mock_123","id":"pay_mock_delayed_wh","amount":150000,"currency":"INR"}}}}'
        sig = hmac.new(webhook_secret.encode('utf-8'), raw_body.encode('utf-8'), hashlib.sha256).hexdigest()

        with patch('razorpay.Client') as mock_client_cls:
            mock_client = MagicMock()
            # utility.verify_webhook_signature passes
            mock_client_cls.return_value = mock_client

            res = self.client.post(
                reverse('razorpay_webhook'),
                data=raw_body,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=sig
            )
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()['status'], 'cancelled_flagged_for_refund')

            self.order.refresh_from_db()
            # MUST NOT reopen to PROCESSING
            self.assertEqual(self.order.status, 'CANCELLED')
            self.assertEqual(self.order.payment_status, 'REFUND_PENDING')
            self.assertEqual(self.order.razorpay_payment_id, 'pay_mock_delayed_wh')

            # Verify reconciliation audit note was created
            history = OrderStatusHistory.objects.filter(order=self.order).last()
            self.assertIn('Flagged for reconciliation/refund', history.notes)

    def test_webhook_idempotent_on_duplicate_event(self):
        """Duplicate webhook event on an already PAID order returns 200 idempotently."""
        self.order.payment_status = 'PAID'
        self.order.save()

        webhook_secret = TEST_RZP_WEBHOOK_SECRET
        raw_body = '{"event":"payment.captured","payload":{"payment":{"entity":{"order_id":"order_rzp_mock_123","id":"pay_mock_dup","amount":150000,"currency":"INR"}}}}'
        sig = hmac.new(webhook_secret.encode('utf-8'), raw_body.encode('utf-8'), hashlib.sha256).hexdigest()

        with patch('razorpay.Client') as mock_client_cls:
            mock_client = MagicMock()
            mock_client_cls.return_value = mock_client

            res = self.client.post(
                reverse('razorpay_webhook'),
                data=raw_body,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=sig
            )
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()['status'], 'already_paid')

    # ==========================================================================
    # PRIORITY 3: SHIPMENT TRACKING SAFETY TESTS
    # ==========================================================================

    def test_mock_tracking_urls_are_clearly_labeled_simulated(self):
        """Mock tracking does not fabricate real shiprocket.co URLs; uses mock endpoints."""
        service = MockShiprocketService()
        awb_res = service.assign_awb('SR-SHP-MOCK-999')
        self.assertTrue(awb_res['is_mock'])
        self.assertNotIn('https://shiprocket.co/tracking/', awb_res['tracking_url'])
        self.assertIn('mock-logistics.menschoice.in', awb_res['tracking_url'])

    def test_live_service_unverified_tracking_returns_unavailable(self):
        """Live tracking service returns unavailable status if courier response fails/unverified."""
        service = LiveShiprocketService()
        with patch('requests.get') as mock_get:
            mock_get.side_effect = Exception("Connection refused to Shiprocket API")
            track_res = service.track_awb('AWB_TEST_123')
            self.assertFalse(track_res['success'])
            self.assertFalse(track_res['is_mock'])
            self.assertEqual(track_res['current_status'], 'UNAVAILABLE')
            self.assertIn('unavailable', track_res['message'].lower())

    # ==========================================================================
    # PRIORITY 4: RAZORPAY MISSING & PRODUCTION CREDENTIAL GUARD TESTS
    # ==========================================================================

    @override_settings(RAZORPAY_KEY_ID='', RAZORPAY_KEY_SECRET='')
    def test_create_razorpay_order_fails_safely_when_credentials_missing(self):
        """Missing Razorpay key_id/key_secret must return 503 without falling back to dummy keys."""
        self.client.force_login(self.user)
        with patch('razorpay.Client') as mock_client_cls:
            res = self.client.post(
                reverse('create_razorpay_order'),
                data={'order_number': self.order.order_number}
            )
            self.assertEqual(res.status_code, 503)
            self.assertFalse(res.json()['success'])
            self.assertIn('not configured', res.json()['message'].lower())
            mock_client_cls.assert_not_called()

    @override_settings(RAZORPAY_KEY_ID='', RAZORPAY_KEY_SECRET='')
    def test_verify_payment_fails_safely_when_credentials_missing(self):
        """Missing Razorpay credentials must return 503 and never verify against an empty secret."""
        self.client.force_login(self.user)
        res = self.client.post(
            reverse('verify_razorpay_payment'),
            data={
                'order_number': self.order.order_number,
                'razorpay_order_id': self.order.razorpay_order_id,
                'razorpay_payment_id': 'pay_mock_missing_cfg',
                'razorpay_signature': 'any_sig',
            }
        )
        self.assertEqual(res.status_code, 503)
        self.assertFalse(res.json()['success'])
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, 'UNPAID')

    @override_settings(RAZORPAY_WEBHOOK_SECRET='')
    def test_webhook_fails_safely_when_secret_missing(self):
        """Missing RAZORPAY_WEBHOOK_SECRET must return 503 instead of using a hardcoded fallback."""
        res = self.client.post(
            reverse('razorpay_webhook'),
            data='{"event":"payment.captured"}',
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE='any_sig',
        )
        self.assertEqual(res.status_code, 503)
        self.assertEqual(res.json()['status'], 'configuration_error')

    @override_settings(
        DEBUG=False,
        RAZORPAY_KEY_ID='rzp_test_menschoicekey123',
        RAZORPAY_KEY_SECRET='menschoicesecretkey123',
        RAZORPAY_WEBHOOK_SECRET='menschoicewebhooksecret123',
    )
    def test_production_rejects_known_dummy_razorpay_credentials(self):
        """When DEBUG=False, known dummy/placeholder Razorpay credentials must be rejected."""
        self.client.force_login(self.user)
        res_create = self.client.post(
            reverse('create_razorpay_order'),
            data={'order_number': self.order.order_number}
        )
        self.assertEqual(res_create.status_code, 503)

        res_webhook = self.client.post(
            reverse('razorpay_webhook'),
            data='{"event":"payment.captured"}',
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE='any_sig',
        )
        self.assertEqual(res_webhook.status_code, 503)

    def test_verify_payment_mock_prefix_works_when_credentials_configured(self):
        """Mock payment IDs ('pay_mock_') still verify cleanly when gateway fetch fails in mock/test flow."""
        rzp_order_id = self.order.razorpay_order_id
        rzp_payment_id = 'pay_mock_offline_ok_1'
        msg = f"{rzp_order_id}|{rzp_payment_id}".encode('utf-8')
        valid_sig = hmac.new(TEST_RZP_KEY_SECRET.encode('utf-8'), msg, hashlib.sha256).hexdigest()

        with patch('razorpay.Client') as mock_client_cls:
            mock_client = MagicMock()
            mock_client.payment.fetch.side_effect = Exception("Offline mock mode")
            mock_client_cls.return_value = mock_client

            self.client.force_login(self.user)
            res = self.client.post(
                reverse('verify_razorpay_payment'),
                data={
                    'order_number': self.order.order_number,
                    'razorpay_order_id': rzp_order_id,
                    'razorpay_payment_id': rzp_payment_id,
                    'razorpay_signature': valid_sig,
                }
            )
            self.assertEqual(res.status_code, 200)
            self.assertTrue(res.json()['success'])
            self.order.refresh_from_db()
            self.assertEqual(self.order.payment_status, 'PAID')

    @override_settings(RAZORPAY_KEY_ID='', RAZORPAY_KEY_SECRET='')
    def test_cancel_live_paid_order_when_razorpay_unconfigured_does_not_crash(self):
        """Cancelling a live-paid order with missing Razorpay credentials cancels safely and flags staff refund."""
        self.order.status = 'PROCESSING'
        self.order.payment_status = 'PAID'
        self.order.razorpay_payment_id = 'pay_live_real_9999'
        self.order.save()

        self.client.force_login(self.user)
        res = self.client.post(
            reverse('order_cancel', kwargs={'order_number': self.order.order_number}),
            data={'reason': 'Changed mind'},
            content_type='application/json'
        )
        self.assertEqual(res.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'CANCELLED')
        history = OrderStatusHistory.objects.filter(order=self.order, to_status='CANCELLED').last()
        self.assertIsNotNone(history)
        self.assertIn('gateway not configured', history.notes.lower())
        self.assertNotIn('rzp_', history.notes)

    # ==========================================================================
    # PRIORITY 5: GUEST RAZORPAY CHECKOUT & OWNERSHIP ISOLATION TESTS
    # ==========================================================================

    def test_guest_cannot_create_order_or_access_razorpay_even_with_session(self):
        """Unauthenticated guests cannot create orders or initiate/verify Razorpay payments even with session['guest_orders']."""
        guest_client = Client()
        order_res = guest_client.post(
            reverse('order_create'),
            data={
                'email': 'guest_pay@menschoice.in',
                'payment_method': 'RAZORPAY',
                'address': {
                    'full_name': 'Guest Buyer',
                    'phone': '9876543210',
                    'address_line1': '12 MG Road',
                    'city': 'Bengaluru',
                    'state': 'Karnataka',
                    'pincode': '560001',
                },
                'items': [{'product_id': self.product.id, 'quantity': 1, 'size': '32'}],
            },
            content_type='application/json',
        )
        self.assertEqual(order_res.status_code, 401)
        self.assertFalse(User.objects.filter(email='guest_pay@menschoice.in').exists())

        # Even if a legacy guest order number is placed in session['guest_orders'], payment endpoints return 401
        session = guest_client.session
        session['guest_orders'] = [self.order.order_number]
        session.save()

        with patch('razorpay.Client') as mock_client_cls:
            create_res = guest_client.post(
                reverse('create_razorpay_order'),
                data={'order_number': self.order.order_number},
                content_type='application/json',
            )
            self.assertEqual(create_res.status_code, 401)

            verify_res = guest_client.post(
                reverse('verify_razorpay_payment'),
                data={
                    'order_number': self.order.order_number,
                    'razorpay_order_id': self.order.razorpay_order_id,
                    'razorpay_payment_id': 'pay_mock_guest_001',
                    'razorpay_signature': 'sig',
                },
                content_type='application/json',
            )
            self.assertEqual(verify_res.status_code, 401)
            mock_client_cls.assert_not_called()

        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, 'UNPAID')

    def test_unauthenticated_without_guest_session_cannot_access_razorpay_endpoints(self):
        """Anonymous caller without order in session['guest_orders'] must be rejected with 401."""
        guest_user = User.objects.create_user(username='g_user_999', email='g999@menschoice.in')
        guest_user.set_unusable_password()
        guest_user.save()
        guest_order = Order.objects.create(
            user=guest_user,
            order_number='MC-ORD-GUEST-NO-SESS',
            subtotal=Decimal('1500.00'),
            delivery_charge=Decimal('0.00'),
            discount=Decimal('0.00'),
            total_amount=Decimal('1500.00'),
            status='AWAITING_PAYMENT',
            payment_status='UNPAID',
            payment_method='RAZORPAY',
            razorpay_order_id='order_rzp_existing_999',
            shipping_name='Hidden Guest',
            shipping_phone='9811112222',
            shipping_pincode='560001',
            shipping_city='Bengaluru',
            shipping_state='Karnataka',
            shipping_address='Hidden Street',
        )

        anon_client = Client()
        with patch('razorpay.Client') as mock_client_cls:
            res_create = anon_client.post(
                reverse('create_razorpay_order'),
                data={'order_number': guest_order.order_number},
                content_type='application/json',
            )
            self.assertEqual(res_create.status_code, 401)
            self.assertNotIn('customer_email', res_create.json())

            res_verify = anon_client.post(
                reverse('verify_razorpay_payment'),
                data={
                    'order_number': guest_order.order_number,
                    'razorpay_order_id': guest_order.razorpay_order_id,
                    'razorpay_payment_id': 'pay_mock_hijack',
                    'razorpay_signature': 'bad_sig',
                },
                content_type='application/json',
            )
            self.assertEqual(res_verify.status_code, 401)
            mock_client_cls.assert_not_called()

        guest_order.refresh_from_db()
        self.assertEqual(guest_order.payment_status, 'UNPAID')
        self.assertEqual(guest_order.razorpay_order_id, 'order_rzp_existing_999')

    def test_authenticated_non_owner_cannot_initiate_or_verify_another_users_order(self):
        """Authenticated user cannot initiate or verify Razorpay payment for another user's order."""
        other_user = User.objects.create_user(
            username='other_shopper_02',
            email='other2@menschoice.in',
            password='testpassword123',
        )
        self.client.force_login(other_user)
        with patch('razorpay.Client') as mock_client_cls:
            res_create = self.client.post(
                reverse('create_razorpay_order'),
                data={'order_number': self.order.order_number},
                content_type='application/json',
            )
            self.assertEqual(res_create.status_code, 404)

            res_verify = self.client.post(
                reverse('verify_razorpay_payment'),
                data={
                    'order_number': self.order.order_number,
                    'razorpay_order_id': self.order.razorpay_order_id,
                    'razorpay_payment_id': 'pay_mock_other_user',
                    'razorpay_signature': 'any_sig',
                },
                content_type='application/json',
            )
            self.assertEqual(res_verify.status_code, 404)
            mock_client_cls.assert_not_called()

        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, 'UNPAID')

    # ==========================================================================
    # PRIORITY 6: RAZORPAY TEST MODE ENFORCEMENT & FAILURE/RETRY SYNC TESTS
    # ==========================================================================

    @override_settings(
        RAZORPAY_TEST_MODE_ONLY=True,
        RAZORPAY_KEY_ID='rzp_live_blocked_key_123',
        RAZORPAY_KEY_SECRET='live_secret_blocked_123',
    )
    def test_live_razorpay_keys_are_blocked_in_test_mode_only(self):
        """Live rzp_live_ credentials must fail closed (503) when RAZORPAY_TEST_MODE_ONLY is enabled."""
        self.client.force_login(self.user)
        with patch('razorpay.Client') as mock_client_cls:
            res = self.client.post(
                reverse('create_razorpay_order'),
                data={'order_number': self.order.order_number},
                content_type='application/json',
            )
            self.assertEqual(res.status_code, 503)
            self.assertFalse(res.json()['success'])
            mock_client_cls.assert_not_called()

    def test_verify_payment_rejects_failed_gateway_status_and_marks_failed(self):
        """If Razorpay payment entity reports status='failed', backend must reject and mark FAILED."""
        rzp_order_id = self.order.razorpay_order_id
        rzp_payment_id = 'pay_mock_failed_card_01'
        msg = f"{rzp_order_id}|{rzp_payment_id}".encode('utf-8')
        valid_sig = hmac.new(TEST_RZP_KEY_SECRET.encode('utf-8'), msg, hashlib.sha256).hexdigest()

        with patch('razorpay.Client') as mock_client_cls:
            mock_client = MagicMock()
            mock_client.payment.fetch.return_value = {
                'id': rzp_payment_id,
                'order_id': rzp_order_id,
                'amount': 150000,
                'currency': 'INR',
                'status': 'failed',
            }
            mock_client_cls.return_value = mock_client

            self.client.force_login(self.user)
            res = self.client.post(
                reverse('verify_razorpay_payment'),
                data={
                    'order_number': self.order.order_number,
                    'razorpay_order_id': rzp_order_id,
                    'razorpay_payment_id': rzp_payment_id,
                    'razorpay_signature': valid_sig,
                },
                content_type='application/json',
            )
            self.assertEqual(res.status_code, 400)
            self.assertFalse(res.json()['success'])

        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, 'FAILED')
        self.assertEqual(self.order.status, 'PENDING_PAYMENT')

    def test_verify_payment_logs_status_history_and_rejects_order_id_mismatch(self):
        """Mismatched razorpay_order_id is rejected; valid verification logs OrderStatusHistory."""
        self.client.force_login(self.user)

        # Mismatched razorpay_order_id
        bad_order_id = 'order_rzp_wrong_999'
        bad_pay_id = 'pay_mock_mismatch_01'
        bad_sig = hmac.new(
            TEST_RZP_KEY_SECRET.encode('utf-8'),
            f"{bad_order_id}|{bad_pay_id}".encode('utf-8'),
            hashlib.sha256,
        ).hexdigest()
        res_bad = self.client.post(
            reverse('verify_razorpay_payment'),
            data={
                'order_number': self.order.order_number,
                'razorpay_order_id': bad_order_id,
                'razorpay_payment_id': bad_pay_id,
                'razorpay_signature': bad_sig,
            },
            content_type='application/json',
        )
        self.assertEqual(res_bad.status_code, 400)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, 'UNPAID')

        # Valid retry payment after mismatch succeeds and logs history
        good_order_id = self.order.razorpay_order_id
        good_pay_id = 'pay_mock_retry_ok_01'
        good_sig = hmac.new(
            TEST_RZP_KEY_SECRET.encode('utf-8'),
            f"{good_order_id}|{good_pay_id}".encode('utf-8'),
            hashlib.sha256,
        ).hexdigest()
        with patch('razorpay.Client') as mock_client_cls:
            mock_client = MagicMock()
            mock_client.payment.fetch.return_value = {
                'id': good_pay_id,
                'order_id': good_order_id,
                'amount': 150000,
                'currency': 'INR',
                'status': 'captured',
            }
            mock_client_cls.return_value = mock_client
            res_ok = self.client.post(
                reverse('verify_razorpay_payment'),
                data={
                    'order_number': self.order.order_number,
                    'razorpay_order_id': good_order_id,
                    'razorpay_payment_id': good_pay_id,
                    'razorpay_signature': good_sig,
                },
                content_type='application/json',
            )
            self.assertEqual(res_ok.status_code, 200)
            self.assertTrue(res_ok.json()['success'])

        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, 'PAID')
        self.assertEqual(self.order.status, 'PROCESSING')
        history = OrderStatusHistory.objects.filter(order=self.order, to_status='PROCESSING').last()
        self.assertIsNotNone(history)
        self.assertEqual(history.from_status, 'PENDING_PAYMENT')

    def test_webhook_payment_failed_marks_unpaid_order_failed_without_downgrading_paid(self):
        """payment.failed webhook updates UNPAID orders to FAILED but never downgrades PAID orders."""
        webhook_secret = TEST_RZP_WEBHOOK_SECRET
        raw_body = (
            '{"event":"payment.failed","payload":{"payment":{"entity":'
            '{"order_id":"order_rzp_mock_123","id":"pay_mock_fail_wh","amount":150000,'
            '"currency":"INR","error_description":"Card declined in test mode"}}}}'
        )
        sig = hmac.new(webhook_secret.encode('utf-8'), raw_body.encode('utf-8'), hashlib.sha256).hexdigest()

        with patch('razorpay.Client') as mock_client_cls:
            mock_client = MagicMock()
            mock_client_cls.return_value = mock_client

            res = self.client.post(
                reverse('razorpay_webhook'),
                data=raw_body,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=sig,
            )
            self.assertEqual(res.status_code, 200)
            self.order.refresh_from_db()
            self.assertEqual(self.order.payment_status, 'FAILED')
            self.assertEqual(self.order.status, 'PENDING_PAYMENT')

            # Already PAID order must ignore delayed payment.failed event
            self.order.payment_status = 'PAID'
            self.order.status = 'PROCESSING'
            self.order.save()

            res_paid = self.client.post(
                reverse('razorpay_webhook'),
                data=raw_body,
                content_type='application/json',
                HTTP_X_RAZORPAY_SIGNATURE=sig,
            )
            self.assertEqual(res_paid.status_code, 200)
            self.order.refresh_from_db()
            self.assertEqual(self.order.payment_status, 'PAID')
            self.assertEqual(self.order.status, 'PROCESSING')
