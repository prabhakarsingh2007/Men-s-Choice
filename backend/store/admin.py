from django.contrib import admin
from .models import (
    CustomerProfile, Category, Product, ProductImage, ProductVariant,
    Address, Cart, CartItem, Wishlist, Order, OrderItem, Review,
    StockHistory, OrderStatusHistory, DeliveryRule
)


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1


class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 2


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ['id', 'name', 'category', 'price', 'original_price', 'badge', 'rating', 'is_featured', 'is_trending', 'is_archived']
    list_filter = ['category', 'badge', 'is_featured', 'is_trending', 'is_best_seller', 'is_archived']
    search_fields = ['name', 'description', 'subtitle', 'slug']
    prepopulated_fields = {'slug': ('name',)}
    inlines = [ProductImageInline, ProductVariantInline]


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ['name', 'slug', 'created_at']
    prepopulated_fields = {'slug': ('name',)}


@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'phone', 'gender', 'preferred_category', 'created_at']
    search_fields = ['user__email', 'user__username', 'phone']


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ['product', 'product_name', 'product_image', 'size', 'color', 'unit_price', 'quantity', 'subtotal']


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ['order_number', 'user', 'subtotal', 'delivery_charge', 'total_amount', 'status', 'payment_status', 'expected_delivery_range', 'created_at']
    list_filter = ['status', 'payment_status', 'payment_method', 'created_at']
    search_fields = ['order_number', 'user__email', 'shipping_name', 'shipping_phone', 'shipping_pincode', 'shipping_city']
    readonly_fields = ['order_number', 'created_at', 'updated_at', 'subtotal', 'total_amount', 'delivery_charge']
    inlines = [OrderItemInline]
    fieldsets = (
        ('Order Identification', {
            'fields': ('order_number', 'user', 'created_at', 'updated_at')
        }),
        ('Status & Payment', {
            'fields': ('status', 'payment_status', 'payment_method')
        }),
        ('Financial Summary', {
            'fields': ('subtotal', 'delivery_charge', 'discount', 'total_amount')
        }),
        ('Immutable Shipping Snapshot', {
            'fields': ('shipping_name', 'shipping_phone', 'shipping_pincode', 'shipping_city', 'shipping_state', 'shipping_address')
        }),
        ('Delivery Estimates', {
            'fields': ('expected_delivery_date', 'expected_delivery_range', 'delivery_estimate_text', 'delivery_time_window')
        }),
    )


@admin.register(DeliveryRule)
class DeliveryRuleAdmin(admin.ModelAdmin):
    list_display = ['name', 'pincode_prefix', 'min_days', 'max_days', 'time_window', 'is_active', 'is_default']
    list_filter = ['is_active', 'is_default']
    search_fields = ['name', 'pincode_prefix']



@admin.register(Address)
class AddressAdmin(admin.ModelAdmin):
    list_display = ['full_name', 'user', 'phone', 'city', 'state', 'pincode', 'address_type', 'is_default']
    search_fields = ['full_name', 'user__email', 'phone', 'city', 'pincode']
    list_filter = ['address_type', 'is_default']


@admin.register(Wishlist)
class WishlistAdmin(admin.ModelAdmin):
    list_display = ['user', 'product', 'created_at']


class CartItemInline(admin.TabularInline):
    model = CartItem
    extra = 0


@admin.register(Cart)
class CartAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'session_key', 'total_items', 'total_price', 'created_at']
    inlines = [CartItemInline]


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ['product', 'user', 'rating', 'created_at']
    list_filter = ['rating']


@admin.register(StockHistory)
class StockHistoryAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'variant', 'product', 'staff_user', 'previous_quantity', 'new_quantity', 'change_amount', 'reason']
    list_filter = ['reason', 'created_at']
    search_fields = ['product__name', 'variant__sku', 'reason', 'staff_user__username']
    readonly_fields = ['variant', 'product', 'staff_user', 'previous_quantity', 'new_quantity', 'change_amount', 'reason', 'created_at']


@admin.register(OrderStatusHistory)
class OrderStatusHistoryAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'order', 'changed_by', 'from_status', 'to_status', 'notes']
    list_filter = ['from_status', 'to_status', 'created_at']
    search_fields = ['order__order_number', 'notes', 'changed_by__username']
    readonly_fields = ['order', 'changed_by', 'from_status', 'to_status', 'notes', 'created_at']
