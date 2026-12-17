export const SHOWCASE_CATEGORIES = ['All', 'Outerwear', 'Tailoring', 'Minimalist', 'Knitwear', 'Accessories'];

export const HERO_MEDIA = {
  editorialRack:
    'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=85',
  capsuleRack:
    'https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3?auto=format&fit=crop&w=1200&q=85',
};

export const SHOWCASE_ITEMS = [
  {
    id: 'look-01',
    title: 'Belted Camel Wool Wrap Coat',
    brand: 'AURELLE ATELIER',
    category: 'Outerwear',
    season: 'Autumn / Winter',
    price: 12999,
    color: 'Camel',
    fabric: 'Double-Faced Virgin Wool',
    occasion: 'Workwear',
    image_url:
      'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=85',
    tag: 'Signature Piece',
  },
  {
    id: 'look-02',
    title: 'Checked Tailored Wool Overcoat',
    brand: 'MAISON AURELLE',
    category: 'Tailoring',
    season: 'Autumn / Winter',
    price: 11499,
    color: 'Charcoal',
    fabric: 'Brushed Herringbone Wool',
    occasion: 'Workwear',
    image_url:
      'https://images.unsplash.com/photo-1485968579580-b6d095142e6e?auto=format&fit=crop&w=900&q=85',
    tag: 'Editorial Edit',
  },
  {
    id: 'look-03',
    title: 'Sculpted Shoulder Tank & Straight Denim',
    brand: 'AURELLE STUDIO',
    category: 'Minimalist',
    season: 'Spring / Summer',
    price: 5499,
    color: 'Ivory',
    fabric: 'Organic Pima Cotton & Rigid Denim',
    occasion: 'Studio & Gallery',
    image_url:
      'https://images.unsplash.com/photo-1598554747436-c9293d6a588f?auto=format&fit=crop&w=900&q=85',
    tag: 'Studio Look',
  },
  {
    id: 'look-04',
    title: 'Oatmeal Open-Knit Fringed Poncho',
    brand: 'NORDIC LOOM',
    category: 'Knitwear',
    season: 'Transitional',
    price: 4499,
    color: 'Oatmeal',
    fabric: 'Organic Cotton Bouclé Knit',
    occasion: 'Weekend',
    image_url:
      'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=900&q=85',
    tag: 'Capsule Layer',
  },
  {
    id: 'look-05',
    title: 'Terracotta Matte Bomber Jacket',
    brand: 'AURELLE ARCHIVE',
    category: 'Outerwear',
    season: 'Transitional',
    price: 6999,
    color: 'Terracotta',
    fabric: 'Matte Technical Twill',
    occasion: 'Travel Capsule',
    image_url:
      'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85',
    tag: 'Clean Utility',
  },
  {
    id: 'look-06',
    title: 'Structured Calfskin Top-Handle Bag',
    brand: 'MAISON AURELLE',
    category: 'Accessories',
    season: 'All-Season',
    price: 14999,
    color: 'Burgundy',
    fabric: 'Full-Grain Box Calfskin',
    occasion: 'Evening',
    image_url:
      'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85',
    tag: 'Collector Piece',
  },
];

export const PLATFORM_PILLARS = [
  {
    number: '01',
    title: 'Personalized Fashion Discovery',
    description:
      'Attribute-aware filtering across silhouettes, textiles, and tonal palettes tailored to your personal style profile.',
    route: '/discover',
    badge: 'Catalog Engine',
  },
  {
    number: '02',
    title: 'AURELLE Style Assistant',
    description:
      'Domain-restricted conversational AI grounded strictly in live SQLite inventory with keyword fallback.',
    route: '/assistant',
    badge: 'Grounded AI',
  },
  {
    number: '03',
    title: 'Real-Time Concierge Support',
    description:
      'WebSocket customer support with live specialist presence, typing indicators, and persistent read receipts.',
    route: '/support',
    badge: 'Live WebSockets',
  },
  {
    number: '04',
    title: 'Capsule Wardrobe Engine',
    description:
      'Machine learning compatibility foundation engineered to build cohesive capsules with minimal garments.',
    route: '/capsule',
    badge: 'Scikit-learn',
  },
];
