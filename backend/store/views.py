import os
import re
import csv
import random
import string
import datetime
from decimal import Decimal
import razorpay
from django.db import transaction, connection, DatabaseError
from django.http import HttpResponse
from django.views import View
from django.conf import settings
from rest_framework import status, permissions
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from .throttling import LoginRateThrottle, PasswordResetRateThrottle, RegisterRateThrottle
from django.contrib.auth import login, logout
from django.contrib.auth.models import User
from django.middleware.csrf import get_token
from django.db.models import Q, Sum, Count, F, Avg
from django.utils import timezone
from .models import (
    CustomerProfile, Category, Product, ProductImage, ProductVariant,
    Address, Cart, CartItem, Wishlist, Order, OrderItem, Review,
    StockHistory, OrderStatusHistory, DeliveryRule
)
import hmac
import logging
from urllib.parse import quote
from xml.sax.saxutils import escape
from .delivery_service import get_delivery_estimate
from .invoice_pdf import build_order_invoice_pdf
from .shiprocket import get_shiprocket_service

logger = logging.getLogger(__name__)
from .serializers import (
    UserSerializer, RegisterSerializer, LoginSerializer, ChangePasswordSerializer,
    CategorySerializer, ProductSerializer, AddressSerializer,
    CartSerializer, CartItemSerializer, WishlistSerializer, OrderSerializer,
    StockHistorySerializer, OrderStatusHistorySerializer, AdminOrderSerializer,
    AdminProductWriteSerializer, ProductImageSerializer, ProductVariantSerializer,
    ReviewSerializer
)



