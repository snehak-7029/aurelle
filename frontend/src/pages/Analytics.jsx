import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Bot, Heart, Layers, Sparkles } from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { LoadingSpinner } from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fetchUserAnalyticsApi } from '../services/api';

const CHART_COLORS = ['#171717', '#B99A67', '#713D48', '#77716B', '#A58A62', '#4A4642'];

export default function Analytics() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    fetchUserAnalyticsApi()
      .then(setData)
      .catch((err) => showToast({ title: 'Analytics Error', message: err.message, variant: 'error' }))
      .finally(() => setLoading(false));
  }, [isAuthenticated, showToast]);

  if (loading) return <LoadingSpinner label="Computing wardrobe analytics..." />;

  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 text-center">
        <Card className="p-10">
          <BarChart3 className="mx-auto h-10 w-10 text-atelier-accent" />
          <h1 className="mt-4 font-display text-4xl font-medium">Personal Wardrobe Analytics</h1>
          <p className="mt-2 text-sm text-atelier-muted">
            Sign in to view real-time SQLite charts for your wishlist, liked silhouettes, capsule
            wardrobes, and recommendation activity.
          </p>
          <Link to="/auth" className="mt-6 inline-block">
            <Button variant="primary">Sign In to View Analytics</Button>
          </Link>
        </Card>
      </section>
    );
  }

  const s = data?.summary || {};
  const catData = data?.category_breakdown || [];
  const colorData = data?.color_breakdown || [];

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-atelier-border dark:border-noir-border pb-6">
        <Badge variant="accent">Live SQLite Insights</Badge>
        <h1 className="mt-2 font-display text-4xl font-medium text-atelier-ink dark:text-noir-ink sm:text-5xl">
          Wardrobe Analytics
        </h1>
        <p className="mt-1 text-sm text-atelier-muted">
          Real-time breakdown of your saved garments, liked pieces, capsules, and AI activity.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Wishlist Value', val: `₹${Number(s.wishlist_total_value || 0).toLocaleString('en-IN')}`, icon: Heart },
          { label: 'Saved & Liked Items', val: `${s.wishlist_count || 0} Wish · ${s.likes_count || 0} Likes`, icon: Sparkles },
          { label: 'Saved ML Capsules', val: s.capsules_count || 0, icon: Layers },
          { label: 'AI & Rec Sessions', val: `${s.chat_sessions_count || 0} Chats · ${s.recommendations_count || 0} Recs`, icon: Bot },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
                  {kpi.label}
                </span>
                <Icon className="h-4 w-4 text-atelier-accent" />
              </div>
              <p className="mt-3 font-display text-3xl font-medium">{kpi.val}</p>
            </Card>
          );
        })}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-display text-2xl font-medium">Category Distribution</h2>
          <p className="mt-1 text-xs text-atelier-muted">
            Categories across your liked and wishlisted garments.
          </p>
          <div className="mt-6 h-72">
            {catData.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs text-atelier-muted">
                <p>No liked or wishlisted items yet.</p>
                <Link to="/discover" className="mt-3">
                  <Button variant="outline" size="sm">Explore Catalog</Button>
                </Link>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={catData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3DDD4" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#171717" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-2xl font-medium">Color Palette Balance</h2>
          <p className="mt-1 text-xs text-atelier-muted">
            Tonal distribution across your curated pieces.
          </p>
          <div className="mt-6 h-72">
            {colorData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-atelier-muted">
                Like or save pieces in Discover Fashion to populate your palette chart.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={colorData}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    label={({ name, count }) => `${name} (${count})`}
                  >
                    {colorData.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>
    </section>
  );
}
