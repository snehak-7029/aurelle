import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Bot, Headphones, Heart, Layers, SlidersHorizontal, Sparkles } from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { LoadingSpinner } from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import {
  fetchPreferencesApi,
  fetchSavedCapsulesApi,
  fetchUserSupportTicketsApi,
  fetchWishlistApi,
} from '../services/api';

export default function UserDashboard() {
  const { user } = useAuth();
  const [wishlistCount, setWishlistCount] = useState(0);
  const [ticketCount, setTicketCount] = useState(0);
  const [capsuleCount, setCapsuleCount] = useState(0);
  const [prefs, setPrefs] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchWishlistApi(),
      fetchUserSupportTicketsApi(),
      fetchPreferencesApi(),
      fetchSavedCapsulesApi(),
    ])
      .then(([wish, tickets, pref, caps]) => {
        setWishlistCount(wish.total || 0);
        setTicketCount((tickets.conversations || []).length);
        setPrefs(pref);
        setCapsuleCount((caps.capsules || []).length);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading personal workspace..." />;

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-atelier-border dark:border-noir-border pb-6">
        <div>
          <Badge variant="accent">Personal Studio</Badge>
          <h1 className="mt-2 font-display text-4xl font-medium text-atelier-ink dark:text-noir-ink">
            Welcome, {user?.full_name}
          </h1>
          <p className="mt-1 text-xs text-atelier-muted">{user?.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/discover">
            <Button variant="primary" size="sm">
              <Sparkles className="h-3.5 w-3.5" />
              Discover Fashion
            </Button>
          </Link>
          <Link to="/support">
            <Button variant="outline" size="sm">
              <Headphones className="h-3.5 w-3.5" />
              Customer Support
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Card hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
              Saved Wishlist
            </span>
            <Heart className="h-4 w-4 text-atelier-burgundy" />
          </div>
          <p className="mt-3 font-display text-4xl font-medium">{wishlistCount}</p>
          <Link to="/wishlist" className="mt-4 inline-block text-xs font-semibold text-atelier-accent hover:underline">
            View Wishlist →
          </Link>
        </Card>

        <Card hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
              Saved Capsules
            </span>
            <Layers className="h-4 w-4 text-atelier-accent" />
          </div>
          <p className="mt-3 font-display text-4xl font-medium">{capsuleCount}</p>
          <Link to="/capsule" className="mt-4 inline-block text-xs font-semibold text-atelier-accent hover:underline">
            Open Capsule Studio →
          </Link>
        </Card>

        <Card hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
              Support Conversations
            </span>
            <Headphones className="h-4 w-4 text-atelier-accent" />
          </div>
          <p className="mt-3 font-display text-4xl font-medium">{ticketCount}</p>
          <Link to="/support" className="mt-4 inline-block text-xs font-semibold text-atelier-accent hover:underline">
            Open Support Desk →
          </Link>
        </Card>

        <Card hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
              Target Budget
            </span>
            <SlidersHorizontal className="h-4 w-4 text-atelier-ink dark:text-noir-ink" />
          </div>
          <p className="mt-3 font-display text-3xl font-medium">
            ₹{Number(prefs?.budget_min || 1500).toLocaleString('en-IN')}–₹{Number(prefs?.budget_max || 15000).toLocaleString('en-IN')}
          </p>
          <Link to="/preferences" className="mt-4 inline-block text-xs font-semibold text-atelier-accent hover:underline">
            Calibrate Preferences →
          </Link>
        </Card>
      </div>

      <Card className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div>
          <h2 className="font-display text-2xl font-medium">Member Profile</h2>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between border-b border-atelier-border/60 pb-2">
              <dt className="text-atelier-muted">Full Name</dt>
              <dd className="font-semibold">{user?.full_name}</dd>
            </div>
            <div className="flex justify-between border-b border-atelier-border/60 pb-2">
              <dt className="text-atelier-muted">Email</dt>
              <dd className="font-semibold">{user?.email}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-atelier-muted">Preferred Styles</dt>
              <dd className="font-semibold">{prefs?.preferred_styles?.join(', ') || 'All Styles'}</dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-col justify-between gap-4 border-t border-atelier-border pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <div>
            <h2 className="font-display text-2xl font-medium">Wardrobe Analytics &amp; Stylist</h2>
            <p className="mt-1 text-xs text-atelier-muted">
              Inspect your category &amp; palette breakdown or chat with AURELLE&apos;s AI Style Assistant.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/analytics">
              <Button variant="outline" size="sm">
                <BarChart3 className="h-3.5 w-3.5" />
                View Analytics
              </Button>
            </Link>
            <Link to="/assistant">
              <Button variant="burgundy" size="sm">
                <Bot className="h-3.5 w-3.5" />
                AI Style Assistant
              </Button>
            </Link>
          </div>
        </div>
      </Card>
    </section>
  );
}
