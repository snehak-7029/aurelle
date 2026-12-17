import { Link } from 'react-router-dom';
import { AurelleLogo } from '../assets/brandMark';

export function Footer() {
  return (
    <footer className="border-t border-atelier-border dark:border-noir-border bg-atelier-surface dark:bg-noir-surface">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <Link to="/" className="inline-block">
              <AurelleLogo size="md" />
            </Link>
            <p className="text-sm leading-relaxed text-atelier-muted dark:text-noir-muted">
              Personalized Fashion Recommendation System with domain-restricted AI styling,
              Machine Learning capsule optimization, and real-time customer concierge support.
            </p>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-atelier-ink dark:text-noir-ink">
              Discovery &amp; AI
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-atelier-muted dark:text-noir-muted">
              <li>
                <Link to="/" className="hover:text-atelier-ink dark:hover:text-noir-ink transition-colors">
                  Home Editorial
                </Link>
              </li>
              <li>
                <Link to="/discover" className="hover:text-atelier-ink dark:hover:text-noir-ink transition-colors">
                  Discover Fashion
                </Link>
              </li>
              <li>
                <Link to="/assistant" className="hover:text-atelier-ink dark:hover:text-noir-ink transition-colors">
                  AI Style Assistant
                </Link>
              </li>
              <li>
                <Link to="/support" className="hover:text-atelier-ink dark:hover:text-noir-ink transition-colors">
                  Live Customer Support
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-atelier-ink dark:text-noir-ink">
              Personal Studio
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-atelier-muted dark:text-noir-muted">
              <li>
                <Link to="/dashboard" className="hover:text-atelier-ink dark:hover:text-noir-ink transition-colors">
                  User Dashboard
                </Link>
              </li>
              <li>
                <Link to="/preferences" className="hover:text-atelier-ink dark:hover:text-noir-ink transition-colors">
                  Style Preferences
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="hover:text-atelier-ink dark:hover:text-noir-ink transition-colors">
                  My Wishlist
                </Link>
              </li>
              <li>
                <Link to="/capsule" className="hover:text-atelier-ink dark:hover:text-noir-ink transition-colors">
                  Capsule Wardrobe
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-atelier-ink dark:text-noir-ink">
              Platform &amp; Access
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-atelier-muted dark:text-noir-muted">
              <li>
                <Link to="/about" className="hover:text-atelier-ink dark:hover:text-noir-ink transition-colors">
                  About AURELLE
                </Link>
              </li>
              <li>
                <Link to="/auth" className="hover:text-atelier-ink dark:hover:text-noir-ink transition-colors">
                  Member Login / Register
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="hover:text-atelier-ink dark:hover:text-noir-ink transition-colors">
                  Administrator Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-atelier-border dark:border-noir-border pt-6 text-xs text-atelier-muted dark:text-noir-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} AURELLE — AI Fashion Intelligence.</p>
          <p className="font-mono text-[11px]">FastAPI · WebSockets · SQLite · React</p>
        </div>
      </div>
    </footer>
  );
}
