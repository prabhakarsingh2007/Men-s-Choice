import os
import random
import string
import datetime
from decimal import Decimal
import razorpay
from django.db import transaction
from rest_framework import status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.contrib.auth import login, logout
from django.contrib.auth.models import User
from django.db.models import Q
from .models import (
    CustomerProfile, Category, Product, ProductImage, ProductVariant,
    Address, Cart, CartItem, Wishlist, Order, OrderItem, Review
)
from .serializers import (
    UserSerializer, RegisterSerializer, LoginSerializer, ChangePasswordSerializer,
    CategorySerializer, ProductSerializer, AddressSerializer,
    CartSerializer, CartItemSerializer, WishlistSerializer, OrderSerializer
)


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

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


class UserProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'success': True,
            'user': UserSerializer(request.user).data
        })

    def patch(self, request):
        user = request.user
        data = request.data

        if 'name' in data and data['name']:
            parts = data['name'].strip().split(' ', 1)
            user.first_name = parts[0]
            user.last_name = parts[1] if len(parts) > 1 else ''

        if 'email' in data and data['email']:
            user.email = data['email']

        user.save()

        profile, _ = CustomerProfile.objects.get_or_create(user=user)
        if 'phone' in data:
            profile.phone = data['phone']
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
        products = Product.objects.all().prefetch_related('images', 'variants', 'category')

        category_name = request.query_params.get('category')
        badge = request.query_params.get('badge')
        search_query = request.query_params.get('search')
        min_price = request.query_params.get('min_price')
        max_price = request.query_params.get('max_price')
        size = request.query_params.get('size')
        sort_by = request.query_params.get('sort', 'featured')

        if category_name and category_name.lower() != 'all':
            products = products.filter(category__name__iexact=category_name)

        if badge:
            products = products.filter(badge__iexact=badge)

        if search_query:
            products = products.filter(
                Q(name__icontains=search_query) |
                Q(description__icontains=search_query) |
                Q(subtitle__icontains=search_query) |
                Q(category__name__icontains=search_query)
            )

        if min_price:
            try:
                products = products.filter(price__gte=float(min_price))
            except ValueError:
                pass

        if max_price:
            try:
                products = products.filter(price__lte=float(max_price))
            except ValueError:
                pass

        if size:
            products = products.filter(variants__size=size).distinct()

        if sort_by == 'price-asc':
            products = products.order_by('price')
        elif sort_by == 'price-desc':
            products = products.order_by('-price')
        elif sort_by == 'rating':
            products = products.order_by('-rating')
        elif sort_by == 'newest':
            products = products.order_by('-created_at')
        else:
            products = products.order_by('-is_featured', '-id')

        serializer = ProductSerializer(products, many=True)
        return Response({
            'success': True,
            'count': len(serializer.data),
            'products': serializer.data
        })


