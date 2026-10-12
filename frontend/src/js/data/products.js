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
    sku: 'MC-JNS-001',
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
    fabricDetails: '98% Premium Long-Staple Cotton, 2% Elastane (12.5oz Mid-Weight Stretch Denim)',
    description: 'Tailored slim-fit jeans crafted from 98% premium long-staple cotton and 2% elastane for comfortable stretch. Features classic 5-pocket styling, subtle whiskering, reinforced stress points, and custom branded copper hardware.',
    specifications: [
      { label: 'Fit Type', value: 'Slim Fit' },
      { label: 'Fabric Composition', value: '98% Cotton, 2% Elastane' },
      { label: 'Weave & Weight', value: 'Right-hand Twill (12.5 oz)' },
      { label: 'Closure', value: 'Zip Fly with Button Closure' },
      { label: 'Pockets', value: '5-Pocket Classic Layout' },
      { label: 'Wash & Finish', value: 'Vintage Indigo Stonewash with Hand Whisker' },
      { label: 'Care Instructions', value: 'Machine wash cold, turn inside out, do not bleach, tumble dry low' },
      { label: 'Country of Origin', value: 'India' }
    ],
    reviews: [
      { id: 'rev-1', author: 'Aarav Sharma', rating: 5, date: '12 May 2026', verified: true, title: 'Outstanding Fit & Texture', content: 'The denim quality exceeded my expectations. Heavy enough to hold structure but stretches comfortably around the waist and knees. Fits true to size.' },
      { id: 'rev-2', author: 'Vikram Mehta', rating: 5, date: '28 April 2026', verified: true, title: 'Best slim jeans under ₹1500', content: 'Color stays dark after 4 washes. Stitching is clean and the slim cut tapers perfectly without being restrictive.' },
      { id: 'rev-3', author: 'Rohan Verma', rating: 4, date: '15 March 2026', verified: true, title: 'Premium feel and fast delivery', content: 'Good quality fabric. Delivered in 2 days in Bangalore. Size 32 fits spot on.' }
    ],
    images: {
      front: 'https://images.unsplash.com/photo-1560243563-062bfc001d68?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1560243563-062bfc001d68?auto=format&fit=crop&w=800&q=80' },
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
    sku: 'MC-JNS-002',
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
    fabricDetails: '100% Ring-Spun Cotton (13oz Deep Sulfur Black Denim)',
    description: 'Timeless regular-fit black jeans dyed with fade-resistant sulfur black wash. Deep rich shade with reinforced stress points, heavy-duty YKK zip fly, and roomier straight leg.',
    specifications: [
      { label: 'Fit Type', value: 'Regular Fit' },
      { label: 'Fabric Composition', value: '100% Cotton' },
      { label: 'Weave & Weight', value: 'Sulfur Dyed Denim (13 oz)' },
      { label: 'Closure', value: 'YKK Zip Fly with Button Closure' },
      { label: 'Care Instructions', value: 'Machine wash cold inside out to preserve dark wash' },
      { label: 'Country of Origin', value: 'India' }
    ],
    reviews: [
      { id: 'rev-1', author: 'Karan Malhotra', rating: 5, date: '04 June 2026', verified: true, title: 'Deepest black jeans I own', content: 'Holds color amazingly well. The 100% cotton fabric has great weight.' }
    ],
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
    sku: 'MC-JNS-003',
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
    fabricDetails: '100% Shuttle-Loomed Kurabo Japanese Denim (14oz Heavyweight)',
    description: 'Authentic 14oz shuttle-loomed Japanese selvedge denim. Straight leg cut with signature red selvedge ID trim, unwashed raw indigo finish, and custom debossed leather waist patch.',
    specifications: [
      { label: 'Fit Type', value: 'Straight Fit' },
      { label: 'Fabric Composition', value: '100% Raw Cotton' },
      { label: 'Selvedge ID', value: 'Red Line Selvedge' },
      { label: 'Closure', value: 'Button Fly' }
    ],
    reviews: [
      { id: 'rev-1', author: 'Siddharth R.', rating: 5, date: '18 May 2026', verified: true, title: 'Real selvedge quality!', content: 'Insane quality for this price. Red selvedge line looks incredible when cuffed.' }
    ],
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
    sku: 'MC-JNS-004',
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
    fabricDetails: '99% Soft Cotton, 1% Spandex (11.5oz Light Stonewash Denim)',
    description: 'Casual relaxed-fit light blue denim with vintage stonewash texture. Roomier leg silhouette perfect for laid-back weekend styling.',
    specifications: [
      { label: 'Fit Type', value: 'Relaxed Fit' },
      { label: 'Fabric', value: '99% Cotton, 1% Spandex' }
    ],
    images: {
      front: 'https://images.unsplash.com/photo-1560243563-062bfc001d68?auto=format&fit=crop&w=800&q=80',
      back: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
      side: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80',
      detail: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80'
    },
    gallery: [
      { type: 'front', label: 'Front View', url: 'https://images.unsplash.com/photo-1560243563-062bfc001d68?auto=format&fit=crop&w=800&q=80' },
      { type: 'back', label: 'Back View', url: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80' },
      { type: 'side', label: 'Side View', url: 'https://images.unsplash.com/photo-1584370848010-d7fe6bc767ec?auto=format&fit=crop&w=800&q=80' },
      { type: 'detail', label: 'Pocket Detail', url: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80' }
    ]
  },
  {
    id: 'mc-jackets-001',
    name: 'Raw Selvedge Denim Jacket',
    category: 'Jackets',
    slug: 'raw-selvedge-denim-jacket',
    sku: 'MC-JKT-001',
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
    fabricDetails: '100% Heavyweight Cotton (13.5oz Raw Selvedge Denim)',
    description: 'Iconic trucker denim jacket crafted from heavyweight 13.5oz raw selvedge cotton. Double chest flap pockets and branded shank buttons.',
    specifications: [
      { label: 'Fit Type', value: 'Regular Fit Trucker' },
      { label: 'Fabric Composition', value: '100% Cotton' }
    ],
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
    sku: 'MC-SHT-001',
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
    fabricDetails: '100% French Linen',
    description: 'Breathable 100% French linen oxford shirt with button-down collar and tailored hemline.',
    specifications: [
      { label: 'Fit Type', value: 'Slim Fit' },
      { label: 'Fabric Composition', value: '100% Linen' }
    ],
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
    sku: 'MC-TSH-001',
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
    fabricDetails: '100% Supima Cotton (240 GSM Heavyweight)',
    description: '240 GSM ultra-soft Supima cotton t-shirt with seamless rib collar and pre-shrunk finish.',
    specifications: [
      { label: 'Fit Type', value: 'Regular Fit' },
      { label: 'Fabric Composition', value: '100% Supima Cotton' }
    ],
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
    sku: 'MC-TRS-001',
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
    fabricDetails: '70% Wool, 28% Polyester, 2% Elastane',
    description: 'Sophisticated single-pleated dress trousers with expandable waistband and sharp leg crease.',
    specifications: [
      { label: 'Fit Type', value: 'Regular Fit' },
      { label: 'Fabric Composition', value: '70% Wool, 28% Polyester, 2% Elastane' }
    ],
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
    sku: 'MC-SHS-001',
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
    fabricDetails: '100% Italian Full-Grain Calfskin Leather',
    description: 'Handcrafted full-grain Italian calfskin boots with Goodyear welted sole and elastic side goring.',
    specifications: [
      { label: 'Material', value: 'Italian Full-Grain Calfskin' },
      { label: 'Sole', value: 'Goodyear Welted Leather & Rubber Heel' }
    ],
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
