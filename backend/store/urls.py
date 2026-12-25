from django.urls import path
from .views import (
    RegisterView, LoginView, LogoutView, UserProfileView, CSRFTokenView,
    ChangePasswordView, PasswordResetView, HealthCheckView, SitemapXMLView,
    SeoMetadataView, MerchantFeedXMLView, AdminSeoHealthView,
    CategoryListView, ProductListView, ProductDetailView,
    CartView, AddToCartView, UpdateCartItemView, ClearCartView,
    WishlistView, ToggleWishlistView, AddressListCreateView, AddressDetailView,
    OrderListView, OrderDetailView, OrderInvoicePDFView, CreateOrderView, CancelOrderView,
    CreateRazorpayOrderView, VerifyRazorpayPaymentView, RazorpayWebhookView,
    AdminDashboardStatsView, AdminProductListCreateView, AdminProductDetailView,
    AdminProductImageUploadView, AdminInventoryListView, AdminStockAdjustView,
    AdminStockHistoryListView, AdminOrderListView, AdminOrderDetailView,
    AdminOrderStatusUpdateView, AdminReportView, AdminExportOrdersCSVView,
    AdminCategoryListCreateView, ProductReviewListCreateView, ReviewDetailView,
    AdminReviewListView, PublicFeaturedReviewsView, NewsletterSubscribeView,
    AdminCustomerListView,
    ShippingServiceabilityView, AdminShiprocketShipView, OrderTrackingView,
    ShiprocketWebhookView
)

urlpatterns = [
    # System Health & SEO Endpoints
    path('health/', HealthCheckView.as_view(), name='health_check'),
    path('sitemap.xml', SitemapXMLView.as_view(), name='api_sitemap_xml'),
    path('seo/meta/', SeoMetadataView.as_view(), name='seo_metadata'),
    path('seo/merchant-feed.xml', MerchantFeedXMLView.as_view(), name='merchant_feed_xml'),

    # Auth Endpoints
    path('auth/csrf/', CSRFTokenView.as_view(), name='auth_csrf'),
    path('auth/register/', RegisterView.as_view(), name='auth_register'),
    path('auth/login/', LoginView.as_view(), name='auth_login'),
    path('auth/logout/', LogoutView.as_view(), name='auth_logout'),
    path('auth/profile/', UserProfileView.as_view(), name='auth_profile'),
    path('auth/change-password/', ChangePasswordView.as_view(), name='auth_change_password'),
    path('auth/password-reset/', PasswordResetView.as_view(), name='auth_password_reset'),

    # Products & Categories
    path('categories/', CategoryListView.as_view(), name='category_list'),
    path('products/', ProductListView.as_view(), name='product_list'),
    path('products/<str:pk_or_slug>/', ProductDetailView.as_view(), name='product_detail'),

    # Product Reviews & Ratings (Phase 11) & Public Featured
    path('reviews/featured/', PublicFeaturedReviewsView.as_view(), name='featured_reviews'),
    path('products/<str:pk_or_slug>/reviews/', ProductReviewListCreateView.as_view(), name='product_review_list_create'),
    path('reviews/<int:review_id>/', ReviewDetailView.as_view(), name='review_detail'),

    # Newsletter
    path('newsletter/subscribe/', NewsletterSubscribeView.as_view(), name='newsletter_subscribe'),

    # Cart
    path('cart/', CartView.as_view(), name='cart_detail'),
    path('cart/add/', AddToCartView.as_view(), name='cart_add'),
    path('cart/item/<int:item_id>/', UpdateCartItemView.as_view(), name='cart_update_item'),
    path('cart/clear/', ClearCartView.as_view(), name='cart_clear'),

    # Wishlist & Addresses
    path('wishlist/', WishlistView.as_view(), name='wishlist_detail'),
    path('wishlist/toggle/', ToggleWishlistView.as_view(), name='wishlist_toggle'),
    path('addresses/', AddressListCreateView.as_view(), name='address_list_create'),
    path('addresses/<int:address_id>/', AddressDetailView.as_view(), name='address_detail'),

    # Orders (Phase 7)
    path('orders/', OrderListView.as_view(), name='order_list'),
    path('orders/create/', CreateOrderView.as_view(), name='order_create'),
    path('orders/<str:order_number>/', OrderDetailView.as_view(), name='order_detail'),
    path('orders/<str:order_number>/invoice/', OrderInvoicePDFView.as_view(), name='order_invoice_pdf'),
    path('orders/<str:order_number>/cancel/', CancelOrderView.as_view(), name='order_cancel'),

    # Razorpay Payments (Phase 8)
    path('payments/create-razorpay-order/', CreateRazorpayOrderView.as_view(), name='create_razorpay_order'),
    path('payments/verify-signature/', VerifyRazorpayPaymentView.as_view(), name='verify_razorpay_payment'),
    path('payments/webhook/', RazorpayWebhookView.as_view(), name='razorpay_webhook'),

    # Admin & Inventory Management (Phase 9)
    path('admin/dashboard-stats/', AdminDashboardStatsView.as_view(), name='admin_dashboard_stats'),
    path('admin/products/', AdminProductListCreateView.as_view(), name='admin_product_list_create'),
    path('admin/products/<str:pk_or_slug>/', AdminProductDetailView.as_view(), name='admin_product_detail'),
    path('admin/products/<str:pk_or_slug>/images/', AdminProductImageUploadView.as_view(), name='admin_product_image_upload'),
    path('admin/inventory/', AdminInventoryListView.as_view(), name='admin_inventory_list'),
    path('admin/inventory/adjust/', AdminStockAdjustView.as_view(), name='admin_stock_adjust'),
    path('admin/inventory/history/', AdminStockHistoryListView.as_view(), name='admin_stock_history'),
    path('admin/orders/', AdminOrderListView.as_view(), name='admin_order_list'),
    path('admin/orders/<str:order_number>/', AdminOrderDetailView.as_view(), name='admin_order_detail'),
    path('admin/orders/<str:order_number>/status/', AdminOrderStatusUpdateView.as_view(), name='admin_order_status_update'),
    path('admin/reports/', AdminReportView.as_view(), name='admin_report'),
    path('admin/export-orders-csv/', AdminExportOrdersCSVView.as_view(), name='admin_export_orders_csv'),
    path('admin/categories/', AdminCategoryListCreateView.as_view(), name='admin_category_list_create'),
    path('admin/customers/', AdminCustomerListView.as_view(), name='admin_customer_list'),
    path('admin/reviews/', AdminReviewListView.as_view(), name='admin_review_list'),
    path('admin/reviews/<int:review_id>/', AdminReviewListView.as_view(), name='admin_review_detail'),
    path('admin/seo-health/', AdminSeoHealthView.as_view(), name='admin_seo_health'),

    # Shiprocket Logistics & Tracking (Phase 2B)
    path('shipping/check-serviceability/', ShippingServiceabilityView.as_view(), name='shipping_serviceability'),
    path('orders/<str:order_number>/tracking/', OrderTrackingView.as_view(), name='order_tracking'),
    path('admin/orders/<str:order_number>/shiprocket-ship/', AdminShiprocketShipView.as_view(), name='admin_shiprocket_ship'),
    path('shipping/shiprocket/webhook/', ShiprocketWebhookView.as_view(), name='shiprocket_webhook'),
]



