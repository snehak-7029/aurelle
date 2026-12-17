import { Link } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';

export function PageScaffold({
  title,
  eyebrow = 'Stage 1 · Route Foundation',
  description,
  icon: Icon = Layers,
  plannedFeatures = [],
  backendEndpoint = '/api/health',
}) {
  return (
    <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-atelier-muted hover:text-atelier-ink dark:text-noir-muted dark:hover:text-noir-ink transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Editorial Home
        </Link>
        <Badge variant="accent">{eyebrow}</Badge>
      </div>

      <Card className="p-8 sm:p-12">
        <div className="space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-md border border-atelier-border bg-atelier-surface text-atelier-burgundy dark:border-noir-border dark:bg-noir-surface dark:text-[#D4BC96]">
            <Icon className="h-5 w-5" />
          </div>
          <h1 className="font-display text-4xl font-medium tracking-tight text-atelier-ink dark:text-noir-ink sm:text-5xl">
            {title}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-atelier-muted dark:text-noir-muted sm:text-base">
            {description}
          </p>
        </div>

        <div className="mt-10 grid gap-8 border-t border-atelier-border dark:border-noir-border pt-8 md:grid-cols-2">
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-atelier-ink dark:text-noir-ink">
              Planned Module Scope
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-atelier-muted dark:text-noir-muted">
              {plannedFeatures.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-atelier-burgundy" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface p-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-atelier-ink dark:text-noir-ink">
              Architecture Readiness
            </h2>
            <p className="mt-2.5 text-xs leading-relaxed text-atelier-muted dark:text-noir-muted">
              This route is connected to the shared luxury design system, theme switcher, and
              navigation shell. Live ML and API integrations will attach in Stage 2+.
            </p>
            <div className="mt-4 rounded-sm border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card px-3.5 py-2.5 font-mono text-xs text-atelier-ink dark:text-noir-ink">
              Target Endpoint: {backendEndpoint}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/">
            <Button variant="primary">Explore Homepage</Button>
          </Link>
          <Link to="/discover">
            <Button variant="outline">View Catalog Route</Button>
          </Link>
        </div>
      </Card>
    </section>
  );
}
