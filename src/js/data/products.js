/**
 * MEN'S CHOICE — Product Architecture
 * Supports single product with multiple specialized angle images:
 * 1. Front image
 * 2. Back image
 * 3. Side/Model image
 * 4. Detail/Close-up image
 */

export const SAMPLE_PRODUCTS = [
  {
    id: 'mc-prod-001',
    name: 'Slim Fit Indigo Jeans',
    category: 'Jeans',
    slug: 'slim-fit-indigo-jeans',
    rating: 4.8,
    reviewCount: 124,
    currentPrice: 1299,
    originalPrice: 1699,
    discountPercentage: 24,
    badge: 'NEW', // 'NEW' | 'SALE' | 'BEST SELLER' | 'OUT OF STOCK'
    secondaryBadge: 'SALE',
    isWishlisted: false,
    inStock: true,
    colors: ['#1E3A8A', '#1F2937', '#93C5FD'],
    sizes: ['30', '32', '34', '36'],
    // Multi-image architecture for one single product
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
    id: 'mc-prod-002',
    name: 'Raw Selvedge Denim Jacket',
    category: 'Jackets',
    slug: 'raw-selvedge-denim-jacket',
    rating: 4.9,
    reviewCount: 86,
    currentPrice: 2899,
    originalPrice: 3499,
    discountPercentage: 17,
    badge: 'BEST SELLER',
    isWishlisted: true,
    inStock: true,
    colors: ['#1F2937', '#1E3A8A'],
    sizes: ['M', 'L', 'XL'],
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
    id: 'mc-prod-003',
    name: 'Tailored Linen Oxford Shirt',
    category: 'Shirts',
    slug: 'tailored-linen-oxford-shirt',
    rating: 4.7,
    reviewCount: 95,
    currentPrice: 1499,
    originalPrice: 1999,
    discountPercentage: 25,
    badge: 'SALE',
    isWishlisted: false,
    inStock: true,
    colors: ['#FFFFFF', '#D1D5DB', '#93C5FD'],
    sizes: ['38', '40', '42', '44'],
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
    id: 'mc-prod-004',
    name: 'Pleated Wool Blend Trousers',
    category: 'Trousers',
    slug: 'pleated-wool-blend-trousers',
    rating: 4.6,
    reviewCount: 42,
    currentPrice: 2199,
    originalPrice: 2699,
    discountPercentage: 19,
    badge: 'OUT OF STOCK',
    isWishlisted: false,
    inStock: false,
    colors: ['#374151', '#1F2937'],
    sizes: ['32', '34', '36'],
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
  }
];
