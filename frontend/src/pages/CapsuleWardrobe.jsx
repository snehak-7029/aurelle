import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, Sparkles, Trash2 } from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { LoadingSpinner } from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  deleteCapsuleApi,
  fetchAttributesApi,
  fetchSavedCapsulesApi,
  generateCapsuleApi,
} from '../services/api';

export default function CapsuleWardrobe() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [occasions, setOccasions] = useState([]);
  const [form, setForm] = useState({
    name: 'Autumn Workwear Capsule',
    occasion: 'All',
    season: 'All-Season',
    budget_max: 15000,
    capsule_size: 5,
  });
  const [activeCapsule, setActiveCapsule] = useState(null);
  const [savedCapsules, setSavedCapsules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const attrRes = await fetchAttributesApi();
      setOccasions(attrRes.occasion || []);
      if (isAuthenticated) {
        const capRes = await fetchSavedCapsulesApi();
        const list = capRes.capsules || [];
        setSavedCapsules(list);
        if (list.length > 0 && !activeCapsule) {
          setActiveCapsule(list[0]);
        }
      }
    } catch (err) {
      showToast({ title: 'Capsule Load Error', message: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [activeCapsule, isAuthenticated, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      showToast({
        title: 'Sign In Required',
        message: 'Sign in to generate and save ML Capsule Wardrobes.',
        variant: 'warning',
      });
      return;
    }
    setGenerating(true);
    try {
      const res = await generateCapsuleApi({
        ...form,
        budget_max: Number(form.budget_max),
        capsule_size: Number(form.capsule_size),
      });
      setActiveCapsule(res.capsule);
      setSavedCapsules((prev) => [res.capsule, ...prev]);
      showToast({
        title: 'Capsule Wardrobe Generated',
        message: `ML Cohesion Score: ${res.capsule.cohesion_score}%`,
        variant: 'success',
      });
    } catch (err) {
      showToast({ title: 'Generation Failed', message: err.message, variant: 'error' });
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteCapsuleApi(id);
      setSavedCapsules((prev) => prev.filter((c) => c.id !== id));
      if (activeCapsule?.id === id) setActiveCapsule(null);
      showToast({ title: 'Capsule Removed', message: 'Deleted from your studio.', variant: 'info' });
    } catch (err) {
      showToast({ title: 'Delete Error', message: err.message, variant: 'error' });
    }
  };

  if (loading) return <LoadingSpinner label="Loading ML Capsule Studio..." />;

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-atelier-border dark:border-noir-border pb-6">
        <div>
          <Badge variant="accent">Scikit-learn TF-IDF + Cosine Similarity</Badge>
          <h1 className="mt-2 font-display text-4xl font-medium text-atelier-ink dark:text-noir-ink sm:text-5xl">
            ML Capsule Wardrobe
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-atelier-muted dark:text-noir-muted">
            Generate cohesive multi-outfit wardrobes from AURELLE&apos;s live SQLite catalog with
            machine-scored outfit combinations.
          </p>
        </div>
        {!isAuthenticated && (
          <Link to="/auth">
            <Button variant="primary">Sign In to Generate</Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Builder Form + Saved List */}
        <div className="space-y-6 lg:col-span-4">
          <Card>
            <h2 className="font-display text-2xl font-medium">Configure Capsule</h2>
            <form onSubmit={handleGenerate} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.15em] text-atelier-muted">
                  Capsule Name
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.15em] text-atelier-muted">
                    Occasion
                  </label>
                  <select
                    value={form.occasion}
                    onChange={(e) => setForm((f) => ({ ...f, occasion: e.target.value }))}
                    className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
                  >
                    <option value="All">All Occasions</option>
                    {occasions.map((occ) => (
                      <option key={occ} value={occ}>
                        {occ}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.15em] text-atelier-muted">
                    Season
                  </label>
                  <select
                    value={form.season}
                    onChange={(e) => setForm((f) => ({ ...f, season: e.target.value }))}
                    className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
                  >
                    <option value="All-Season">All-Season</option>
                    <option value="Autumn / Winter">Autumn / Winter</option>
                    <option value="Spring / Summer">Spring / Summer</option>
                    <option value="Transitional">Transitional</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.15em] text-atelier-muted">
                    Max Item Price (₹)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    value={form.budget_max}
                    onChange={(e) => setForm((f) => ({ ...f, budget_max: e.target.value }))}
                    className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.15em] text-atelier-muted">
                    Pieces (3–8)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={8}
                    value={form.capsule_size}
                    onChange={(e) => setForm((f) => ({ ...f, capsule_size: e.target.value }))}
                    className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <Button type="submit" variant="primary" className="w-full" loading={generating}>
                <Sparkles className="h-4 w-4" />
                Generate ML Capsule
              </Button>
            </form>
          </Card>

          {savedCapsules.length > 0 && (
            <Card className="p-5">
              <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-atelier-muted">
                Saved Capsules ({savedCapsules.length})
              </h3>
              <div className="space-y-2">
                {savedCapsules.map((cap) => (
                  <div
                    key={cap.id}
                    className={`flex items-center justify-between rounded-md border px-3.5 py-2.5 text-xs ${
                      activeCapsule?.id === cap.id
                        ? 'border-atelier-ink bg-atelier-ink text-white dark:bg-noir-ink dark:text-noir-canvas'
                        : 'border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveCapsule(cap)}
                      className="flex-1 text-left"
                    >
                      <p className="font-semibold truncate">{cap.name}</p>
                      <p className="text-[10px] opacity-80">
                        Cohesion {cap.cohesion_score}% · {cap.items?.length || 0} pieces
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cap.id)}
                      aria-label={`Delete ${cap.name}`}
                      className="ml-2 p-1 opacity-75 hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Active Capsule + Outfit Combinations */}
        <div className="space-y-8 lg:col-span-8">
          {activeCapsule ? (
            <>
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-atelier-border dark:border-noir-border pb-4">
                  <div>
                    <h2 className="font-display text-3xl font-medium">{activeCapsule.name}</h2>
                    <p className="mt-1 text-xs text-atelier-muted">
                      {activeCapsule.occasion} · {activeCapsule.season} · Total Value ₹
                      {Number(activeCapsule.total_price || 0).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <Badge variant="burgundy">
                    ML Cohesion: {activeCapsule.cohesion_score}%
                  </Badge>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                  {(activeCapsule.items || []).map((item) => (
                    <div
                      key={item.id}
                      className="overflow-hidden rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface"
                    >
                      <div className="aspect-[3/4] overflow-hidden">
                        <img
                          src={item.image_url}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-3.5 text-xs">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-atelier-muted">
                          {item.category} · {item.color}
                        </p>
                        <p className="mt-1 font-display text-lg font-medium leading-snug">
                          {item.title}
                        </p>
                        <p className="mt-1 font-semibold">
                          ₹{Number(item.price).toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card>
                <h3 className="font-display text-2xl font-medium">
                  Recommended Outfit Combinations
                </h3>
                <p className="mt-1 text-xs text-atelier-muted">
                  Pairings ranked by Scikit-learn cosine similarity across complementary categories.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {(activeCapsule.outfits || []).map((outfit, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">
                          Look 0{idx + 1} · {outfit.name}
                        </span>
                        <Badge variant="accent">{outfit.compatibility_score}% Match</Badge>
                      </div>
                      <div className="mt-3 flex gap-2">
                        {outfit.items.map((piece) => (
                          <div key={piece.id} className="w-1/3">
                            <img
                              src={piece.image_url}
                              alt={piece.title}
                              className="aspect-[3/4] w-full rounded-sm object-cover"
                            />
                            <p className="mt-1 truncate text-[10px] font-medium">{piece.title}</p>
                          </div>
                        ))}
                      </div>
                      <p className="mt-3 text-right text-xs font-semibold text-atelier-ink dark:text-noir-ink">
                        Complete Look: ₹{Number(outfit.total_price).toLocaleString('en-IN')}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          ) : (
            <Card className="flex flex-col items-center justify-center py-20 text-center">
              <Layers className="h-10 w-10 text-atelier-accent" />
              <h2 className="mt-4 font-display text-2xl font-medium">
                Ready to Assemble Your Capsule
              </h2>
              <p className="mt-2 max-w-md text-xs text-atelier-muted">
                Choose your occasion, season, and budget on the left to generate a Scikit-learn
                optimized capsule wardrobe with scored outfit combinations.
              </p>
            </Card>
          )}
        </div>
      </div>
    </section>
  );
}