class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [RegisterRateThrottle, AnonRateThrottle]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            login(request, user)
            return Response({
                'success': True,
                'message': 'Registration successful.',
                'user': UserSerializer(user).data
            }, status=status.HTTP_201_CREATED)
        return Response({
            'success': False,
            'errors': serializer.errors,
            'message': 'Registration validation failed.'
        }, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [LoginRateThrottle, AnonRateThrottle]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.validated_data['user']
            login(request, user)
            return Response({
                'success': True,
                'message': 'Signed in successfully.',
                'user': UserSerializer(user).data
            }, status=status.HTTP_200_OK)
        return Response({
            'success': False,
            'errors': serializer.errors,
            'message': 'Invalid email or password.'
        }, status=status.HTTP_400_BAD_REQUEST)


class LogoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        logout(request)
        return Response({
            'success': True,
            'message': 'Signed out successfully.'
        }, status=status.HTTP_200_OK)


class CSRFTokenView(APIView):
    """
    GET /api/auth/csrf/
    Ensures CSRF cookie is set and returns token in response body for SPA/frontend clients.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        token = get_token(request)
        return Response({
            'success': True,
            'csrfToken': token
        })


class HealthCheckView(APIView):
    """
    GET /api/health/
    Lightweight health probe endpoint for container orchestrators and load balancers.
    Checks database connectivity and returns HTTP 200 (healthy) or HTTP 503 (unhealthy).
    Does NOT leak internal credentials, stack traces, or server paths.
    """
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = []

    def get(self, request):
        now_iso = timezone.now().isoformat()
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1;")
                row = cursor.fetchone()
                if not row or row[0] != 1:
                    raise DatabaseError("Database returned unexpected response.")
            return Response({
                'status': 'healthy',
                'database': 'connected',
                'timestamp': now_iso,
            }, status=status.HTTP_200_OK)
        except Exception:
            logger.error("Health check failed: database connectivity error.")
            return Response({
                'status': 'unhealthy',
                'database': 'disconnected',
                'timestamp': now_iso,
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)


class UserProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'success': True,
            'user': UserSerializer(request.user).data
        })

    def patch(self, request):
        from django.core.validators import validate_email
        from django.core.exceptions import ValidationError as DjangoValidationError

        user = request.user
        data = request.data

        if 'email' in data and data['email'] is not None:
            new_email = str(data['email']).strip().lower()
            if not new_email:
                return Response({'success': False, 'message': 'Email address cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
            try:
                validate_email(new_email)
            except DjangoValidationError:
                return Response({'success': False, 'message': 'Please enter a valid email address.'}, status=status.HTTP_400_BAD_REQUEST)
            if User.objects.filter(email__iexact=new_email).exclude(pk=user.pk).exists():
                return Response({'success': False, 'message': 'An account with this email address already exists.'}, status=status.HTTP_400_BAD_REQUEST)
            if user.email.lower() != new_email:
                user.email = new_email
                if not User.objects.filter(username__iexact=new_email).exclude(pk=user.pk).exists():
                    user.username = new_email

        if 'phone' in data and data['phone'] is not None:
            raw_phone = str(data['phone']).strip()
            if raw_phone:
                clean_phone = re.sub(r'[\s+-]', '', raw_phone)
                if len(clean_phone) > 10 and clean_phone.startswith('91'):
                    clean_phone = clean_phone[2:]
                if not re.match(r'^[6-9]\d{9}$', clean_phone):
                    return Response({'success': False, 'message': 'Please enter a valid 10-digit Indian mobile number.'}, status=status.HTTP_400_BAD_REQUEST)

        if 'name' in data and data['name']:
            parts = str(data['name']).strip().split(' ', 1)
            user.first_name = parts[0]
            user.last_name = parts[1] if len(parts) > 1 else ''

        user.save()

        profile, _ = CustomerProfile.objects.get_or_create(user=user)
        if 'phone' in data and data['phone'] is not None:
            profile.phone = str(data['phone']).strip()
        if 'category' in data:
            profile.preferred_category = data['category']
        profile.save()

        return Response({
            'success': True,
            'message': 'Profile updated successfully.',
            'user': UserSerializer(user).data
        })


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            user = request.user
            user.set_password(serializer.validated_data['new_password'])
            user.save()
            login(request, user)
            return Response({
                'success': True,
                'message': 'Password changed successfully.'
            })
        return Response({
            'success': False,
            'errors': serializer.errors,
            'message': 'Failed to change password.'
        }, status=status.HTTP_400_BAD_REQUEST)


class PasswordResetView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [PasswordResetRateThrottle, AnonRateThrottle]

    def post(self, request):
        email = request.data.get('email')
        if not email:
            return Response({'success': False, 'message': 'Email address is required.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response({
            'success': True,
            'message': 'If an account exists with this email, password reset instructions have been sent.'
        })


class CategoryListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        categories = Category.objects.all()
        serializer = CategorySerializer(categories, many=True)
        return Response({'success': True, 'categories': serializer.data})


class ProductListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        products = Product.objects.filter(is_archived=False).select_related('category').prefetch_related('images', 'variants')

        category_name = request.query_params.get('category')
        fit_param = request.query_params.get('fit')
        size_param = request.query_params.get('size')
        color_param = request.query_params.get('color')
        availability = request.query_params.get('availability')
        badge = request.query_params.get('badge')
        search_query = request.query_params.get('search')
        min_price = request.query_params.get('min_price')
        max_price = request.query_params.get('max_price')
        rating_param = request.query_params.get('rating') or request.query_params.get('min_rating')
        sort_by = request.query_params.get('sort', 'recommended')

        # 1. Category Filter (supports single or comma-separated)
        if category_name and category_name.lower() != 'all':
            cats = [c.strip() for c in category_name.split(',') if c.strip()]
            if len(cats) == 1:
                products = products.filter(Q(category__name__iexact=cats[0]) | Q(category__slug__iexact=cats[0]))
            else:
                products = products.filter(Q(category__name__in=cats) | Q(category__slug__in=cats))

        # 2. Fit Filter (supports single or comma-separated)
        if fit_param:
            fits = [f.strip() for f in fit_param.split(',') if f.strip()]
            if len(fits) == 1:
                products = products.filter(fit__iexact=fits[0])
            else:
                products = products.filter(fit__in=fits)

        # 3. Size Filter (supports single or comma-separated)
        if size_param:
            sizes = [s.strip() for s in size_param.split(',') if s.strip()]
            products = products.filter(variants__size__in=sizes).distinct()

        # 4. Color Filter (supports single or comma-separated)
        if color_param:
            colors = [c.strip() for c in color_param.split(',') if c.strip()]
            products = products.filter(variants__color_name__in=colors).distinct()

        # 5. Availability Filter
        if availability == 'in_stock':
            products = products.filter(variants__stock_quantity__gt=0).distinct()
        elif availability == 'out_of_stock':
            products = products.filter(variants__stock_quantity=0).distinct()

        # 6. Badge Filter (e.g. SALE, NEW, BESTSELLER)
        if badge:
            products = products.filter(badge__iexact=badge)

        # 7. Search Query Filter (name, description, subtitle, category, fit, fabric, and variant SKU)
        if search_query:
            q = search_query.strip()
            products = products.filter(
                Q(name__icontains=q) |
                Q(description__icontains=q) |
                Q(subtitle__icontains=q) |
                Q(category__name__icontains=q) |
                Q(fit__icontains=q) |
                Q(fabric__icontains=q) |
                Q(variants__sku__icontains=q)
            ).distinct()

        # 8. Price Range Filters
        if min_price:
            try:
                products = products.filter(price__gte=Decimal(min_price))
            except (ValueError, TypeError):
                pass

        if max_price:
            try:
                products = products.filter(price__lte=Decimal(max_price))
            except (ValueError, TypeError):
                pass

        # 9. Rating Filter
        if rating_param:
            try:
                products = products.filter(rating__gte=Decimal(rating_param))
            except (ValueError, TypeError):
                pass

        # 10. Sorting
        if sort_by in ('price-asc', 'price-low'):
            products = products.order_by('price')
        elif sort_by in ('price-desc', 'price-high'):
            products = products.order_by('-price')
        elif sort_by in ('rating', 'highest-rated'):
            products = products.order_by('-rating', '-review_count')
        elif sort_by in ('popular', 'popularity'):
            products = products.order_by('-review_count', '-rating')
        elif sort_by == 'newest':
            products = products.order_by('-created_at')
        else:
            products = products.order_by('-is_featured', '-is_best_seller', '-id')

        # 11. Pagination
        total_count = products.count()
        try:
            page = max(1, int(request.query_params.get('page', 1)))
        except (ValueError, TypeError):
            page = 1

        try:
            page_size = min(100, max(1, int(request.query_params.get('page_size', 12))))
        except (ValueError, TypeError):
            page_size = 12

        total_pages = max(1, (total_count + page_size - 1) // page_size) if total_count > 0 else 1
        start = (page - 1) * page_size
        end = start + page_size
        paginated_products = products[start:end]

        serializer = ProductSerializer(paginated_products, many=True)

        # Retrieve available filters for dynamic frontend faceted search
        all_active = Product.objects.filter(is_archived=False)
        categories_list = list(Category.objects.values_list('name', flat=True).distinct())
        fits_list = list(all_active.exclude(fit='').values_list('fit', flat=True).distinct())
        sizes_list = list(ProductVariant.objects.values_list('size', flat=True).distinct())
        colors_list = list(ProductVariant.objects.exclude(color_name='').values_list('color_name', flat=True).distinct())

        return Response({
            'success': True,
            'count': total_count,
            'page': page,
            'page_size': page_size,
            'total_pages': total_pages,
            'has_next': page < total_pages,
            'has_prev': page > 1,
            'products': serializer.data,
            'filters': {
                'categories': sorted(categories_list),
                'fits': sorted(fits_list),
                'sizes': sorted(sizes_list),
                'colors': sorted(colors_list)
            }
        })


class ProductDetailView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk_or_slug):
        try:
            active_products = Product.objects.filter(is_archived=False)
            if pk_or_slug.isdigit():
                product = active_products.get(pk=int(pk_or_slug))
            else:
                product = active_products.get(slug=pk_or_slug)
        except Product.DoesNotExist:
            return Response({'success': False, 'message': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = ProductSerializer(product)
        return Response({'success': True, 'product': serializer.data})


def get_user_cart(request):
    if hasattr(request, 'user') and request.user.is_authenticated:
        cart = Cart.objects.filter(user=request.user).first()
        if not cart:
            cart = Cart.objects.create(user=request.user)
    else:
        session_key = None
        if hasattr(request, 'session'):
            if not request.session.session_key:
                request.session.save()
            session_key = request.session.session_key
        if session_key:
            cart = Cart.objects.filter(session_key=session_key).first()
            if not cart:
                cart = Cart.objects.create(session_key=session_key)
        else:
            cart = Cart.objects.filter(user__isnull=True, session_key__isnull=True).first()
            if not cart:
                cart = Cart.objects.create()
    return cart


def _resolve_product(identifier, *, prefetch_related=None):
    """Resolve a Product by integer primary key, numeric string ID, or exact slug."""
    if identifier in (None, '', False):
        return None

    qs = Product.objects
    if prefetch_related:
        qs = qs.prefetch_related(*prefetch_related)

    if isinstance(identifier, int) or (isinstance(identifier, str) and identifier.strip().isdigit()):
        prod = qs.filter(pk=int(str(identifier).strip())).first()
        if prod:
            return prod

    if isinstance(identifier, str) and identifier.strip():
        return qs.filter(slug=identifier.strip()).first()

    return None


class CartView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        cart = get_user_cart(request)
        serializer = CartSerializer(cart)
        return Response({'success': True, 'cart': serializer.data})


class AddToCartView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        identifier = request.data.get('product_id') or request.data.get('slug') or request.data.get('product_slug')
        size = str(request.data.get('size', '32')).strip() or '32'
        color = str(request.data.get('color', 'Standard')).strip() or 'Standard'

        try:
            quantity = int(request.data.get('quantity', 1))
            if quantity <= 0:
                raise ValueError()
        except (ValueError, TypeError):
            return Response({'success': False, 'message': 'Quantity must be a positive integer.'}, status=status.HTTP_400_BAD_REQUEST)

        product = _resolve_product(identifier)
        if not product:
            return Response({'success': False, 'message': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)
        if product.is_archived:
            return Response({'success': False, 'message': f"Product '{product.name}' is archived and unavailable."}, status=status.HTTP_400_BAD_REQUEST)

        cart = get_user_cart(request)
        item, created = CartItem.objects.get_or_create(
            cart=cart,
            product=product,
            size=size,
            color=color,
            defaults={'quantity': quantity}
        )
        if not created:
            item.quantity += quantity
            item.save()

        serializer = CartSerializer(cart)
        return Response({
            'success': True,
            'message': f"Added '{product.name}' to cart.",
            'cart': serializer.data
        })


class UpdateCartItemView(APIView):
    permission_classes = [permissions.AllowAny]

    def patch(self, request, item_id):
        cart = get_user_cart(request)
        try:
            item = CartItem.objects.get(pk=item_id, cart=cart)
        except CartItem.DoesNotExist:
            return Response({'success': False, 'message': 'Cart item not found.'}, status=status.HTTP_404_NOT_FOUND)

        quantity = int(request.data.get('quantity', item.quantity))
        if quantity <= 0:
            item.delete()
        else:
            item.quantity = quantity
            item.save()

        serializer = CartSerializer(cart)
        return Response({'success': True, 'cart': serializer.data})

    def delete(self, request, item_id):
        cart = get_user_cart(request)
        try:
            item = CartItem.objects.get(pk=item_id, cart=cart)
            item.delete()
        except CartItem.DoesNotExist:
            pass

        serializer = CartSerializer(cart)
        return Response({'success': True, 'cart': serializer.data})


class ClearCartView(APIView):
    permission_classes = [permissions.AllowAny]

    def delete(self, request):
        cart = get_user_cart(request)
        cart.items.all().delete()
        serializer = CartSerializer(cart)
        return Response({'success': True, 'cart': serializer.data})


class WishlistView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        wishlist = Wishlist.objects.filter(user=request.user)
        serializer = WishlistSerializer(wishlist, many=True)
        return Response({'success': True, 'wishlist': serializer.data})


class ToggleWishlistView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        identifier = request.data.get('product_id') or request.data.get('slug') or request.data.get('product_slug')
        product = _resolve_product(identifier)
        if not product:
            return Response({'success': False, 'message': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)

        item, created = Wishlist.objects.get_or_create(user=request.user, product=product)
        if not created:
            item.delete()
            is_in_wishlist = False
            message = f"Removed '{product.name}' from wishlist."
        else:
            is_in_wishlist = True
            message = f"Added '{product.name}' to wishlist."

        wishlist = Wishlist.objects.filter(user=request.user)
        serializer = WishlistSerializer(wishlist, many=True)
        return Response({
            'success': True,
            'message': message,
            'is_in_wishlist': is_in_wishlist,
            'wishlist': serializer.data
        })


class AddressListCreateView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        if not request.user.is_authenticated:
            return Response({'success': True, 'addresses': []})
        addresses = Address.objects.filter(user=request.user)
        serializer = AddressSerializer(addresses, many=True)
        return Response({'success': True, 'addresses': serializer.data})

    def post(self, request):
        if not request.user.is_authenticated:
            return Response({'success': False, 'message': 'Authentication required to save addresses permanently.'}, status=status.HTTP_401_UNAUTHORIZED)
        serializer = AddressSerializer(data=request.data)
        if serializer.is_valid():
            if serializer.validated_data.get('is_default'):
                Address.objects.filter(user=request.user).update(is_default=False)
            serializer.save(user=request.user)
            addresses = Address.objects.filter(user=request.user)
            return Response({'success': True, 'addresses': AddressSerializer(addresses, many=True).data}, status=status.HTTP_201_CREATED)
        return Response({'success': False, 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)


class AddressDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, address_id):
        try:
            address = Address.objects.get(pk=address_id, user=request.user)
        except Address.DoesNotExist:
            return Response({'success': False, 'message': 'Address not found or unauthorized.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = AddressSerializer(address, data=request.data, partial=True)
        if serializer.is_valid():
            if serializer.validated_data.get('is_default'):
                Address.objects.filter(user=request.user).exclude(pk=address_id).update(is_default=False)
            serializer.save()
            addresses = Address.objects.filter(user=request.user)
            return Response({'success': True, 'addresses': AddressSerializer(addresses, many=True).data})
        return Response({'success': False, 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, address_id):
        try:
            address = Address.objects.get(pk=address_id, user=request.user)
            address.delete()
        except Address.DoesNotExist:
            pass
        addresses = Address.objects.filter(user=request.user)
        return Response({'success': True, 'addresses': AddressSerializer(addresses, many=True).data})


def _resolve_product_variant(product, size, color, *, lock=True, allow_single_variant_fallback=False):
    """
    Resolve a ProductVariant by (product, size, color_name).
    Never silently crosses over to another color when multiple colors exist for a size.
    When `allow_single_variant_fallback=True`, falls back only if the size has a single variant.
    """
    qs = ProductVariant.objects.select_for_update() if lock else ProductVariant.objects
    size_qs = qs.filter(product=product, size=size).order_by('id')

    clean_color = str(color or '').strip()
    if clean_color:
        exact_match = size_qs.filter(color_name__iexact=clean_color).first()
        if exact_match:
            return exact_match

    if allow_single_variant_fallback:
        variants_for_size = list(size_qs[:2])
        if len(variants_for_size) == 1:
            return variants_for_size[0]

    return None


def _restore_order_variant_stock(order, *, staff_user=None, reason=''):
    """Restore inventory once for each cancelled order item using color-aware row locking."""
    already_restored = StockHistory.objects.filter(
        reason__contains=f"Order #{order.order_number} cancelled"
    ).exists()
    if already_restored:
        return 0

    restored_count = 0
    for item in order.items.select_related('product').order_by('id'):
        if not item.product:
            continue
        variant = _resolve_product_variant(
            item.product,
            item.size,
            item.color,
            lock=True,
            allow_single_variant_fallback=True,
        )
        if variant:
            prev_stock = variant.stock_quantity
            variant.stock_quantity += item.quantity
            variant.save()

            StockHistory.objects.create(
                variant=variant,
                product=variant.product,
                staff_user=staff_user,
                previous_quantity=prev_stock,
                new_quantity=variant.stock_quantity,
                change_amount=item.quantity,
                reason=reason,
            )
            restored_count += 1
    return restored_count


class CreateOrderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        cart = get_user_cart(request)
        cart_items = list(cart.items.all().select_related('product'))
        payload_items = request.data.get('items', [])

        if not cart_items and not payload_items:
            return Response({'success': False, 'message': 'Your shopping cart is empty.'}, status=status.HTTP_400_BAD_REQUEST)

        address_id = request.data.get('address_id')
        raw_payment_method = str(request.data.get('payment_method', 'COD') or 'COD').strip().upper()
        if raw_payment_method == 'UPI':
            raw_payment_method = 'RAZORPAY'
        if raw_payment_method not in ('COD', 'RAZORPAY'):
            return Response(
                {'success': False, 'message': 'Unsupported payment method. Choose COD or RAZORPAY.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        payment_method = raw_payment_method

        # 1. Resolve Customer Identity (Authenticated Users Only — Guest Checkout Disabled)
        new_address_data = request.data.get('address')
        user = request.user
        customer_email = user.email or request.data.get('email', '')

        # 2. Resolve Delivery Address
        shipping_name = ''
        shipping_phone = ''
        shipping_pincode = ''
        shipping_city = ''
        shipping_state = ''
        shipping_address = ''

        if address_id not in (None, '', False):
            try:
                addr_obj = Address.objects.get(pk=address_id, user=request.user)
                shipping_name = addr_obj.full_name
                shipping_phone = addr_obj.phone
                shipping_pincode = addr_obj.pincode
                shipping_city = addr_obj.city
                shipping_state = addr_obj.state
                shipping_address = f"{addr_obj.address_line1}, {addr_obj.landmark + ', ' if addr_obj.landmark else ''}{addr_obj.city}, {addr_obj.state} - {addr_obj.pincode} ({addr_obj.address_type})"
            except (Address.DoesNotExist, ValueError, TypeError):
                return Response({'success': False, 'message': 'Selected shipping address not found.'}, status=status.HTTP_404_NOT_FOUND)
        elif new_address_data and isinstance(new_address_data, dict):
            addr_serializer = AddressSerializer(data=new_address_data)
            if not addr_serializer.is_valid():
                return Response({'success': False, 'errors': addr_serializer.errors, 'message': 'Invalid shipping address fields.'}, status=status.HTTP_400_BAD_REQUEST)
            addr_obj = addr_serializer.save(user=user)
            shipping_name = addr_obj.full_name
            shipping_phone = addr_obj.phone
            shipping_pincode = addr_obj.pincode
            shipping_city = addr_obj.city
            shipping_state = addr_obj.state
            shipping_address = f"{addr_obj.address_line1}, {addr_obj.landmark + ', ' if addr_obj.landmark else ''}{addr_obj.city}, {addr_obj.state} - {addr_obj.pincode} ({addr_obj.address_type})"
        else:
            return Response({'success': False, 'message': 'Delivery address is required to place an order.'}, status=status.HTTP_400_BAD_REQUEST)

        # 3. Resolve Items to Process (Explicit payload items prioritized over DB Cart items)
        items_to_process = []
        if payload_items:
            if not isinstance(payload_items, list) or len(payload_items) == 0:
                return Response({'success': False, 'message': 'Invalid items in order request.'}, status=status.HTTP_400_BAD_REQUEST)

            for idx, pi in enumerate(payload_items):
                if not isinstance(pi, dict):
                    return Response({'success': False, 'message': f'Invalid item format at item #{idx + 1}.'}, status=status.HTTP_400_BAD_REQUEST)

                prod_id = pi.get('product_id') or pi.get('productId') or pi.get('id')
                if not prod_id:
                    return Response({'success': False, 'message': f'Product ID is required for item #{idx + 1}.'}, status=status.HTTP_400_BAD_REQUEST)

                # Validate quantity independently
                raw_qty = pi.get('quantity', 1)
                try:
                    qty = int(raw_qty)
                    if qty <= 0:
                        raise ValueError()
                except (ValueError, TypeError):
                    return Response({'success': False, 'message': f'Quantity for item #{idx + 1} must be a positive integer.'}, status=status.HTTP_400_BAD_REQUEST)

                # Authoritative product lookup: primary key, exact slug, or variant SKU only
                prod = None
                sku_variant = None
                if isinstance(prod_id, int) or (isinstance(prod_id, str) and str(prod_id).isdigit()):
                    prod = Product.objects.filter(pk=int(prod_id)).first()
                if not prod and isinstance(prod_id, str) and str(prod_id).strip():
                    prod = Product.objects.filter(slug=str(prod_id).strip()).first()
                if not prod and isinstance(prod_id, str) and str(prod_id).strip():
                    sku_variant = ProductVariant.objects.filter(sku__iexact=str(prod_id).strip()).select_related('product').first()
                    if sku_variant:
                        prod = sku_variant.product

                # STRICT: No fuzzy category fallback, no first available product fallback
                if not prod:
                    return Response({
                        'success': False,
                        'message': f"Product '{prod_id}' not found in catalog or invalid."
                    }, status=status.HTTP_400_BAD_REQUEST)

                if prod.is_archived:
                    return Response({
                        'success': False,
                        'message': f"Product '{prod.name}' is archived and no longer available."
                    }, status=status.HTTP_400_BAD_REQUEST)

                raw_size = str(pi.get('size') or '').strip()
                raw_color = str(pi.get('color') or '').strip()
                size = raw_size or (sku_variant.size if sku_variant else '32')
                if raw_color and raw_color.lower() != 'standard':
                    color = raw_color
                    color_explicit = True
                elif sku_variant:
                    color = sku_variant.color_name or 'Standard'
                    color_explicit = bool(sku_variant.color_name and sku_variant.color_name.lower() != 'standard')
                else:
                    color = 'Standard'
                    color_explicit = False

                items_to_process.append({
                    'product': prod,
                    'size': size,
                    'color': color,
                    'color_explicit': color_explicit,
                    'quantity': qty
                })
        elif cart_items:
            for idx, ci in enumerate(cart_items):
                if not ci.product:
                    return Response({
                        'success': False,
                        'message': f'Cart item #{idx + 1} references an invalid or deleted product.'
                    }, status=status.HTTP_400_BAD_REQUEST)

                if ci.product.is_archived:
                    return Response({
                        'success': False,
                        'message': f"Product '{ci.product.name}' in your cart is archived and no longer available."
                    }, status=status.HTTP_400_BAD_REQUEST)

                try:
                    qty = int(ci.quantity)
                    if qty <= 0:
                        raise ValueError()
                except (ValueError, TypeError):
                    return Response({
                        'success': False,
                        'message': f"Quantity for '{ci.product.name}' in cart must be a positive integer."
                    }, status=status.HTTP_400_BAD_REQUEST)

                ci_color = str(ci.color or '').strip()
                items_to_process.append({
                    'product': ci.product,
                    'size': ci.size or '32',
                    'color': ci_color or 'Standard',
                    'color_explicit': bool(ci_color and ci_color.lower() != 'standard'),
                    'quantity': qty
                })
        else:
            return Response({'success': False, 'message': 'Your shopping cart is empty.'}, status=status.HTTP_400_BAD_REQUEST)

        if not items_to_process:
            return Response({'success': False, 'message': 'No valid items found in order request.'}, status=status.HTTP_400_BAD_REQUEST)

        # 4. Database Transaction: Recalculate Subtotal from DB product prices, Validate & Reduce Stock, Save Order
        try:
            with transaction.atomic():
                subtotal = Decimal('0.00')
                order_items_to_create = []
                variant_stock_updates = []
                locked_variants_by_id = {}

                for item in items_to_process:
                    product = item['product']
                    size = item['size']
                    color = item['color']
                    color_explicit = item.get('color_explicit', True)
                    qty = item['quantity']

                    # Authoritative server-side price from database
                    item_unit_price = product.price
                    item_subtotal = item_unit_price * qty
                    subtotal += item_subtotal

                    # Color-aware stock check with row-level lock (select_for_update)
                    variant = _resolve_product_variant(
                        product,
                        size,
                        color,
                        lock=True,
                        allow_single_variant_fallback=not color_explicit,
                    )
                    if variant is None:
                        if ProductVariant.objects.filter(product=product).exists():
                            raise ValueError(
                                f"Product '{product.name}' (Size {size}, Color {color}) is unavailable or out of stock."
                            )
                    else:
                        variant = locked_variants_by_id.setdefault(variant.id, variant)
                        if variant.stock_quantity < qty:
                            raise ValueError(
                                f"Product '{product.name}' (Size {size}, Color {variant.color_name}) has insufficient stock "
                                f"({variant.stock_quantity} available, {qty} requested)."
                            )

                        prev_stock = variant.stock_quantity
                        variant.stock_quantity -= qty
                        variant_stock_updates.append((variant, prev_stock, qty))
                        if not color_explicit:
                            color = variant.color_name

                    primary_img = product.images.filter(is_primary=True).first()
                    img_url = primary_img.image_url if primary_img else (product.images.first().image_url if product.images.exists() else '')

                    order_items_to_create.append({
                        'product': product,
                        'product_name': product.name,
                        'product_image': img_url,
                        'size': size,
                        'color': color,
                        'unit_price': item_unit_price,
                        'quantity': qty,
                    })

                # Calculate Delivery & Discount
                delivery_charge = Decimal('0.00') if subtotal >= Decimal('999.00') else Decimal('99.00')
                discount = Decimal('0.00')
                total_amount = subtotal + delivery_charge - discount

                # Generate Unique Order Number
                date_str = datetime.datetime.now().strftime('%Y%m%d')
                rand_str = ''.join(random.choices(string.digits, k=4))
                order_number = f"MC-ORD-{date_str}-{rand_str}"

                # Calculate Expected Delivery Estimates
                estimate = get_delivery_estimate(shipping_pincode, timezone.now())

                order = Order.objects.create(
                    user=user,
                    order_number=order_number,
                    subtotal=subtotal,
                    delivery_charge=delivery_charge,
                    discount=discount,
                    total_amount=total_amount,
                    status='AWAITING_PAYMENT',
                    payment_status='UNPAID',
                    payment_method=payment_method,
                    shipping_name=shipping_name,
                    shipping_phone=shipping_phone,
                    shipping_pincode=shipping_pincode,
                    shipping_city=shipping_city,
                    shipping_state=shipping_state,
                    shipping_address=shipping_address,
                    expected_delivery_date=estimate['expected_delivery_date'],
                    expected_delivery_range=estimate['expected_delivery_range'],
                    delivery_estimate_text=estimate['delivery_estimate_text'],
                    delivery_time_window=estimate['delivery_time_window'],
                )

                for item_kwargs in order_items_to_create:
                    OrderItem.objects.create(order=order, **item_kwargs)

                for var, prev_stock, qty_deducted in variant_stock_updates:
                    var.save()
                    StockHistory.objects.create(
                        variant=var,
                        product=var.product,
                        staff_user=None,
                        previous_quantity=prev_stock,
                        new_quantity=prev_stock - qty_deducted,
                        change_amount=-qty_deducted,
                        reason=f"Order placement #{order.order_number}"
                    )

                OrderStatusHistory.objects.create(
                    order=order,
                    changed_by=user,
                    from_status='NONE',
                    to_status='AWAITING_PAYMENT',
                    notes=f"Order created with payment method {payment_method}"
                )

                # Clear DB Cart items if present
                if cart.items.exists():
                    cart.items.all().delete()

                return Response({
                    'success': True,
                    'message': 'Order placed successfully.',
                    'order': OrderSerializer(order).data
                }, status=status.HTTP_201_CREATED)

        except ValueError as val_err:
            return Response({'success': False, 'message': str(val_err)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as err:
            return Response({'success': False, 'message': f"Order placement error: {str(err)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class OrderListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        orders = Order.objects.filter(user=request.user).prefetch_related('items', 'status_history').order_by('-created_at')
        serializer = OrderSerializer(orders, many=True)
        return Response({'success': True, 'orders': serializer.data})


def _authorize_order_read(request, order):
    """
    Validate customer/staff/guest read authorization for an order.
    Returns None when authorized, or a DRF error Response otherwise.
    """
    if request.user.is_authenticated and (request.user.is_staff or request.user.is_superuser):
        return None
    if request.user.is_authenticated and order.user_id == request.user.id:
        return None
    if request.user.is_authenticated and order.user_id != request.user.id:
        return Response(
            {'success': False, 'message': 'Access denied: You do not have permission to view this order.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    session_orders = request.session.get('guest_orders', [])
    is_recent_guest = order.order_number in session_orders

    auth_phone = str(request.query_params.get('phone', '')).strip().replace(' ', '')
    auth_email = str(request.query_params.get('email', '')).strip().lower()
    phone_matches = bool(auth_phone and order.shipping_phone and auth_phone == order.shipping_phone.replace(' ', ''))
    email_matches = bool(auth_email and order.user and order.user.email and auth_email == order.user.email.lower())

    is_guest_account = not order.user.has_usable_password() if order.user else True
    if not is_guest_account and not is_recent_guest:
        return Response(
            {'success': False, 'message': 'Please log in to your account to view this order.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    if not (is_recent_guest or phone_matches or email_matches):
        return Response(
            {'success': False, 'message': 'Authentication required to view this order.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )
    return None


class OrderDetailView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, order_number):
        try:
            order = Order.objects.prefetch_related('items', 'status_history').get(order_number=order_number)
        except Order.DoesNotExist:
            return Response({'success': False, 'message': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        auth_error = _authorize_order_read(request, order)
        if auth_error is not None:
            return auth_error

        serializer = OrderSerializer(order)
        return Response({'success': True, 'order': serializer.data})


class OrderInvoicePDFView(APIView):
    """
    GET /api/orders/<order_number>/invoice/
    Streams a downloadable PDF bill/invoice for an authorized order.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request, order_number):
        try:
            order = Order.objects.select_related('user').prefetch_related('items').get(order_number=order_number)
        except Order.DoesNotExist:
            return Response({'success': False, 'message': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        auth_error = _authorize_order_read(request, order)
        if auth_error is not None:
            return auth_error

        pdf_bytes = build_order_invoice_pdf(order)
        safe_order_num = re.sub(r'[^A-Za-z0-9_-]', '', order.order_number) or 'order'
        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="invoice_{safe_order_num}.pdf"'
        response['Cache-Control'] = 'private, no-store'
        return response


class CancelOrderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, order_number):
        try:
            order = Order.objects.get(order_number=order_number)
        except Order.DoesNotExist:
            return Response({
                'success': False,
                'message': f"Order #{order_number} not found."
            }, status=status.HTTP_404_NOT_FOUND)

        # Enforce order ownership (customers can only cancel their own orders; staff can also cancel)
        if order.user_id != request.user.id and not request.user.is_staff:
            return Response({
                'success': False,
                'message': 'Access denied: You do not have permission to cancel this order.'
            }, status=status.HTTP_403_FORBIDDEN)

        user_reason = str(request.data.get('reason', '')).strip() or 'Cancelled by customer'

        try:
            with transaction.atomic():
                # Acquire exclusive row lock on order to prevent concurrent duplicate cancellations
                order = Order.objects.select_for_update().get(id=order.id)

                if not order.is_cancellable:
                    if order.status == 'CANCELLED':
                        return Response({
                            'success': False,
                            'message': f"Order #{order_number} has already been cancelled."
                        }, status=status.HTTP_400_BAD_REQUEST)
                    elif order.status in ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED']:
                        return Response({
                            'success': False,
                            'message': f"Order #{order_number} has already been {order.get_status_display().lower()} and is no longer eligible for cancellation."
                        }, status=status.HTTP_400_BAD_REQUEST)
                    else:
                        return Response({
                            'success': False,
                            'message': f"Order #{order_number} cannot be cancelled in status '{order.status}'."
                        }, status=status.HTTP_400_BAD_REQUEST)

                prev_status = order.status
                prev_payment_status = order.payment_status

                # Handle online payments and refunds
                refund_note = ""
                if prev_payment_status == 'PAID':
                    # Check payment method and attempt refund if supported
                    if order.payment_method == 'RAZORPAY' and order.razorpay_payment_id:
                        # Attempt Razorpay refund only for live non-mock IDs
                        is_mock_payment = (
                            order.razorpay_payment_id.startswith(('pay_test_', 'pay_mock_')) or
                            getattr(settings, 'RAZORPAY_MOCK_MODE', False)
                        )
                        if not is_mock_payment:
                            try:
                                key_id, key_secret = _get_razorpay_credentials()
                                client = razorpay.Client(auth=(key_id, key_secret))
                                amount_in_paise = int(round(float(order.total_amount) * 100))
                                rf = client.payment.refund(order.razorpay_payment_id, {'amount': amount_in_paise})
                                if rf.get('status') in ['processed', 'captured']:
                                    order.payment_status = 'REFUNDED'
                                    refund_note = f"Razorpay refund processed (ID: {rf.get('id')})"
                                else:
                                    refund_note = f"Razorpay refund initiated (Status: {rf.get('status')})"
                            except ValueError as cfg_err:
                                logger.error(f"Razorpay refund configuration error for #{order.order_number}: {cfg_err}")
                                refund_note = f"Payment was captured online (₹{order.total_amount}). Automatic gateway refund unavailable (gateway not configured). Flagged for staff refund processing."
                            except Exception as rzp_err:
                                refund_note = f"Payment was captured online (₹{order.total_amount}). Automatic gateway refund unavailable ({str(rzp_err)}). Flagged for staff refund processing."
                        else:
                            refund_note = f"Payment was captured in Test/Mock Mode (₹{order.total_amount}). Refund recorded for processing."
                    else:
                        refund_note = f"Paid order (₹{order.total_amount}). Refund queued for staff processing."

                order.status = 'CANCELLED'
                order.save()

                # Audit status transition
                full_notes = f"{user_reason}"
                if refund_note:
                    full_notes += f" | {refund_note}"

                OrderStatusHistory.objects.create(
                    order=order,
                    changed_by=request.user,
                    from_status=prev_status,
                    to_status='CANCELLED',
                    notes=full_notes
                )

                # Restore stock for ordered variants (guarded against duplicate restoration)
                stock_restored_count = _restore_order_variant_stock(
                    order,
                    staff_user=None if not request.user.is_staff else request.user,
                    reason=f"Order #{order.order_number} cancelled by {'staff' if request.user.is_staff else 'customer'}",
                )

                # Formulate comprehensive feedback message
                if order.payment_status == 'REFUNDED':
                    msg = f"Order #{order_number} has been cancelled. Your refund of ₹{order.total_amount} has been processed to your original payment method."
                elif prev_payment_status == 'PAID':
                    msg = f"Order #{order_number} has been cancelled. As payment was received online, a refund of ₹{order.total_amount} has been queued for your original payment method."
                else:
                    msg = f"Order #{order_number} has been cancelled successfully and reserved inventory was restored."

                return Response({
                    'success': True,
                    'message': msg,
                    'order': OrderSerializer(order).data
                })
        except Exception as e:
            return Response({
                'success': False,
                'message': f"Failed to cancel order: {str(e)}"
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# -------------------------------------------------------------------
# RAZORPAY PAYMENT ENDPOINTS (PHASE 8)
# -------------------------------------------------------------------

def _is_placeholder_razorpay_value(value: str) -> bool:
    """Detect unreplaced template placeholders or legacy dummy test strings."""
    upper = value.upper()
    lower = value.lower()
    return (
        'YOUR_LIVE_' in upper
        or 'YOUR_TEST_' in upper
        or 'YOUR_NEW_TEST_' in upper
        or 'PLACEHOLDER' in upper
        or 'CHANGE_ME' in upper
        or ('menschoice' in lower and lower.endswith(('key123', 'secret123')))
    )


def _get_razorpay_credentials():
    """
    Retrieve (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) strictly from Django settings.
    Fails closed when credentials are missing, when live keys are supplied while
    RAZORPAY_TEST_MODE_ONLY=True, or when dummy/placeholder values are used with DEBUG=False.
    """
    key_id = str(getattr(settings, 'RAZORPAY_KEY_ID', '') or '').strip()
    key_secret = str(getattr(settings, 'RAZORPAY_KEY_SECRET', '') or '').strip()
    if not key_id or not key_secret:
        raise ValueError("Razorpay gateway credentials are not configured.")
    if getattr(settings, 'RAZORPAY_TEST_MODE_ONLY', True) and key_id.startswith('rzp_live_'):
        raise ValueError("Live Razorpay keys are blocked while TEST MODE ONLY is enabled.")
    if not settings.DEBUG and (
        _is_placeholder_razorpay_value(key_id)
        or _is_placeholder_razorpay_value(key_secret)
    ):
        raise ValueError("Placeholder or dummy Razorpay credentials cannot be used when DEBUG=False.")
    return key_id, key_secret


def _get_razorpay_webhook_secret():
    """
    Retrieve RAZORPAY_WEBHOOK_SECRET strictly from Django settings.
    Fails closed when missing, or when a dummy/placeholder secret is used with DEBUG=False.
    """
    webhook_secret = str(getattr(settings, 'RAZORPAY_WEBHOOK_SECRET', '') or '').strip()
    if not webhook_secret:
        raise ValueError("Razorpay webhook secret is not configured.")
    if not settings.DEBUG and _is_placeholder_razorpay_value(webhook_secret):
        raise ValueError("Placeholder or dummy Razorpay webhook secret cannot be used when DEBUG=False.")
    return webhook_secret


def _get_authorized_payment_order(request, order_number):
    """
    Resolve an Order for Razorpay payment initiation/verification while enforcing ownership:
    - Guest payment access is completely disabled; caller must be authenticated.
    - Authenticated users may pay only for their own orders.
    """
    normalized_order_number = str(order_number or '').strip()
    if not normalized_order_number:
        return None, Response({'success': False, 'message': 'order_number is required.'}, status=status.HTTP_400_BAD_REQUEST)

    if not request.user.is_authenticated:
        return None, Response(
            {'success': False, 'message': 'Authentication required to complete payment for this order.'},
            status=status.HTTP_401_UNAUTHORIZED
        )

    order = Order.objects.select_related('user').filter(order_number=normalized_order_number, user=request.user).first()
    if not order:
        return None, Response({'success': False, 'message': 'Order not found or unauthorized.'}, status=status.HTTP_404_NOT_FOUND)
    return order, None


class CreateRazorpayOrderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        order, err_response = _get_authorized_payment_order(request, request.data.get('order_number'))
        if err_response is not None:
            return err_response
        order_number = order.order_number

        if order.status == 'CANCELLED':
            return Response({'success': False, 'message': f"Order #{order_number} has been cancelled and cannot accept payment."}, status=status.HTTP_400_BAD_REQUEST)

        if order.payment_status == 'PAID':
            return Response({'success': False, 'message': f"Order #{order_number} is already paid."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            key_id, key_secret = _get_razorpay_credentials()
        except ValueError as cfg_err:
            logger.error(f"Razorpay configuration error creating order for #{order.order_number}: {cfg_err}")
            return Response({
                'success': False,
                'message': 'Online payment gateway is not configured on the server.'
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        # Convert amount to smallest currency unit (paise)
        amount_in_paise = int(round(float(order.total_amount) * 100))
        customer_email = order.user.email if order.user and order.user.email else (request.user.email if request.user.is_authenticated else '')

        client = razorpay.Client(auth=(key_id, key_secret))

        try:
            razorpay_order = client.order.create({
                'amount': amount_in_paise,
                'currency': 'INR',
                'receipt': order.order_number,
                'notes': {
                    'order_number': order.order_number,
                    'customer_email': customer_email,
                }
            })
            rzp_id = razorpay_order['id']

            order.razorpay_order_id = rzp_id
            order.payment_method = 'RAZORPAY'
            order.save(update_fields=['razorpay_order_id', 'payment_method'])

            return Response({
                'success': True,
                'key_id': key_id,
                'amount': amount_in_paise,
                'currency': 'INR',
                'razorpay_order_id': rzp_id,
                'order_number': order.order_number,
                'customer_name': order.shipping_name,
                'customer_email': customer_email,
                'customer_phone': order.shipping_phone,
            })
        except Exception as rzp_err:
            logger.error(f"Razorpay order creation failed for #{order.order_number}: {str(rzp_err)}")
            return Response({
                'success': False,
                'message': f"Payment gateway order creation failed: {str(rzp_err)}"
            }, status=status.HTTP_502_BAD_GATEWAY)


class VerifyRazorpayPaymentView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        order_number = request.data.get('order_number')
        rzp_order_id = request.data.get('razorpay_order_id')
        rzp_payment_id = request.data.get('razorpay_payment_id')
        rzp_signature = request.data.get('razorpay_signature')

        if not all([order_number, rzp_order_id, rzp_payment_id, rzp_signature]):
            return Response({'success': False, 'message': 'Missing required payment verification parameters.'}, status=status.HTTP_400_BAD_REQUEST)

        order, err_response = _get_authorized_payment_order(request, order_number)
        if err_response is not None:
            return err_response
        order_number = order.order_number

        if order.status == 'CANCELLED':
            return Response({'success': False, 'message': f"Order #{order_number} has been cancelled and cannot accept payment."}, status=status.HTTP_400_BAD_REQUEST)

        # Idempotent response if already verified
        if order.payment_status == 'PAID':
            return Response({
                'success': True,
                'message': 'Order payment already verified.',
                'order': OrderSerializer(order).data
            })

        try:
            key_id, key_secret = _get_razorpay_credentials()
        except ValueError as cfg_err:
            logger.error(f"Razorpay configuration error verifying payment for #{order.order_number}: {cfg_err}")
            return Response({
                'success': False,
                'message': 'Online payment gateway is not configured on the server.'
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        # 1. Server-side constant-time HMAC SHA256 Signature Verification
        import hashlib
        msg = f"{rzp_order_id}|{rzp_payment_id}".encode('utf-8')
        expected_sig = hmac.new(key_secret.encode('utf-8'), msg, hashlib.sha256).hexdigest()
        is_valid = hmac.compare_digest(rzp_signature, expected_sig)

        client = razorpay.Client(auth=(key_id, key_secret))
        if not is_valid:
            try:
                client.utility.verify_payment_signature({
                    'razorpay_order_id': rzp_order_id,
                    'razorpay_payment_id': rzp_payment_id,
                    'razorpay_signature': rzp_signature
                })
                is_valid = True
            except Exception:
                is_valid = False

        if not is_valid:
            order.payment_status = 'FAILED'
            order.save(update_fields=['payment_status'])
            return Response({'success': False, 'message': 'Razorpay signature verification failed.'}, status=status.HTTP_400_BAD_REQUEST)

        # 2. Check for order ID mismatch
        if order.razorpay_order_id and order.razorpay_order_id != rzp_order_id:
            return Response({'success': False, 'message': 'Razorpay order ID mismatch.'}, status=status.HTTP_400_BAD_REQUEST)

        # 3. Fetch or independently verify payment entity with gateway
        expected_amount_paise = int(round(float(order.total_amount) * 100))
        expected_currency = 'INR'

        payment_entity = None
        try:
            payment_entity = client.payment.fetch(rzp_payment_id)
        except Exception as fetch_err:
            logger.warning(f"Gateway payment fetch failed for {rzp_payment_id}: {fetch_err}")
            # Offline test mode safety: allow simulated entities if in explicit test/mock mode or test prefix
            if getattr(settings, 'RAZORPAY_MOCK_MODE', False) or rzp_payment_id.startswith('pay_test_') or rzp_payment_id.startswith('pay_mock_'):
                payment_entity = {
                    'id': rzp_payment_id,
                    'order_id': rzp_order_id,
                    'amount': expected_amount_paise,
                    'currency': expected_currency,
                    'status': 'captured'
                }
            else:
                return Response({
                    'success': False,
                    'message': f"Unable to verify payment status with payment gateway: {str(fetch_err)}"
                }, status=status.HTTP_502_BAD_GATEWAY)

        # 4. Independent Status, Amount & Currency Verification against server-side order total
        actual_status = str(payment_entity.get('status') or '').lower()
        actual_amount = payment_entity.get('amount')
        actual_currency = payment_entity.get('currency', '').upper()
        actual_order_id = payment_entity.get('order_id')

        if actual_status not in ('captured', 'authorized'):
            logger.warning(f"Payment gateway status not captured for order {order_number}: {actual_status}")
            order.payment_status = 'FAILED'
            order.save(update_fields=['payment_status'])
            return Response(
                {'success': False, 'message': f"Payment failed or was not captured (status: {actual_status or 'unknown'})."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if actual_order_id and actual_order_id != rzp_order_id:
            order.payment_status = 'FAILED'
            order.save(update_fields=['payment_status'])
            return Response({'success': False, 'message': 'Payment entity order ID mismatch.'}, status=status.HTTP_400_BAD_REQUEST)

        if actual_amount != expected_amount_paise:
            logger.warning(f"Payment amount mismatch for order {order_number}: expected {expected_amount_paise}, got {actual_amount}")
            order.payment_status = 'FAILED'
            order.save(update_fields=['payment_status'])
            return Response({
                'success': False,
                'message': f"Payment amount mismatch: expected ₹{order.total_amount}, got ₹{actual_amount / 100 if actual_amount else 0}."
            }, status=status.HTTP_400_BAD_REQUEST)

        if actual_currency != expected_currency:
            logger.warning(f"Payment currency mismatch for order {order_number}: expected {expected_currency}, got {actual_currency}")
            order.payment_status = 'FAILED'
            order.save(update_fields=['payment_status'])
            return Response({
                'success': False,
                'message': f"Payment currency mismatch: expected {expected_currency}, got {actual_currency}."
            }, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            order = Order.objects.select_for_update().get(id=order.id)
            if order.payment_status != 'PAID':
                old_status = order.status
                order.payment_status = 'PAID'
                if order.status in ['AWAITING_PAYMENT', 'PENDING_PAYMENT']:
                    order.status = 'PROCESSING'
                order.razorpay_order_id = rzp_order_id
                order.razorpay_payment_id = rzp_payment_id
                order.razorpay_signature = rzp_signature
                order.save()

                OrderStatusHistory.objects.create(
                    order=order,
                    changed_by=request.user if request.user.is_authenticated else None,
                    from_status=old_status,
                    to_status=order.status,
                    notes=f"Payment verified via Razorpay Test/Gateway Checkout (Payment ID: {rzp_payment_id})."
                )

        return Response({
            'success': True,
            'message': 'Payment verified successfully.',
            'order': OrderSerializer(order).data
        })


class RazorpayWebhookView(APIView):
    authentication_classes = []  # Webhooks must NOT use session authentication
    permission_classes = [permissions.AllowAny]
    throttle_classes = []  # Webhooks must NOT be rate throttled

    def post(self, request):
        try:
            webhook_secret = _get_razorpay_webhook_secret()
        except ValueError as cfg_err:
            logger.error(f"Razorpay webhook configuration error: {cfg_err}")
            return Response({
                'status': 'configuration_error',
                'message': 'Payment webhook verification is not configured on the server.'
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        webhook_signature = request.headers.get('X-Razorpay-Signature', '')
        raw_body = request.body.decode('utf-8')

        key_id = str(getattr(settings, 'RAZORPAY_KEY_ID', '') or '').strip()
        key_secret = str(getattr(settings, 'RAZORPAY_KEY_SECRET', '') or '').strip()
        client = razorpay.Client(auth=(key_id, key_secret))

        try:
            client.utility.verify_webhook_signature(raw_body, webhook_signature, webhook_secret)
        except Exception as e:
            logger.warning(f"Razorpay webhook rejected: signature verification failed: {e}")
            return Response({'status': 'invalid signature', 'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

        event_data = request.data
        if not isinstance(event_data, dict):
            return Response({'status': 'invalid payload'}, status=status.HTTP_400_BAD_REQUEST)

        event_type = event_data.get('event')

        if event_type in ['payment.captured', 'order.paid']:
            payload_entity = event_data.get('payload', {}).get('payment', {}).get('entity', {})
            rzp_order_id = payload_entity.get('order_id')
            rzp_payment_id = payload_entity.get('id')
            actual_amount = payload_entity.get('amount')
            actual_currency = payload_entity.get('currency', '').upper()

            if rzp_order_id:
                try:
                    with transaction.atomic():
                        order = Order.objects.select_for_update().filter(razorpay_order_id=rzp_order_id).first()
                        if not order:
                            return Response({'status': 'order_not_found', 'event': event_type}, status=status.HTTP_200_OK)

                        expected_paise = int(round(float(order.total_amount) * 100))
                        if actual_amount is not None and actual_amount != expected_paise:
                            logger.warning(f"Webhook amount mismatch for order {order.order_number}: expected {expected_paise}, got {actual_amount}")
                            return Response({'status': 'amount_mismatch', 'event': event_type}, status=status.HTTP_400_BAD_REQUEST)

                        if actual_currency and actual_currency != 'INR':
                            logger.warning(f"Webhook currency mismatch for order {order.order_number}: expected INR, got {actual_currency}")
                            return Response({'status': 'currency_mismatch', 'event': event_type}, status=status.HTTP_400_BAD_REQUEST)

                        # Idempotent: If already paid, do nothing
                        if order.payment_status == 'PAID':
                            logger.info(f"Order #{order.order_number} already paid. Webhook {event_type} handled idempotently.")
                            return Response({'status': 'already_paid', 'event': event_type}, status=status.HTTP_200_OK)

                        # Safe path for delayed webhook on already CANCELLED order:
                        if order.status == 'CANCELLED':
                            logger.warning(f"Delayed payment webhook received for already CANCELLED order #{order.order_number}. Flagged for refund/reconciliation.")
                            order.payment_status = 'REFUND_PENDING'
                            if rzp_payment_id:
                                order.razorpay_payment_id = rzp_payment_id
                            order.save()

                            OrderStatusHistory.objects.create(
                                order=order,
                                changed_by=None,
                                from_status='CANCELLED',
                                to_status='CANCELLED',
                                notes=f"Delayed payment webhook ({event_type}) received for cancelled order. Payment ID: {rzp_payment_id}. Flagged for reconciliation/refund."
                            )
                            return Response({'status': 'cancelled_flagged_for_refund', 'event': event_type}, status=status.HTTP_200_OK)

                        # Normal unpaid order transition to PAID
                        old_status = order.status
                        order.payment_status = 'PAID'
                        if order.status in ['AWAITING_PAYMENT', 'PENDING_PAYMENT']:
                            order.status = 'PROCESSING'
                        if rzp_payment_id:
                            order.razorpay_payment_id = rzp_payment_id
                        order.save()

                        OrderStatusHistory.objects.create(
                            order=order,
                            changed_by=None,
                            from_status=old_status,
                            to_status=order.status,
                            notes=f"Payment captured via Razorpay webhook ({event_type}). Payment ID: {rzp_payment_id}."
                        )
                except Exception as ex:
                    logger.error(f"Webhook update error: {ex}")
                    return Response({'status': 'error', 'message': str(ex)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        elif event_type == 'payment.failed':
            payload_entity = event_data.get('payload', {}).get('payment', {}).get('entity', {})
            rzp_order_id = payload_entity.get('order_id')
            rzp_payment_id = payload_entity.get('id')
            err_desc = str(payload_entity.get('error_description') or payload_entity.get('error_reason') or 'Payment failed at gateway.')

            if rzp_order_id:
                try:
                    with transaction.atomic():
                        order = Order.objects.select_for_update().filter(razorpay_order_id=rzp_order_id).first()
                        if not order:
                            return Response({'status': 'order_not_found', 'event': event_type}, status=status.HTTP_200_OK)

                        if order.payment_status == 'PAID' or order.status == 'CANCELLED':
                            return Response({'status': 'ignored_terminal_or_paid', 'event': event_type}, status=status.HTTP_200_OK)

                        if order.payment_status != 'FAILED':
                            order.payment_status = 'FAILED'
                            if rzp_payment_id and not order.razorpay_payment_id:
                                order.razorpay_payment_id = rzp_payment_id
                            order.save()

                            OrderStatusHistory.objects.create(
                                order=order,
                                changed_by=None,
                                from_status=order.status,
                                to_status=order.status,
                                notes=f"Payment failed via Razorpay webhook ({err_desc}). Payment ID: {rzp_payment_id or 'N/A'}."
                            )
                except Exception as ex:
                    logger.error(f"Webhook payment.failed update error: {ex}")
                    return Response({'status': 'error', 'message': str(ex)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        return Response({'status': 'success', 'event': event_type}, status=status.HTTP_200_OK)


# -------------------------------------------------------------------
# ADMIN DASHBOARD & MANAGEMENT ENDPOINTS (PHASE 9)
# -------------------------------------------------------------------

class AdminDashboardStatsView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        total_products = Product.objects.filter(is_archived=False).count()
        active_products = total_products
        low_stock_products = ProductVariant.objects.filter(stock_quantity__gt=0, stock_quantity__lte=F('low_stock_threshold')).count()
        out_of_stock_products = ProductVariant.objects.filter(stock_quantity=0).count()

        total_orders = Order.objects.count()
        pending_orders = Order.objects.filter(status__in=['AWAITING_PAYMENT', 'PENDING_PAYMENT', 'PROCESSING']).count()
        confirmed_payments = Order.objects.filter(payment_status='PAID').count()
        total_customers = User.objects.filter(is_staff=False).count()
        
        # Sales revenue calculated ONLY from verified successful payments
        sales_revenue = float(Order.objects.filter(payment_status='PAID').aggregate(Sum('total_amount'))['total_amount__sum'] or 0.0)

        # Sales trend by date for paid orders over an appropriate time window (default 14 days)
        try:
            days_count = int(request.query_params.get('days', 14))
            days_count = max(7, min(days_count, 60))
        except (ValueError, TypeError):
            days_count = 14

        today = timezone.localdate()
        start_date = today - datetime.timedelta(days=days_count - 1)

        paid_orders = Order.objects.filter(payment_status='PAID')
        daily_sales = {}
        for o in paid_orders:
            local_d = timezone.localtime(o.created_at).date()
            d_key = local_d.strftime('%Y-%m-%d')
            daily_sales[d_key] = daily_sales.get(d_key, 0.0) + float(o.total_amount)

        sales_trend = []
        for i in range(days_count):
            cur_d = start_date + datetime.timedelta(days=i)
            cur_key = cur_d.strftime('%Y-%m-%d')
            sales_trend.append({
                'date': cur_key,
                'label': cur_d.strftime('%b %d'),
                'amount': round(daily_sales.get(cur_key, 0.0), 2)
            })

        # Order status breakdown
        status_counts = Order.objects.values('status').annotate(count=Count('id'))
        status_breakdown = [{'status': item['status'], 'count': item['count']} for item in status_counts]

        return Response({
            'success': True,
            'metrics': {
                'total_products': total_products,
                'active_products': active_products,
                'low_stock_products': low_stock_products,
                'out_of_stock_products': out_of_stock_products,
                'total_orders': total_orders,
                'pending_orders': pending_orders,
                'confirmed_payments': confirmed_payments,
                'total_customers': total_customers,
                'sales_revenue': round(sales_revenue, 2),
            },
            'sales_trend': sales_trend,
            'status_breakdown': status_breakdown,
        })


class AdminProductListCreateView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        search = request.query_params.get('search', '').strip()
        category_id = request.query_params.get('category', '')
        status_filter = request.query_params.get('status', 'active')

        products = Product.objects.all().select_related('category').prefetch_related('variants', 'images')

        if status_filter == 'active':
            products = products.filter(is_archived=False)
        elif status_filter == 'archived':
            products = products.filter(is_archived=True)

        if category_id:
            products = products.filter(category_id=category_id)

        if search:
            products = products.filter(
                Q(name__icontains=search) |
                Q(slug__icontains=search) |
                Q(description__icontains=search)
            )

        products = products.order_by('-created_at')
        serializer = ProductSerializer(products, many=True)
        return Response({'success': True, 'products': serializer.data})

    def post(self, request):
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        
        # Attribute aliasing for full frontend/model interoperability
        if 'compare_at_price' in data and not data.get('original_price'):
            data['original_price'] = data['compare_at_price']
        if 'short_description' in data and not data.get('subtitle'):
            data['subtitle'] = data['short_description']
        if 'materials' in data and not data.get('fabric'):
            data['fabric'] = data['materials']
        if 'care_instructions' in data and not data.get('care'):
            data['care'] = data['care_instructions']

        name = data.get('name', '').strip()
        price = data.get('price')
        category_id = data.get('category')

        if not name:
            return Response({'success': False, 'message': 'Product name is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if not price or float(price) <= 0:
            return Response({'success': False, 'message': 'Price must be a positive number.'}, status=status.HTTP_400_BAD_REQUEST)
        if not category_id:
            return Response({'success': False, 'message': 'Category is required.'}, status=status.HTTP_400_BAD_REQUEST)

        if not data.get('slug'):
            from django.utils.text import slugify
            data['slug'] = slugify(name)

        serializer = AdminProductWriteSerializer(data=data)
        if serializer.is_valid():
            product = serializer.save()

            # Create variants
            variants_data = request.data.get('variants', [])
            if isinstance(variants_data, list) and len(variants_data) > 0:
                for v in variants_data:
                    ProductVariant.objects.create(
                        product=product,
                        size=v.get('size', '32'),
                        color_name=v.get('color_name', 'Standard'),
                        color_hex=v.get('color_hex', '#000000'),
                        sku=v.get('sku', f"{product.slug[:10].upper()}-{v.get('size', '32')}"),
                        stock_quantity=int(v.get('stock_quantity', 50)),
                        low_stock_threshold=int(v.get('low_stock_threshold', 10))
                    )
            else:
                for sz in ['30', '32', '34']:
                    ProductVariant.objects.create(
                        product=product,
                        size=sz,
                        color_name='Standard',
                        color_hex='#000000',
                        sku=f"{product.slug[:10].upper()}-{sz}",
                        stock_quantity=50,
                        low_stock_threshold=10
                    )

            return Response({
                'success': True,
                'message': f"Product '{product.name}' created successfully.",
                'product': ProductSerializer(product).data
            }, status=status.HTTP_201_CREATED)
        return Response({'success': False, 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)


class AdminProductDetailView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request, pk_or_slug):
        product = _resolve_product(pk_or_slug, prefetch_related=('variants', 'images'))
        if not product:
            return Response({'success': False, 'message': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)

        return Response({'success': True, 'product': ProductSerializer(product).data})

    def patch(self, request, pk_or_slug):
        product = _resolve_product(pk_or_slug)
        if not product:
            return Response({'success': False, 'message': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)

        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if 'compare_at_price' in data and not data.get('original_price'):
            data['original_price'] = data['compare_at_price']
        if 'short_description' in data and not data.get('subtitle'):
            data['subtitle'] = data['short_description']
        if 'materials' in data and not data.get('fabric'):
            data['fabric'] = data['materials']
        if 'care_instructions' in data and not data.get('care'):
            data['care'] = data['care_instructions']

        serializer = AdminProductWriteSerializer(product, data=data, partial=True)
        if serializer.is_valid():
            updated_prod = serializer.save()
            return Response({
                'success': True,
                'message': f"Product '{updated_prod.name}' updated.",
                'product': ProductSerializer(updated_prod).data
            })
        return Response({'success': False, 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk_or_slug):
        product = _resolve_product(pk_or_slug)
        if not product:
            return Response({'success': False, 'message': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)
        product.is_archived = True
        product.save()
        return Response({'success': True, 'message': f"Product '{product.name}' archived."})


class AdminProductImageUploadView(APIView):
    permission_classes = [permissions.IsAdminUser]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk_or_slug):
        product = _resolve_product(pk_or_slug)
        if not product:
            return Response({'success': False, 'message': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)

        image_file = request.FILES.get('image')
        if not image_file:
            return Response({'success': False, 'message': 'No image file uploaded.'}, status=status.HTTP_400_BAD_REQUEST)

        ext = os.path.splitext(image_file.name)[1].lower()
        if ext not in ['.jpg', '.jpeg', '.png', '.webp']:
            return Response({'success': False, 'message': 'Only JPG, JPEG, PNG, and WEBP image files are allowed.'}, status=status.HTTP_400_BAD_REQUEST)

        if image_file.size > 5 * 1024 * 1024:
            return Response({'success': False, 'message': 'Image file size must be 5MB or smaller.'}, status=status.HTTP_400_BAD_REQUEST)

        from django.core.files.storage import default_storage
        file_path = default_storage.save(f"products/{image_file.name}", image_file)
        media_url = f"/media/{file_path}"

        is_primary = str(request.data.get('is_primary', 'false')).lower() == 'true'
        if is_primary:
            ProductImage.objects.filter(product=product).update(is_primary=False)

        img_obj = ProductImage.objects.create(
            product=product,
            image_url=media_url,
            alt_text=product.name,
            is_primary=is_primary or not ProductImage.objects.filter(product=product).exists(),
            display_order=ProductImage.objects.filter(product=product).count() + 1
        )

        return Response({
            'success': True,
            'message': 'Image uploaded successfully.',
            'image': ProductImageSerializer(img_obj).data,
            'product': ProductSerializer(product).data
        }, status=status.HTTP_201_CREATED)


class AdminInventoryListView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        search = request.query_params.get('search', '').strip()
        status_filter = request.query_params.get('status', 'all')

        variants = ProductVariant.objects.select_related('product')

        if status_filter == 'low':
            variants = variants.filter(stock_quantity__gt=0, stock_quantity__lte=F('low_stock_threshold'))
        elif status_filter == 'out':
            variants = variants.filter(stock_quantity=0)

        if search:
            variants = variants.filter(
                Q(sku__icontains=search) |
                Q(product__name__icontains=search) |
                Q(color_name__icontains=search) |
                Q(size__icontains=search)
            )

        variants = variants.order_by('product__name', 'size')

        data = []
        for v in variants:
            data.append({
                'id': v.id,
                'product_id': v.product.id,
                'product_name': v.product.name,
                'size': v.size,
                'color_name': v.color_name,
                'sku': v.sku,
                'stock_quantity': v.stock_quantity,
                'low_stock_threshold': v.low_stock_threshold,
                'is_low_stock': v.is_low_stock,
                'is_out_of_stock': v.is_out_of_stock,
            })

        return Response({'success': True, 'inventory': data})


class AdminStockAdjustView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def post(self, request):
        variant_id = request.data.get('variant_id')
        new_quantity = request.data.get('new_quantity')
        reason = str(request.data.get('reason', 'Manual Stock Adjustment')).strip()

        if variant_id is None or new_quantity is None:
            return Response({'success': False, 'message': 'variant_id and new_quantity are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            new_qty = int(new_quantity)
            if new_qty < 0:
                return Response({'success': False, 'message': 'Stock quantity cannot be negative.'}, status=status.HTTP_400_BAD_REQUEST)
        except ValueError:
            return Response({'success': False, 'message': 'Invalid stock quantity integer value.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                variant = ProductVariant.objects.select_for_update().get(pk=variant_id)
                old_qty = variant.stock_quantity
                change_amount = new_qty - old_qty

                variant.stock_quantity = new_qty
                variant.save()

                StockHistory.objects.create(
                    variant=variant,
                    product=variant.product,
                    staff_user=request.user,
                    previous_quantity=old_qty,
                    new_quantity=new_qty,
                    change_amount=change_amount,
                    reason=reason
                )

                return Response({
                    'success': True,
                    'message': f"Stock for {variant.product.name} ({variant.size}) updated from {old_qty} to {new_qty}.",
                    'variant': ProductVariantSerializer(variant).data
                })
        except ProductVariant.DoesNotExist:
            return Response({'success': False, 'message': 'Product variant not found.'}, status=status.HTTP_404_NOT_FOUND)


class AdminStockHistoryListView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        history = StockHistory.objects.select_related('variant', 'product', 'staff_user').order_by('-created_at')[:100]
        serializer = StockHistorySerializer(history, many=True)
        return Response({'success': True, 'history': serializer.data})


class AdminOrderListView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        search = request.query_params.get('search', '').strip()
        status_filter = request.query_params.get('status', 'all')
        payment_filter = request.query_params.get('payment_status', 'all')
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')

        orders = Order.objects.select_related('user').prefetch_related('items', 'status_history')

        if status_filter != 'all':
            orders = orders.filter(status=status_filter)

        if payment_filter != 'all':
            orders = orders.filter(payment_status=payment_filter)

        if start_date:
            orders = orders.filter(created_at__date__gte=start_date)
        if end_date:
            orders = orders.filter(created_at__date__lte=end_date)

        if search:
            orders = orders.filter(
                Q(order_number__icontains=search) |
                Q(shipping_name__icontains=search) |
                Q(shipping_phone__icontains=search) |
                Q(user__email__icontains=search)
            )

        orders = orders.order_by('-created_at')
        limit = request.query_params.get('limit')
        if limit and limit.isdigit():
            orders = orders[:int(limit)]
        serializer = AdminOrderSerializer(orders, many=True)
        return Response({'success': True, 'orders': serializer.data})


class AdminOrderDetailView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request, order_number):
        try:
            order = Order.objects.select_related('user').prefetch_related('items', 'status_history').get(order_number=order_number)
        except Order.DoesNotExist:
            return Response({'success': False, 'message': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = AdminOrderSerializer(order)
        return Response({'success': True, 'order': serializer.data})


class AdminOrderStatusUpdateView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def patch(self, request, order_number):
        new_status = request.data.get('status')
        notes = str(request.data.get('notes', '')).strip()

        valid_statuses = ['AWAITING_PAYMENT', 'PENDING_PAYMENT', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']
        if not new_status or new_status not in valid_statuses:
            return Response({'success': False, 'message': f"Invalid status. Must be one of: {', '.join(valid_statuses)}"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                order = Order.objects.select_for_update().get(order_number=order_number)
                old_status = order.status

                if old_status == new_status:
                    return Response({'success': True, 'message': 'Status unchanged.', 'order': AdminOrderSerializer(order).data})

                if old_status in ['DELIVERED', 'CANCELLED'] and new_status != old_status:
                    return Response({'success': False, 'message': f"Order #{order_number} is '{old_status}' and cannot change status."}, status=status.HTTP_400_BAD_REQUEST)

                order.status = new_status
                order.save()

                OrderStatusHistory.objects.create(
                    order=order,
                    changed_by=request.user,
                    from_status=old_status,
                    to_status=new_status,
                    notes=notes or f"Order status updated to {new_status} by staff."
                )

                if new_status == 'CANCELLED':
                    _restore_order_variant_stock(
                        order,
                        staff_user=request.user,
                        reason=f"Order #{order.order_number} cancelled by staff",
                    )

                return Response({
                    'success': True,
                    'message': f"Order #{order_number} status updated from '{old_status}' to '{new_status}'.",
                    'order': AdminOrderSerializer(order).data
                })
        except Order.DoesNotExist:
            return Response({'success': False, 'message': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)


class AdminReportView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')

        orders_qs = Order.objects.all()
        if start_date:
            orders_qs = orders_qs.filter(created_at__date__gte=start_date)
        if end_date:
            orders_qs = orders_qs.filter(created_at__date__lte=end_date)

        total_orders = orders_qs.count()
        paid_orders = orders_qs.filter(payment_status='PAID')
        verified_paid_sales = float(paid_orders.aggregate(Sum('total_amount'))['total_amount__sum'] or 0.0)

        best_sellers = OrderItem.objects.filter(order__payment_status='PAID')\
            .values('product_name')\
            .annotate(
                units_sold=Sum('quantity'),
                gross_sales=Sum(F('unit_price') * F('quantity')),
                total_qty=Sum('quantity'),
                total_revenue=Sum(F('unit_price') * F('quantity'))
            )\
            .order_by('-units_sold')[:10]

        low_stock_variants = ProductVariant.objects.filter(stock_quantity__lte=F('low_stock_threshold')).select_related('product')
        low_stock_data = [{
            'product_name': v.product.name,
            'size': v.size,
            'color': v.color_name,
            'sku': v.sku,
            'stock_quantity': v.stock_quantity,
            'is_out_of_stock': v.is_out_of_stock
        } for v in low_stock_variants]

        return Response({
            'success': True,
            'reports': {
                'total_orders': total_orders,
                'verified_paid_sales': round(verified_paid_sales, 2),
                'best_selling_products': list(best_sellers),
                'low_stock_variants': low_stock_data,
            }
        })


class AdminExportOrdersCSVView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')

        orders = Order.objects.select_related('user').prefetch_related('items').order_by('-created_at')
        if start_date:
            orders = orders.filter(created_at__date__gte=start_date)
        if end_date:
            orders = orders.filter(created_at__date__lte=end_date)

        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="mens_choice_orders_{datetime.datetime.now().strftime("%Y%m%d_%H%M%S")}.csv"'

        writer = csv.writer(response)
        writer.writerow([
            'Order Number', 'Date', 'Customer Name', 'Customer Email',
            'Customer Phone', 'Shipping City', 'Status', 'Payment Status',
            'Payment Method', 'Subtotal', 'Delivery Charge', 'Discount',
            'Total Amount', 'Verified Paid Revenue'
        ])

        for o in orders:
            cust_name = f"{o.user.first_name} {o.user.last_name}".strip() if o.user else o.shipping_name
            cust_email = o.user.email if o.user else ''
            verified_revenue = str(o.total_amount) if o.payment_status == 'PAID' else '0.00'

            writer.writerow([
                o.order_number,
                o.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                cust_name or o.shipping_name,
                cust_email,
                o.shipping_phone,
                o.shipping_city,
                o.status,
                o.payment_status,
                o.payment_method,
                str(o.subtotal),
                str(o.delivery_charge),
                str(o.discount),
                str(o.total_amount),
                verified_revenue
            ])

        return response


class AdminCategoryListCreateView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        categories = Category.objects.all()
        serializer = CategorySerializer(categories, many=True)
        return Response({'success': True, 'categories': serializer.data})

    def post(self, request):
        from django.utils.text import slugify

        data = request.data.copy()
        raw_name = str(data.get('name', '')).strip()
        if not raw_name:
            return Response(
                {'success': False, 'message': 'Category name is required.', 'errors': {'name': ['This field is required.']}},
                status=status.HTTP_400_BAD_REQUEST,
            )

        base_slug = slugify(raw_name) or 'category'
        unique_slug = base_slug
        counter = 2
        while Category.objects.filter(slug=unique_slug).exists():
            unique_slug = f"{base_slug}-{counter}"
            counter += 1
        data['slug'] = unique_slug

        serializer = CategorySerializer(data=data)
        if serializer.is_valid():
            cat = serializer.save()
            return Response({'success': True, 'category': CategorySerializer(cat).data}, status=status.HTTP_201_CREATED)
        first_err = next(iter(serializer.errors.values()))[0] if serializer.errors else 'Failed to create category.'
        return Response({'success': False, 'message': str(first_err), 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)


# -------------------------------------------------------------------
# PRODUCT REVIEWS & RATINGS ENDPOINTS (PHASE 11)
# -------------------------------------------------------------------

def update_product_rating_summary(product):
    approved_reviews = product.reviews.filter(is_approved=True)
    count = approved_reviews.count()
    if count > 0:
        total_stars = approved_reviews.aggregate(Sum('rating'))['rating__sum'] or 0
        avg = total_stars / count
        product.rating = Decimal(str(round(avg, 1)))
        product.review_count = count
    else:
        product.rating = Decimal('4.5')
        product.review_count = 0
    product.save(update_fields=['rating', 'review_count'])


class ProductReviewListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get_product(self, pk_or_slug):
        if str(pk_or_slug).isdigit():
            return Product.objects.filter(pk=pk_or_slug).first()
        return Product.objects.filter(slug=pk_or_slug).first()

    def get(self, request, pk_or_slug):
        product = self.get_product(pk_or_slug)
        if not product:
            return Response({'success': False, 'message': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)

        approved_reviews = Review.objects.filter(product=product, is_approved=True).select_related('user').order_by('-created_at')
        
        total_count = approved_reviews.count()
        breakdown = {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}
        for r in approved_reviews:
            if 1 <= r.rating <= 5:
                breakdown[r.rating] += 1

        avg_rating = float(product.rating) if total_count > 0 else 4.5

        user_review_data = None
        user_has_purchased = False
        if request.user.is_authenticated:
            user_rev = Review.objects.filter(product=product, user=request.user).first()
            if user_rev:
                user_review_data = ReviewSerializer(user_rev, context={'request': request}).data
            
            user_has_purchased = OrderItem.objects.filter(order__user=request.user, product=product).exists()

        serializer = ReviewSerializer(approved_reviews, many=True, context={'request': request})

        return Response({
            'success': True,
            'summary': {
                'average_rating': avg_rating,
                'total_reviews': total_count,
                'breakdown': breakdown,
            },
            'reviews': serializer.data,
            'user_review': user_review_data,
            'user_has_purchased': user_has_purchased,
            'can_review': request.user.is_authenticated and user_review_data is None,
        })

    def post(self, request, pk_or_slug):
        product = self.get_product(pk_or_slug)
        if not product:
            return Response({'success': False, 'message': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)

        existing_review = Review.objects.filter(product=product, user=request.user).first()
        if existing_review:
            return Response({'success': False, 'message': 'You have already submitted a review for this product. You may edit your existing review.'}, status=status.HTTP_400_BAD_REQUEST)

        rating = request.data.get('rating')
        title = str(request.data.get('title', '')).strip()
        comment = str(request.data.get('comment', '')).strip()

        if not rating:
            return Response({'success': False, 'message': 'Rating is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            rating_val = int(rating)
            if rating_val < 1 or rating_val > 5:
                return Response({'success': False, 'message': 'Rating must be an integer between 1 and 5 stars.'}, status=status.HTTP_400_BAD_REQUEST)
        except (ValueError, TypeError):
            return Response({'success': False, 'message': 'Invalid rating integer value.'}, status=status.HTTP_400_BAD_REQUEST)

        if not comment:
            return Response({'success': False, 'message': 'Review comment text is required.'}, status=status.HTTP_400_BAD_REQUEST)

        is_verified = OrderItem.objects.filter(order__user=request.user, product=product).exists()

        review = Review.objects.create(
            product=product,
            user=request.user,
            rating=rating_val,
            title=title,
            comment=comment,
            is_verified_purchase=is_verified,
            is_approved=True
        )

        update_product_rating_summary(product)

        return Response({
            'success': True,
            'message': 'Thank you! Your review has been submitted.',
            'review': ReviewSerializer(review, context={'request': request}).data,
            'product_rating': float(product.rating),
            'review_count': product.review_count
        }, status=status.HTTP_201_CREATED)


class ReviewDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_review(self, review_id):
        try:
            return Review.objects.select_related('product', 'user').get(pk=review_id)
        except Review.DoesNotExist:
            return None

    def patch(self, request, review_id):
        review = self.get_review(review_id)
        if not review:
            return Response({'success': False, 'message': 'Review not found.'}, status=status.HTTP_404_NOT_FOUND)

        if review.user != request.user and not request.user.is_staff:
            return Response({'success': False, 'message': 'You are not authorized to edit this review.'}, status=status.HTTP_403_FORBIDDEN)

        rating = request.data.get('rating')
        if rating is not None:
            try:
                rating_val = int(rating)
                if rating_val < 1 or rating_val > 5:
                    return Response({'success': False, 'message': 'Rating must be between 1 and 5.'}, status=status.HTTP_400_BAD_REQUEST)
                review.rating = rating_val
            except (ValueError, TypeError):
                return Response({'success': False, 'message': 'Invalid rating integer.'}, status=status.HTTP_400_BAD_REQUEST)

        if 'title' in request.data:
            review.title = str(request.data.get('title', '')).strip()

        if 'comment' in request.data:
            comment = str(request.data.get('comment', '')).strip()
            if not comment:
                return Response({'success': False, 'message': 'Review comment cannot be blank.'}, status=status.HTTP_400_BAD_REQUEST)
            review.comment = comment

        review.save()
        update_product_rating_summary(review.product)

        return Response({
            'success': True,
            'message': 'Review updated successfully.',
            'review': ReviewSerializer(review, context={'request': request}).data,
            'product_rating': float(review.product.rating)
        })

    def delete(self, request, review_id):
        review = self.get_review(review_id)
        if not review:
            return Response({'success': False, 'message': 'Review not found.'}, status=status.HTTP_404_NOT_FOUND)

        if review.user != request.user and not request.user.is_staff:
            return Response({'success': False, 'message': 'You are not authorized to delete this review.'}, status=status.HTTP_403_FORBIDDEN)

        product = review.product
        review.delete()
        update_product_rating_summary(product)

        return Response({
            'success': True,
            'message': 'Review deleted successfully.',
            'product_rating': float(product.rating),
            'review_count': product.review_count
        })


class AdminReviewListView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request, review_id=None):
        if review_id:
            try:
                review = Review.objects.select_related('product', 'user').get(pk=review_id)
                serializer = ReviewSerializer(review, context={'request': request})
                return Response({'success': True, 'review': serializer.data})
            except Review.DoesNotExist:
                return Response({'success': False, 'message': 'Review not found.'}, status=status.HTTP_404_NOT_FOUND)

        status_filter = request.query_params.get('status', 'all')
        rating_filter = request.query_params.get('rating')
        search = request.query_params.get('search', '').strip()

        reviews = Review.objects.select_related('product', 'user').order_by('-created_at')

        if status_filter == 'approved':
            reviews = reviews.filter(is_approved=True)
        elif status_filter == 'pending':
            reviews = reviews.filter(is_approved=False)

        if rating_filter and rating_filter.isdigit():
            reviews = reviews.filter(rating=int(rating_filter))

        if search:
            reviews = reviews.filter(
                Q(title__icontains=search) |
                Q(comment__icontains=search) |
                Q(product__name__icontains=search) |
                Q(user__username__icontains=search)
            )

        serializer = ReviewSerializer(reviews, many=True, context={'request': request})
        return Response({'success': True, 'reviews': serializer.data})

    def patch(self, request, review_id):
        try:
            review = Review.objects.get(pk=review_id)
        except Review.DoesNotExist:
            return Response({'success': False, 'message': 'Review not found.'}, status=status.HTTP_404_NOT_FOUND)

        if 'is_approved' in request.data:
            review.is_approved = str(request.data.get('is_approved')).lower() == 'true'

        review.save()
        update_product_rating_summary(review.product)

        return Response({
            'success': True,
            'message': f"Review status updated (Approved: {review.is_approved}).",
            'review': ReviewSerializer(review, context={'request': request}).data
        })

    def delete(self, request, review_id):
        try:
            review = Review.objects.get(pk=review_id)
        except Review.DoesNotExist:
            return Response({'success': False, 'message': 'Review not found.'}, status=status.HTTP_404_NOT_FOUND)
        prod = review.product
        review.delete()
        update_product_rating_summary(prod)
        return Response({'success': True, 'message': 'Review removed successfully.'})


class PublicFeaturedReviewsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        reviews = Review.objects.filter(is_approved=True).select_related('product', 'user').order_by('-rating', '-created_at')[:8]
        serializer = ReviewSerializer(reviews, many=True, context={'request': request})
        return Response({
            'success': True,
            'reviews': serializer.data
        })


class NewsletterSubscribeView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = str(request.data.get('email', '')).strip().lower()
        if not email or '@' not in email or '.' not in email:
            return Response({'success': False, 'message': 'Please provide a valid email address.'}, status=status.HTTP_400_BAD_REQUEST)
        
        return Response({
            'success': True,
            'message': 'Welcome to MEN\'S CHOICE Circle! Use code MENSCHOICE10 for 10% off your first order.',
            'code': 'MENSCHOICE10'
        }, status=status.HTTP_200_OK)


class AdminCustomerListView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        search = request.query_params.get('search', '').strip()
        customers = User.objects.filter(is_staff=False).select_related('profile').order_by('-date_joined')
        if search:
            customers = customers.filter(
                Q(username__icontains=search) |
                Q(email__icontains=search) |
                Q(first_name__icontains=search) |
                Q(last_name__icontains=search) |
                Q(profile__phone__icontains=search)
            )

        data = []
        for u in customers:
            order_count = Order.objects.filter(user=u).count()
            total_spent = Order.objects.filter(user=u, payment_status='PAID').aggregate(Sum('total_amount'))['total_amount__sum'] or 0.0
            phone = ''
            if hasattr(u, 'profile') and u.profile:
                phone = u.profile.phone
            data.append({
                'id': u.id,
                'name': u.get_full_name() or u.username,
                'email': u.email or u.username,
                'phone': phone,
                'orders_count': order_count,
                'total_spent': round(float(total_spent), 2),
                'date_joined': u.date_joined.strftime('%Y-%m-%d'),
                'is_active': u.is_active
            })
        return Response({'success': True, 'count': len(data), 'customers': data})


# ==============================================================================
# PHASE 2B: SHIPROCKET SHIPPING & TRACKING VIEWS
# ==============================================================================

class ShippingServiceabilityView(APIView):
    """
    GET /api/shipping/check-serviceability/?pincode=XXXXXX
    Checks courier serviceability and estimated delivery for 6-digit Indian PIN codes.
    Falls back gracefully without breaking checkout.
    """
    permission_classes = [permissions.AllowAny]

    def _build_fallback_response(self, pincode, message):
        fallback_est = get_delivery_estimate(pincode, timezone.now())
        expected_range = fallback_est.get('expected_delivery_range', '3–5 Business Days')
        return Response({
            'success': True,
            'is_serviceable': True,
            'pincode': pincode,
            'estimated_days': fallback_est.get('estimated_days', fallback_est.get('max_days', 5)),
            'expected_delivery_range': expected_range,
            'delivery_estimate_text': fallback_est.get('delivery_estimate_text', ''),
            'estimated_delivery': expected_range,
            'available_couriers': [{
                'courier_name': "MEN'S CHOICE Standard Express",
                'rate': 0.0,
                'etd': expected_range,
                'cod_supported': True
            }],
            'message': message
        })

    def get(self, request):
        pincode = str(request.query_params.get('pincode', '')).strip()
        weight_param = request.query_params.get('weight', '0.5')
        cod_param = request.query_params.get('cod', 'false').lower() in ('true', '1', 't')

        if not pincode or len(pincode) != 6 or not pincode.isdigit() or pincode.startswith('0'):
            return Response({
                'success': False,
                'message': 'Please provide a valid 6-digit Indian PIN code.'
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            weight = float(weight_param)
            if weight <= 0 or weight > 50:
                weight = 0.5
        except (ValueError, TypeError):
            weight = 0.5

        pickup_pincode = os.getenv('SHIPROCKET_PICKUP_PINCODE', '560001')

        try:
            service = get_shiprocket_service()
            result = service.check_serviceability(
                pickup_pincode=pickup_pincode,
                delivery_pincode=pincode,
                weight=weight,
                cod=cod_param
            )

            # Fallback to internal delivery rule if provider has no couriers
            if not result.get('success') or not result.get('available_couriers'):
                return self._build_fallback_response(pincode, 'Standard express delivery available.')

            couriers = result.get('available_couriers', [])
            fastest = result.get('fastest_courier') or (couriers[0] if couriers else {})
            cheapest = result.get('cheapest_courier') or (couriers[0] if couriers else {})

            return Response({
                'success': True,
                'is_serviceable': True,
                'pincode': pincode,
                'pickup_pincode': pickup_pincode,
                'available_couriers': couriers,
                'fastest_courier': fastest.get('courier_name'),
                'cheapest_rate': cheapest.get('rate'),
                'estimated_delivery': fastest.get('etd') or '3–5 Business Days',
                'message': result.get('message', 'Serviceable.')
            })
        except Exception as e:
            logger.error(f"Serviceability lookup error: {str(e)}")
            return self._build_fallback_response(pincode, 'Standard delivery available.')


class AdminShiprocketShipView(APIView):
    """
    POST /api/admin/orders/<order_number>/shiprocket-ship/
    Staff-only endpoint to create a Shiprocket shipment & assign AWB.
    STATUS RULE: Does NOT mark order as SHIPPED. Status stays PROCESSING (or confirmed)
    until courier pickup confirmation.
    """
    permission_classes = [permissions.IsAdminUser]

    def post(self, request, order_number):
        try:
            with transaction.atomic():
                order = Order.objects.select_for_update().get(order_number=order_number)

                # Validation: Cancellation & Delivery protection
                if order.status == 'CANCELLED':
                    return Response({
                        'success': False,
                        'message': f"Order #{order_number} has been cancelled and cannot be shipped."
                    }, status=status.HTTP_400_BAD_REQUEST)

                if order.status == 'DELIVERED':
                    return Response({
                        'success': False,
                        'message': f"Order #{order_number} has already been delivered."
                    }, status=status.HTTP_400_BAD_REQUEST)

                # Validation: Payment check (prepaid orders must be PAID)
                if order.payment_method != 'COD' and order.payment_status != 'PAID':
                    return Response({
                        'success': False,
                        'message': f"Order #{order_number} is unpaid ({order.payment_status}). Prepaid orders must be confirmed as paid before booking courier shipment."
                    }, status=status.HTTP_400_BAD_REQUEST)

                # Idempotency check: Repeated requests must not create duplicate shipments
                if order.shiprocket_shipment_id and order.shiprocket_awb:
                    return Response({
                        'success': True,
                        'message': f"Shipment already exists for Order #{order_number} (AWB: {order.shiprocket_awb}).",
                        'order': AdminOrderSerializer(order).data
                    })

                service = get_shiprocket_service()

                # Step 1: Create ad-hoc order in Shiprocket
                create_res = service.create_adhoc_order(order)
                if not create_res.get('success'):
                    return Response({
                        'success': False,
                        'message': f"Shiprocket order creation failed: {create_res.get('message', 'Unknown provider error')}"
                    }, status=status.HTTP_400_BAD_REQUEST)

                shipment_id = create_res.get('shiprocket_shipment_id')
                sr_order_id = create_res.get('shiprocket_order_id')

                # Step 2: Assign courier & generate AWB
                courier_id = request.data.get('courier_id')
                awb_res = service.assign_awb(shipment_id=shipment_id, courier_id=courier_id)
                if not awb_res.get('success'):
                    # Save shipment_id even if AWB assignment fails so it can be retried without recreating
                    order.shiprocket_order_id = sr_order_id or ''
                    order.shiprocket_shipment_id = shipment_id or ''
                    order.save(update_fields=['shiprocket_order_id', 'shiprocket_shipment_id'])
                    return Response({
                        'success': False,
                        'message': f"Shipment created ({shipment_id}) but AWB assignment failed: {awb_res.get('message', 'Courier unavailable')}"
                    }, status=status.HTTP_400_BAD_REQUEST)

                # Update Order fields
                order.shiprocket_order_id = sr_order_id or ''
                order.shiprocket_shipment_id = shipment_id or ''
                order.shiprocket_awb = awb_res.get('awb_code', '')
                order.shiprocket_courier_name = awb_res.get('courier_name', '')
                order.shiprocket_courier_id = str(awb_res.get('courier_company_id', ''))
                order.shiprocket_status = 'BOOKED_AND_MANIFESTED'
                order.shiprocket_tracking_url = awb_res.get('tracking_url', '')
                order.shiprocket_label_url = awb_res.get('label_url', '')
                order.shiprocket_manifest_url = awb_res.get('manifest_url', '')

                # STATUS CORRECTNESS: Do NOT mark as SHIPPED. Ensure it is at least PROCESSING.
                if order.status in ['AWAITING_PAYMENT', 'PENDING_PAYMENT']:
                    old_st = order.status
                    order.status = 'PROCESSING'
                    OrderStatusHistory.objects.create(
                        order=order,
                        changed_by=request.user,
                        from_status=old_st,
                        to_status='PROCESSING',
                        notes="Order status confirmed to Processing for logistics booking."
                    )

                order.save()

                # Audit status history
                OrderStatusHistory.objects.create(
                    order=order,
                    changed_by=request.user,
                    from_status=order.status,
                    to_status=order.status,
                    notes=f"Shiprocket shipment created (AWB: {order.shiprocket_awb}, Courier: {order.shiprocket_courier_name}). Awaiting courier pickup."
                )

                return Response({
                    'success': True,
                    'message': f"Shipment booked successfully with {order.shiprocket_courier_name} (AWB: {order.shiprocket_awb}). Awaiting courier pickup.",
                    'order': AdminOrderSerializer(order).data
                })

        except Order.DoesNotExist:
            return Response({'success': False, 'message': f"Order #{order_number} not found."}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            logger.error(f"Shiprocket booking error: {str(e)}")
            return Response({'success': False, 'message': f"Error creating shipment: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class OrderTrackingView(APIView):
    """
    GET /api/orders/<order_number>/tracking/
    Customer tracking endpoint with strict order ownership enforcement.
    Does not expose sensitive personal phone, full address, or payment credentials.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request, order_number):
        try:
            order = Order.objects.prefetch_related('status_history').get(order_number=order_number)
        except Order.DoesNotExist:
            return Response({'success': False, 'message': f"Order #{order_number} not found."}, status=status.HTTP_404_NOT_FOUND)

        # Enforce Customer Order Isolation Security
        if request.user.is_authenticated:
            if not request.user.is_staff and not request.user.is_superuser and order.user_id != request.user.id:
                return Response({'success': False, 'message': 'Access denied: You do not have permission to view tracking for this order.'}, status=status.HTTP_403_FORBIDDEN)
        else:
            session_orders = request.session.get('guest_orders', [])
            is_recent_guest = order_number in session_orders

            # Guest authorization verification via active session or matching phone/email parameters
            auth_phone = str(request.query_params.get('phone', '')).strip().replace(' ', '')
            auth_email = str(request.query_params.get('email', '')).strip().lower()

            phone_matches = bool(auth_phone and order.shipping_phone and auth_phone == order.shipping_phone.replace(' ', ''))
            email_matches = bool(auth_email and order.user and order.user.email and auth_email == order.user.email.lower())

            is_authorized = is_recent_guest or phone_matches or email_matches
            if not is_authorized:
                return Response({'success': False, 'message': 'Authentication required to view tracking for this order.'}, status=status.HTTP_401_UNAUTHORIZED)

        # Response payload: Privacy-safe logistics data only
        base_tracking = {
            'success': True,
            'order_number': order.order_number,
            'order_status': order.status,
            'payment_status': order.payment_status,
            'payment_method': order.payment_method,
            'destination_city': order.shipping_city,
            'destination_pincode': order.shipping_pincode,
            'expected_delivery_date': order.expected_delivery_date,
            'expected_delivery_range': order.expected_delivery_range,
            'delivery_estimate_text': order.delivery_estimate_text,
            'delivery_time_window': order.delivery_time_window,
        }

        if not order.shiprocket_awb:
            return Response({
                **base_tracking,
                'has_shipment': False,
                'message': 'Shipment is being prepared at our fulfillment center. Tracking number will be available shortly.',
                'awb_code': '',
                'courier_name': '',
                'tracking_url': '',
                'scans': []
            })

        # Fetch real-time or cached scans from provider
        service = get_shiprocket_service()
        track_res = service.track_awb(order.shiprocket_awb)

        return Response({
            **base_tracking,
            'has_shipment': True,
            'shipment_id': order.shiprocket_shipment_id,
            'awb_code': order.shiprocket_awb,
            'courier_name': order.shiprocket_courier_name,
            'tracking_url': order.shiprocket_tracking_url,
            'current_status': track_res.get('current_status', order.shiprocket_status or 'IN_TRANSIT'),
            'scans': track_res.get('scans', []),
            'is_simulated': track_res.get('is_mock', False),
            'message': 'Simulated logistics tracking data (Testing Mode).' if track_res.get('is_mock') else 'Live tracking information retrieved.'
        })


class ShiprocketWebhookView(APIView):
    """
    POST /api/shipping/shiprocket/webhook/
    Webhook receiver for Shiprocket tracking and milestone updates.
    Enforces secure constant-time token comparison, idempotent transitions,
    and protection against out-of-order or duplicate events.
    """
    authentication_classes = []  # Webhook does not use session authentication
    permission_classes = [permissions.AllowAny]
    throttle_classes = []  # Webhooks must NOT be rate throttled

    def post(self, request):
        configured_token = str(getattr(settings, 'SHIPROCKET_WEBHOOK_TOKEN', '') or '').strip()

        # Fail closed when webhook token is not configured on the server
        if not configured_token:
            logger.error("Shiprocket webhook rejected: SHIPROCKET_WEBHOOK_TOKEN is not configured.")
            return Response(
                {'success': False, 'message': 'Webhook authentication is not configured on the server.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        # Webhook Authentication: Constant-time comparison
        provided_token = (
            request.headers.get('x-shiprocket-token')
            or request.query_params.get('token', '')
            or request.headers.get('HTTP_X_SHIPROCKET_TOKEN', '')
        )
        provided_token = str(provided_token or '').strip()
        if not provided_token or not hmac.compare_digest(provided_token, configured_token):
            logger.warning("Shiprocket webhook rejected: Missing or invalid authentication token.")
            return Response({'success': False, 'message': 'Unauthorized webhook request.'}, status=status.HTTP_401_UNAUTHORIZED)

        payload = request.data
        if not isinstance(payload, dict):
            return Response({'success': False, 'message': 'Invalid payload format. Expected JSON object.'}, status=status.HTTP_400_BAD_REQUEST)

        # Extract identifiers
        awb_code = str(payload.get('awb') or payload.get('awb_code') or '').strip()
        sr_order_id = str(payload.get('order_id') or '').strip()
        sr_shipment_id = str(payload.get('shipment_id') or '').strip()
        channel_order_id = str(payload.get('channel_order_id') or '').strip()
        new_status_raw = str(payload.get('current_status') or payload.get('status') or '').strip().upper()
        courier_name = str(payload.get('courier_name') or '').strip()
        scan_location = str(payload.get('location') or payload.get('city') or '').strip()

        if not awb_code and not sr_order_id and not sr_shipment_id and not channel_order_id:
            return Response({'success': False, 'message': 'Missing shipment or order identifier.'}, status=status.HTTP_400_BAD_REQUEST)

        # Locate Order
        order = None
        if awb_code:
            order = Order.objects.filter(shiprocket_awb__iexact=awb_code).first()
        if not order and sr_shipment_id:
            order = Order.objects.filter(shiprocket_shipment_id=sr_shipment_id).first()
        if not order and sr_order_id:
            order = Order.objects.filter(shiprocket_order_id=sr_order_id).first()
        if not order and channel_order_id:
            order = Order.objects.filter(order_number__iexact=channel_order_id).first()

        if not order:
            logger.info(f"Shiprocket webhook received for unrecognized order: AWB={awb_code}, SR_ID={sr_order_id}")
            # Return 200 to acknowledge webhook without triggering endless retries
            return Response({'success': True, 'message': 'Event received, no matching order found.'}, status=status.HTTP_200_OK)

        # Status Transition Hierarchy
        STATUS_HIERARCHY = {
            'AWAITING_PAYMENT': 0,
            'PENDING_PAYMENT': 0,
            'PROCESSING': 1,
            'SHIPPED': 2,
            'OUT_FOR_DELIVERY': 3,
            'DELIVERED': 4,
            'CANCELLED': 99
        }

        # Shiprocket Metadata Rank Hierarchy (protects against retrograde milestone updates)
        SR_STATUS_RANK = {
            'NEW': 0,
            'MANIFEST_GENERATED': 1,
            'BOOKED': 1,
            'BOOKED_AND_MANIFESTED': 1,
            'PICKED UP': 2,
            'PICKED_UP': 2,
            'IN TRANSIT': 3,
            'IN_TRANSIT': 3,
            'SHIPPED': 3,
            'REACHED_DESTINATION': 4,
            'OUT FOR DELIVERY': 5,
            'OUT_FOR_DELIVERY': 5,
            'DELIVERED': 6,
        }

        # Safe mapping of Shiprocket events to order fulfillment status
        target_order_status = None
        if new_status_raw in ['PICKED UP', 'PICKED_UP', 'IN TRANSIT', 'IN_TRANSIT', 'SHIPPED']:
            target_order_status = 'SHIPPED'
        elif new_status_raw in ['OUT FOR DELIVERY', 'OUT_FOR_DELIVERY']:
            target_order_status = 'OUT_FOR_DELIVERY'
        elif new_status_raw in ['DELIVERED']:
            target_order_status = 'DELIVERED'

        try:
            with transaction.atomic():
                order = Order.objects.select_for_update().get(id=order.id)
                old_status = order.status

                # Strict Rule: Cancelled and Delivered orders must NEVER be reopened or modified by webhooks
                if old_status in ['CANCELLED', 'DELIVERED']:
                    return Response({
                        'success': True,
                        'message': f"Order #{order.order_number} is already {old_status.lower()}. Webhook acknowledged without status modification.",
                        'status_changed': False,
                        'current_status': old_status
                    }, status=status.HTTP_200_OK)

                # Update Shiprocket metadata only if not retrograde
                current_sr_rank = SR_STATUS_RANK.get(order.shiprocket_status, 0)
                new_sr_rank = SR_STATUS_RANK.get(new_status_raw, 0)
                if new_sr_rank >= current_sr_rank:
                    order.shiprocket_status = new_status_raw

                if courier_name and not order.shiprocket_courier_name:
                    order.shiprocket_courier_name = courier_name
                if awb_code and not order.shiprocket_awb:
                    order.shiprocket_awb = awb_code

                status_changed = False
                if target_order_status and target_order_status != old_status:
                    current_rank = STATUS_HIERARCHY.get(old_status, 0)
                    target_rank = STATUS_HIERARCHY.get(target_order_status, 0)

                    # Prevent out-of-order retrograde transitions (e.g. DELIVERED back to SHIPPED)
                    if target_rank > current_rank:
                        order.status = target_order_status
                        status_changed = True
                        OrderStatusHistory.objects.create(
                            order=order,
                            changed_by=None,
                            from_status=old_status,
                            to_status=target_order_status,
                            notes=f"Shiprocket Scan: {new_status_raw}{' at ' + scan_location if scan_location else ''} (AWB: {order.shiprocket_awb})"
                        )

                order.save()

                return Response({
                    'success': True,
                    'message': f"Webhook processed successfully for Order #{order.order_number}.",
                    'status_changed': status_changed,
                    'current_status': order.status
                }, status=status.HTTP_200_OK)

        except Exception as e:
            logger.error(f"Shiprocket webhook processing error: {str(e)}")
            return Response({'success': False, 'message': 'Internal error processing webhook.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class SitemapXMLView(View):
    """
    GET /sitemap.xml
    Read-only dynamic XML sitemap exposing only canonical public storefront URLs
    (homepage, shop, categories, and published non-archived products).
    Uses django.views.View so strict XML Accept headers never trigger DRF 406.
    """

    def get(self, request):
        base_url = (
            getattr(settings, 'SITE_URL', '') or os.getenv('SITE_URL', 'https://menschoice.kharchagraph.in')
        ).strip().rstrip('/')
        if not base_url:
            base_url = 'https://menschoice.kharchagraph.in'

        entries = [
            {'loc': f'{base_url}/', 'changefreq': 'daily', 'priority': '1.0'},
            {'loc': f'{base_url}/shop', 'changefreq': 'daily', 'priority': '0.9'},
        ]

        categories = Category.objects.all().order_by('id')
        for cat in categories:
            if cat.name:
                entries.append({
                    'loc': f'{base_url}/shop?category={quote(cat.name)}',
                    'changefreq': 'weekly',
                    'priority': '0.8',
                })

        products = Product.objects.filter(is_archived=False).order_by('-updated_at', 'id')
        for prod in products:
            if prod.slug:
                entry = {
                    'loc': f'{base_url}/product?slug={quote(prod.slug)}',
                    'changefreq': 'weekly',
                    'priority': '0.8',
                }
                if prod.updated_at:
                    entry['lastmod'] = prod.updated_at.date().isoformat()
                entries.append(entry)

        xml_lines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ]
        for item in entries:
            xml_lines.append('  <url>')
            xml_lines.append(f'    <loc>{escape(item["loc"])}</loc>')
            if 'lastmod' in item:
                xml_lines.append(f'    <lastmod>{escape(item["lastmod"])}</lastmod>')
            xml_lines.append(f'    <changefreq>{escape(item["changefreq"])}</changefreq>')
            xml_lines.append(f'    <priority>{escape(item["priority"])}</priority>')
            xml_lines.append('  </url>')
        xml_lines.append('</urlset>')

        return HttpResponse(
            '\n'.join(xml_lines),
            content_type='application/xml; charset=utf-8',
            status=status.HTTP_200_OK,
        )


LEGACY_PRODUCT_SLUGS = {
    'slim-fit-vintage-indigo-jeans': 'slim-fit-dark-indigo-jeans',
    'regular-fit-jet-black-denim': 'classic-black-stretch-slim-jeans',
    'straight-fit-japanese-selvedge-jeans': 'japanese-selvedge-raw-denim',
    'relaxed-fit-light-wash-jeans': 'relaxed-tapered-light-wash-jeans',
    'raw-selvedge-denim-jacket': 'trucker-heavyweight-denim-jacket',
    'tailored-linen-oxford-shirt': 'oxford-cotton-button-down-shirt',
    'heavyweight-supima-cotton-crewneck-tee': 'heavyweight-crewneck-t-shirt',
    'pleated-wool-blend-trousers': 'tailored-stretch-chino-trousers',
}


def _seo_site_base_url():
    base_url = (
        getattr(settings, 'SITE_URL', '') or os.getenv('SITE_URL', 'https://menschoice.kharchagraph.in')
    ).strip().rstrip('/')
    return base_url or 'https://menschoice.kharchagraph.in'


def _seo_public_image_url(raw_url, base_url, request):
    cleaned = str(raw_url or '').strip()
    if not cleaned:
        return f'{base_url}/images/hero-poster.jpg'
    if cleaned.startswith('/src/assets/products/'):
        cleaned = '/products/' + cleaned[len('/src/assets/products/'):]
    if cleaned.startswith('http://') or cleaned.startswith('https://'):
        return cleaned
    if cleaned.startswith('/media/'):
        return request.build_absolute_uri(cleaned)
    if cleaned.startswith('/'):
        return f'{base_url}{cleaned}'
    return f'{base_url}/{cleaned}'


class SeoMetadataView(APIView):
    """
    GET /api/seo/meta/?type=product&slug=... | ?type=category&category=... | ?type=home
    Lightweight read-only SEO payload used by edge/serverless HTML rendering for crawlers
    and social link previews without exposing archived/private records.
    """
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = []

    def get(self, request):
        base_url = _seo_site_base_url()
        route_type = (request.query_params.get('type') or 'home').strip().lower()

        if route_type == 'product':
            raw_slug = (request.query_params.get('slug') or '').strip()
            raw_id = (request.query_params.get('id') or '').strip()
            if not raw_slug and not raw_id:
                resp = Response(
                    {'success': False, 'found': False, 'noindex': True, 'message': 'Product identifier is required.'},
                    status=status.HTTP_404_NOT_FOUND,
                )
                resp['Cache-Control'] = 'no-store'
                return resp

            resolved_slug = LEGACY_PRODUCT_SLUGS.get(raw_slug.lower(), raw_slug) if raw_slug else ''
            active_qs = Product.objects.select_related('category').prefetch_related('images', 'variants').filter(is_archived=False)
            product = None
            if resolved_slug:
                product = active_qs.filter(slug__iexact=resolved_slug).first()
            elif raw_id.isdigit():
                product = active_qs.filter(pk=int(raw_id)).first()

            if not product:
                resp = Response(
                    {'success': False, 'found': False, 'noindex': True, 'message': 'Product not found.'},
                    status=status.HTTP_404_NOT_FOUND,
                )
                resp['Cache-Control'] = 'no-store'
                return resp

            ordered_images = list(product.images.all().order_by('-is_primary', 'display_order', 'id'))
            image_urls = []
            for img in ordered_images:
                resolved = _seo_public_image_url(img.image_url, base_url, request)
                if resolved and resolved not in image_urls:
                    image_urls.append(resolved)
            if not image_urls:
                image_urls = [f'{base_url}/products/jeans-1.jpg']

            variants = list(product.variants.all())
            in_stock = any((v.stock_quantity or 0) > 0 for v in variants) if variants else True
            real_sku = next((v.sku.strip() for v in variants if v.sku and v.sku.strip()), '')

            approved_reviews = Review.objects.filter(product=product, is_approved=True)
            review_count = approved_reviews.count()
            average_rating = None
            if review_count > 0:
                avg_val = approved_reviews.aggregate(avg=Avg('rating'))['avg']
                if avg_val is not None:
                    average_rating = round(float(avg_val), 1)

            cat_name = product.category.name if product.category else 'Menswear'
            canonical_path = f'/product?slug={quote(product.slug)}'
            resp = Response({
                'success': True,
                'found': True,
                'type': 'product',
                'product': {
                    'id': product.id,
                    'name': product.name,
                    'slug': product.slug,
                    'subtitle': product.subtitle,
                    'description': product.description,
                    'category': cat_name,
                    'fit': product.fit,
                    'fabric': product.fabric,
                    'price': f'{product.price:.2f}',
                    'original_price': f'{product.original_price:.2f}' if product.original_price is not None else None,
                    'currency': 'INR',
                    'in_stock': in_stock,
                    'sku': real_sku,
                    'images': image_urls,
                    'primary_image': image_urls[0],
                    'canonical_path': canonical_path,
                    'canonical_url': f'{base_url}{canonical_path}',
                    'review_count': review_count,
                    'average_rating': average_rating,
                },
            })
            resp['Cache-Control'] = 'public, max-age=300, s-maxage=300'
            return resp

        if route_type in ('category', 'shop'):
            raw_cat = (request.query_params.get('category') or 'All').strip()
            active_qs = Product.objects.select_related('category').prefetch_related('images').filter(is_archived=False)
            cat_obj = None
            if raw_cat and raw_cat.lower() != 'all':
                cat_obj = Category.objects.filter(Q(name__iexact=raw_cat) | Q(slug__iexact=raw_cat)).first()
                if cat_obj:
                    filtered_qs = active_qs.filter(category=cat_obj)
                else:
                    filtered_qs = active_qs.filter(Q(category__name__iexact=raw_cat) | Q(category__slug__iexact=raw_cat))
            else:
                filtered_qs = active_qs

            sample_items = []
            for prod in filtered_qs.order_by('-is_featured', '-is_best_seller', '-id')[:4]:
                first_img = prod.images.filter(is_primary=True).first() or prod.images.first()
                sample_items.append({
                    'name': prod.name,
                    'slug': prod.slug,
                    'category': prod.category.name if prod.category else raw_cat,
                    'price': f'{prod.price:.2f}',
                    'image': _seo_public_image_url(first_img.image_url if first_img else '/products/jeans-1.jpg', base_url, request),
                    'url': f'{base_url}/product?slug={quote(prod.slug)}',
                })

            resolved_name = cat_obj.name if cat_obj else (raw_cat if raw_cat else 'All')
            canonical_path = '/shop' if resolved_name.lower() == 'all' else f'/shop?category={quote(resolved_name)}'
            resp = Response({
                'success': True,
                'found': True,
                'type': 'category',
                'category': {
                    'name': resolved_name,
                    'slug': cat_obj.slug if cat_obj else resolved_name.lower().replace(' ', '-'),
                    'description': cat_obj.description if cat_obj else '',
                    'image': _seo_public_image_url(cat_obj.image_url, base_url, request) if (cat_obj and cat_obj.image_url) else f'{base_url}/images/hero-poster.jpg',
                    'product_count': filtered_qs.count(),
                    'canonical_path': canonical_path,
                    'canonical_url': f'{base_url}{canonical_path}',
                    'products': sample_items,
                },
            })
            resp['Cache-Control'] = 'public, max-age=300, s-maxage=300'
            return resp

        # Default: home
        categories_data = []
        for cat in Category.objects.all().order_by('id')[:8]:
            categories_data.append({
                'name': cat.name,
                'slug': cat.slug,
                'url': f'{base_url}/shop?category={quote(cat.name)}',
                'image': _seo_public_image_url(cat.image_url, base_url, request) if cat.image_url else f'{base_url}/images/hero-poster.jpg',
            })

        featured_qs = Product.objects.select_related('category').prefetch_related('images').filter(is_archived=False).order_by('-is_featured', '-is_best_seller', '-id')[:4]
        featured_items = []
        for prod in featured_qs:
            first_img = prod.images.filter(is_primary=True).first() or prod.images.first()
            featured_items.append({
                'name': prod.name,
                'slug': prod.slug,
                'category': prod.category.name if prod.category else 'Menswear',
                'price': f'{prod.price:.2f}',
                'image': _seo_public_image_url(first_img.image_url if first_img else '/products/jeans-1.jpg', base_url, request),
                'url': f'{base_url}/product?slug={quote(prod.slug)}',
            })

        resp = Response({
            'success': True,
            'found': True,
            'type': 'home',
            'home': {
                'canonical_url': f'{base_url}/',
                'categories': categories_data,
                'featured_products': featured_items,
            },
        })
        resp['Cache-Control'] = 'public, max-age=300, s-maxage=300'
        return resp


class MerchantFeedXMLView(View):
    """
    GET /api/seo/merchant-feed.xml
    Read-only Google Merchant Center RSS 2.0 product feed generated strictly
    from published, non-archived catalog products in the database.
    """

    def get(self, request):
        base_url = _seo_site_base_url()
        products = (
            Product.objects.select_related('category')
            .prefetch_related('images', 'variants')
            .filter(is_archived=False)
            .order_by('id')
        )

        lines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
            '  <channel>',
            '    <title>MEN&apos;S CHOICE — Official Product Catalog</title>',
            f'    <link>{escape(base_url)}/</link>',
            '    <description>Handcrafted selvedge denim, shirts, and tailored menswear in INR.</description>',
        ]

        for prod in products:
            if not prod.slug or not prod.name:
                continue
            variants = list(prod.variants.all())
            in_stock = any((v.stock_quantity or 0) > 0 for v in variants) if variants else True
            real_sku = next((v.sku.strip() for v in variants if v.sku and v.sku.strip()), '')
            item_id = real_sku or f'MC-{prod.id}'

            first_img = (
                prod.images.filter(is_primary=True).first()
                or prod.images.all().order_by('display_order', 'id').first()
            )
            image_url = _seo_public_image_url(
                first_img.image_url if first_img else '/products/jeans-1.jpg',
                base_url,
                request,
            )
            cat_name = prod.category.name if prod.category else 'Menswear'
            product_link = f'{base_url}/product?slug={quote(prod.slug)}'
            desc = (prod.description or prod.subtitle or f"{prod.name} — {cat_name}").strip()

            lines.append('    <item>')
            lines.append(f'      <g:id>{escape(item_id)}</g:id>')
            lines.append(f'      <g:title>{escape(prod.name)}</g:title>')
            lines.append(f'      <g:description>{escape(desc)}</g:description>')
            lines.append(f'      <g:link>{escape(product_link)}</g:link>')
            lines.append(f'      <g:image_link>{escape(image_url)}</g:image_link>')
            if prod.original_price and prod.original_price > prod.price:
                lines.append(f'      <g:price>{prod.original_price:.2f} INR</g:price>')
                lines.append(f'      <g:sale_price>{prod.price:.2f} INR</g:sale_price>')
            else:
                lines.append(f'      <g:price>{prod.price:.2f} INR</g:price>')
            lines.append(f'      <g:availability>{"in_stock" if in_stock else "out_of_stock"}</g:availability>')
            lines.append('      <g:brand>MEN&apos;S CHOICE</g:brand>')
            lines.append('      <g:condition>new</g:condition>')
            lines.append('      <g:google_product_category>Apparel &amp; Accessories &gt; Clothing</g:google_product_category>')
            lines.append(f'      <g:product_type>{escape(cat_name)}</g:product_type>')
            lines.append('    </item>')

        lines.append('  </channel>')
        lines.append('</rss>')

        resp = HttpResponse(
            '\n'.join(lines),
            content_type='application/xml; charset=utf-8',
            status=status.HTTP_200_OK,
        )
        resp['Cache-Control'] = 'public, max-age=300, s-maxage=300'
        return resp


class AdminSeoHealthView(APIView):
    """
    GET /api/admin/seo-health/
    Staff-only SEO, sitemap, Merchant Center, and indexing diagnostics.
    """
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        base_url = _seo_site_base_url()
        categories = list(Category.objects.all().order_by('id'))
        active_products = list(
            Product.objects.select_related('category')
            .prefetch_related('images', 'variants')
            .filter(is_archived=False)
            .order_by('-updated_at', 'id')
        )
        archived_count = Product.objects.filter(is_archived=True).count()

        indexable_urls = [
            {'url': f'{base_url}/', 'type': 'Home'},
            {'url': f'{base_url}/shop', 'type': 'Shop'},
        ]
        for cat in categories:
            if cat.name:
                indexable_urls.append({
                    'url': f'{base_url}/shop?category={quote(cat.name)}',
                    'type': 'Category',
                })

        seen_slugs = set()
        seen_names = {}
        seen_descriptions = {}
        duplicate_slug_count = 0
        duplicate_titles = []
        duplicate_descriptions = []
        missing_metadata = []
        missing_canonical = []
        missing_images = []
        missing_alt_items = []
        broken_image_items = []
        invalid_schema_items = []
        missing_sku_count = 0
        in_stock_count = 0

        for prod in active_products:
            if not prod.slug:
                missing_canonical.append({'id': prod.id, 'name': prod.name, 'reason': 'Missing product slug'})
            else:
                slug_key = prod.slug.strip().lower()
                if slug_key in seen_slugs:
                    duplicate_slug_count += 1
                seen_slugs.add(slug_key)
                indexable_urls.append({
                    'url': f'{base_url}/product?slug={quote(prod.slug)}',
                    'type': 'Product',
                })

            norm_name = (prod.name or '').strip().lower()
            if norm_name:
                if norm_name in seen_names:
                    duplicate_titles.append({'id': prod.id, 'slug': prod.slug, 'name': prod.name, 'matches_id': seen_names[norm_name]})
                else:
                    seen_names[norm_name] = prod.id

            desc_text = (prod.description or '').strip()
            if len(desc_text) < 20:
                missing_metadata.append({
                    'id': prod.id,
                    'slug': prod.slug,
                    'name': prod.name,
                    'reason': 'Description missing or under 20 characters',
                })
            else:
                norm_desc = desc_text.lower()
                if norm_desc in seen_descriptions:
                    duplicate_descriptions.append({'id': prod.id, 'slug': prod.slug, 'name': prod.name, 'matches_id': seen_descriptions[norm_desc]})
                else:
                    seen_descriptions[norm_desc] = prod.id

            prod_images = list(prod.images.all())
            if not prod_images:
                missing_images.append({
                    'id': prod.id,
                    'slug': prod.slug,
                    'name': prod.name,
                    'reason': 'No ProductImage record attached (uses fallback)',
                })
            else:
                blank_alt_count = sum(1 for im in prod_images if not (im.alt_text or '').strip())
                if blank_alt_count > 0:
                    missing_alt_items.append({
                        'id': prod.id,
                        'slug': prod.slug,
                        'name': prod.name,
                        'blank_alt_count': blank_alt_count,
                    })
                media_root_abs = os.path.abspath(str(settings.MEDIA_ROOT))
                for im in prod_images:
                    img_u = (im.image_url or '').strip()
                    if img_u.startswith('/media/'):
                        rel_path = img_u[len('/media/'):].lstrip('/\\')
                        abs_path = os.path.abspath(os.path.join(media_root_abs, rel_path))
                        if abs_path.startswith(media_root_abs) and not os.path.exists(abs_path):
                            broken_image_items.append({
                                'id': prod.id,
                                'slug': prod.slug,
                                'name': prod.name,
                                'image_url': img_u,
                            })

            if not (prod.name and prod.slug and prod.category_id and prod.price is not None and prod.price > 0):
                invalid_schema_items.append({
                    'id': prod.id,
                    'slug': prod.slug,
                    'name': prod.name,
                    'reason': 'Missing required Product JSON-LD property (name, slug, category, or positive price)',
                })

            variants = list(prod.variants.all())
            if any((v.stock_quantity or 0) > 0 for v in variants) or not variants:
                in_stock_count += 1
            if not any(v.sku and v.sku.strip() for v in variants):
                missing_sku_count += 1

        empty_categories = [
            {'id': cat.id, 'name': cat.name, 'slug': cat.slug}
            for cat in categories
            if not any(p.category_id == cat.id for p in active_products)
        ]

        noindex_routes = [
            '/cart',
            '/checkout',
            '/wishlist',
            '/login',
            '/register',
            '/forgot-password',
            '/account',
            '/order-confirmation',
            '/admin-dashboard',
            '/design-system',
        ]

        issues = []
        if len(active_products) == 0:
            issues.append({
                'severity': 'critical',
                'code': 'empty_catalog',
                'message': 'Database currently contains 0 active products; only Home and Shop appear in sitemap and Merchant feed.',
            })
        if duplicate_slug_count > 0 or duplicate_titles or duplicate_descriptions:
            issues.append({
                'severity': 'warning',
                'code': 'duplicate_content',
                'message': (
                    f'Duplicate content check: {duplicate_slug_count} duplicate slug(s), '
                    f'{len(duplicate_titles)} duplicate product title(s), '
                    f'{len(duplicate_descriptions)} duplicate product description(s).'
                ),
            })
        if invalid_schema_items:
            issues.append({
                'severity': 'critical',
                'code': 'invalid_schema',
                'message': f'{len(invalid_schema_items)} active product(s) are missing required Product JSON-LD properties.',
            })
        if broken_image_items:
            issues.append({
                'severity': 'critical',
                'code': 'broken_images',
                'message': f'{len(broken_image_items)} product image /media/ file(s) were not found on disk.',
            })
        if missing_canonical:
            issues.append({
                'severity': 'critical',
                'code': 'missing_canonical',
                'message': f'{len(missing_canonical)} active product(s) are missing a URL slug.',
            })
        if missing_metadata:
            issues.append({
                'severity': 'warning',
                'code': 'missing_metadata',
                'message': f'{len(missing_metadata)} active product(s) have missing or short (<20 char) descriptions.',
            })
        if missing_images:
            issues.append({
                'severity': 'warning',
                'code': 'missing_product_images',
                'message': f'{len(missing_images)} active product(s) have no dedicated ProductImage record.',
            })
        if missing_alt_items:
            issues.append({
                'severity': 'info',
                'code': 'missing_db_alt',
                'message': f'{len(missing_alt_items)} product(s) have blank DB image alt_text (covered dynamically by frontend fallback ALT).',
            })
        if empty_categories:
            issues.append({
                'severity': 'warning',
                'code': 'empty_categories',
                'message': f'{len(empty_categories)} category page(s) currently have 0 published products ({", ".join(c["name"] for c in empty_categories)}).',
            })
        if missing_sku_count > 0:
            issues.append({
                'severity': 'info',
                'code': 'missing_sku',
                'message': f'{missing_sku_count} active product(s) lack a variant SKU (Merchant feed falls back to MC-<id>).',
            })

        return Response({
            'success': True,
            'site_url': base_url,
            'counts': {
                'indexable_urls': len(indexable_urls),
                'sitemap_urls': len(indexable_urls),
                'indexable_categories': len(categories),
                'indexable_products': len(active_products) - len(missing_canonical),
                'noindex_routes': len(noindex_routes),
                'categories': len(categories),
                'active_products': len(active_products),
                'archived_products': archived_count,
                'in_stock_products': in_stock_count,
                'missing_metadata_count': len(missing_metadata),
                'missing_canonical_count': len(missing_canonical),
                'missing_image_count': len(missing_images),
                'missing_alt_count': len(missing_alt_items),
                'broken_images_count': len(broken_image_items),
                'duplicate_titles_count': len(duplicate_titles),
                'duplicate_descriptions_count': len(duplicate_descriptions),
                'invalid_schema_count': len(invalid_schema_items),
                'empty_categories_count': len(empty_categories),
                'missing_sku_count': missing_sku_count,
            },
            'endpoints': {
                'robots_txt': f'{base_url}/robots.txt',
                'sitemap_xml': f'{base_url}/sitemap.xml',
                'merchant_feed_xml': request.build_absolute_uri('/api/seo/merchant-feed.xml'),
            },
            'indexable_urls': indexable_urls[:100],
            'noindex_routes': noindex_routes,
            'issues': issues,
            'missing_metadata_items': missing_metadata[:25],
            'missing_canonical_items': missing_canonical[:25],
            'missing_image_items': missing_images[:25],
            'duplicate_descriptions': duplicate_descriptions[:25],
            'broken_image_items': broken_image_items[:25],
            'empty_categories': empty_categories,
            'invalid_schema_items': invalid_schema_items[:25],
        })







