"""
MEN'S CHOICE — Shiprocket Shipping & Logistics Service Interface
Provides unified, decoupled shipping abstraction with complete Mock safety.

When settings.SHIPROCKET_ENABLED is False (default):
- Absolutely ZERO external network calls occur.
- Safe, deterministic simulation responses are generated for all operations.

When settings.SHIPROCKET_ENABLED is True:
- Live REST API calls are directed to https://apiv2.shiprocket.in/v1/external/
- Bearer tokens are cached safely via Django Cache to minimize auth roundtrips.
- Sensitive credentials are read solely from backend environment variables.
"""

import os
import json
import logging
from abc import ABC, abstractmethod
from datetime import datetime, timedelta
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

CACHE_TOKEN_KEY = 'menschoice_shiprocket_auth_token'
CACHE_TOKEN_TTL = 60 * 60 * 24 * 9  # 9 days (Shiprocket tokens typically last 10 days)


class BaseShiprocketService(ABC):
    """
    Abstract interface for Shiprocket logistics operations.
    """

    @abstractmethod
    def check_serviceability(self, pickup_pincode: str, delivery_pincode: str, weight: float = 0.5, cod: bool = False) -> dict:
        """Check courier partner availability, estimated delivery days, and rates."""
        pass

    @abstractmethod
    def create_adhoc_order(self, order) -> dict:
        """
        Create an ad-hoc order in Shiprocket.
        Note: Does NOT mark the order as SHIPPED (awaiting physical courier assignment and pickup).
        """
        pass

    @abstractmethod
    def assign_awb(self, shipment_id: str, courier_id: str = None) -> dict:
        """Assign courier partner and generate Air Waybill (AWB) tracking number."""
        pass

    @abstractmethod
    def track_awb(self, awb_code: str) -> dict:
        """Fetch real-time tracking scans and shipment status."""
        pass

    @abstractmethod
    def cancel_shipment(self, shiprocket_order_id: str) -> dict:
        """Cancel an existing order/shipment in Shiprocket."""
        pass


class MockShiprocketService(BaseShiprocketService):
    """
    Safe offline mock provider for development and testing.
    Executes ZERO network requests.
    """

    def __init__(self):
        logger.info("[ShiprocketMock] Mock provider initialized (SHIPROCKET_ENABLED=False). Zero live network requests will occur.")

    def check_serviceability(self, pickup_pincode: str, delivery_pincode: str, weight: float = 0.5, cod: bool = False) -> dict:
        clean_pincode = str(delivery_pincode).strip()
        logger.info(f"[ShiprocketMock] Checking mock serviceability for destination PIN: {clean_pincode}")

        # Deterministic simulation based on PIN code validity
        is_valid = len(clean_pincode) == 6 and clean_pincode.isdigit()
        if not is_valid:
            return {
                'success': False,
                'message': 'Invalid delivery PIN code. Please provide a 6-digit Indian postal code.',
                'available_couriers': []
            }

        available_couriers = [
            {
                'courier_company_id': '10',
                'courier_name': 'Delhivery Surface [Mock]',
                'rate': 65.0,
                'etd': '3-4 Business Days',
                'cod_supported': True,
                'estimated_delivery_days': 4
            },
            {
                'courier_company_id': '12',
                'courier_name': 'Blue Dart Express [Mock]',
                'rate': 95.0,
                'etd': '2-3 Business Days',
                'cod_supported': True,
                'estimated_delivery_days': 3
            },
            {
                'courier_company_id': '24',
                'courier_name': 'Ekart Logistics [Mock]',
                'rate': 55.0,
                'etd': '4-5 Business Days',
                'cod_supported': cod,
                'estimated_delivery_days': 5
            }
        ]

        return {
            'success': True,
            'message': 'Serviceable via mock courier network.',
            'is_serviceable': True,
            'pickup_pincode': pickup_pincode,
            'delivery_pincode': clean_pincode,
            'available_couriers': available_couriers,
            'fastest_courier': available_couriers[1],
            'cheapest_courier': available_couriers[2]
        }

    def create_adhoc_order(self, order) -> dict:
        clean_ord_num = getattr(order, 'order_number', str(order))
        logger.info(f"[ShiprocketMock] Simulating ad-hoc order creation for #{clean_ord_num}")

        # Generate deterministic mock Shiprocket identifiers
        mock_sr_order_id = f"SR-ORD-MOCK-{clean_ord_num.replace('MC-ORD-', '')}"
        mock_shipment_id = f"SR-SHP-MOCK-{clean_ord_num.replace('MC-ORD-', '')}"

        return {
            'success': True,
            'is_mock': True,
            'message': 'Mock shipment created successfully. Awaiting AWB courier assignment.',
            'shiprocket_order_id': mock_sr_order_id,
            'shiprocket_shipment_id': mock_shipment_id,
            'status': 'NEW',
            'status_code': 1
        }

    def assign_awb(self, shipment_id: str, courier_id: str = None) -> dict:
        logger.info(f"[ShiprocketMock] Simulating AWB assignment for shipment {shipment_id}")
        mock_awb = f"MC-AWB-{abs(hash(shipment_id)) % 10000000000:010d}"
        mock_courier_name = "Delhivery Air Express [Mock]"

        return {
            'success': True,
            'is_mock': True,
            'message': 'Mock AWB assigned successfully.',
            'shipment_id': shipment_id,
            'awb_code': mock_awb,
            'courier_name': mock_courier_name,
            'courier_company_id': courier_id or '10',
            'tracking_url': f"https://mock-logistics.menschoice.in/tracking/{mock_awb}",
            'label_url': f"https://mock-logistics.menschoice.in/mock-label/{mock_awb}.pdf",
            'manifest_url': f"https://mock-logistics.menschoice.in/mock-manifest/{mock_awb}.pdf"
        }

    def track_awb(self, awb_code: str) -> dict:
        logger.info(f"[ShiprocketMock] Simulating tracking for AWB: {awb_code}")
        now_str = datetime.now().strftime('%d %b %Y, %I:%M %p')

        return {
            'success': True,
            'is_mock': True,
            'awb_code': awb_code,
            'courier_name': 'Delhivery Air Express [Mock]',
            'current_status': 'BOOKED_AND_MANIFESTED',
            'scans': [
                {
                    'activity': '[Simulated] Shipment Details Manifested & AWB Assigned',
                    'location': 'Bengaluru Hub',
                    'date': now_str
                },
                {
                    'activity': '[Simulated] Order Packed at Fulfillment Center',
                    'location': 'MEN\'S CHOICE Central Fulfillment',
                    'date': now_str
                }
            ],
            'estimated_delivery': (datetime.now() + timedelta(days=4)).strftime('%d %b %Y')
        }

    def cancel_shipment(self, shiprocket_order_id: str) -> dict:
        logger.info(f"[ShiprocketMock] Simulating cancellation for Shiprocket order {shiprocket_order_id}")
        return {
            'success': True,
            'is_mock': True,
            'message': f"Mock order {shiprocket_order_id} cancelled in Shiprocket.",
            'status': 'CANCELLED'
        }


