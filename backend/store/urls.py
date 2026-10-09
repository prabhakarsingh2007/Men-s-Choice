from django.urls import path
from .views import (
    RegisterView, LoginView, LogoutView, UserProfileView,
    ChangePasswordView, PasswordResetView,
    CategoryListView, ProductListView, ProductDetailView,
    CartView, AddToCartView, UpdateCartItemView, ClearCartView,
    WishlistView, ToggleWishlistView, AddressListCreateView, OrderListView
)

urlpatterns = [
    # Auth Endpoints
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

    # Cart
    path('cart/', CartView.as_view(), name='cart_detail'),
    path('cart/add/', AddToCartView.as_view(), name='cart_add'),
    path('cart/item/<int:item_id>/', UpdateCartItemView.as_view(), name='cart_update_item'),
    path('cart/clear/', ClearCartView.as_view(), name='cart_clear'),

    # Wishlist & Addresses & Orders
    path('wishlist/', WishlistView.as_view(), name='wishlist_detail'),
    path('wishlist/toggle/', ToggleWishlistView.as_view(), name='wishlist_toggle'),
    path('addresses/', AddressListCreateView.as_view(), name='address_list_create'),
    path('orders/', OrderListView.as_view(), name='order_list'),
]
