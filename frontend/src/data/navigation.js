export const NAV_LINKS = [
  { label: 'Home', path: '/', group: 'primary' },
  { label: 'Discover', path: '/discover', group: 'primary' },
  { label: 'AI Stylist', path: '/assistant', group: 'primary' },
  { label: 'Support', path: '/support', group: 'primary' },
  { label: 'Capsule', path: '/capsule', group: 'primary' },
  { label: 'Dashboard', path: '/dashboard', group: 'workspace' },
  { label: 'Preferences', path: '/preferences', group: 'workspace' },
  { label: 'Wishlist', path: '/wishlist', group: 'workspace' },
  { label: 'Analytics', path: '/analytics', group: 'workspace' },
  { label: 'About', path: '/about', group: 'meta' },
  { label: 'Account', path: '/auth', group: 'meta' },
];

export const ALL_PAGES = [
  {
    name: 'Home',
    path: '/',
    stage: 'Active',
    summary: 'Editorial lookbook, live SQLite catalog highlights, and AURELLE architecture.',
  },
  {
    name: 'Login / Register',
    path: '/auth',
    stage: 'Active',
    summary: 'Customer sign-in, registration, and secure JWT session handling.',
  },
  {
    name: 'Admin Portal',
    path: '/admin',
    stage: 'Active',
    summary: 'Role-protected Admin Dashboard, catalog CRUD, user & support management.',
  },
  {
    name: 'Discover Fashion',
    path: '/discover',
    stage: 'Active',
    summary: 'Live filterable catalog with likes, wishlist, and personalized recommendations.',
  },
  {
    name: 'Preferences',
    path: '/preferences',
    stage: 'Active',
    summary: 'Persistent styles, colors, occasions, budget, and climate calibration.',
  },
  {
    name: 'AI Style Assistant',
    path: '/assistant',
    stage: 'Active',
    summary: 'Domain-restricted AURELLE chatbot with DB grounding and human escalation.',
  },
  {
    name: 'Customer Support',
    path: '/support',
    stage: 'Active',
    summary: 'Real-time WebSocket messaging with typing indicators and read receipts.',
  },
  {
    name: 'My Wishlist',
    path: '/wishlist',
    stage: 'Active',
    summary: 'Persistent saved garments synced directly with SQLite.',
  },
  {
    name: 'User Dashboard',
    path: '/dashboard',
    stage: 'Active',
    summary: 'Personal style summary, wishlist activity, and active support tickets.',
  },
  {
    name: 'Capsule Wardrobe',
    path: '/capsule',
    stage: 'Stage 3',
    summary: 'Scikit-learn capsule generator maximizing outfit combinations.',
  },
  {
    name: 'Analytics',
    path: '/analytics',
    stage: 'Stage 3',
    summary: 'Wardrobe distribution, color harmony, and recommendation insights.',
  },
  {
    name: 'About',
    path: '/about',
    stage: 'Active',
    summary: 'Platform architecture, security model, and engineering overview.',
  },
];
