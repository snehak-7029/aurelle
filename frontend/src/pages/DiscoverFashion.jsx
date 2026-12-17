import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Search, Sparkles } from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { SkeletonCard } from '../components/LoadingState';
import { Modal } from '../components/Modal';
import { ProductCard } from '../components/ProductCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  fetchAttributesApi,
  fetchProductsApi,
  fetchRecommendationsApi,
  toggleProductLikeApi,
  toggleWishlistApi,
} from '../services/api';

export default function DiscoverFashion() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [attributes, setAttributes] = useState({
    category: [],
    color: [],
    style: [],
    occasion: [],
  });
  const [filters, setFilters] = useState({
    search: '',
    category: 'All',
    color: 'All',
    style: 'All',
    occasion: 'All',
    max_price: '',
  });
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);
  const [recMode, setRecMode] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [attrRes, prodRes] = await Promise.all([
        fetchAttributesApi(),
        fetchProductsApi(filters),
      ]);
      setAttributes(attrRes);
      setProducts(prodRes.items || []);
      setRecMode(false);
    } catch (err) {
      showToast({ title: 'Catalog Error', message: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [filters, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGetRecommendations = async () => {
    setLoading(true);
    try {
      const res = await fetchRecommendationsApi({
        occasion: filters.occasion !== 'All' ? filters.occasion : '',
        max_price: filters.max_price || '',
      });
      setProducts(res.items || []);
      setRecMode(true);
      showToast({
        title: 'Curated Recommendations',
        message: `Ranked ${res.items?.length || 0} pieces based on your filters and preferences.`,
        variant: 'success',
      });
    } catch (err) {
      showToast({ title: 'Recommendation Error', message: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleWishlist = async (item) => {
    if (!isAuthenticated) {
      showToast({ title: 'Sign In Required', message: 'Sign in to save items to your wishlist.', variant: 'warning' });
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
      showToast({ title: 'Wishlist Error', message: err.message, variant: 'error' });
    }
  };

  const handleToggleLike = async (item) => {
    if (!isAuthenticated) {
      showToast({ title: 'Sign In Required', message: 'Sign in to like catalog pieces.', variant: 'warning' });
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
      showToast({ title: 'Like Error', message: err.message, variant: 'error' });
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-6 border-b border-atelier-border dark:border-noir-border pb-8 md:flex-row md:items-end">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-atelier-accent">
            Live SQLite Catalog
          </span>
          <h1 className="mt-1 font-display text-4xl font-medium text-atelier-ink dark:text-noir-ink sm:text-5xl">
            Discover Fashion
          </h1>
          <p className="mt-2 max-w-xl text-sm text-atelier-muted dark:text-noir-muted">
            Filter curated silhouettes by category, color, style, occasion, and budget, or
            generate personalized recommendations.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button variant="accent" onClick={handleGetRecommendations}>
            <Sparkles className="h-3.5 w-3.5" />
            Recommend For Me
          </Button>
          {recMode && (
            <Button variant="outline" onClick={loadData}>
              Show All Pieces
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="mt-8 grid grid-cols-1 gap-3 rounded-lg border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-3 h-4 w-4 text-atelier-muted" />
          <input
            type="text"
            placeholder="Search garment, brand, textile..."
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface py-2 pl-9 pr-3 text-xs focus:border-atelier-accent focus:outline-none"
          />
        </div>

        {[
          { key: 'category', label: 'Category', list: attributes.category },
          { key: 'color', label: 'Color', list: attributes.color },
          { key: 'style', label: 'Style', list: attributes.style },
          { key: 'occasion', label: 'Occasion', list: attributes.occasion },
        ].map((sel) => (
          <select
            key={sel.key}
            aria-label={sel.label}
            value={filters[sel.key]}
            onChange={(e) => setFilters((f) => ({ ...f, [sel.key]: e.target.value }))}
            className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs focus:border-atelier-accent focus:outline-none"
          >
            <option value="All">All {sel.label}s</option>
            {(sel.list || []).map((val) => (
              <option key={val} value={val}>
                {val}
              </option>
            ))}
          </select>
        ))}
      </div>

      {/* Product Grid */}
      <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          Array.from({ length: 6 }).map((_, idx) => <SkeletonCard key={idx} />)
        ) : products.length === 0 ? (
          <div className="col-span-full rounded-lg border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-12 text-center">
            <p className="font-display text-2xl text-atelier-ink dark:text-noir-ink">
              No matching garments found
            </p>
            <p className="mt-2 text-xs text-atelier-muted">
              Try clearing one or more filters to browse the full AURELLE catalog.
            </p>
          </div>
        ) : (
          products.map((item) => (
            <ProductCard
              key={item.id}
              item={item}
              isWishlisted={item.is_wishlisted}
              isLiked={item.is_liked}
              onToggleWishlist={handleToggleWishlist}
              onToggleLike={handleToggleLike}
              onQuickView={setSelectedItem}
            />
          ))
        )}
      </div>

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
            <div className="aspect-[3/4] overflow-hidden rounded-md bg-atelier-surface">
              <img
                src={selectedItem.image_url}
                alt={selectedItem.title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="space-y-4">
              <Badge variant="accent">{selectedItem.tag || selectedItem.style}</Badge>
              <p className="text-2xl font-semibold">
                ₹{Number(selectedItem.price).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </p>
              <p className="text-xs leading-relaxed text-atelier-muted dark:text-noir-muted">
                {selectedItem.description}
              </p>
              <dl className="space-y-2.5 border-t border-atelier-border dark:border-noir-border pt-3 text-xs">
                <div className="flex justify-between">
                  <dt className="text-atelier-muted">Color</dt>
                  <dd className="font-medium">{selectedItem.color}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-atelier-muted">Style</dt>
                  <dd className="font-medium">{selectedItem.style}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-atelier-muted">Occasion</dt>
                  <dd className="font-medium">{selectedItem.occasion}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-atelier-muted">Fabric</dt>
                  <dd className="font-medium">{selectedItem.fabric}</dd>
                </div>
              </dl>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
