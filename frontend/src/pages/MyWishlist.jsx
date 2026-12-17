import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { Button } from '../components/Button';
import { LoadingSpinner } from '../components/LoadingState';
import { ProductCard } from '../components/ProductCard';
import { useToast } from '../context/ToastContext';
import { fetchWishlistApi, toggleWishlistApi } from '../services/api';

export default function MyWishlist() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadWishlist = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchWishlistApi();
      setItems(res.items || []);
    } catch (err) {
      showToast({ title: 'Wishlist Error', message: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const handleRemove = async (item) => {
    try {
      await toggleWishlistApi(item.id);
      setItems((prev) => prev.filter((p) => p.id !== item.id));
      showToast({ title: 'Removed from Wishlist', message: item.title, variant: 'info' });
    } catch (err) {
      showToast({ title: 'Error', message: err.message, variant: 'error' });
    }
  };

  if (loading) return <LoadingSpinner label="Loading your saved wishlist..." />;

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-atelier-border dark:border-noir-border pb-6">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-atelier-burgundy">
            Saved Wardrobe Candidates
          </span>
          <h1 className="mt-1 font-display text-4xl font-medium text-atelier-ink dark:text-noir-ink">
            My Wishlist ({items.length})
          </h1>
        </div>
        <Link to="/discover">
          <Button variant="outline" size="sm">
            Discover More Pieces
          </Button>
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-12 text-center">
          <Heart className="mx-auto h-8 w-8 text-atelier-muted" />
          <p className="mt-3 font-display text-2xl text-atelier-ink dark:text-noir-ink">
            Your wishlist is currently empty
          </p>
          <p className="mt-1 text-xs text-atelier-muted">
            Save garments from Discover Fashion to curate your shortlist.
          </p>
          <Link to="/discover" className="mt-5 inline-block">
            <Button variant="primary">Browse Catalog</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ProductCard
              key={item.id}
              item={item}
              isWishlisted
              onToggleWishlist={handleRemove}
            />
          ))}
        </div>
      )}
    </section>
  );
}
