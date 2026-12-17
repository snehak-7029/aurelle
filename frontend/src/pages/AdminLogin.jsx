import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, Mail, ShieldCheck } from 'lucide-react';
import { AurelleLogo } from '../assets/brandMark';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AdminLogin() {
  const { loginAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const admin = await loginAdmin(email, password);
      showToast({
        title: 'Administrator Authenticated',
        message: `Welcome, ${admin.full_name}`,
        variant: 'success',
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Administrator authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-md px-4 py-16 sm:px-6 sm:py-24">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-atelier-muted hover:text-atelier-ink dark:text-noir-muted dark:hover:text-noir-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Return to AURELLE
      </Link>

      <Card className="p-8 sm:p-10">
        <div className="space-y-3 text-center">
          <div className="flex justify-center">
            <AurelleLogo size="md" />
          </div>
          <Badge variant="burgundy">Restricted Access</Badge>
          <h1 className="font-display text-3xl font-medium text-atelier-ink dark:text-noir-ink">
            Administrator Sign In
          </h1>
          <p className="text-xs leading-relaxed text-atelier-muted dark:text-noir-muted">
            Dedicated role-verified portal for AURELLE catalog management, analytics, and live
            customer support operations.
          </p>
        </div>

        {error && (
          <div className="mt-5 rounded-md border border-atelier-burgundy/40 bg-atelier-burgundySoft px-4 py-3 text-xs text-atelier-burgundy">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
              Admin Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-atelier-muted" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@aurelle.com"
                autoComplete="username"
                className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface py-2.5 pl-10 pr-3.5 text-sm focus:border-atelier-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
              Admin Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-atelier-muted" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                autoComplete="current-password"
                className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface py-2.5 pl-10 pr-3.5 text-sm focus:border-atelier-accent focus:outline-none"
              />
            </div>
          </div>

          <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
            Access Admin Dashboard
          </Button>
        </form>
      </Card>
    </section>
  );
}
