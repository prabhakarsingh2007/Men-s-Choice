from django.db import models
from django.contrib.auth.models import User
from django.db.models.signals import post_save
from django.dispatch import receiver


class CustomerProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    phone = models.CharField(max_length=20, blank=True, default='')
    gender = models.CharField(max_length=20, blank=True, default='Male')
    dob = models.DateField(null=True, blank=True)
    preferred_category = models.CharField(max_length=50, blank=True, default='Jeans')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Profile of {self.user.email or self.user.username}"


@receiver(post_save, sender=User)
def create_or_update_user_profile(sender, instance, created, **kwargs):
    if kwargs.get('raw'):
        return
    if created:
        CustomerProfile.objects.create(user=instance)
    else:
        if hasattr(instance, 'profile'):
            instance.profile.save()


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=100, unique=True)
    description = models.TextField(blank=True, default='')
    image_url = models.CharField(max_length=255, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = 'Categories'

    def __str__(self):
        return self.name


class Product(models.Model):
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=200, unique=True)
    subtitle = models.CharField(max_length=255, blank=True, default='')
    description = models.TextField(blank=True, default='')
    price = models.DecimalField(max_digits=10, decimal_places=2)
    original_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    badge = models.CharField(max_length=50, blank=True, default='')  # e.g., SALE, NEW, BESTSELLER
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='products')
    fit = models.CharField(max_length=50, blank=True, default='Slim Fit')
    fabric = models.CharField(max_length=100, blank=True, default='100% Premium Cotton')
    care = models.CharField(max_length=200, blank=True, default='Machine wash cold, tumble dry low')
    rating = models.DecimalField(max_digits=3, decimal_places=1, default=4.5)
    review_count = models.PositiveIntegerField(default=12)
    is_featured = models.BooleanField(default=False)
    is_trending = models.BooleanField(default=False)
    is_best_seller = models.BooleanField(default=False)
    is_archived = models.BooleanField(default=False, db_index=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)


    def __str__(self):
        return self.name

    @property
    def discount_percent(self):
        if self.original_price and self.original_price > self.price:
            discount = ((self.original_price - self.price) / self.original_price) * 100
            return int(round(discount))
        return 0


class ProductImage(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='images')
    image_url = models.CharField(max_length=255)
    alt_text = models.CharField(max_length=200, blank=True, default='')
    is_primary = models.BooleanField(default=False)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['display_order', 'id']

    def __str__(self):
        return f"Image for {self.product.name}"


class ProductVariant(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='variants')
    size = models.CharField(max_length=20)  # e.g. 30, 32, 34 or S, M, L
    color_name = models.CharField(max_length=50, default='Standard')
    color_hex = models.CharField(max_length=20, default='#000000')
    sku = models.CharField(max_length=50, blank=True, default='', db_index=True)
    stock_quantity = models.PositiveIntegerField(default=50)
    low_stock_threshold = models.PositiveIntegerField(default=10)

    class Meta:
        unique_together = ('product', 'size', 'color_name')

    def __str__(self):
        return f"{self.product.name} - Size {self.size} ({self.color_name}) - Stock: {self.stock_quantity}"

    @property
    def is_low_stock(self):
        return 0 < self.stock_quantity <= self.low_stock_threshold

    @property
    def is_out_of_stock(self):
        return self.stock_quantity == 0



class Address(models.Model):
    ADDRESS_TYPES = (
        ('HOME', 'Home'),
        ('OFFICE', 'Work / Office'),
        ('OTHER', 'Other'),
    )
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='addresses')
    full_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20)
    address_line1 = models.CharField(max_length=255)  # House/Building & Street
    landmark = models.CharField(max_length=255, blank=True, default='')  # Optional Landmark
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    pincode = models.CharField(max_length=10)
    address_type = models.CharField(max_length=10, choices=ADDRESS_TYPES, default='HOME')
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = 'Addresses'
        ordering = ['-is_default', '-created_at']

    def __str__(self):
        return f"{self.full_name} - {self.city}, {self.pincode} ({self.address_type})"


class Cart(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True, related_name='carts')
    session_key = models.CharField(max_length=100, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Cart {self.id} for {self.user.email if self.user else self.session_key}"

    @property
    def total_items(self):
        return sum(item.quantity for item in self.items.all())

    @property
    def total_price(self):
        return sum(item.subtotal for item in self.items.all())


class CartItem(models.Model):
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    size = models.CharField(max_length=20, default='32')
    color = models.CharField(max_length=50, default='Standard')
    quantity = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('cart', 'product', 'size', 'color')

    def __str__(self):
        return f"{self.quantity}x {self.product.name} ({self.size})"

    @property
    def subtotal(self):
        return self.product.price * self.quantity


class Wishlist(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='wishlist_items')
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'product')

    def __str__(self):
        return f"{self.user.email} -> {self.product.name}"


