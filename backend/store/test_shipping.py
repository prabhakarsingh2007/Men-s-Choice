"""
MEN'S CHOICE — Automated Test Suite for Phase 2B Shipping & Tracking API
Tests all serviceability, admin shipment booking, customer tracking,
webhook security, status transitions, and mock-mode zero-network safety.
"""

from decimal import Decimal
from unittest.mock import patch, MagicMock
from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from django.urls import reverse
from store.models import Category, Product, ProductVariant, Order, OrderItem, OrderStatusHistory
from store.shiprocket import get_shiprocket_service, MockShiprocketService


class ShippingApiTests(TestCase):
    def setUp(self):
        # 1. Create Staff User
        self.staff_user = User.objects.create_user(
            username='staff_admin',
            email='staff@menschoice.in',
            password='testpassword123',
            is_staff=True
        )

        # 2. Create Regular Customer Users
        self.customer_user = User.objects.create_user(
            username='customer_one',
            email='cust1@menschoice.in',
            password='testpassword123'
        )
        self.other_customer = User.objects.create_user(
            username='customer_two',
            email='cust2@menschoice.in',
            password='testpassword123'
        )

        # 3. Create Sample Catalog & Order
        self.category = Category.objects.create(name='Denim Jeans', slug='denim-jeans')
        self.product = Product.objects.create(
            name='Slim Fit Vintage Denim',
            slug='slim-fit-vintage-denim',
            price=Decimal('1999.00'),
            category=self.category
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            size='32',
            color_name='Indigo',
            stock_quantity=50
        )

        # Create Standard Customer Order (COD, confirmed processing)
        self.order = Order.objects.create(
            user=self.customer_user,
            order_number='MC-ORD-TEST-1001',
            subtotal=Decimal('1999.00'),
            delivery_charge=Decimal('0.00'),
            discount=Decimal('0.00'),
            total_amount=Decimal('1999.00'),
            status='PROCESSING',
            payment_status='UNPAID',
            payment_method='COD',
            shipping_name='Test Customer',
            shipping_phone='9876543210',
            shipping_pincode='560001',
            shipping_city='Bengaluru',
            shipping_state='Karnataka',
            shipping_address='Flat 4B, MG Road, Bengaluru - 560001',
            expected_delivery_range='3–5 Business Days'
        )
        OrderItem.objects.create(
            order=self.order,
            product=self.product,
            product_name=self.product.name,
            size='32',
            color='Indigo',
            unit_price=Decimal('1999.00'),
            quantity=1
        )

    # --------------------------------------------------------------------------
    # 1. SERVICEABILITY ENDPOINT TESTS
    # --------------------------------------------------------------------------
    def test_serviceability_valid_pincode(self):
        url = reverse('shipping_serviceability') + '?pincode=560001'
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data['success'])
        self.assertTrue(data['is_serviceable'])
        self.assertEqual(data['pincode'], '560001')
        self.assertGreater(len(data['available_couriers']), 0)
        self.assertIn('estimated_delivery', data)

    def test_serviceability_invalid_pincode(self):
        invalid_pins = ['', '123', 'abcdef', '012345', '1234567']
        for pin in invalid_pins:
            url = reverse('shipping_serviceability') + f'?pincode={pin}'
            response = self.client.get(url)
            self.assertEqual(response.status_code, 400, f"Expected 400 for PIN: {pin}")
            data = response.json()
            self.assertFalse(data['success'])

    def test_serviceability_fallback_when_no_couriers_returned(self):
        """When Shiprocket returns no couriers, internal delivery fallback must return 200 without KeyError."""
        mock_service = MagicMock()
        mock_service.check_serviceability.return_value = {
            'success': False,
            'message': 'No couriers available',
            'available_couriers': []
        }

        with patch('store.views.get_shiprocket_service', return_value=mock_service):
            url = reverse('shipping_serviceability') + '?pincode=560001'
            response = self.client.get(url)

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data['success'])
        self.assertTrue(data['is_serviceable'])
        self.assertEqual(data['pincode'], '560001')
        self.assertIsInstance(data['estimated_days'], int)
        self.assertGreater(data['estimated_days'], 0)
        self.assertTrue(data['expected_delivery_range'])
        self.assertTrue(data['delivery_estimate_text'])
        self.assertTrue(data['estimated_delivery'])
        self.assertEqual(len(data['available_couriers']), 1)

    def test_serviceability_fallback_when_provider_raises_exception(self):
        """When Shiprocket client raises an error, fallback must return 200 cleanly without KeyError."""
        mock_service = MagicMock()
        mock_service.check_serviceability.side_effect = RuntimeError("Shiprocket timeout")

        with patch('store.views.get_shiprocket_service', return_value=mock_service):
            url = reverse('shipping_serviceability') + '?pincode=110001'
            response = self.client.get(url)

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data['success'])
        self.assertTrue(data['is_serviceable'])
        self.assertEqual(data['pincode'], '110001')
        self.assertIsInstance(data['estimated_days'], int)
        self.assertGreater(data['estimated_days'], 0)
        self.assertTrue(data['expected_delivery_range'])
        self.assertTrue(data['delivery_estimate_text'])
        self.assertEqual(len(data['available_couriers']), 1)

    # --------------------------------------------------------------------------
    # 2. ADMIN SHIPMENT ENDPOINT TESTS & STATUS CORRECTNESS
    # --------------------------------------------------------------------------
    def test_admin_ship_unauthenticated_rejected(self):
        url = reverse('admin_shiprocket_ship', kwargs={'order_number': self.order.order_number})
        response = self.client.post(url)
        self.assertEqual(response.status_code, 401)

    def test_admin_ship_non_staff_forbidden(self):
        self.client.force_login(self.customer_user)
        url = reverse('admin_shiprocket_ship', kwargs={'order_number': self.order.order_number})
        response = self.client.post(url)
        self.assertEqual(response.status_code, 403)

    def test_admin_ship_success_and_status_rule(self):
        """
        Critical Rule: Generating shipment/AWB must NOT mark order as SHIPPED.
        Order must remain in PROCESSING awaiting courier pickup.
        """
        self.client.force_login(self.staff_user)
        url = reverse('admin_shiprocket_ship', kwargs={'order_number': self.order.order_number})
        response = self.client.post(url)
        self.assertEqual(response.status_code, 200)

        data = response.json()
        self.assertTrue(data['success'])

        # Refresh order from DB
        self.order.refresh_from_db()
        self.assertTrue(self.order.shiprocket_awb)
        self.assertTrue(self.order.shiprocket_shipment_id)
        self.assertTrue(self.order.shiprocket_courier_name)

        # Status must NOT be SHIPPED yet!
        self.assertEqual(self.order.status, 'PROCESSING')
        self.assertNotEqual(self.order.status, 'SHIPPED')

        # Check OrderStatusHistory has audit entry
        history_entry = self.order.status_history.latest('created_at')
        self.assertIn('Shiprocket shipment created', history_entry.notes)

    def test_admin_ship_idempotent(self):
        """Repeated shipment creation requests must not duplicate shipments."""
        self.client.force_login(self.staff_user)
        url = reverse('admin_shiprocket_ship', kwargs={'order_number': self.order.order_number})

        # 1st call
        res1 = self.client.post(url)
        self.assertEqual(res1.status_code, 200)
        self.order.refresh_from_db()
        initial_awb = self.order.shiprocket_awb

        # 2nd call
        res2 = self.client.post(url)
        self.assertEqual(res2.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.shiprocket_awb, initial_awb)
        self.assertIn('already exists', res2.json()['message'])

    def test_admin_ship_cancelled_order_rejected(self):
        self.order.status = 'CANCELLED'
        self.order.save()

        self.client.force_login(self.staff_user)
        url = reverse('admin_shiprocket_ship', kwargs={'order_number': self.order.order_number})
        response = self.client.post(url)
        self.assertEqual(response.status_code, 400)
        self.assertIn('cancelled', response.json()['message'].lower())

    def test_admin_ship_unpaid_prepaid_order_rejected(self):
        self.order.payment_method = 'RAZORPAY'
        self.order.payment_status = 'UNPAID'
        self.order.save()

        self.client.force_login(self.staff_user)
        url = reverse('admin_shiprocket_ship', kwargs={'order_number': self.order.order_number})
        response = self.client.post(url)
        self.assertEqual(response.status_code, 400)
        self.assertIn('unpaid', response.json()['message'].lower())

    # --------------------------------------------------------------------------
    # 3. CUSTOMER TRACKING ENDPOINT TESTS
    # --------------------------------------------------------------------------
    def test_customer_tracking_no_shipment_yet(self):
        self.client.force_login(self.customer_user)
        url = reverse('order_tracking', kwargs={'order_number': self.order.order_number})
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data['success'])
        self.assertFalse(data['has_shipment'])
        self.assertIn('being prepared', data['message'])

    def test_customer_tracking_ownership_enforced(self):
        # Book shipment first
        self.order.shiprocket_awb = 'MC-AWB-TEST-999'
        self.order.shiprocket_shipment_id = 'SR-SHP-TEST-999'
        self.order.shiprocket_courier_name = 'Delhivery Express'
        self.order.save()

        url = reverse('order_tracking', kwargs={'order_number': self.order.order_number})

        # 1. Owner customer can view
        self.client.force_login(self.customer_user)
        res_owner = self.client.get(url)
        self.assertEqual(res_owner.status_code, 200)
        self.assertTrue(res_owner.json()['has_shipment'])
        self.assertEqual(res_owner.json()['awb_code'], 'MC-AWB-TEST-999')

        # 2. Other customer is forbidden
        self.client.force_login(self.other_customer)
        res_other = self.client.get(url)
        self.assertEqual(res_other.status_code, 403)

        # 3. Staff can view any order
        self.client.force_login(self.staff_user)
        res_staff = self.client.get(url)
        self.assertEqual(res_staff.status_code, 200)

    # --------------------------------------------------------------------------
    # 4. MOCK MODE ZERO-NETWORK GUARANTEE
    # --------------------------------------------------------------------------
    def test_mock_mode_zero_network_calls(self):
        service = get_shiprocket_service()
        self.assertIsInstance(service, MockShiprocketService)

        # Test all mock methods
        srv = service.check_serviceability('560001', '110001')
        self.assertTrue(srv['success'])

        ord_res = service.create_adhoc_order(self.order)
        self.assertTrue(ord_res['success'])
        self.assertTrue(ord_res.get('is_mock'))

        awb_res = service.assign_awb(ord_res['shiprocket_shipment_id'])
        self.assertTrue(awb_res['success'])
        self.assertTrue(awb_res.get('is_mock'))

        trk_res = service.track_awb(awb_res['awb_code'])
        self.assertTrue(trk_res['success'])
        self.assertTrue(trk_res.get('is_mock'))

        cnl_res = service.cancel_shipment(ord_res['shiprocket_order_id'])
        self.assertTrue(cnl_res['success'])

    # --------------------------------------------------------------------------
    # 5. WEBHOOK ENDPOINT SECURITY & STATUS TRANSITION TESTS
    # --------------------------------------------------------------------------
    @override_settings(SHIPROCKET_WEBHOOK_TOKEN='')
    def test_webhook_fails_closed_when_token_unconfigured(self):
        """Missing or empty SHIPROCKET_WEBHOOK_TOKEN must reject requests without updating orders."""
        self.order.shiprocket_awb = 'MC-AWB-WH-UNCFG'
        self.order.status = 'PROCESSING'
        self.order.save()

        url = reverse('shiprocket_webhook')
        payload = {'awb': 'MC-AWB-WH-UNCFG', 'current_status': 'DELIVERED'}

        res_no_hdr = self.client.post(url, data=payload, content_type='application/json')
        self.assertEqual(res_no_hdr.status_code, 503)
        self.assertFalse(res_no_hdr.json().get('success'))

        res_with_hdr = self.client.post(
            url,
            data=payload,
            content_type='application/json',
            HTTP_X_SHIPROCKET_TOKEN='any_supplied_token'
        )
        self.assertEqual(res_with_hdr.status_code, 503)
        self.assertFalse(res_with_hdr.json().get('success'))

        with override_settings(SHIPROCKET_WEBHOOK_TOKEN='   '):
            res_ws = self.client.post(
                url,
                data=payload,
                content_type='application/json',
                HTTP_X_SHIPROCKET_TOKEN='   '
            )
            self.assertEqual(res_ws.status_code, 503)

        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'PROCESSING')

    @override_settings(SHIPROCKET_WEBHOOK_TOKEN='secret_webhook_token_123')
    def test_webhook_authentication(self):
        url = reverse('shiprocket_webhook')

        # 1. Missing token rejected
        res_no_tok = self.client.post(url, data={'awb': '123'}, content_type='application/json')
        self.assertEqual(res_no_tok.status_code, 401)
        self.assertNotIn('secret_webhook_token_123', res_no_tok.content.decode('utf-8'))

        # 2. Invalid header token rejected
        res_bad_tok = self.client.post(
            url,
            data={'awb': '123'},
            content_type='application/json',
            HTTP_X_SHIPROCKET_TOKEN='wrong_token'
        )
        self.assertEqual(res_bad_tok.status_code, 401)
        self.assertNotIn('secret_webhook_token_123', res_bad_tok.content.decode('utf-8'))

        # 3. Invalid query token rejected
        res_bad_query = self.client.post(
            url + '?token=wrong_token',
            data={'awb': '123'},
            content_type='application/json'
        )
        self.assertEqual(res_bad_query.status_code, 401)
        self.assertNotIn('secret_webhook_token_123', res_bad_query.content.decode('utf-8'))

        # 4. Valid token accepted
        res_ok_tok = self.client.post(
            url,
            data={'awb': 'NON_EXISTENT_AWB', 'current_status': 'IN_TRANSIT'},
            content_type='application/json',
            HTTP_X_SHIPROCKET_TOKEN='secret_webhook_token_123'
        )
        self.assertEqual(res_ok_tok.status_code, 200)

    @override_settings(SHIPROCKET_WEBHOOK_TOKEN='secret_webhook_token_123')
    def test_webhook_status_transition_pipeline(self):
        self.order.shiprocket_awb = 'MC-AWB-WH-101'
        self.order.status = 'PROCESSING'
        self.order.save()

        url = reverse('shiprocket_webhook')
        headers = {'HTTP_X_SHIPROCKET_TOKEN': 'secret_webhook_token_123'}

        # Event 1: PICKED UP -> Order becomes SHIPPED
        payload_pickup = {
            'awb': 'MC-AWB-WH-101',
            'current_status': 'PICKED UP',
            'courier_name': 'Blue Dart',
            'location': 'Bengaluru Hub'
        }
        res1 = self.client.post(url, data=payload_pickup, content_type='application/json', **headers)
        self.assertEqual(res1.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'SHIPPED')
        self.assertEqual(self.order.shiprocket_courier_name, 'Blue Dart')

        # Event 2: OUT FOR DELIVERY -> Order becomes OUT_FOR_DELIVERY
        payload_ofd = {
            'awb': 'MC-AWB-WH-101',
            'current_status': 'OUT FOR DELIVERY',
            'location': 'Indiranagar Depot'
        }
        res2 = self.client.post(url, data=payload_ofd, content_type='application/json', **headers)
        self.assertEqual(res2.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'OUT_FOR_DELIVERY')

        # Event 3: DELIVERED -> Order becomes DELIVERED
        payload_del = {
            'awb': 'MC-AWB-WH-101',
            'current_status': 'DELIVERED',
            'location': 'Customer Doorstep'
        }
        res3 = self.client.post(url, data=payload_del, content_type='application/json', **headers)
        self.assertEqual(res3.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'DELIVERED')

        # Event 4: Retrograde out-of-order event (e.g. late 'IN TRANSIT') -> Ignored!
        payload_late = {
            'awb': 'MC-AWB-WH-101',
            'current_status': 'IN TRANSIT',
            'location': 'Hub 2'
        }
        res4 = self.client.post(url, data=payload_late, content_type='application/json', **headers)
        self.assertEqual(res4.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'DELIVERED', "Delivered order must not regress to SHIPPED")

    @override_settings(SHIPROCKET_WEBHOOK_TOKEN='secret_webhook_token_123')
    def test_webhook_cancelled_order_untouched(self):
        self.order.shiprocket_awb = 'MC-AWB-WH-CANCEL'
        self.order.status = 'CANCELLED'
        self.order.save()

        url = reverse('shiprocket_webhook')
        payload = {'awb': 'MC-AWB-WH-CANCEL', 'current_status': 'IN_TRANSIT'}
        res = self.client.post(
            url,
            data=payload,
            content_type='application/json',
            HTTP_X_SHIPROCKET_TOKEN='secret_webhook_token_123'
        )
        self.assertEqual(res.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'CANCELLED')
        self.assertFalse(res.json().get('status_changed'))

    @override_settings(SHIPROCKET_WEBHOOK_TOKEN='secret_webhook_token_123')
    def test_webhook_duplicate_events_idempotent(self):
        """Duplicate webhook deliveries must not duplicate status history or re-trigger transitions."""
        self.order.shiprocket_awb = 'MC-AWB-DUP-TEST'
        self.order.status = 'PROCESSING'
        self.order.save()

        url = reverse('shiprocket_webhook')
        headers = {'HTTP_X_SHIPROCKET_TOKEN': 'secret_webhook_token_123'}
        payload = {'awb': 'MC-AWB-DUP-TEST', 'current_status': 'PICKED UP'}

        # 1st Event Delivery
        res1 = self.client.post(url, data=payload, content_type='application/json', **headers)
        self.assertEqual(res1.status_code, 200)
        self.assertTrue(res1.json().get('status_changed'))
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'SHIPPED')
        initial_history_count = self.order.status_history.count()

        # 2nd Duplicate Event Delivery
        res2 = self.client.post(url, data=payload, content_type='application/json', **headers)
        self.assertEqual(res2.status_code, 200)
        self.assertFalse(res2.json().get('status_changed'))
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'SHIPPED')
        self.assertEqual(self.order.status_history.count(), initial_history_count, "Duplicate webhook must not append duplicate history records")

    @override_settings(SHIPROCKET_WEBHOOK_TOKEN='secret_webhook_token_123')
    def test_webhook_delivered_order_protection(self):
        """An already DELIVERED order must never regress or reopen via webhook scans."""
        self.order.shiprocket_awb = 'MC-AWB-DELIV-PROT'
        self.order.status = 'DELIVERED'
        self.order.shiprocket_status = 'DELIVERED'
        self.order.save()

        url = reverse('shiprocket_webhook')
        headers = {'HTTP_X_SHIPROCKET_TOKEN': 'secret_webhook_token_123'}

        # Attempt to deliver earlier scan (e.g. OUT FOR DELIVERY or PICKED UP)
        payload = {'awb': 'MC-AWB-DELIV-PROT', 'current_status': 'OUT FOR DELIVERY'}
        res = self.client.post(url, data=payload, content_type='application/json', **headers)
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.json().get('status_changed'))

        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'DELIVERED')
        self.assertEqual(self.order.shiprocket_status, 'DELIVERED')

    @override_settings(SHIPROCKET_WEBHOOK_TOKEN='secret_webhook_token_123')
    def test_webhook_payment_status_independence(self):
        """Shipping webhooks must never alter order payment_status."""
        self.order.shiprocket_awb = 'MC-AWB-PAY-INDEP'
        self.order.status = 'PROCESSING'
        self.order.payment_status = 'UNPAID'
        self.order.payment_method = 'COD'
        self.order.save()

        url = reverse('shiprocket_webhook')
        headers = {'HTTP_X_SHIPROCKET_TOKEN': 'secret_webhook_token_123'}

        # Transition to DELIVERED
        payload = {'awb': 'MC-AWB-PAY-INDEP', 'current_status': 'DELIVERED'}
        res = self.client.post(url, data=payload, content_type='application/json', **headers)
        self.assertEqual(res.status_code, 200)

        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'DELIVERED')
        self.assertEqual(self.order.payment_status, 'UNPAID', "Payment status must remain independent from logistics webhook transitions")

    def test_guest_order_tracking_authorization(self):
        """Guest order tracking must enforce session or phone/email verification."""
        guest_user = User.objects.create_user(
            username='guest_buyer_9901',
            email='guest@example.com'
        )
        guest_user.set_unusable_password()
        guest_user.save()

        guest_order = Order.objects.create(
            user=guest_user,
            order_number='MC-ORD-GUEST-9901',
            subtotal=Decimal('999.00'),
            delivery_charge=Decimal('0.00'),
            discount=Decimal('0.00'),
            total_amount=Decimal('999.00'),
            status='PROCESSING',
            payment_status='UNPAID',
            payment_method='COD',
            shipping_name='Guest Buyer',
            shipping_phone='9811122233',
            shipping_pincode='110001',
            shipping_city='New Delhi',
            shipping_state='Delhi',
            shipping_address='Connaught Place',
            shiprocket_awb='MC-AWB-GUEST-01'
        )

        url = reverse('order_tracking', kwargs={'order_number': guest_order.order_number})

        # 1. Unauthenticated requester without session or query credentials -> 401 Unauthorized
        res_anon = self.client.get(url)
        self.assertEqual(res_anon.status_code, 401)

        # 2. Unauthenticated requester with matching phone verification -> 200 OK
        res_phone = self.client.get(url + '?phone=9811122233')
        self.assertEqual(res_phone.status_code, 200)
        self.assertTrue(res_phone.json()['has_shipment'])

        # 3. Unauthenticated requester with mismatched phone verification -> 401 Unauthorized
        res_wrong_phone = self.client.get(url + '?phone=9999999999')
        self.assertEqual(res_wrong_phone.status_code, 401)

        # 4. Requester with guest session authorization -> 200 OK
        session = self.client.session
        session['guest_orders'] = [guest_order.order_number]
        session.save()

        res_session = self.client.get(url)
        self.assertEqual(res_session.status_code, 200)
        self.assertEqual(res_session.json()['order_number'], guest_order.order_number)

    def test_tracking_data_privacy(self):
        """Tracking endpoint must never leak sensitive phone, address, or payment credentials."""
        self.client.force_login(self.customer_user)
        self.order.shiprocket_awb = 'MC-AWB-PRIVACY-01'
        self.order.save()

        url = reverse('order_tracking', kwargs={'order_number': self.order.order_number})
        res = self.client.get(url)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        # Sensitive customer PII must NOT be present in tracking response
        self.assertNotIn('shipping_phone', data)
        self.assertNotIn('shipping_address', data)
        self.assertNotIn('customer_email', data)
        self.assertNotIn('razorpay_order_id', data)
        self.assertNotIn('razorpay_payment_id', data)
        self.assertNotIn('razorpay_signature', data)

        # Permitted logistics fields must be present
        self.assertIn('destination_city', data)
        self.assertIn('destination_pincode', data)
        self.assertIn('is_simulated', data)
        self.assertTrue(data['is_simulated'])

    def test_cod_versus_unpaid_prepaid_dispatch(self):
        """COD orders can be booked while unpaid; Prepaid orders require verified payment."""
        self.client.force_login(self.staff_user)

        # Case A: COD Order (UNPAID) -> Can be dispatched
        self.order.payment_method = 'COD'
        self.order.payment_status = 'UNPAID'
        self.order.shiprocket_awb = ''
        self.order.save()

        url = reverse('admin_shiprocket_ship', kwargs={'order_number': self.order.order_number})
        res_cod = self.client.post(url)
        self.assertEqual(res_cod.status_code, 200)
        self.assertTrue(res_cod.json()['success'])

        # Case B: Prepaid Order (UNPAID) -> Booking blocked
        prepaid_order = Order.objects.create(
            user=self.customer_user,
            order_number='MC-ORD-PREPAID-TEST',
            subtotal=Decimal('1500.00'),
            delivery_charge=Decimal('0.00'),
            discount=Decimal('0.00'),
            total_amount=Decimal('1500.00'),
            status='AWAITING_PAYMENT',
            payment_status='UNPAID',
            payment_method='RAZORPAY',
            shipping_name='Test Prepaid',
            shipping_phone='9876543210',
            shipping_pincode='560001',
            shipping_city='Bengaluru',
            shipping_state='Karnataka',
            shipping_address='Indiranagar'
        )
        url_prepaid = reverse('admin_shiprocket_ship', kwargs={'order_number': prepaid_order.order_number})
        res_prepaid_unpaid = self.client.post(url_prepaid)
        self.assertEqual(res_prepaid_unpaid.status_code, 400)
        self.assertIn('unpaid', res_prepaid_unpaid.json()['message'].lower())

        # Case C: Prepaid Order (PAID) -> Booking permitted
        prepaid_order.payment_status = 'PAID'
        prepaid_order.status = 'PROCESSING'
        prepaid_order.save()

        res_prepaid_paid = self.client.post(url_prepaid)
        self.assertEqual(res_prepaid_paid.status_code, 200)
        self.assertTrue(res_prepaid_paid.json()['success'])

    # --------------------------------------------------------------------------
    # 6. ORDER DETAIL VIEW AUTHORIZATION & PRIVACY TESTS (BLOCKER B-04)
    # --------------------------------------------------------------------------
    def test_order_detail_registered_owner_access(self):
        """Authenticated owner can access their order details."""
        self.client.force_login(self.customer_user)
        url = reverse('order_detail', kwargs={'order_number': self.order.order_number})
        res = self.client.get(url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['order']['order_number'], self.order.order_number)

    def test_order_detail_unauthorized_customer_forbidden(self):
        """Authenticated user who does not own the order is forbidden (403)."""
        self.client.force_login(self.other_customer)
        url = reverse('order_detail', kwargs={'order_number': self.order.order_number})
        res = self.client.get(url)
        self.assertEqual(res.status_code, 403)
        self.assertIn('permission', res.json()['message'].lower())

    def test_order_detail_anonymous_unauthorized_rejected(self):
        """Unauthenticated user with only an order number is strictly rejected (401)."""
        url = reverse('order_detail', kwargs={'order_number': self.order.order_number})
        res = self.client.get(url)
        self.assertEqual(res.status_code, 401)
        self.assertTrue(any(phrase in res.json()['message'].lower() for phrase in ['log in', 'authentication required']))

    def test_order_detail_guest_authorization_matrix(self):
        """Guest orders require session authorization or explicit phone/email verification."""
        guest_user = User.objects.create_user(
            username='guest_shopper_8801',
            email='guest88@example.com'
        )
        guest_user.set_unusable_password()
        guest_user.save()

        guest_order = Order.objects.create(
            user=guest_user,
            order_number='MC-ORD-GUEST-8801',
            subtotal=Decimal('1299.00'),
            delivery_charge=Decimal('0.00'),
            discount=Decimal('0.00'),
            total_amount=Decimal('1299.00'),
            status='PROCESSING',
            payment_status='UNPAID',
            payment_method='COD',
            shipping_name='Guest Shopper',
            shipping_phone='9822334455',
            shipping_pincode='560001',
            shipping_city='Bengaluru',
            shipping_state='Karnataka',
            shipping_address='Indiranagar 100ft Rd'
        )

        url = reverse('order_detail', kwargs={'order_number': guest_order.order_number})

        # 1. Anonymous request without session or params -> 401 Unauthorized
        res_anon = self.client.get(url)
        self.assertEqual(res_anon.status_code, 401)

        # 2. Anonymous request with mismatched phone -> 401 Unauthorized
        res_bad_phone = self.client.get(url + '?phone=9999999999')
        self.assertEqual(res_bad_phone.status_code, 401)

        # 3. Anonymous request with matching phone -> 200 OK
        res_good_phone = self.client.get(url + '?phone=9822334455')
        self.assertEqual(res_good_phone.status_code, 200)
        self.assertEqual(res_good_phone.json()['order']['order_number'], guest_order.order_number)

        # 4. Anonymous request with active checkout session -> 200 OK
        session = self.client.session
        session['guest_orders'] = [guest_order.order_number]
        session.save()
        res_session = self.client.get(url)
        self.assertEqual(res_session.status_code, 200)

    def test_order_detail_registered_order_cannot_bypass_via_phone(self):
        """A registered user's order cannot be accessed by unauthenticated phone query."""
        # self.order belongs to self.customer_user (has usable password)
        url = reverse('order_detail', kwargs={'order_number': self.order.order_number})
        res = self.client.get(url + f"?phone={self.order.shipping_phone}")
        self.assertEqual(res.status_code, 401)
        self.assertIn('log in', res.json()['message'].lower())

    def test_order_detail_does_not_expose_razorpay_signature(self):
        """OrderDetailView must not serialize internal razorpay_signature tokens."""
        self.client.force_login(self.customer_user)
        self.order.razorpay_signature = 'secret_test_sig_123456789'
        self.order.save()

        url = reverse('order_detail', kwargs={'order_number': self.order.order_number})
        res = self.client.get(url)
        self.assertEqual(res.status_code, 200)
        order_data = res.json()['order']
        self.assertNotIn('razorpay_signature', order_data)

