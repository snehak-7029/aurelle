import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  Moon,
  Shield,
  Sun,
  User,
  X,
} from 'lucide-react';
import { AurelleLogo } from '../assets/brandMark';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { NAV_LINKS } from '../data/navigation';

const PRIMARY_LINKS = NAV_LINKS.filter((item) => item.group === 'primary');
const WORKSPACE_LINKS = NAV_LINKS.filter((item) => item.group === 'workspace');

export function Navbar({ backendStatus, onOpenStatusModal }) {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);

  const navLinkClass = ({ isActive }) =>
    `px-3 py-2 text-xs font-semibold uppercase tracking-[0.16em] transition-colors border-b-2 ${
      isActive
        ? 'border-atelier-ink text-atelier-ink dark:border-noir-ink dark:text-noir-ink'
        : 'border-transparent text-atelier-muted hover:text-atelier-ink dark:text-noir-muted dark:hover:text-noir-ink'
    }`;

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-atelier-border dark:border-noir-border bg-atelier-canvas/90 dark:bg-noir-canvas/90 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          to="/"
          className="focus:outline-none"
          onClick={() => setMobileOpen(false)}
        >
          <AurelleLogo size="md" />
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1.5">
          {PRIMARY_LINKS.map((item) => (
            <NavLink key={item.path} to={item.path} className={navLinkClass}>
              {item.label}
            </NavLink>
          ))}

          {/* Studio Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setWorkspaceOpen(true)}
            onMouseLeave={() => setWorkspaceOpen(false)}
          >
            <button
              type="button"
              onClick={() => setWorkspaceOpen((prev) => !prev)}
              aria-expanded={workspaceOpen}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-atelier-muted hover:text-atelier-ink dark:text-noir-muted dark:hover:text-noir-ink transition-colors"
            >
              Studio
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  workspaceOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {workspaceOpen && (
              <div className="absolute right-0 top-full pt-2 w-56">
                <div className="rounded-lg border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-2 shadow-editorial-hover">
                  {WORKSPACE_LINKS.map((item) => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={() => setWorkspaceOpen(false)}
                      className={({ isActive }) =>
                        `block rounded-md px-3.5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                          isActive
                            ? 'bg-atelier-accentSoft text-atelier-ink dark:bg-atelier-accent/20 dark:text-noir-ink'
                            : 'text-atelier-ink/85 hover:bg-atelier-surface/70 dark:text-noir-ink/85 dark:hover:bg-noir-surface'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                  <div className="my-1.5 border-t border-atelier-border dark:border-noir-border" />
                  <NavLink
                    to="/about"
                    onClick={() => setWorkspaceOpen(false)}
                    className={({ isActive }) =>
                      `block rounded-md px-3.5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                        isActive
                          ? 'bg-atelier-accentSoft text-atelier-ink dark:bg-atelier-accent/20 dark:text-noir-ink'
                          : 'text-atelier-muted hover:bg-atelier-surface/70 hover:text-atelier-ink dark:text-noir-muted dark:hover:bg-noir-surface dark:hover:text-noir-ink'
                      }`
                    }
                  >
                    About &amp; Architecture
                  </NavLink>
                </div>
              </div>
            )}
          </div>

          {isAdmin && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin
            </NavLink>
          )}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenStatusModal}
            title="Inspect live FastAPI & SQLite status"
            className="hidden xl:inline-flex items-center gap-2 rounded-full border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card px-3 py-1.5 text-[11px] font-medium tracking-wide text-atelier-ink dark:text-noir-ink hover:border-atelier-accent transition-colors"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                backendStatus === 'online'
                  ? 'bg-emerald-600'
                  : backendStatus === 'checking'
                    ? 'bg-atelier-accent animate-pulse'
                    : 'bg-atelier-burgundy'
              }`}
            />
            <Activity className="h-3.5 w-3.5 text-atelier-muted dark:text-noir-muted" />
            <span>{backendStatus === 'online' ? 'API Ready' : 'Offline'}</span>
          </button>

          <Link
            to="/wishlist"
            aria-label="My Wishlist"
            className="hidden sm:flex h-10 w-10 items-center justify-center rounded-md border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card text-atelier-ink dark:text-noir-ink hover:border-atelier-burgundy hover:text-atelier-burgundy transition-colors"
          >
            <Heart className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="flex h-10 w-10 items-center justify-center rounded-md border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card text-atelier-ink dark:text-noir-ink hover:bg-atelier-surface dark:hover:bg-noir-surface transition-colors"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-atelier-accent" /> : <Moon className="h-4 w-4" />}
          </button>

          {isAuthenticated ? (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to={isAdmin ? '/admin' : '/dashboard'}
                className="inline-flex items-center gap-2 rounded-md border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-atelier-ink dark:text-noir-ink hover:border-atelier-accent transition-colors"
              >
                {isAdmin ? <Shield className="h-3.5 w-3.5 text-atelier-burgundy" /> : <User className="h-3.5 w-3.5 text-atelier-accent" />}
                <span className="max-w-[100px] truncate">{user?.full_name?.split(' ')[0]}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign Out"
                aria-label="Sign Out"
                className="flex h-10 w-10 items-center justify-center rounded-md border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card text-atelier-muted hover:text-atelier-burgundy transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="hidden sm:inline-flex items-center gap-2 rounded-md bg-atelier-ink dark:bg-noir-ink px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white dark:text-noir-canvas hover:opacity-90 transition-opacity"
            >
              <User className="h-3.5 w-3.5" />
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 items-center justify-center rounded-md border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card text-atelier-ink dark:text-noir-ink lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-canvas px-4 py-5 lg:hidden">
          <div className="mx-auto max-w-7xl space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `rounded-md px-3.5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                      isActive
                        ? 'bg-atelier-ink text-white dark:bg-noir-ink dark:text-noir-canvas'
                        : 'bg-white dark:bg-noir-card border border-atelier-border dark:border-noir-border text-atelier-ink dark:text-noir-ink'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <NavLink
                to={isAdmin ? '/admin' : '/admin/login'}
                onClick={() => setMobileOpen(false)}
                className="rounded-md border border-atelier-accent/40 bg-atelier-accentSoft px-3.5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-atelier-ink"
              >
                Admin Portal
              </NavLink>
            </div>

            {isAuthenticated && (
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-atelier-burgundy/30 bg-atelier-burgundySoft px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-atelier-burgundy"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out ({user?.email})
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