class Order(models.Model):
    STATUS_CHOICES = (
        ('AWAITING_PAYMENT', 'Awaiting Payment'),
        ('PENDING_PAYMENT', 'Pending Payment'),
        ('PROCESSING', 'Processing'),
        ('SHIPPED', 'In Transit / Shipped'),
        ('OUT_FOR_DELIVERY', 'Out for Delivery'),
        ('DELIVERED', 'Delivered'),
        ('CANCELLED', 'Cancelled'),
    )
    PAYMENT_STATUS_CHOICES = (
        ('UNPAID', 'Unpaid'),
        ('PAID', 'Paid'),
        ('REFUNDED', 'Refunded'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='orders')
    order_number = models.CharField(max_length=50, unique=True)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    delivery_charge = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='AWAITING_PAYMENT', db_index=True)
    payment_status = models.CharField(max_length=20, choices=PAYMENT_STATUS_CHOICES, default='UNPAID', db_index=True)
    payment_method = models.CharField(max_length=50, default='COD')
    # Razorpay Payment References
    razorpay_order_id = models.CharField(max_length=100, blank=True, default='', db_index=True)

    razorpay_payment_id = models.CharField(max_length=100, blank=True, default='')
    razorpay_signature = models.CharField(max_length=255, blank=True, default='')

    # Immutable shipping snapshot
    shipping_name = models.CharField(max_length=100)
    shipping_phone = models.CharField(max_length=20)
    shipping_pincode = models.CharField(max_length=10, blank=True, default='')
    shipping_city = models.CharField(max_length=100, blank=True, default='')
    shipping_state = models.CharField(max_length=100, blank=True, default='')
    shipping_address = models.TextField()

    # Delivery Estimation Snapshot (Phase 15 / Delivery Estimates)
    expected_delivery_date = models.DateField(null=True, blank=True)
    expected_delivery_range = models.CharField(max_length=100, blank=True, default='')
    delivery_estimate_text = models.CharField(max_length=200, blank=True, default='')
    delivery_time_window = models.CharField(max_length=100, blank=True, default='10:00 AM – 7:00 PM')

    # Shiprocket Logistics Integration (Phase 2A)
    # Strictly backward-compatible nullable/defaulted attributes
    shiprocket_order_id = models.CharField(max_length=100, blank=True, default='', db_index=True)
    shiprocket_shipment_id = models.CharField(max_length=100, blank=True, default='', db_index=True)
    shiprocket_awb = models.CharField(max_length=100, blank=True, default='', db_index=True)
    shiprocket_courier_name = models.CharField(max_length=100, blank=True, default='')
    shiprocket_courier_id = models.CharField(max_length=50, blank=True, default='')
    shiprocket_status = models.CharField(max_length=100, blank=True, default='')
    shiprocket_tracking_url = models.CharField(max_length=500, blank=True, default='')
    shiprocket_label_url = models.CharField(max_length=500, blank=True, default='')
    shiprocket_manifest_url = models.CharField(max_length=500, blank=True, default='')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Order #{self.order_number} - {self.status} ({self.total_amount})"

    @property
    def is_cancellable(self):
        return self.status in ['AWAITING_PAYMENT', 'PENDING_PAYMENT', 'PROCESSING']


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    product_name = models.CharField(max_length=200)
    product_image = models.CharField(max_length=255, blank=True, default='')
    size = models.CharField(max_length=20)
    color = models.CharField(max_length=50)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)

    def __str__(self):
        return f"{self.quantity}x {self.product_name} ({self.size})"

    @property
    def subtotal(self):
        return self.unit_price * self.quantity


class Review(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='reviews')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='reviews')
    rating = models.PositiveIntegerField(default=5)
    title = models.CharField(max_length=200, blank=True, default='')
    comment = models.TextField()
    is_verified_purchase = models.BooleanField(default=False)
    is_approved = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        unique_together = ('product', 'user')

    def __str__(self):
        return f"Review by {self.user.username} for {self.product.name} ({self.rating}★)"



class StockHistory(models.Model):
    variant = models.ForeignKey(ProductVariant, on_delete=models.CASCADE, related_name='stock_logs')
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='stock_logs')
    staff_user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    previous_quantity = models.PositiveIntegerField()
    new_quantity = models.PositiveIntegerField()
    change_amount = models.IntegerField()
    reason = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Stock change for {self.variant}: {self.change_amount} ({self.reason})"


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='status_history')
    changed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    from_status = models.CharField(max_length=30)
    to_status = models.CharField(max_length=30)
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Order #{self.order.order_number}: {self.from_status} -> {self.to_status}"


class DeliveryRule(models.Model):
    name = models.CharField(max_length=100)
    pincode_prefix = models.CharField(
        max_length=255,
        blank=True,
        default='',
        help_text="Comma-separated PIN code prefixes (e.g. '560' or '56,57,58')"
    )
    min_days = models.PositiveIntegerField(default=3)
    max_days = models.PositiveIntegerField(default=5)
    time_window = models.CharField(max_length=100, default='10:00 AM – 7:00 PM')
    is_active = models.BooleanField(default=True)
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-is_default', 'name']

    def __str__(self):
        return f"{self.name} ({self.min_days}–{self.max_days} days, {self.time_window})"

