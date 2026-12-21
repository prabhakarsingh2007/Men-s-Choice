import re
import zoneinfo
from rest_framework import serializers
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from .models import (
    CustomerProfile, Category, Product, ProductImage, ProductVariant,
    Address, Cart, CartItem, Wishlist, Order, OrderItem, Review,
    StockHistory, OrderStatusHistory, DeliveryRule
)

try:
    IST_TZ = zoneinfo.ZoneInfo("Asia/Kolkata")
except Exception:
    import pytz
    IST_TZ = pytz.timezone("Asia/Kolkata")


class CustomerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerProfile
        fields = ['phone', 'gender', 'dob', 'preferred_category']


class UserSerializer(serializers.ModelSerializer):
    profile = CustomerProfileSerializer(read_only=True)
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'full_name', 'is_staff', 'is_superuser', 'profile']

    def get_full_name(self, obj):
        name = f"{obj.first_name} {obj.last_name}".strip()
        return name if name else obj.username


class RegisterSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20)
    password = serializers.CharField(write_only=True, min_length=8)

    def validate_email(self, value):
        normalized = str(value).strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("A user with this email address already exists.")
        return normalized

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages))
        return value

    def validate_phone(self, value):
        clean_phone = re.sub(r'[\s+-]', '', value)
        if len(clean_phone) > 10 and clean_phone.startswith('91'):
            clean_phone = clean_phone[2:]
        if not re.match(r'^[6-9]\d{9}$', clean_phone):
            raise serializers.ValidationError("Please enter a valid 10-digit Indian mobile number.")
        return value

    def create(self, validated_data):
        name_parts = validated_data['name'].split(' ', 1)
        first_name = name_parts[0]
        last_name = name_parts[1] if len(name_parts) > 1 else ''

        user = User.objects.create_user(
            username=validated_data['email'],
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=first_name,
            last_name=last_name
        )

        profile = getattr(user, 'profile', None)
        if profile is None:
            profile, _ = CustomerProfile.objects.get_or_create(user=user)
            user.profile = profile
        profile.phone = validated_data['phone']
        profile.save()

        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        email = str(data.get('email') or '').strip().lower()
        password = data.get('password')

        if email and password:
            user_obj = User.objects.filter(email__iexact=email).order_by('id').first()
            if not user_obj:
                raise serializers.ValidationError("Invalid email or password.")

            user = authenticate(username=user_obj.username, password=password)
            if not user:
                raise serializers.ValidationError("Invalid email or password.")
            if not user.is_active:
                raise serializers.ValidationError("User account is disabled.")
        else:
            raise serializers.ValidationError("Must include 'email' and 'password'.")

        data['user'] = user
        return data


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate_new_password(self, value):
        user = self.context['request'].user
        try:
            validate_password(value, user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages))
        return value


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'description', 'image_url']


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ['id', 'image_url', 'alt_text', 'is_primary', 'display_order']


class ProductVariantSerializer(serializers.ModelSerializer):
    is_low_stock = serializers.BooleanField(read_only=True)
    is_out_of_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = ProductVariant
        fields = ['id', 'size', 'color_name', 'color_hex', 'sku', 'stock_quantity', 'low_stock_threshold', 'is_low_stock', 'is_out_of_stock']



class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)
    discount_percent = serializers.IntegerField(read_only=True)
    primary_image = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'slug', 'subtitle', 'description', 'price', 'original_price',
            'discount_percent', 'badge', 'category', 'category_name', 'fit', 'fabric',
            'care', 'rating', 'review_count', 'is_featured', 'is_trending', 'is_best_seller',
            'primary_image', 'images', 'variants'
        ]

    def get_primary_image(self, obj):
        primary = obj.images.filter(is_primary=True).first()
        if primary:
            return primary.image_url
        first = obj.images.first()
        return first.image_url if first else '/src/assets/products/jeans-1.jpg'


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = ['id', 'full_name', 'phone', 'address_line1', 'landmark', 'city', 'state', 'pincode', 'address_type', 'is_default']
        read_only_fields = ['id']

    def validate_phone(self, value):
        clean_phone = re.sub(r'[\s+-]', '', value)
        if len(clean_phone) > 10 and clean_phone.startswith('91'):
            clean_phone = clean_phone[2:]
        if not re.match(r'^[6-9]\d{9}$', clean_phone):
            raise serializers.ValidationError("Please enter a valid 10-digit Indian mobile number.")
        return value

    def validate_pincode(self, value):
        clean_pin = value.strip()
        if not re.match(r'^\d{6}$', clean_pin):
            raise serializers.ValidationError("Please enter a valid 6-digit Indian pincode.")
        return clean_pin

    def validate_address_type(self, value):
        if value:
            val_upper = value.strip().upper()
            if val_upper in ['WORK', 'OFFICE']:
                return 'OFFICE'
            if val_upper in ['HOME', 'OTHER']:
                return val_upper
        return 'HOME'


class CartItemSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)
    product_id = serializers.IntegerField(write_only=True)
    subtotal = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = CartItem
        fields = ['id', 'product', 'product_id', 'size', 'color', 'quantity', 'subtotal']


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total_items = serializers.IntegerField(read_only=True)
    total_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = Cart
        fields = ['id', 'items', 'total_items', 'total_price']


class WishlistSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)

    class Meta:
        model = Wishlist
        fields = ['id', 'product', 'created_at']


class ReviewSerializer(serializers.ModelSerializer):
    user_name = serializers.SerializerMethodField()
    is_mine = serializers.SerializerMethodField()
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_slug = serializers.CharField(source='product.slug', read_only=True)

    class Meta:
        model = Review
        fields = [
            'id', 'product', 'product_name', 'product_slug', 'user', 'user_name', 'rating', 'title',
            'comment', 'is_verified_purchase', 'is_approved',
            'created_at', 'updated_at', 'is_mine'
        ]
        read_only_fields = ['id', 'user', 'product', 'product_name', 'product_slug', 'is_verified_purchase', 'is_approved', 'created_at', 'updated_at', 'is_mine']

    def get_user_name(self, obj):
        if obj.user:
            name = f"{obj.user.first_name} {obj.user.last_name}".strip()
            return name if name else obj.user.username.split('@')[0]
        return "Verified Customer"

    def get_is_mine(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.user_id == request.user.id
        return False

    def validate_rating(self, value):
        if not isinstance(value, int) or value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be an integer between 1 and 5.")
        return value



class OrderItemSerializer(serializers.ModelSerializer):
    product_slug = serializers.SerializerMethodField()
    subtotal = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = ['id', 'product', 'product_slug', 'product_name', 'product_image', 'size', 'color', 'unit_price', 'quantity', 'subtotal']

    def get_product_slug(self, obj):
        return obj.product.slug if obj.product else ''


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.SerializerMethodField()
    created_at_formatted = serializers.SerializerMethodField()

    class Meta:
        model = OrderStatusHistory
        fields = ['id', 'order', 'changed_by', 'changed_by_name', 'from_status', 'to_status', 'notes', 'created_at', 'created_at_formatted']

    def get_changed_by_name(self, obj):
        if obj.changed_by:
            return obj.changed_by.get_full_name() or obj.changed_by.username
        return "System"

    def get_created_at_formatted(self, obj):
        if obj.created_at:
            dt = obj.created_at.astimezone(IST_TZ)
            return dt.strftime('%d %b %Y, %I:%M %p IST')
        return ''


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    is_cancellable = serializers.BooleanField(read_only=True)
    customer_email = serializers.SerializerMethodField()
    created_at_formatted = serializers.SerializerMethodField()
    cancellation_details = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            'id', 'order_number', 'subtotal', 'delivery_charge', 'discount',
            'total_amount', 'status', 'payment_status', 'payment_method',
            'razorpay_order_id', 'razorpay_payment_id',
            'shipping_name', 'shipping_phone', 'shipping_pincode',
            'shipping_city', 'shipping_state', 'shipping_address',
            'expected_delivery_date', 'expected_delivery_range',
            'delivery_estimate_text', 'delivery_time_window',
            'shiprocket_order_id', 'shiprocket_shipment_id', 'shiprocket_awb',
            'shiprocket_courier_name', 'shiprocket_status', 'shiprocket_tracking_url',
            'customer_email', 'created_at', 'created_at_formatted',
            'items', 'status_history', 'is_cancellable', 'cancellation_details'
        ]

    def get_customer_email(self, obj):
        return obj.user.email if obj.user else ''

    def get_created_at_formatted(self, obj):
        if obj.created_at:
            dt = obj.created_at.astimezone(IST_TZ)
            return dt.strftime('%d %b %Y, %I:%M %p IST')
        return ''

    def get_cancellation_details(self, obj):
        if obj.status == 'CANCELLED':
            hist = getattr(obj, '_prefetched_objects_cache', {}).get('status_history')
            if hist is not None:
                cancel_log = next((h for h in hist if h.to_status == 'CANCELLED'), None)
            else:
                cancel_log = obj.status_history.filter(to_status='CANCELLED').first()
            if cancel_log:
                return {
                    'cancelled_at': cancel_log.created_at_formatted if hasattr(cancel_log, 'created_at_formatted') else cancel_log.created_at.astimezone(IST_TZ).strftime('%d %b %Y, %I:%M %p IST'),
                    'cancelled_by': (cancel_log.changed_by.get_full_name() or cancel_log.changed_by.username) if cancel_log.changed_by else 'Customer',
                    'reason': cancel_log.notes
                }
        return None


class StockHistorySerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    variant_info = serializers.SerializerMethodField()
    staff_name = serializers.SerializerMethodField()

    class Meta:
        model = StockHistory
        fields = [
            'id', 'variant', 'variant_info', 'product', 'product_name',
            'staff_user', 'staff_name', 'previous_quantity', 'new_quantity',
            'change_amount', 'reason', 'created_at'
        ]

    def get_variant_info(self, obj):
        return f"Size {obj.variant.size} ({obj.variant.color_name})"

    def get_staff_name(self, obj):
        if obj.staff_user:
            return obj.staff_user.get_full_name() or obj.staff_user.username
        return "System"


class AdminOrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    is_cancellable = serializers.BooleanField(read_only=True)
    customer_email = serializers.EmailField(source='user.email', read_only=True)
    customer_name = serializers.SerializerMethodField()
    created_at_formatted = serializers.SerializerMethodField()
    cancellation_details = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            'id', 'order_number', 'customer_email', 'customer_name',
            'subtotal', 'delivery_charge', 'discount', 'total_amount',
            'status', 'payment_status', 'payment_method',
            'razorpay_order_id', 'razorpay_payment_id', 'razorpay_signature',
            'shipping_name', 'shipping_phone', 'shipping_pincode',
            'shipping_city', 'shipping_state', 'shipping_address',
            'expected_delivery_date', 'expected_delivery_range',
            'delivery_estimate_text', 'delivery_time_window',
            'shiprocket_order_id', 'shiprocket_shipment_id', 'shiprocket_awb',
            'shiprocket_courier_name', 'shiprocket_courier_id', 'shiprocket_status',
            'shiprocket_tracking_url', 'shiprocket_label_url', 'shiprocket_manifest_url',
            'created_at', 'created_at_formatted', 'updated_at', 'items', 'status_history',
            'is_cancellable', 'cancellation_details'
        ]

    def get_customer_name(self, obj):
        if obj.user:
            name = f"{obj.user.first_name} {obj.user.last_name}".strip()
            return name if name else obj.user.username
        return obj.shipping_name

    def get_created_at_formatted(self, obj):
        if obj.created_at:
            dt = obj.created_at.astimezone(IST_TZ)
            return dt.strftime('%d %b %Y, %I:%M %p IST')
        return ''

    def get_cancellation_details(self, obj):
        if obj.status == 'CANCELLED':
            hist = getattr(obj, '_prefetched_objects_cache', {}).get('status_history')
            if hist is not None:
                cancel_log = next((h for h in hist if h.to_status == 'CANCELLED'), None)
            else:
                cancel_log = obj.status_history.filter(to_status='CANCELLED').first()
            if cancel_log:
                return {
                    'cancelled_at': cancel_log.created_at_formatted if hasattr(cancel_log, 'created_at_formatted') else cancel_log.created_at.astimezone(IST_TZ).strftime('%d %b %Y, %I:%M %p IST'),
                    'cancelled_by': (cancel_log.changed_by.get_full_name() or cancel_log.changed_by.username) if cancel_log.changed_by else 'Customer',
                    'reason': cancel_log.notes
                }
        return None


class AdminProductWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = [
            'id', 'name', 'slug', 'subtitle', 'description', 'price', 'original_price',
            'badge', 'category', 'fit', 'fabric', 'care', 'rating', 'review_count',
            'is_featured', 'is_trending', 'is_best_seller', 'is_archived'
        ]

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError("Price must be greater than zero.")
        return value

    def validate_original_price(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError("Original price cannot be negative.")
        return value

