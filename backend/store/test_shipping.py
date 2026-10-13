"""
MEN'S CHOICE — Automated Test Suite for Phase 2B Shipping & Tracking API
Tests all serviceability, admin shipment booking, customer tracking,
webhook security, status transitions, and mock-mode zero-network safety.
"""

from decimal import Decimal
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
    @override_settings(SHIPROCKET_WEBHOOK_TOKEN='secret_webhook_token_123')
    def test_webhook_authentication(self):
        url = reverse('shiprocket_webhook')

        # 1. Missing token rejected
        res_no_tok = self.client.post(url, data={'awb': '123'}, content_type='application/json')
        self.assertEqual(res_no_tok.status_code, 401)

        # 2. Invalid token rejected
        res_bad_tok = self.client.post(
            url,
            data={'awb': '123'},
            content_type='application/json',
            HTTP_X_SHIPROCKET_TOKEN='wrong_token'
        )
        self.assertEqual(res_bad_tok.status_code, 401)

        # 3. Valid token accepted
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
