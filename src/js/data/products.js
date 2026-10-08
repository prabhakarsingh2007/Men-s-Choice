/**
 * MEN'S CHOICE — Product Architecture
 * Supports single product with multiple specialized angle images:
 * 1. Front image
 * 2. Back image
 * 3. Side/Model image
 * 4. Detail/Close-up image
 */

export const SAMPLE_PRODUCTS = [
  // --- JEANS ---
  {
    id: 'mc-jeans-001',
    name: 'Slim Fit Vintage Indigo Jeans',
    category: 'Jeans',
    slug: 'slim-fit-vintage-indigo-jeans',
    fit: 'Slim Fit',
    currentPrice: 1299,
    originalPrice: 1699,
    discountPercentage: 24,
    rating: 4.8,
    reviewCount: 124,
    colors: ['Blue'],
    colorHexes: ['#1E3A8A'],
    sizes: ['28', '30', '32', '34', '36'],
    badge: 'NEW',
    secondaryBadge: 'SALE',
    isWishlisted: false,
    inStock: true,
    description: 'Tailored slim-fit jeans crafted from 98% premium long-staple cotton and 2% elastane for comfortable stretch. Features classic 5-pocket styling and subtle whiskering.',
    images: {
      front: 'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side Profile', url: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Detail & Texture', url: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-jeans-002',
    name: 'Regular Fit Jet Black Denim',
    category: 'Jeans',
    slug: 'regular-fit-jet-black-denim',
    fit: 'Regular Fit',
    currentPrice: 1499,
    originalPrice: 1999,
    discountPercentage: 25,
    rating: 4.9,
    reviewCount: 98,
    colors: ['Black'],
    colorHexes: ['#1F2937'],
    sizes: ['30', '32', '34', '36', '38'],
    badge: 'BEST SELLER',
    isWishlisted: true,
    inStock: true,
    description: 'Timeless regular-fit black jeans dyed with fade-resistant sulfur black wash. Deep rich shade with reinforced rivets and durable zip fly.',
    images: {
      front: 'https://images.unsplash.com/photo-1582552938357-32b906df40cb?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1582552938357-32b906df40cb?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side Profile', url: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Stitch Detail', url: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-jeans-003',
    name: 'Straight Fit Japanese Selvedge Jeans',
    category: 'Jeans',
    slug: 'straight-fit-japanese-selvedge-jeans',
    fit: 'Straight Fit',
    currentPrice: 2499,
    originalPrice: 2999,
    discountPercentage: 17,
    rating: 4.7,
    reviewCount: 64,
    colors: ['Blue'],
    colorHexes: ['#1E3A8A'],
    sizes: ['30', '32', '34', '36', '38', '40'],
    badge: 'NEW',
    isWishlisted: false,
    inStock: true,
    description: 'Authentic 14oz shuttle-loomed Japanese selvedge denim. Straight leg cut with red selvedge ID trim and raw indigo finish.',
    images: {
      front: 'https://images.unsplash.com/photo-1604176354204-9268737828e4?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1604176354204-9268737828e4?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side View', url: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Selvedge ID Detail', url: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-jeans-004',
    name: 'Relaxed Fit Light Wash Wash Jeans',
    category: 'Jeans',
    slug: 'relaxed-fit-light-wash-jeans',
    fit: 'Relaxed Fit',
    currentPrice: 1199,
    originalPrice: 1599,
    discountPercentage: 25,
    rating: 4.5,
    reviewCount: 78,
    colors: ['Blue'],
    colorHexes: ['#93C5FD'],
    sizes: ['28', '30', '32', '34', '36'],
    badge: 'SALE',
    isWishlisted: false,
    inStock: true,
    description: 'Casual relaxed-fit light blue denim with vintage stonewash texture. Roomier leg silhouette perfect for laid-back weekend styling.',
    images: {
      front: 'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side View', url: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Pocket Detail', url: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-jeans-005',
    name: 'Skinny Fit Charcoal Grey Stretch Jeans',
    category: 'Jeans',
    slug: 'skinny-fit-charcoal-grey-stretch-jeans',
    fit: 'Skinny Fit',
    currentPrice: 1399,
    originalPrice: 1799,
    discountPercentage: 22,
    rating: 4.6,
    reviewCount: 52,
    colors: ['Grey'],
    colorHexes: ['#4B5563'],
    sizes: ['28', '30', '32', '34'],
    badge: '',
    isWishlisted: false,
    inStock: true,
    description: 'Modern skinny-fit jeans in a sleek charcoal grey shade. High-recovery stretch denim moves with your body while retaining its shape.',
    images: {
      front: 'https://images.unsplash.com/photo-1582552938357-32b906df40cb?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1582552938357-32b906df40cb?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side Profile', url: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Fabric Close-up', url: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-jeans-006',
    name: 'Tapered Fit Off-White Ecru Jeans',
    category: 'Jeans',
    slug: 'tapered-fit-off-white-ecru-jeans',
    fit: 'Tapered Fit',
    currentPrice: 1899,
    originalPrice: 2299,
    discountPercentage: 17,
    rating: 4.7,
    reviewCount: 39,
    colors: ['White', 'Beige'],
    colorHexes: ['#F9FAFB', '#F5F5DC'],
    sizes: ['30', '32', '34', '36'],
    badge: 'NEW',
    isWishlisted: false,
    inStock: true,
    description: 'Elevated ecru denim featuring a modern tapered cut from thigh to ankle. Crafted from unbleached natural cotton with contrast copper hardware.',
    images: {
      front: 'https://images.unsplash.com/photo-1604176354204-9268737828e4?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1604176354204-9268737828e4?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side Profile', url: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Texture Detail', url: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-jeans-007',
    name: 'Baggy Fit Streetwear Washed Denim',
    category: 'Jeans',
    slug: 'baggy-fit-streetwear-washed-denim',
    fit: 'Baggy Fit',
    currentPrice: 1799,
    originalPrice: 2199,
    discountPercentage: 18,
    rating: 4.8,
    reviewCount: 91,
    colors: ['Blue'],
    colorHexes: ['#3B82F6'],
    sizes: ['30', '32', '34', '36', '38'],
    badge: 'BEST SELLER',
    isWishlisted: true,
    inStock: true,
    description: '90s-inspired baggy wide-leg jeans with heavy distressing and mid-blue wash. Designed for effortless streetwear silhouettes.',
    images: {
      front: 'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side Profile', url: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Hem Detail', url: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-jeans-008',
    name: 'Slim Fit Distressed Dark Wash Jeans',
    category: 'Jeans',
    slug: 'slim-fit-distressed-dark-wash-jeans',
    fit: 'Slim Fit',
    currentPrice: 1599,
    originalPrice: 1999,
    discountPercentage: 20,
    rating: 4.4,
    reviewCount: 45,
    colors: ['Blue'],
    colorHexes: ['#1E3A8A'],
    sizes: ['28', '30', '32', '34', '36'],
    badge: 'SALE',
    isWishlisted: false,
    inStock: true,
    description: 'Premium dark indigo slim jeans with hand-sanded abrasion details. Reinforced knees and signature logo leather waistband patch.',
    images: {
      front: 'https://images.unsplash.com/photo-1582552938357-32b906df40cb?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1582552938357-32b906df40cb?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side Profile', url: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Distress Detail', url: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80' }
    ]
  },

  // --- OTHER CATEGORIES ---
  {
    id: 'mc-jackets-001',
    name: 'Raw Selvedge Denim Jacket',
    category: 'Jackets',
    slug: 'raw-selvedge-denim-jacket',
    fit: 'Regular Fit',
    currentPrice: 2899,
    originalPrice: 3499,
    discountPercentage: 17,
    rating: 4.9,
    reviewCount: 86,
    colors: ['Black', 'Blue'],
    colorHexes: ['#1F2937', '#1E3A8A'],
    sizes: ['38', '40', '42', '44'],
    badge: 'BEST SELLER',
    isWishlisted: true,
    inStock: true,
    description: 'Iconic trucker denim jacket crafted from heavyweight 13.5oz raw selvedge cotton. Double chest flap pockets and branded shank buttons.',
    images: {
      front: 'https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1495105787522-5334e3ffa0ef?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side View', url: 'https://images.unsplash.com/photo-1495105787522-5334e3ffa0ef?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Button & Stitch Detail', url: 'https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-shirts-001',
    name: 'Tailored Linen Oxford Shirt',
    category: 'Shirts',
    slug: 'tailored-linen-oxford-shirt',
    fit: 'Slim Fit',
    currentPrice: 1499,
    originalPrice: 1999,
    discountPercentage: 25,
    rating: 4.7,
    reviewCount: 95,
    colors: ['White', 'Blue'],
    colorHexes: ['#FFFFFF', '#93C5FD'],
    sizes: ['38', '40', '42', '44'],
    badge: 'SALE',
    isWishlisted: false,
    inStock: true,
    description: 'Breathable 100% French linen oxford shirt with button-down collar and tailored hemline.',
    images: {
      front: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side Profile', url: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Collar & Fabric', url: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-tshirts-001',
    name: 'Heavyweight Supima Cotton Crewneck Tee',
    category: 'T-Shirts',
    slug: 'heavyweight-supima-cotton-crewneck-tee',
    fit: 'Regular Fit',
    currentPrice: 799,
    originalPrice: 999,
    discountPercentage: 20,
    rating: 4.8,
    reviewCount: 210,
    colors: ['White', 'Black', 'Grey'],
    colorHexes: ['#FFFFFF', '#1F2937', '#9CA3AF'],
    sizes: ['38', '40', '42', '44'],
    badge: 'BEST SELLER',
    isWishlisted: false,
    inStock: true,
    description: '240 GSM ultra-soft Supima cotton t-shirt with seamless rib collar and pre-shrunk finish.',
    images: {
      front: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side View', url: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Neckline Detail', url: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-trousers-001',
    name: 'Pleated Wool Blend Trousers',
    category: 'Trousers',
    slug: 'pleated-wool-blend-trousers',
    fit: 'Regular Fit',
    currentPrice: 2199,
    originalPrice: 2699,
    discountPercentage: 19,
    rating: 4.6,
    reviewCount: 42,
    colors: ['Grey', 'Black'],
    colorHexes: ['#4B5563', '#1F2937'],
    sizes: ['30', '32', '34', '36'],
    badge: 'OUT OF STOCK',
    isWishlisted: false,
    inStock: false,
    description: 'Sophisticated single-pleated dress trousers with expandable waistband and sharp leg crease.',
    images: {
      front: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1506630448388-4e683c67ddb0?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1479064555552-3ef4979f8908?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1506630448388-4e683c67ddb0?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side Profile', url: 'https://images.unsplash.com/photo-1479064555552-3ef4979f8908?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Pleat Detail', url: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-shoes-001',
    name: 'Italian Calfskin Leather Chelsea Boots',
    category: 'Shoes',
    slug: 'italian-calfskin-leather-chelsea-boots',
    fit: 'Regular Fit',
    currentPrice: 4299,
    originalPrice: 4999,
    discountPercentage: 14,
    rating: 4.9,
    reviewCount: 68,
    colors: ['Black'],
    colorHexes: ['#1F2937'],
    sizes: ['38', '40', '42', '44'],
    badge: 'NEW',
    isWishlisted: true,
    inStock: true,
    description: 'Handcrafted full-grain Italian calfskin boots with Goodyear welted sole and elastic side goring.',
    images: {
      front: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Pair View', url: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side Profile', url: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80' }
    ]
  }
];