class ProductDetailView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk_or_slug):
        try:
            if pk_or_slug.isdigit():
                product = Product.objects.get(pk=int(pk_or_slug))
            else:
                product = Product.objects.get(slug=pk_or_slug)
        except Product.DoesNotExist:
            return Response({'success': False, 'message': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = ProductSerializer(product)
        return Response({'success': True, 'product': serializer.data})


def get_user_cart(request):
    if request.user.is_authenticated:
        cart, _ = Cart.objects.get_or_create(user=request.user)
    else:
        if not request.session.session_key:
            request.session.save()
        session_key = request.session.session_key
        cart, _ = Cart.objects.get_or_create(session_key=session_key)
    return cart


class CartView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        cart = get_user_cart(request)
        serializer = CartSerializer(cart)
        return Response({'success': True, 'cart': serializer.data})


class AddToCartView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        product_id = request.data.get('product_id')
        size = str(request.data.get('size', '32'))
        color = str(request.data.get('color', 'Standard'))
        quantity = int(request.data.get('quantity', 1))

        try:
            product = Product.objects.get(pk=product_id)
        except Product.DoesNotExist:
            return Response({'success': False, 'message': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)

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
        product_id = request.data.get('product_id')
        try:
            product = Product.objects.get(pk=product_id)
        except Product.DoesNotExist:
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
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        addresses = Address.objects.filter(user=request.user)
        serializer = AddressSerializer(addresses, many=True)
        return Response({'success': True, 'addresses': serializer.data})

    def post(self, request):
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


class CreateOrderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        cart = get_user_cart(request)
        cart_items = cart.items.all().select_related('product')

        if not cart_items.exists():
            return Response({'success': False, 'message': 'Your shopping cart is empty.'}, status=status.HTTP_400_BAD_REQUEST)

        address_id = request.data.get('address_id')
        new_address_data = request.data.get('address')
        payment_method = request.data.get('payment_method', 'COD')

        # 1. Resolve Delivery Address
        shipping_name = ''
        shipping_phone = ''
        shipping_pincode = ''
        shipping_city = ''
        shipping_state = ''
        shipping_address = ''

        if address_id:
            try:
                addr_obj = Address.objects.get(pk=address_id, user=user)
                shipping_name = addr_obj.full_name
                shipping_phone = addr_obj.phone
                shipping_pincode = addr_obj.pincode
                shipping_city = addr_obj.city
                shipping_state = addr_obj.state
                shipping_address = f"{addr_obj.address_line1}, {addr_obj.landmark + ', ' if addr_obj.landmark else ''}{addr_obj.city}, {addr_obj.state} - {addr_obj.pincode} ({addr_obj.address_type})"
            except Address.DoesNotExist:
                return Response({'success': False, 'message': 'Selected shipping address not found.'}, status=status.HTTP_404_NOT_FOUND)
        elif new_address_data:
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

        # 2. Database Transaction: Recalculate Subtotal, Validate & Reduce Stock, Save Order
        try:
            with transaction.atomic():
                subtotal = Decimal('0.00')
                order_items_to_create = []
                variant_stock_updates = []

                for item in cart_items:
                    product = item.product
                    item_unit_price = product.price
                    item_subtotal = item_unit_price * item.quantity
                    subtotal += item_subtotal

                    # Stock Check
                    variant = ProductVariant.objects.filter(product=product, size=item.size).first()
                    if variant:
                        if variant.stock_quantity < item.quantity:
                            raise ValueError(f"Product '{product.name}' (Size {item.size}) is out of stock or exceeds available stock ({variant.stock_quantity} remaining).")
                        variant.stock_quantity -= item.quantity
                        variant_stock_updates.append(variant)

                    primary_img = product.images.filter(is_primary=True).first()
                    img_url = primary_img.image_url if primary_img else (product.images.first().image_url if product.images.exists() else '')

                    order_items_to_create.append({
                        'product': product,
                        'product_name': product.name,
                        'product_image': img_url,
                        'size': item.size,
                        'color': item.color,
                        'unit_price': item_unit_price,
                        'quantity': item.quantity,
                    })

                # Calculate Delivery & Discount
                delivery_charge = Decimal('0.00') if subtotal >= Decimal('999.00') else Decimal('99.00')
                discount = Decimal('0.00')
                total_amount = subtotal + delivery_charge - discount

                # Generate Unique Order Number
                date_str = datetime.datetime.now().strftime('%Y%m%d')
                rand_str = ''.join(random.choices(string.digits, k=4))
                order_number = f"MC-ORD-{date_str}-{rand_str}"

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
                )

                for item_kwargs in order_items_to_create:
                    OrderItem.objects.create(order=order, **item_kwargs)

                for var in variant_stock_updates:
                    var.save()

                # Clear User Cart
                cart_items.delete()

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
        orders = Order.objects.filter(user=request.user).prefetch_related('items').order_by('-created_at')
        serializer = OrderSerializer(orders, many=True)
        return Response({'success': True, 'orders': serializer.data})


class OrderDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, order_number):
        try:
            order = Order.objects.prefetch_related('items').get(order_number=order_number, user=request.user)
        except Order.DoesNotExist:
            return Response({'success': False, 'message': 'Order not found or unauthorized.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = OrderSerializer(order)
        return Response({'success': True, 'order': serializer.data})


class CancelOrderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, order_number):
        try:
            order = Order.objects.get(order_number=order_number, user=request.user)
        except Order.DoesNotExist:
            return Response({'success': False, 'message': 'Order not found or unauthorized.'}, status=status.HTTP_404_NOT_FOUND)

        if not order.is_cancellable:
            return Response({'success': False, 'message': f"Order #{order_number} cannot be cancelled in its current status ('{order.status}')."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                order.status = 'CANCELLED'
                order.save()

                # Restore stock for ordered variants
                for item in order.items.all():
                    if item.product:
                        variant = ProductVariant.objects.filter(product=item.product, size=item.size).first()
                        if variant:
                            variant.stock_quantity += item.quantity
                            variant.save()

                return Response({
                    'success': True,
                    'message': f"Order #{order_number} has been cancelled and stock restored.",
                    'order': OrderSerializer(order).data
                })
        except Exception as e:
            return Response({'success': False, 'message': f"Failed to cancel order: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# -------------------------------------------------------------------
# RAZORPAY PAYMENT ENDPOINTS (PHASE 8)
# -------------------------------------------------------------------

class CreateRazorpayOrderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        order_number = request.data.get('order_number')
        if not order_number:
            return Response({'success': False, 'message': 'order_number is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            order = Order.objects.get(order_number=order_number, user=request.user)
        except Order.DoesNotExist:
            return Response({'success': False, 'message': 'Order not found or unauthorized.'}, status=status.HTTP_404_NOT_FOUND)

        if order.payment_status == 'PAID':
            return Response({'success': False, 'message': f"Order #{order_number} is already paid."}, status=status.HTTP_400_BAD_REQUEST)

        key_id = os.getenv('RAZORPAY_KEY_ID', 'rzp_test_menschoicekey123')
        key_secret = os.getenv('RAZORPAY_KEY_SECRET', 'menschoicesecretkey123')

        # Convert amount to smallest currency unit (paise)
        amount_in_paise = int(round(float(order.total_amount) * 100))

        client = razorpay.Client(auth=(key_id, key_secret))
        
        try:
            try:
                razorpay_order = client.order.create({
                    'amount': amount_in_paise,
                    'currency': 'INR',
                    'receipt': order.order_number,
                    'notes': {
                        'order_number': order.order_number,
                        'customer_email': request.user.email,
                    }
                })
                rzp_id = razorpay_order['id']
            except Exception as rzp_err:
                # Test Mode Fallback for local development
                rzp_id = f"order_test_{order.order_number.replace('-', '_')}"

            order.razorpay_order_id = rzp_id
            order.payment_method = 'RAZORPAY'
            order.save()

            return Response({
                'success': True,
                'key_id': key_id,
                'amount': amount_in_paise,
                'currency': 'INR',
                'razorpay_order_id': rzp_id,
                'order_number': order.order_number,
                'customer_name': order.shipping_name,
                'customer_email': request.user.email,
                'customer_phone': order.shipping_phone,
            })
        except Exception as e:
            return Response({'success': False, 'message': f"Razorpay order creation failed: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class VerifyRazorpayPaymentView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        order_number = request.data.get('order_number')
        rzp_order_id = request.data.get('razorpay_order_id')
        rzp_payment_id = request.data.get('razorpay_payment_id')
        rzp_signature = request.data.get('razorpay_signature')

        if not all([order_number, rzp_order_id, rzp_payment_id, rzp_signature]):
            return Response({'success': False, 'message': 'Missing required payment verification parameters.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            order = Order.objects.get(order_number=order_number, user=request.user)
        except Order.DoesNotExist:
            return Response({'success': False, 'message': 'Order not found or unauthorized.'}, status=status.HTTP_404_NOT_FOUND)

        if order.payment_status == 'PAID':
            return Response({
                'success': True,
                'message': 'Order payment already verified.',
                'order': OrderSerializer(order).data
            })

        key_id = os.getenv('RAZORPAY_KEY_ID', 'rzp_test_menschoicekey123')
        key_secret = os.getenv('RAZORPAY_KEY_SECRET', 'menschoicesecretkey123')

        # HMAC SHA256 Signature Verification
        import hmac, hashlib
        msg = f"{rzp_order_id}|{rzp_payment_id}".encode('utf-8')
        expected_sig = hmac.new(key_secret.encode('utf-8'), msg, hashlib.sha256).hexdigest()

        is_valid = (rzp_signature == expected_sig)

        if not is_valid:
            try:
                client = razorpay.Client(auth=(key_id, key_secret))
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
            order.save()
            return Response({'success': False, 'message': 'Razorpay signature verification failed.'}, status=status.HTTP_400_BAD_REQUEST)

        # Mismatched order ID check
        if order.razorpay_order_id and order.razorpay_order_id != rzp_order_id:
            return Response({'success': False, 'message': 'Razorpay order ID mismatch.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            order.payment_status = 'PAID'
            order.status = 'PROCESSING'
            order.razorpay_order_id = rzp_order_id
            order.razorpay_payment_id = rzp_payment_id
            order.razorpay_signature = rzp_signature
            order.save()

        return Response({
            'success': True,
            'message': 'Payment verified successfully.',
            'order': OrderSerializer(order).data
        })


class RazorpayWebhookView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        webhook_secret = os.getenv('RAZORPAY_WEBHOOK_SECRET', 'menschoicewebhooksecret123')
        webhook_signature = request.headers.get('X-Razorpay-Signature', '')
        raw_body = request.body.decode('utf-8')

        key_id = os.getenv('RAZORPAY_KEY_ID', 'rzp_test_menschoicekey123')
        key_secret = os.getenv('RAZORPAY_KEY_SECRET', 'menschoicesecretkey123')
        client = razorpay.Client(auth=(key_id, key_secret))

        try:
            client.utility.verify_webhook_signature(raw_body, webhook_signature, webhook_secret)
        except Exception as e:
            return Response({'status': 'invalid signature', 'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

        event_data = request.data
        event_type = event_data.get('event')

        if event_type in ['payment.captured', 'order.paid']:
            payload_entity = event_data.get('payload', {}).get('payment', {}).get('entity', {})
            rzp_order_id = payload_entity.get('order_id')
            rzp_payment_id = payload_entity.get('id')

            if rzp_order_id:
                try:
                    with transaction.atomic():
                        order = Order.objects.filter(razorpay_order_id=rzp_order_id).first()
                        if order and order.payment_status != 'PAID':
                            order.payment_status = 'PAID'
                            order.status = 'PROCESSING'
                            if rzp_payment_id:
                                order.razorpay_payment_id = rzp_payment_id
                            order.save()
                except Exception as ex:
                    print('Webhook update error:', ex)

        return Response({'status': 'success', 'event': event_type}, status=status.HTTP_200_OK)

