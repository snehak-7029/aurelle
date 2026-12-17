import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Compass,
  Headphones,
  Heart,
  Layers,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { SkeletonCard } from '../components/LoadingState';
import { Modal } from '../components/Modal';
import { ProductCard } from '../components/ProductCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ALL_PAGES } from '../data/navigation';
import {
  HERO_MEDIA,
  PLATFORM_PILLARS,
  SHOWCASE_CATEGORIES,
} from '../data/showcaseItems';
import {
  fetchProductsApi,
  toggleProductLikeApi,
  toggleWishlistApi,
} from '../services/api';

const PILLAR_ICONS = [Compass, Bot, Layers, BarChart3];

export default function Home() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [activeCategory, setActiveCategory] = useState('All');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);

  const loadProducts = (category) => {
    setLoading(true);
    setLoadError('');
    fetchProductsApi({ category })
      .then((res) => {
        setProducts((res?.items || []).slice(0, 6));
      })
      .catch((err) => {
        setProducts([]);
        setLoadError(err.message || 'Unable to load live catalog from FastAPI.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProducts(activeCategory);
  }, [activeCategory, isAuthenticated]);

  const handleToggleWishlist = async (item) => {
    if (!isAuthenticated || typeof item.id !== 'number') {
      showToast({
        title: 'Sign In to Save',
        message: 'Sign in at /auth to persist wishlist items in your AURELLE profile.',
        variant: 'warning',
      });
      navigate('/auth');
      return;
    }
    try {
      const res = await toggleWishlistApi(item.id);
      setProducts((prev) =>
        prev.map((p) => (p.id === item.id ? { ...p, is_wishlisted: res.is_wishlisted } : p))
      );
      showToast({
        title: res.is_wishlisted ? 'Saved to Wishlist' : 'Removed from Wishlist',
        message: item.title,
        variant: res.is_wishlisted ? 'success' : 'info',
      });
    } catch (err) {
      showToast({ title: 'Error', message: err.message, variant: 'error' });
    }
  };

  const handleToggleLike = async (item) => {
    if (!isAuthenticated || typeof item.id !== 'number') {
      showToast({
        title: 'Sign In to Like',
        message: 'Sign in to record likes on AURELLE garments.',
        variant: 'warning',
      });
      navigate('/auth');
      return;
    }
    try {
      const res = await toggleProductLikeApi(item.id);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === item.id
            ? { ...p, is_liked: res.is_liked, likes_count: res.likes_count }
            : p
        )
      );
    } catch (err) {
      showToast({ title: 'Error', message: err.message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-24 pb-24">
      {/* Editorial Hero */}
      <section className="border-b border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-canvas">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-16 lg:px-8 lg:py-24">
          <div className="space-y-8 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="accent">AURELLE Editorial Edit</Badge>
              <Badge variant="burgundy">AI + Real-Time Concierge</Badge>
            </div>

            <h1 className="font-display text-5xl font-medium leading-[1.03] tracking-tight text-atelier-ink dark:text-noir-ink sm:text-6xl lg:text-[4.25rem]">
              Quiet Luxury,{' '}
              <span className="italic font-normal text-atelier-burgundy dark:text-[#D99BA8]">
                Intelligently
              </span>{' '}
              Curated.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-atelier-muted dark:text-noir-muted sm:text-lg">
              AURELLE unites personalized fashion discovery, domain-grounded AI styling, capsule
              wardrobe intelligence, and live human concierge support.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link to="/discover">
                <Button variant="primary" size="lg">
                  Explore Collection
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/assistant">
                <Button variant="burgundy" size="lg">
                  <Bot className="h-4 w-4" />
                  AI Style Assistant
                </Button>
              </Link>
              <Link to="/support">
                <Button variant="outline" size="lg">
                  <Headphones className="h-4 w-4" />
                  Live Support
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-6 border-t border-atelier-border dark:border-noir-border pt-7 sm:max-w-lg">
              <div>
                <p className="font-display text-3xl font-medium text-atelier-ink dark:text-noir-ink">
                  FastAPI
                </p>
                <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-atelier-muted dark:text-noir-muted">
                  + WebSockets
                </p>
              </div>
              <div>
                <p className="font-display text-3xl font-medium text-atelier-ink dark:text-noir-ink">
                  SQLite
                </p>
                <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-atelier-muted dark:text-noir-muted">
                  Persistent Store
                </p>
              </div>
              <div>
                <p className="font-display text-3xl font-medium text-atelier-ink dark:text-noir-ink">
                  RBAC
                </p>
                <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-atelier-muted dark:text-noir-muted">
                  Admin &amp; User
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-lg border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-3 shadow-editorial">
              <div className="relative aspect-[4/4.6] overflow-hidden rounded-sm bg-atelier-surface dark:bg-noir-surface">
                <img
                  src={HERO_MEDIA.editorialRack}
                  alt="Minimalist neutral capsule wardrobe hanging on editorial rail"
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute inset-x-4 bottom-4 rounded-md border border-atelier-border/70 bg-white/95 dark:bg-noir-canvas/95 backdrop-blur-md p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-atelier-accent">
                      AURELLE Studio Edit
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-atelier-burgundy">
                      Live Catalog
                    </span>
                  </div>
                  <p className="mt-1.5 font-display text-2xl font-medium text-atelier-ink dark:text-noir-ink">
                    Designed for Timeless Versatility
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-atelier-muted dark:text-noir-muted">
                    Every piece in our live SQLite catalog powers personalized discovery, AI style
                    guidance, and real-time specialist support.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Curated Editorial Showcase */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 border-b border-atelier-border dark:border-noir-border pb-8 md:flex-row md:items-end">
          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-atelier-accent">
              Curated Lookbook
            </span>
            <h2 className="font-display text-4xl font-medium tracking-tight text-atelier-ink dark:text-noir-ink sm:text-5xl">
              Seasonless Capsule Pieces
            </h2>
            <p className="max-w-xl text-sm text-atelier-muted dark:text-noir-muted">
              Live products stored in SQLite and managed through the AURELLE Admin Panel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SHOWCASE_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                className={`rounded-md px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${
                  activeCategory === category
                    ? 'bg-atelier-ink text-white dark:bg-noir-ink dark:text-noir-canvas'
                    : 'border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card text-atelier-muted dark:text-noir-muted hover:text-atelier-ink dark:hover:text-noir-ink'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            Array.from({ length: 3 }).map((_, index) => <SkeletonCard key={index} />)
          ) : loadError ? (
            <div className="col-span-full rounded-lg border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-10 text-center">
              <p className="font-display text-2xl">Unable to reach catalog service</p>
              <p className="mt-1 text-xs text-atelier-muted">{loadError}</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => loadProducts(activeCategory)}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Connection
              </Button>
            </div>
          ) : products.length === 0 ? (
            <div className="col-span-full rounded-lg border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-10 text-center text-xs text-atelier-muted">
              No products available in this category yet.
            </div>
          ) : (
            products.map((item) => (
              <ProductCard
                key={item.id}
                item={item}
                isWishlisted={Boolean(item.is_wishlisted)}
                isLiked={Boolean(item.is_liked)}
                onToggleWishlist={handleToggleWishlist}
                onToggleLike={handleToggleLike}
                onQuickView={setSelectedItem}
              />
            ))
          )}
        </div>
      </section>

      {/* Capsule Philosophy */}
      <section className="border-y border-atelier-border dark:border-noir-border bg-atelier-surface dark:bg-noir-surface">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8 lg:py-20">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-lg border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-2.5 shadow-editorial">
              <div className="aspect-[16/11] overflow-hidden rounded-sm">
                <img
                  src={HERO_MEDIA.capsuleRack}
                  alt="Curated neutral coats and knitwear capsule wardrobe rack"
                  className="h-full w-full object-cover object-center"
                />
              </div>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-6">
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-atelier-burgundy dark:text-[#D99BA8]">
              Capsule Philosophy
            </span>
            <h2 className="font-display text-4xl font-medium leading-tight text-atelier-ink dark:text-noir-ink sm:text-5xl">
              Fewer Pieces. Exponential Outfits.
            </h2>
            <p className="text-sm leading-relaxed text-atelier-muted dark:text-noir-muted sm:text-base">
              Configure your silhouette preferences, consult AURELLE&apos;s domain-restricted AI
              Style Assistant, or connect live with our support specialists anytime.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/preferences">
                <Button variant="primary">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Set Preferences
                </Button>
              </Link>
              <Link to="/support">
                <Button variant="outline">Contact Live Support</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Four Intelligence Pillars */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-atelier-accent">
              Platform Architecture
            </span>
            <h2 className="mt-2 font-display text-4xl font-medium tracking-tight text-atelier-ink dark:text-noir-ink">
              Four Intelligence Pillars
            </h2>
          </div>
          <Link to="/about">
            <Button variant="outline" size="sm">
              System Overview
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {PLATFORM_PILLARS.map((pillar, index) => {
            const Icon = PILLAR_ICONS[index] || Compass;
            return (
              <Card key={pillar.route} hoverable className="flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-display text-2xl font-medium text-atelier-accent">
                      {pillar.number}
                    </span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface text-atelier-ink dark:text-noir-ink">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-atelier-burgundy dark:text-[#D99BA8]">
                    {pillar.badge}
                  </p>
                  <h3 className="mt-1.5 font-display text-2xl font-medium text-atelier-ink dark:text-noir-ink">
                    {pillar.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-atelier-muted dark:text-noir-muted">
                    {pillar.description}
                  </p>
                </div>

                <Link
                  to={pillar.route}
                  className="mt-7 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-ink dark:text-noir-ink hover:text-atelier-accent transition-colors"
                >
                  Open Module
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Navigation Directory */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-atelier-border dark:border-noir-border pb-6 sm:flex-row sm:items-end">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-atelier-muted dark:text-noir-muted">
              Navigation Index
            </span>
            <h2 className="mt-1 font-display text-3xl font-medium text-atelier-ink dark:text-noir-ink">
              AURELLE Platform Routes
            </h2>
          </div>
          <p className="text-xs uppercase tracking-[0.16em] text-atelier-muted dark:text-noir-muted">
            User &amp; Admin Portals
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ALL_PAGES.map((page) => (
            <Link key={page.path} to={page.path} className="group">
              <Card hoverable className="h-full p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-atelier-muted dark:text-noir-muted">
                    {page.path}
                  </span>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      page.stage === 'Active' ? 'bg-emerald-600' : 'bg-atelier-accent'
                    }`}
                  />
                </div>
                <h3 className="mt-3 font-display text-xl font-medium text-atelier-ink dark:text-noir-ink group-hover:text-atelier-burgundy transition-colors">
                  {page.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-atelier-muted dark:text-noir-muted">
                  {page.summary}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem?.title}
        subtitle={selectedItem ? `${selectedItem.brand} · ${selectedItem.category}` : ''}
        maxWidth="max-w-2xl"
        footer={
          selectedItem && (
            <>
              <Button variant="outline" onClick={() => setSelectedItem(null)}>
                Close
              </Button>
              <Button
                variant="burgundy"
                onClick={() => {
                  handleToggleWishlist(selectedItem);
                  setSelectedItem(null);
                }}
              >
                <Heart className="h-3.5 w-3.5" />
                {selectedItem.is_wishlisted ? 'Remove from Wishlist' : 'Save to Wishlist'}
              </Button>
            </>
          )
        }
      >
        {selectedItem && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="overflow-hidden rounded-md bg-atelier-surface dark:bg-noir-surface aspect-[3/4]">
              <img
                src={selectedItem.image_url || selectedItem.image}
                alt={selectedItem.title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="space-y-4">
              <Badge variant="accent">{selectedItem.tag || selectedItem.style}</Badge>
              <p className="text-2xl font-semibold text-atelier-ink dark:text-noir-ink">
                {typeof selectedItem.price === 'number'
                  ? `₹${selectedItem.price.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
                  : selectedItem.price}
              </p>
              {selectedItem.description && (
                <p className="text-xs leading-relaxed text-atelier-muted">{selectedItem.description}</p>
              )}
              <dl className="space-y-2.5 border-t border-atelier-border dark:border-noir-border pt-3 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-atelier-muted">Textile</dt>
                  <dd className="font-medium text-right">{selectedItem.fabric}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-atelier-muted">Season</dt>
                  <dd className="font-medium text-right">{selectedItem.season}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-atelier-muted">Occasion</dt>
                  <dd className="font-medium text-right">{selectedItem.occasion}</dd>
                </div>
              </dl>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
