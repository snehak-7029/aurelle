import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail, Shield, User } from 'lucide-react';
import { AurelleLogo } from '../assets/brandMark';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginRegister() {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const redirectTo = location.state?.from || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await register(fullName, email, password);

      showToast({
        title: mode === 'login' ? 'Welcome Back' : 'Account Created',
        message: `Signed in as ${user.full_name}`,
        variant: 'success',
      });
      navigate(user.role === 'admin' ? '/admin' : redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-lg px-4 py-16 sm:px-6 sm:py-24">
      <Card className="p-8 sm:p-10">
        <div className="space-y-3 text-center">
          <div className="flex justify-center">
            <AurelleLogo size="md" />
          </div>
          <Badge variant="accent">Member Access</Badge>
          <h1 className="font-display text-4xl font-medium text-atelier-ink dark:text-noir-ink">
            {mode === 'login' ? 'Sign In to AURELLE' : 'Create Your Profile'}
          </h1>
          <p className="text-xs text-atelier-muted dark:text-noir-muted">
            Save wishlists, calibrate style preferences, and access real-time concierge support.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-2 rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-sm py-2 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
              mode === 'login'
                ? 'bg-white dark:bg-noir-card text-atelier-ink dark:text-noir-ink shadow-sm'
                : 'text-atelier-muted dark:text-noir-muted'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-sm py-2 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
              mode === 'register'
                ? 'bg-white dark:bg-noir-card text-atelier-ink dark:text-noir-ink shadow-sm'
                : 'text-atelier-muted dark:text-noir-muted'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mt-5 rounded-md border border-atelier-burgundy/40 bg-atelier-burgundySoft px-4 py-3 text-xs text-atelier-burgundy">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-3 h-4 w-4 text-atelier-muted" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Elena Vance"
                  className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface py-2.5 pl-10 pr-3.5 text-sm focus:border-atelier-accent focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-atelier-muted" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface py-2.5 pl-10 pr-3.5 text-sm focus:border-atelier-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-atelier-muted" />
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface py-2.5 pl-10 pr-3.5 text-sm focus:border-atelier-accent focus:outline-none"
              />
            </div>
          </div>

          <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </Button>
        </form>

        <div className="mt-7 border-t border-atelier-border dark:border-noir-border pt-5 text-center">
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted hover:text-atelier-ink dark:text-noir-muted dark:hover:text-noir-ink transition-colors"
          >
            <Shield className="h-3.5 w-3.5 text-atelier-accent" />
            Administrator Portal Sign In
          </Link>
        </div>
      </Card>
    </section>
  );
}
