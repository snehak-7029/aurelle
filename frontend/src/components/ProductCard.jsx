import { useState } from 'react';
import { Eye, Heart, ThumbsUp } from 'lucide-react';

export function ProductCard({
  item,
  isWishlisted = false,
  isLiked = false,
  onToggleWishlist,
  onToggleLike,
  onQuickView,
}) {
  const [loaded, setLoaded] = useState(false);

  const imageSrc = item.image_url || item.image;
  const displayPrice =
    typeof item.price === 'number'
      ? `₹${item.price.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
      : item.price;
  const likesCount = item.likes_count ?? 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-atelier-border/80 dark:border-noir-border bg-white dark:bg-noir-card transition-all duration-300 hover:shadow-editorial-hover">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-atelier-surface dark:bg-noir-surface">
        <img
          src={imageSrc}
          alt={`${item.title} — ${item.category}`}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          className={`h-full w-full object-cover object-center transition-all duration-700 ease-out group-hover:scale-[1.04] ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <span className="absolute left-3.5 top-3.5 rounded-sm bg-white/95 dark:bg-noir-canvas/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-atelier-ink dark:text-noir-ink backdrop-blur-sm">
          {item.tag || item.style}
        </span>

        <div className="absolute right-3.5 top-3.5 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onToggleWishlist?.(item)}
            aria-label={isWishlisted ? `Remove ${item.title} from wishlist` : `Save ${item.title} to wishlist`}
            className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-200 ${
              isWishlisted
                ? 'border-atelier-burgundy bg-atelier-burgundy text-white'
                : 'border-atelier-border/70 bg-white/90 text-atelier-ink hover:border-atelier-burgundy hover:text-atelier-burgundy dark:border-noir-border dark:bg-noir-canvas/85 dark:text-noir-ink'
            }`}
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>

          {onToggleLike && (
            <button
              type="button"
              onClick={() => onToggleLike(item)}
              aria-label={`Like ${item.title}`}
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-200 ${
                isLiked
                  ? 'border-atelier-accent bg-atelier-accent text-white'
                  : 'border-atelier-border/70 bg-white/90 text-atelier-ink hover:border-atelier-accent hover:text-atelier-accent dark:border-noir-border dark:bg-noir-canvas/85 dark:text-noir-ink'
              }`}
            >
              <ThumbsUp className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        {onQuickView && (
          <div className="pointer-events-none absolute inset-x-3.5 bottom-3.5 translate-y-2 opacity-0 transition-all duration-300 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100">
            <button
              type="button"
              onClick={() => onQuickView(item)}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-atelier-ink/95 dark:bg-noir-ink/95 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white dark:text-noir-canvas backdrop-blur-sm transition-colors hover:bg-atelier-ink dark:hover:bg-white"
            >
              <Eye className="h-3.5 w-3.5" />
              Quick View
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-atelier-muted dark:text-noir-muted">
            <span>{item.brand}</span>
            <span>{item.category}</span>
          </div>
          <h3 className="mt-2 font-display text-xl font-medium leading-snug text-atelier-ink dark:text-noir-ink">
            {item.title}
          </h3>
          <p className="mt-1 text-xs text-atelier-muted dark:text-noir-muted">
            {item.fabric || item.style}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-atelier-border/70 dark:border-noir-border pt-3.5">
          <span className="text-sm font-semibold tracking-wide text-atelier-ink dark:text-noir-ink">
            {displayPrice}
          </span>
          <div className="flex items-center gap-2 text-[11px] text-atelier-muted dark:text-noir-muted">
            {item.color && <span>{item.color}</span>}
            {likesCount > 0 && (
              <span className="inline-flex items-center gap-1">
                · <ThumbsUp className="h-3 w-3" /> {likesCount}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
