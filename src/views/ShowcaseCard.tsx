import { Link } from 'react-router-dom';
import type { CardStyleId } from '../lib/cardLayouts';

export type ShowcaseStat = {
  label: string;
  value: string;
};

export type ShowcaseCardProps = {
  slug: string;
  styleVariant: CardStyleId;
  featured?: boolean;
  href: string;
  externalHref?: string;
  externalLabel?: string;
  kicker?: string;
  pill?: string;
  title: string;
  subtitle?: string;
  description?: string;
  coverUrl?: string;
  coverAlt?: string;
  index: number;
  status?: string;
  statusKey?: string;
  tags?: string[];
  stats?: ShowcaseStat[];
  ctaLabel: string;
};

function hashSlug(slug: string): number {
  let hash = 2166136261;
  for (let i = 0; i < slug.length; i += 1) {
    hash ^= slug.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function SlugCoverArt({
  slug,
  kicker,
  title,
}: {
  slug: string;
  kicker?: string;
  title: string;
}) {
  const seed = hashSlug(slug || title);
  const cx1 = 22 + (seed % 56);
  const cy1 = 24 + ((seed >> 6) % 52);
  const cx2 = 18 + ((seed >> 12) % 64);
  const cy2 = 20 + ((seed >> 18) % 60);
  const angle = (seed >> 24) % 180;
  const variant = seed % 3;

  return (
    <div className={`sc-slug-art is-pattern-${variant}`} aria-hidden="true">
      <svg className="sc-slug-svg" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={`sc-g-${seed}`} x1="0%" y1="0%" x2="100%" y2="100%" gradientTransform={`rotate(${angle} .5 .5)`}>
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--accent-2)" stopOpacity="0.22" />
          </linearGradient>
        </defs>
        <rect width="320" height="200" fill={`url(#sc-g-${seed})`} />
        <circle cx={cx1 * 3.2} cy={cy1 * 2} r={54 + (seed % 32)} fill="none" stroke="var(--accent)" strokeOpacity="0.32" strokeWidth="1.2" />
        <circle cx={cx2 * 3.2} cy={cy2 * 2} r={28 + ((seed >> 4) % 24)} fill="var(--accent-2)" fillOpacity="0.16" />
        <path
          d={`M 0 ${110 + (seed % 40)} Q 160 ${40 + ((seed >> 8) % 70)} 320 ${95 + ((seed >> 5) % 50)}`}
          fill="none"
          stroke="var(--ink)"
          strokeOpacity="0.14"
          strokeWidth="1.2"
        />
      </svg>
      <div className="sc-slug-caption">
        {kicker && <span className="sc-slug-kicker">{kicker}</span>}
        <strong className="sc-slug-title">{title}</strong>
      </div>
    </div>
  );
}

function GlobeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

/** Shared card component for projects and blog posts with 16/10 media, slug artwork fallback, and pinned footer. */
export function ShowcaseCard({
  slug,
  styleVariant,
  featured = false,
  href,
  externalHref,
  externalLabel = 'Live preview',
  kicker,
  pill,
  title,
  subtitle,
  description,
  coverUrl,
  coverAlt = '',
  index,
  status,
  statusKey,
  tags = [],
  stats = [],
  ctaLabel,
}: ShowcaseCardProps) {
  const cleanTags = tags.map((item) => item.trim()).filter(Boolean);
  const visibleTags = cleanTags.slice(0, 3);
  const extraTagCount = Math.max(0, cleanTags.length - visibleTags.length);
  const cleanStats = stats.filter((item) => item.label.trim() && item.value.trim());
  const numLabel = String(index + 1).padStart(2, '0');
  const monogram = title.trim().slice(0, 2).toUpperCase() || numLabel;

  if (styleVariant === 'overlay' && !featured) {
    return (
      <article className={`sc-card sc-card-overlay${coverUrl ? ' has-cover' : ''}`} data-card-style="overlay">
        <div className="sc-overlay-media">
          {coverUrl ? (
            <img className="sc-overlay-img" src={coverUrl} alt={coverAlt} loading="lazy" />
          ) : (
            <SlugCoverArt slug={slug} kicker={kicker} title={title} />
          )}
          <div className="sc-overlay-scrim" aria-hidden="true" />
        </div>

        <header className="sc-overlay-top">
          <div className="sc-overlay-heading">
            {(kicker || pill) && (
              <div className="sc-overlay-kicker-row">
                {kicker && <span className="sc-overlay-kicker">{kicker}</span>}
                {pill && <span className="sc-glass-pill">{pill}</span>}
              </div>
            )}
            <h3>
              <Link className="sc-primary-link" to={href}>{title}</Link>
            </h3>
            {subtitle && <p className="sc-overlay-sub">{subtitle}</p>}
          </div>
          <div className="sc-overlay-actions">
            {externalHref && (
              <a className="sc-glass-pill" href={externalHref} target="_blank" rel="noreferrer" aria-label={`${externalLabel} for ${title}`}>
                Live ↗
              </a>
            )}
            <span className="sc-glass-pill is-cta" aria-hidden="true">{ctaLabel} ↗</span>
          </div>
        </header>

        {description && <p className="sc-overlay-desc">{description}</p>}

        <footer className="sc-overlay-stats">
          {cleanStats.length > 0 ? (
            cleanStats.slice(0, 3).map((stat) => (
              <div className="sc-stat-cell" key={stat.label}>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </div>
            ))
          ) : (
            <div className="sc-stat-cell">
              <strong>{status || numLabel}</strong>
              <span>{kicker || 'Entry'}</span>
            </div>
          )}
        </footer>
      </article>
    );
  }

  if (styleVariant === 'bento-pill' && !featured) {
    const summaryText = description || subtitle || kicker || title;
    return (
      <article className={`sc-card sc-card-bento${coverUrl ? ' has-cover' : ''}`} data-card-style="bento-pill">
        <div className="sc-bento-top">
          <span className="sc-bento-pill-label">{kicker || subtitle || pill || `Item ${numLabel}`}</span>
          {externalHref ? (
            <a
              className="sc-bento-pill-action"
              href={externalHref}
              target="_blank"
              rel="noreferrer"
              aria-label={`${externalLabel} for ${title}`}
            >
              ↗
            </a>
          ) : (
            <span className="sc-bento-pill-action" aria-hidden="true">↗</span>
          )}
        </div>

        <div className="sc-bento-media">
          {coverUrl ? (
            <img src={coverUrl} alt={coverAlt} loading="lazy" />
          ) : (
            <SlugCoverArt slug={slug} title={title} />
          )}
          <div className="sc-bento-media-scrim" aria-hidden="true" />
          <h3>
            <Link className="sc-primary-link" to={href}>{title}</Link>
          </h3>
          <span className="sc-circle-inspect" aria-hidden="true">
            <SearchIcon />
          </span>
        </div>

        <footer className="sc-bento-bar">
          <span className="sc-bento-badge" aria-hidden="true">
            {statusKey && <i data-status={statusKey} />}
            <span>{monogram}</span>
          </span>
          <div className="sc-bento-caption">
            <span className="sc-plus-dot" aria-hidden="true">+</span>
            <p>{summaryText}</p>
          </div>
          {externalHref ? (
            <a
              className="sc-bento-globe"
              href={externalHref}
              target="_blank"
              rel="noreferrer"
              aria-label={`Visit ${title}`}
            >
              <GlobeIcon />
            </a>
          ) : (
            <span className="sc-bento-globe" aria-hidden="true">
              <GlobeIcon />
            </span>
          )}
        </footer>
      </article>
    );
  }

  if (styleVariant === 'spotlight' && !featured) {
    const heroStat = cleanStats[0];
    const footCaption = heroStat?.label || subtitle || description || kicker || ctaLabel;
    return (
      <article className={`sc-card sc-card-spotlight${coverUrl ? ' has-cover' : ''}`} data-card-style="spotlight">
        <div className="sc-spot-top">
          <span className="sc-spot-pill">{kicker || subtitle || pill || title}</span>
          <div className="sc-spot-thumb-wide" aria-hidden="true">
            {coverUrl ? <img src={coverUrl} alt="" loading="lazy" /> : <span>{numLabel}</span>}
          </div>
        </div>

        <div className="sc-spot-stage">
          <h3>
            <Link className="sc-primary-link" to={href}>{title}</Link>
          </h3>
          {description && <p className="sc-spot-desc">{description}</p>}
          <span className="sc-spot-inspect" aria-hidden="true">
            <SearchIcon />
          </span>
        </div>

        <footer className="sc-spot-foot">
          <div className="sc-spot-thumb-square" aria-hidden="true">
            {coverUrl ? <img src={coverUrl} alt="" loading="lazy" /> : <span>{monogram}</span>}
          </div>
          <div className="sc-spot-metric">
            <span className="sc-plus-dot" aria-hidden="true">+</span>
            <strong>{heroStat ? heroStat.value : numLabel}</strong>
            <span>{footCaption}</span>
          </div>
          {externalHref ? (
            <a
              className="sc-spot-circle-action"
              href={externalHref}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open live site for ${title}`}
            >
              ↗
            </a>
          ) : (
            <span className="sc-spot-circle-action" aria-hidden="true">
              <GlobeIcon />
            </span>
          )}
        </footer>
      </article>
    );
  }

  return (
    <article
      className={`sc-card sc-card-editorial${featured ? ' is-featured' : ''}${coverUrl ? ' has-cover' : ''}`}
      data-card-style={styleVariant}
    >
      <div className="sc-media">
        {coverUrl ? (
          <img className="sc-ed-img" src={coverUrl} alt={coverAlt} loading="lazy" />
        ) : (
          <SlugCoverArt slug={slug} kicker={kicker || pill} title={title} />
        )}
        <div className="sc-media-scrim" aria-hidden="true" />
        <div className="sc-media-badges">
          {(kicker || status) && (
            <span className="sc-media-chip">
              {statusKey && <i data-status={statusKey} aria-hidden="true" />}
              {kicker || status}
            </span>
          )}
          {pill && <span className="sc-media-pill">{pill}</span>}
        </div>
      </div>

      <div className="sc-ed-body">
        <header className="sc-ed-header">
          <div className="sc-ed-meta">
            <span>{subtitle || status || `No. ${numLabel}`}</span>
            {featured && <span className="sc-featured-badge">Featured</span>}
          </div>
          <h3>
            <Link className="sc-primary-link" to={href}>{title}</Link>
          </h3>
        </header>

        {(description || visibleTags.length > 0) && (
          <div className="sc-ed-content">
            {description && <p className="sc-desc">{description}</p>}
            {visibleTags.length > 0 && (
              <ul className="sc-tags" aria-label="Topics and stack">
                {visibleTags.map((tag) => <li key={tag}>{tag}</li>)}
                {extraTagCount > 0 && <li className="sc-tag-more">+{extraTagCount}</li>}
              </ul>
            )}
          </div>
        )}

        <footer className="sc-footer">
          <div className="sc-footer-stats">
            {cleanStats.length > 0 ? (
              cleanStats.slice(0, 3).map((stat) => (
                <div className="sc-stat-cell" key={stat.label}>
                  <strong>{stat.value}</strong>
                  <span>{stat.label}</span>
                </div>
              ))
            ) : (
              <div className="sc-stat-cell">
                <strong>{status || numLabel}</strong>
                <span>{kicker || 'Entry'}</span>
              </div>
            )}
          </div>
          <div className="sc-footer-actions">
            {externalHref && (
              <a
                className="sc-ext-pill"
                href={externalHref}
                target="_blank"
                rel="noreferrer"
                aria-label={`${externalLabel} for ${title}`}
              >
                Live ↗
              </a>
            )}
            <span className="sc-cta-pill" aria-hidden="true">{ctaLabel} ↗</span>
          </div>
        </footer>
      </div>
    </article>
  );
}
