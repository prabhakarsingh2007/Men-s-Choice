from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from store.models import (
    Category, Product, ProductImage, ProductVariant,
    CustomerProfile, Address, Order, OrderItem
)


class Command(BaseCommand):
    help = 'Seeds initial MEN\'S CHOICE store categories and products'

    def handle(self, *args, **options):
        self.stdout.write(self.style.SUCCESS('Seeding MEN\'S CHOICE database...'))

        # 1. Categories
        categories_data = [
            {'name': 'Jeans', 'slug': 'jeans', 'description': 'Premium handcrafted men\'s denim jeans in slim, relaxed, and tapered fits.', 'image_url': '/src/assets/categories/jeans.jpg'},
            {'name': 'Shirts', 'slug': 'shirts', 'description': 'Tailored casual and formal button-down shirts.', 'image_url': '/src/assets/categories/shirts.jpg'},
            {'name': 'T-Shirts', 'slug': 't-shirts', 'description': 'Heavyweight 100% cotton crew neck and polo t-shirts.', 'image_url': '/src/assets/categories/t-shirts.jpg'},
            {'name': 'Trousers', 'slug': 'trousers', 'description': 'Smart casual chinos and formal tailored trousers.', 'image_url': '/src/assets/categories/trousers.jpg'},
            {'name': 'Jackets', 'slug': 'jackets', 'description': 'Rugged denim jackets and structured outerwear.', 'image_url': '/src/assets/categories/jackets.jpg'},
        ]

        categories_dict = {}
        for cat_data in categories_data:
            cat, created = Category.objects.get_or_create(
                slug=cat_data['slug'],
                defaults=cat_data
            )
            categories_dict[cat.name] = cat

        # 2. Products Data (matching frontend products)
        products_data = [
            {
                'id': 1,
                'name': 'Slim Fit Dark Indigo Jeans',
                'slug': 'slim-fit-dark-indigo-jeans',
                'subtitle': 'Deep Indigo Wash | Stretch Comfort Denim',
                'description': 'Engineered from premium 12.5oz Japanese selvedge denim with 2% elastane for unrestricted stretch and shape retention.',
                'price': 2499.00,
                'original_price': 3999.00,
                'badge': 'SALE',
                'category': categories_dict['Jeans'],
                'fit': 'Slim Fit',
                'fabric': '98% Cotton, 2% Elastane',
                'care': 'Machine wash cold inside out',
                'rating': 4.8,
                'review_count': 128,
                'is_featured': True,
                'is_trending': True,
                'is_best_seller': True,
                'images': [
                    '/src/assets/products/jeans-1.jpg',
                    '/src/assets/products/jeans-2.jpg',
                    '/src/assets/products/jeans-3.jpg',
                ],
                'sizes': ['30', '32', '34', '36']
            },
            {
                'id': 2,
                'name': 'Relaxed Tapered Light Wash Jeans',
                'slug': 'relaxed-tapered-light-wash-jeans',
                'subtitle': 'Vintage Light Indigo | Everyday Casual',
                'description': 'Inspired by 90s vintage denim with a modern relaxed thigh and clean tapered leg. Crafted from 100% organic cotton.',
                'price': 2799.00,
                'original_price': 3499.00,
                'badge': 'NEW',
                'category': categories_dict['Jeans'],
                'fit': 'Relaxed Tapered',
                'fabric': '100% Organic Cotton',
                'care': 'Machine wash cold, tumble dry low',
                'rating': 4.7,
                'review_count': 94,
                'is_featured': True,
                'is_trending': True,
                'is_best_seller': False,
                'images': [
                    '/src/assets/products/jeans-2.jpg',
                    '/src/assets/products/jeans-1.jpg',
                ],
                'sizes': ['30', '32', '34', '36']
            },
            {
                'id': 3,
                'name': 'Japanese Selvedge Raw Denim',
                'slug': 'japanese-selvedge-raw-denim',
                'subtitle': '14oz Raw Unwashed | Red Line Selvedge',
                'description': 'Authentic 14oz shuttle loom selvedge denim. Unwashed raw finish that develops personalized whiskers and fades over time.',
                'price': 4299.00,
                'original_price': 5499.00,
                'badge': 'PREMIUM',
                'category': categories_dict['Jeans'],
                'fit': 'Regular Straight',
                'fabric': '100% Kurabo Mills Cotton',
                'care': 'Hand wash cold or dry clean for first 6 months',
                'rating': 4.9,
                'review_count': 67,
                'is_featured': True,
                'is_trending': False,
                'is_best_seller': True,
                'images': [
                    '/src/assets/products/jeans-3.jpg',
                    '/src/assets/products/jeans-1.jpg',
                ],
                'sizes': ['30', '32', '34', '36']
            },
            {
                'id': 4,
                'name': 'Classic Black Stretch Slim Jeans',
                'slug': 'classic-black-stretch-slim-jeans',
                'subtitle': 'Fade-Resistant Jet Black | All-Day Flex',
                'description': 'Stay sharp with deep jet-black denim processed with color-lock technology to prevent fading through up to 50 washes.',
                'price': 2199.00,
                'original_price': 2999.00,
                'badge': 'HOT',
                'category': categories_dict['Jeans'],
                'fit': 'Slim Fit',
                'fabric': '97% Cotton, 3% Spandex',
                'care': 'Machine wash cold with black detergent',
                'rating': 4.6,
                'review_count': 152,
                'is_featured': False,
                'is_trending': True,
                'is_best_seller': True,
                'images': [
                    '/src/assets/products/jeans-4.jpg',
                    '/src/assets/products/jeans-1.jpg',
                ],
                'sizes': ['30', '32', '34', '36']
            },
            {
                'id': 5,
                'name': 'Oxford Cotton Button-Down Shirt',
                'slug': 'oxford-cotton-button-down-shirt',
                'subtitle': 'Crisp White | Tailored Fit',
                'description': 'Essential white Oxford shirt woven from 80s two-ply cotton for breathability and effortless elegance.',
                'price': 1899.00,
                'original_price': 2499.00,
                'badge': 'ESSENTIAL',
                'category': categories_dict['Shirts'],
                'fit': 'Tailored Fit',
                'fabric': '100% Fine Cotton',
                'care': 'Warm machine wash, medium iron',
                'rating': 4.8,
                'review_count': 110,
                'is_featured': True,
                'is_trending': False,
                'is_best_seller': True,
                'images': [
                    '/src/assets/products/shirt-1.jpg',
                ],
                'sizes': ['S', 'M', 'L', 'XL']
            },
            {
                'name': 'Heavyweight Crewneck T-Shirt',
                'slug': 'heavyweight-crewneck-t-shirt',
                'subtitle': '240 GSM Premium Cotton | Charcoal Navy',
                'description': 'Heavyweight 240 GSM dense cotton tee designed for a clean structured drop shoulder fit.',
                'price': 1199.00,
                'original_price': 1599.00,
                'badge': 'POPULAR',
                'category': categories_dict['T-Shirts'],
                'fit': 'Relaxed Fit',
                'fabric': '100% Combed Cotton',
                'care': 'Machine wash warm',
                'rating': 4.7,
                'review_count': 82,
                'is_featured': True,
                'is_trending': True,
                'is_best_seller': False,
                'images': [
                    '/src/assets/products/tshirt-1.jpg',
                ],
                'sizes': ['S', 'M', 'L', 'XL']
            },
            {
                'name': 'Tailored Stretch Chino Trousers',
                'slug': 'tailored-stretch-chino-trousers',
                'subtitle': 'Khaki Beige | Smart Casual Elastic Waist',
                'description': 'Versatile twill stretch chinos tailored for work and weekend outings.',
                'price': 2299.00,
                'original_price': 2999.00,
                'badge': 'SALE',
                'category': categories_dict['Trousers'],
                'fit': 'Slim Tapered',
                'fabric': '96% Cotton, 4% Elastane',
                'care': 'Machine wash cold',
                'rating': 4.5,
                'review_count': 45,
                'is_featured': False,
                'is_trending': False,
                'is_best_seller': True,
                'images': [
                    '/src/assets/products/trouser-1.jpg',
                ],
                'sizes': ['30', '32', '34', '36']
            },
            {
                'name': 'Trucker Heavyweight Denim Jacket',
                'slug': 'trucker-heavyweight-denim-jacket',
                'subtitle': 'Vintage Mid-Wash | Double Chest Pockets',
                'description': 'Iconic 13.5oz denim trucker jacket with brass hardware and reinforced double-needle stitching.',
                'price': 3499.00,
                'original_price': 4499.00,
                'badge': 'BESTSELLER',
                'category': categories_dict['Jackets'],
                'fit': 'Classic Fit',
                'fabric': '100% Heavyweight Cotton Denim',
                'care': 'Machine wash cold',
                'rating': 4.9,
                'review_count': 76,
                'is_featured': True,
                'is_trending': True,
                'is_best_seller': True,
                'images': [
                    '/src/assets/products/jacket-1.jpg',
                ],
                'sizes': ['M', 'L', 'XL']
            }
        ]

        for p_data in products_data:
            images = p_data.pop('images', [])
            sizes = p_data.pop('sizes', [])
            p_id = p_data.pop('id', None)

            product, created = Product.objects.get_or_create(
                slug=p_data['slug'],
                defaults=p_data
            )

            # Images
            for idx, img_url in enumerate(images):
                ProductImage.objects.get_or_create(
                    product=product,
                    image_url=img_url,
                    defaults={'is_primary': (idx == 0), 'display_order': idx}
                )

            # Variants / Sizes
            for size_val in sizes:
                ProductVariant.objects.get_or_create(
                    product=product,
                    size=size_val,
                    color_name='Standard',
                    defaults={'stock_quantity': 50}
                )

        self.stdout.write(self.style.SUCCESS(f'Successfully seeded {len(products_data)} products and categories!'))
