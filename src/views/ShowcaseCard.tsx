import { Link } from 'react-router-dom';
import type { CardStyleId } from '../lib/cardLayouts';

export type ShowcaseStat = {
  label: string;
  value: string;
};

export type ShowcaseCardProps = {
  styleVariant: CardStyleId;
  href: string;
  title: string;
  subtitle?: string;
  description?: string;
  kicker?: string;
  pill?: string;
  coverUrl?: string;
  coverAlt?: string;
  externalHref?: string;
  externalLabel?: string;
  ctaLabel: string;
  badgeText: string;
  stats: ShowcaseStat[];
  tags?: string[];
  accentIndex?: number;
};

const MAX_CHIPS = 4;

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" />
      <ellipse cx="12" cy="12" rx="4.2" ry="9.5" />
      <path d="M2.8 9.2h18.4M2.8 14.8h18.4" />
    </svg>
  );
}

/** Shared multi-template showcase card supporting editorial, overlay, bento-pill, and spotlight styles. */
export function ShowcaseCard({
  styleVariant,
  href,
  title,
  subtitle,
  description,
  kicker,
  pill,
  coverUrl,
  coverAlt = '',
  externalHref,
  externalLabel,
  ctaLabel,
  badgeText,
  stats,
  tags = [],
  accentIndex = 0,
}: ShowcaseCardProps) {
  const toneClass = `sc-tone-${(accentIndex % 3) + 1}`;
  const hasCoverClass = coverUrl ? 'has-cover' : '';
  const visibleTags = tags.slice(0, MAX_CHIPS);
  const extraTagCount = Math.max(0, tags.length - MAX_CHIPS);
  const cleanStats = stats.filter((item) => item.label.trim() && item.value.trim());

  if (styleVariant === 'overlay') {
    return (
      <article className={`sc-card sc-card-overlay ${toneClass} ${hasCoverClass}`} data-card-style="overlay">
        {coverUrl && <img className="sc-ov-bg" src={coverUrl} alt={coverAlt} loading="lazy" />}
        <div className="sc-ov-scrim" aria-hidden="true" />
        <div className="sc-ov-top">
          <div className="sc-ov-heading">
            <h3 className="sc-title">
              <Link className="sc-primary-link" to={href}>{title}</Link>
            </h3>
            {subtitle && <p className="sc-ov-sub">{subtitle}</p>}
          </div>
          <div className="sc-ov-actions">
            <span className="sc-ov-glass-pill">{ctaLabel}</span>
            {externalHref && (
              <a
                className="sc-ov-ext"
                href={externalHref}
                target="_blank"
                rel="noreferrer"
                aria-label={externalLabel ?? `Open live site for ${title}`}
              >
                ↗
              </a>
            )}
          </div>
        </div>
        {description && <p className="sc-ov-desc">{description}</p>}
        <footer className="sc-ov-footer">
          {(cleanStats.length > 0 ? cleanStats.slice(0, 4) : [{ label: kicker || 'Format', value: pill || badgeText }]).map((stat) => (
            <div className="sc-stat-cell" key={`${stat.label}-${stat.value}`}>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </footer>
      </article>
    );
  }

  if (styleVariant === 'bento-pill') {
    const topLabel = kicker || pill || subtitle || badgeText;
    const footerCopy = description || subtitle || kicker || title;
    const monogram = badgeText.replace(/[^a-z0-9]/gi, '').slice(0, 2).toUpperCase() || title.slice(0, 2).toUpperCase();

    return (
      <article className={`sc-card sc-card-bento ${toneClass} ${hasCoverClass}`} data-card-style="bento-pill">
        <div className="sc-bp-top">
          <span className="sc-bp-pill">{topLabel}</span>
          {externalHref ? (
            <a
              className="sc-bp-arrow"
              href={externalHref}
              target="_blank"
              rel="noreferrer"
              aria-label={externalLabel ?? `Open live site for ${title}`}
            >
              ↗
            </a>
          ) : (
            <span className="sc-bp-arrow" aria-hidden="true">↗</span>
          )}
        </div>

        <div className="sc-bp-stage">
          {coverUrl && <img className="sc-bp-img" src={coverUrl} alt={coverAlt} loading="lazy" />}
          <div className="sc-bp-stage-scrim" aria-hidden="true" />
          <h3 className="sc-bp-title">
            <Link className="sc-primary-link" to={href}>{title}</Link>
          </h3>
          <span className="sc-bp-inspect" aria-hidden="true">
            <SearchIcon />
          </span>
        </div>

        <footer className="sc-bp-bar">
          <span className="sc-bp-icon" aria-hidden="true">{monogram}</span>
          <span className="sc-bp-plus" aria-hidden="true">+</span>
          <span className="sc-bp-caption">{footerCopy}</span>
          {externalHref ? (
            <a
              className="sc-bp-globe"
              href={externalHref}
              target="_blank"
              rel="noreferrer"
              aria-label={externalLabel ?? `Visit ${title}`}
            >
              <GlobeIcon />
            </a>
          ) : (
            <span className="sc-bp-globe" aria-hidden="true">
              <GlobeIcon />
            </span>
          )}
        </footer>
      </article>
    );
  }

  if (styleVariant === 'spotlight') {
    const heroStat = cleanStats[0];
    const heroStatValue = heroStat?.value ?? (pill || badgeText);
    const heroStatCopy = heroStat ? `${heroStat.label}${description ? ` · ${description}` : ''}` : (description || subtitle || title);

    return (
      <article className={`sc-card sc-card-spotlight ${toneClass} ${hasCoverClass}`} data-card-style="spotlight">
        <div className="sc-sp-top">
          <span className="sc-sp-pill">{kicker || pill || badgeText}</span>
          <div className="sc-sp-top-media" aria-hidden="true">
            {coverUrl ? <img src={coverUrl} alt="" loading="lazy" /> : <span className="sc-sp-swatch" />}
          </div>
        </div>

        <div className="sc-sp-stage">
          <h3 className="sc-sp-title">
            <Link className="sc-primary-link" to={href}>{title}</Link>
          </h3>
          {subtitle && <p className="sc-sp-sub">{subtitle}</p>}
          <span className="sc-sp-inspect" aria-hidden="true">
            <SearchIcon />
          </span>
        </div>

        <footer className="sc-sp-foot">
          <div className="sc-sp-thumb" aria-hidden="true">
            {coverUrl ? (
              <img src={coverUrl} alt="" loading="lazy" />
            ) : (
              <span>{title.slice(0, 2).toUpperCase()}</span>
            )}
          </div>
          <div className="sc-sp-metric">
            <span className="sc-sp-plus" aria-hidden="true">+</span>
            <strong className="sc-sp-stat">{heroStatValue}</strong>
            <span className="sc-sp-stat-copy">{heroStatCopy}</span>
          </div>
          {externalHref ? (
            <a
              className="sc-sp-action"
              href={externalHref}
              target="_blank"
              rel="noreferrer"
              aria-label={externalLabel ?? `Open live site for ${title}`}
            >
              ↗
            </a>
          ) : (
            <span className="sc-sp-action" aria-hidden="true">
              <GlobeIcon />
            </span>
          )}
        </footer>
      </article>
    );
  }

  // Default: 'editorial' (framed top cover + crisp typography + bottom stats & pill CTA)
  return (
    <article className={`sc-card sc-card-editorial ${toneClass} ${hasCoverClass}`} data-card-style="editorial">
      {coverUrl ? (
        <img className="sc-ed-cover" src={coverUrl} alt={coverAlt} loading="lazy" />
      ) : (
        <div className="sc-ed-cover sc-ed-fallback" aria-hidden="true">
          <div className="sc-ed-fallback-meta">
            {kicker && <span className="sc-studio-kicker">{kicker}</span>}
            <span className="sc-studio-badge">{badgeText}</span>
          </div>
          <strong className="sc-ed-fallback-title">{title}</strong>
        </div>
      )}

      <div className="sc-ed-body">
        <div className="sc-ed-meta-row">
          <span className="sc-ed-kicker">{kicker || badgeText}</span>
          {pill && <span className="sc-ed-pill">{pill}</span>}
        </div>
        <h3 className="sc-title">
          <Link className="sc-primary-link" to={href}>{title}</Link>
        </h3>
        {subtitle && <p className="sc-subtitle">{subtitle}</p>}
        {description && <p className="sc-desc">{description}</p>}
        {visibleTags.length > 0 && (
          <ul className="sc-tags" aria-label="Tags">
            {visibleTags.map((tag) => <li key={tag}>{tag}</li>)}
            {extraTagCount > 0 && <li className="sc-tags-more">+{extraTagCount}</li>}
          </ul>
        )}
      </div>

      <footer className="sc-ed-footer">
        <div className="sc-ed-stats">
          {cleanStats.slice(0, 3).map((stat) => (
            <div className="sc-stat-cell" key={`${stat.label}-${stat.value}`}>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </div>
        <div className="sc-ed-actions">
          {externalHref && (
            <a
              className="sc-ext-btn"
              href={externalHref}
              target="_blank"
              rel="noreferrer"
              aria-label={externalLabel ?? `Open live site for ${title}`}
            >
              Live ↗
            </a>
          )}
          <span className="sc-pill-cta">{ctaLabel}</span>
        </div>
      </footer>
    </article>
  );
}