class LiveShiprocketService(BaseShiprocketService):
    """
    Live Shiprocket REST API v2 client.
    Active strictly when settings.SHIPROCKET_ENABLED is True.
    """

    BASE_URL = "https://apiv2.shiprocket.in/v1/external"

    def __init__(self):
        self.email = getattr(settings, 'SHIPROCKET_EMAIL', '') or os.getenv('SHIPROCKET_EMAIL', '')
        self.password = getattr(settings, 'SHIPROCKET_PASSWORD', '') or os.getenv('SHIPROCKET_PASSWORD', '')
        self.pickup_location = getattr(settings, 'SHIPROCKET_PICKUP_LOCATION', 'Primary') or os.getenv('SHIPROCKET_PICKUP_LOCATION', 'Primary')
        self.timeout = 5  # 5 seconds HTTP timeout

        if not self.email or not self.password:
            logger.warning("[ShiprocketLive] Live Shiprocket credentials are incomplete. Calls will fail gracefully.")

    def _get_auth_token(self) -> str:
        """Retrieve token from cache or authenticate with Shiprocket."""
        token = cache.get(CACHE_TOKEN_KEY)
        if token:
            return token

        import requests
        auth_url = f"{self.BASE_URL}/auth/login"
        payload = {
            'email': self.email,
            'password': self.password
        }

        try:
            res = requests.post(auth_url, json=payload, timeout=self.timeout)
            res.raise_for_status()
            data = res.json()
            new_token = data.get('token')
            if new_token:
                cache.set(CACHE_TOKEN_KEY, new_token, CACHE_TOKEN_TTL)
                return new_token
            raise ValueError(f"Shiprocket auth response did not contain token: {data}")
        except Exception as e:
            logger.error(f"[ShiprocketLive] Authentication error: {str(e)}")
            raise

    def _get_headers(self) -> dict:
        token = self._get_auth_token()
        return {
            'Content-Type': 'application/json',
            'Authorization': f"Bearer {token}"
        }

    def check_serviceability(self, pickup_pincode: str, delivery_pincode: str, weight: float = 0.5, cod: bool = False) -> dict:
        import requests
        url = f"{self.BASE_URL}/courier/serviceability/"
        params = {
            'pickup_postcode': pickup_pincode,
            'delivery_postcode': delivery_pincode,
            'weight': weight,
            'cod': 1 if cod else 0
        }

        try:
            res = requests.get(url, headers=self._get_headers(), params=params, timeout=self.timeout)
            res.raise_for_status()
            data = res.json()
            courier_data = data.get('data', {}).get('available_courier_companies', [])
            return {
                'success': True,
                'is_mock': False,
                'available_couriers': courier_data,
                'raw': data
            }
        except Exception as e:
            logger.error(f"[ShiprocketLive] Serviceability error: {str(e)}")
            return {'success': False, 'message': str(e), 'available_couriers': []}

    def create_adhoc_order(self, order) -> dict:
        import requests
        url = f"{self.BASE_URL}/orders/create/adhoc"

        # Prepare items payload
        order_items = []
        for item in order.items.all():
            order_items.append({
                'name': item.product_name,
                'sku': f"MC-{item.size}-{abs(hash(item.product_name)) % 10000}",
                'units': item.quantity,
                'selling_price': float(item.unit_price),
                'discount': 0,
                'tax': 0
            })

        payload = {
            'order_id': order.order_number,
            'order_date': order.created_at.strftime('%Y-%m-%d %H:%M'),
            'pickup_location': self.pickup_location,
            'billing_customer_name': order.shipping_name.split()[0] if order.shipping_name else 'Customer',
            'billing_last_name': ' '.join(order.shipping_name.split()[1:]) if ' ' in order.shipping_name else '',
            'billing_address': order.shipping_address,
            'billing_city': order.shipping_city,
            'billing_pincode': order.shipping_pincode,
            'billing_state': order.shipping_state,
            'billing_country': 'India',
            'billing_email': order.user.email if order.user else 'customer@menschoice.in',
            'billing_phone': order.shipping_phone,
            'shipping_is_billing': True,
            'order_items': order_items,
            'payment_method': 'Prepaid' if order.payment_status == 'PAID' else 'COD',
            'sub_total': float(order.subtotal),
            'length': 25,
            'breadth': 20,
            'height': 5,
            'weight': 0.5 * max(1, order.items.count())
        }

        try:
            res = requests.post(url, headers=self._get_headers(), json=payload, timeout=self.timeout)
            res.raise_for_status()
            data = res.json()
            return {
                'success': True,
                'is_mock': False,
                'shiprocket_order_id': str(data.get('order_id', '')),
                'shiprocket_shipment_id': str(data.get('shipment_id', '')),
                'status': data.get('status', 'NEW'),
                'raw': data
            }
        except Exception as e:
            logger.error(f"[ShiprocketLive] Ad-hoc order creation error: {str(e)}")
            return {'success': False, 'message': str(e)}

    def assign_awb(self, shipment_id: str, courier_id: str = None) -> dict:
        import requests
        url = f"{self.BASE_URL}/courier/assign/awb"
        payload = {'shipment_id': shipment_id}
        if courier_id:
            payload['courier_id'] = courier_id

        try:
            res = requests.post(url, headers=self._get_headers(), json=payload, timeout=self.timeout)
            res.raise_for_status()
            data = res.json()
            response_data = data.get('response', {}).get('data', {})
            return {
                'success': True,
                'is_mock': False,
                'awb_code': response_data.get('awb_code', ''),
                'courier_name': response_data.get('courier_name', ''),
                'courier_company_id': str(response_data.get('courier_company_id', '')),
                'tracking_url': response_data.get('tracking_url', ''),
                'label_url': response_data.get('label_url', ''),
                'manifest_url': response_data.get('manifest_url', ''),
                'raw': data
            }
        except Exception as e:
            logger.error(f"[ShiprocketLive] Assign AWB error: {str(e)}")
            return {'success': False, 'message': str(e)}

    def track_awb(self, awb_code: str) -> dict:
        import requests
        url = f"{self.BASE_URL}/courier/track/awb/{awb_code}"

        try:
            res = requests.get(url, headers=self._get_headers(), timeout=self.timeout)
            res.raise_for_status()
            data = res.json()
            tracking_data = data.get('tracking_data', {})
            track_scans = tracking_data.get('shipment_track_activities') or []
            return {
                'success': True,
                'is_mock': False,
                'awb_code': awb_code,
                'current_status': tracking_data.get('shipment_status', 'IN_TRANSIT'),
                'scans': track_scans,
                'data': data
            }
        except Exception as e:
            logger.error(f"[ShiprocketLive] Tracking error: {str(e)}")
            return {
                'success': False,
                'is_mock': False,
                'awb_code': awb_code,
                'current_status': 'UNAVAILABLE',
                'scans': [],
                'message': f"Live tracking information is currently unavailable from courier partner: {str(e)}"
            }

    def cancel_shipment(self, shiprocket_order_id: str) -> dict:
        import requests
        url = f"{self.BASE_URL}/orders/cancel"
        payload = {'ids': [shiprocket_order_id]}

        try:
            res = requests.post(url, headers=self._get_headers(), json=payload, timeout=self.timeout)
            res.raise_for_status()
            data = res.json()
            return {
                'success': True,
                'is_mock': False,
                'data': data
            }
        except Exception as e:
            logger.error(f"[ShiprocketLive] Cancellation error: {str(e)}")
            return {'success': False, 'message': str(e)}


def get_shiprocket_service() -> BaseShiprocketService:
    """
    Factory function returning the active Shiprocket service provider.
    Strictly yields MockShiprocketService when SHIPROCKET_ENABLED is False or credentials missing.
    """
    is_enabled = getattr(settings, 'SHIPROCKET_ENABLED', False)
    email = getattr(settings, 'SHIPROCKET_EMAIL', '')
    password = getattr(settings, 'SHIPROCKET_PASSWORD', '')

    if is_enabled and email and password:
        return LiveShiprocketService()

    return MockShiprocketService()
