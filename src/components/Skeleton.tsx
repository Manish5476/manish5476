/** Shared route-matched skeleton loaders styled with theme tokens. */

export function CardSkeleton({ featured = false }: { featured?: boolean }) {
  return (
    <div className={`sk-card${featured ? ' is-featured' : ''}`} aria-hidden="true">
      <div className="sk-block sk-media" />
      <div className="sk-card-body">
        <div className="sk-meta-row">
          <div className="sk-block sk-pill" />
          <div className="sk-block sk-pill-sm" />
        </div>
        <div className="sk-block sk-heading" />
        <div className="sk-block sk-line" />
        <div className="sk-block sk-line sk-line-short" />
        <div className="sk-chip-row">
          <div className="sk-block sk-chip" />
          <div className="sk-block sk-chip" />
          <div className="sk-block sk-chip" />
        </div>
        <div className="sk-card-foot">
          <div className="sk-block sk-stat" />
          <div className="sk-block sk-cta" />
        </div>
      </div>
    </div>
  );
}

export function HomeLoadingSkeleton() {
  return (
    <section className="section-wrap home-loading-shell" aria-busy="true" aria-label="Loading portfolio">
      <div className="sk-hero">
        <div className="sk-hero-copy">
          <div className="sk-block sk-pill" />
          <div className="sk-block sk-display" />
          <div className="sk-block sk-display sk-display-sub" />
          <div className="sk-block sk-line" />
          <div className="sk-block sk-line sk-line-short" />
          <div className="sk-hero-actions">
            <div className="sk-block sk-button" />
            <div className="sk-block sk-button" />
          </div>
        </div>
        <div className="sk-block sk-identity" aria-hidden="true" />
      </div>
      <div className="project-grid" aria-hidden="true">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </section>
  );
}

export function DirectoryLoadingSkeleton({
  variant,
  count = 6,
  featuredFirst = false,
}: {
  variant: 'projects' | 'blog';
  count?: number;
  featuredFirst?: boolean;
}) {
  const gridClass = variant === 'projects' ? 'project-grid project-archive-grid' : 'blog-grid';
  return (
    <div aria-busy="true" aria-label={`Loading ${variant}`}>
      <p className="sr-only" role="status">Loading {variant}…</p>
      <div className="sk-toolbar" aria-hidden="true">
        <div className="sk-chip-row">
          <div className="sk-block sk-pill" />
          <div className="sk-block sk-pill" />
          <div className="sk-block sk-pill" />
        </div>
        <div className="sk-block sk-search" />
      </div>
      <div className={gridClass} aria-hidden="true">
        {Array.from({ length: count }, (_, idx) => (
          <CardSkeleton key={idx} featured={featuredFirst && idx === 0} />
        ))}
      </div>
    </div>
  );
}

export function CaseStudyLoadingSkeleton() {
  return (
    <main className="case-study-page" aria-busy="true" aria-label="Loading project case study">
      <div className="case-nav" aria-hidden="true">
        <div className="sk-block sk-pill" />
        <div className="sk-block sk-pill" />
      </div>
      <div className="case-study-content" aria-hidden="true">
        <div className="sk-block sk-crumbs" />
        <div className="sk-case-head">
          <div className="sk-case-head-copy">
            <div className="sk-block sk-pill" />
            <div className="sk-block sk-display" />
            <div className="sk-block sk-line" />
          </div>
          <div className="sk-hero-actions">
            <div className="sk-block sk-button" />
            <div className="sk-block sk-button" />
          </div>
        </div>
        <div className="case-feature-grid">
          <div className="sk-block sk-showcase" />
          <div className="sk-overview">
            <div className="sk-block sk-pill" />
            <div className="sk-block sk-heading" />
            <div className="sk-block sk-line" />
            <div className="sk-block sk-line" />
            <div className="sk-block sk-line sk-line-short" />
          </div>
        </div>
      </div>
    </main>
  );
}

export function ArticleLoadingSkeleton() {
  return (
    <main className="article-page" aria-busy="true" aria-label="Loading article">
      <div className="case-nav" aria-hidden="true">
        <div className="sk-block sk-pill" />
        <div className="sk-block sk-pill" />
      </div>
      <div className="article-content section-wrap" aria-hidden="true">
        <div className="article-heading">
          <div className="sk-block sk-crumbs" />
          <div className="sk-block sk-pill" />
          <div className="sk-block sk-display" />
          <div className="sk-block sk-line" />
          <div className="sk-block sk-line sk-line-short" />
        </div>
        <div className="sk-block sk-article-cover" />
      </div>
    </main>
  );
}
