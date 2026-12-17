import { useEffect, useState } from 'react';
import { Save, SlidersHorizontal } from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { LoadingSpinner } from '../components/LoadingState';
import { useToast } from '../context/ToastContext';
import {
  fetchAttributesApi,
  fetchPreferencesApi,
  updatePreferencesApi,
} from '../services/api';

export default function Preferences() {
  const { showToast } = useToast();
  const [attributes, setAttributes] = useState({ style: [], color: [], occasion: [] });
  const [prefs, setPrefs] = useState({
    preferred_styles: [],
    preferred_colors: [],
    preferred_occasions: [],
    budget_min: 1500,
    budget_max: 15000,
    climate: 'All-Season',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([fetchAttributesApi(), fetchPreferencesApi()])
      .then(([attrs, saved]) => {
        setAttributes(attrs);
        setPrefs((prev) => ({ ...prev, ...saved }));
      })
      .catch((err) => {
        showToast({ title: 'Load Error', message: err.message, variant: 'error' });
      })
      .finally(() => setLoading(false));
  }, [showToast]);

  const toggleMulti = (field, value) => {
    setPrefs((prev) => {
      const list = prev[field] || [];
      const exists = list.includes(value);
      return {
        ...prev,
        [field]: exists ? list.filter((x) => x !== value) : [...list, value],
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePreferencesApi({
        ...prefs,
        budget_min: Number(prefs.budget_min),
        budget_max: Number(prefs.budget_max),
      });
      showToast({
        title: 'Preferences Saved',
        message: 'Your style profile is persisted in SQLite and synced with recommendations.',
        variant: 'success',
      });
    } catch (err) {
      showToast({ title: 'Save Failed', message: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading style preferences..." />;

  return (
    <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <Badge variant="accent">Personal Calibration</Badge>
          <h1 className="mt-2 font-display text-4xl font-medium text-atelier-ink dark:text-noir-ink">
            Style Preferences
          </h1>
        </div>
        <SlidersHorizontal className="h-6 w-6 text-atelier-accent" />
      </div>

      <form onSubmit={handleSave}>
        <Card className="space-y-8 p-8">
          {[
            { key: 'preferred_styles', label: 'Preferred Aesthetics & Styles', list: attributes.style },
            { key: 'preferred_colors', label: 'Preferred Color Palette', list: attributes.color },
            { key: 'preferred_occasions', label: 'Primary Occasions', list: attributes.occasion },
          ].map((section) => (
            <div key={section.key}>
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-atelier-ink dark:text-noir-ink">
                {section.label}
              </h2>
              <div className="flex flex-wrap gap-2">
                {(section.list || []).map((val) => {
                  const active = (prefs[section.key] || []).includes(val);
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => toggleMulti(section.key, val)}
                      className={`rounded-md border px-3.5 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'border-atelier-ink bg-atelier-ink text-white dark:border-noir-ink dark:bg-noir-ink dark:text-noir-canvas'
                          : 'border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface text-atelier-muted dark:text-noir-muted hover:text-atelier-ink'
                      }`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="grid grid-cols-1 gap-4 border-t border-atelier-border dark:border-noir-border pt-6 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
                Min Budget (₹)
              </label>
              <input
                type="number"
                min={0}
                value={prefs.budget_min}
                onChange={(e) => setPrefs((p) => ({ ...p, budget_min: e.target.value }))}
                className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
                Max Budget (₹)
              </label>
              <input
                type="number"
                min={10}
                value={prefs.budget_max}
                onChange={(e) => setPrefs((p) => ({ ...p, budget_max: e.target.value }))}
                className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
                Climate Focus
              </label>
              <select
                value={prefs.climate}
                onChange={(e) => setPrefs((p) => ({ ...p, climate: e.target.value }))}
                className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-sm"
              >
                <option value="All-Season">All-Season</option>
                <option value="Temperate / Cool">Temperate / Cool</option>
                <option value="Warm / Resort">Warm / Resort</option>
                <option value="Winter Layering">Winter Layering</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="lg" loading={saving}>
              <Save className="h-4 w-4" />
              Save Preferences
            </Button>
          </div>
        </Card>
      </form>
    </section>
  );
}
