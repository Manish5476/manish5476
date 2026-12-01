import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { loadContent } from '../lib/content';
import { resolveActiveTheme, useThemeMode } from '../lib/useThemeMode';
import { emptyContent } from '../data/seed';
import type { PortfolioContent, Project } from '../types';
import { normalizeCardStyle } from '../lib/cardLayouts';
import { ProjectCard } from './ProjectCard';
import { ThemeToggleButton } from './ThemeToggleButton';

type TierFilter = 'all' | Project['tier'];
type SortOrder = 'featured' | 'newest' | 'title';

const PAGE_SIZE = 9;

export function ProjectIndexPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [content, setContent] = useState<PortfolioContent>(emptyContent);
  const [projects, setProjects] = useState<Project[]>([]);
  const [author, setAuthor] = useState('');
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState<TierFilter>('all');
  const [tech, setTech] = useState<string>(() => searchParams.get('tech') ?? 'All');
  const [sortBy, setSortBy] = useState<SortOrder>('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const activeTheme = resolveActiveTheme(content);
  const cardStyle = normalizeCardStyle(activeTheme?.tokens.cardStyle);
  const [dark, toggleTheme] = useThemeMode(activeTheme?.tokens);
  const cardStyle = normalizeCardStyle(resolveActiveTheme(content)?.tokens.cardStyle);

  useEffect(() => {
    let active = true;
    loadContent().then((next) => {
      if (!active) return;
      setContent(next);
      setProjects(next.projects.filter((project) => project.is_visible));
      setAuthor(next.config.full_name);
      setLoading(false);
    }).catch((loadError: unknown) => {
      console.error('Project archive refresh failed:', loadError);
      if (active) {
        setError('Projects could not be loaded. Please try again later.');
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `Selected work — ${author}`;
    return () => { document.title = previousTitle; };
  }, [author]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, tier, tech, sortBy]);

  const techOptions = useMemo(() => {
    const counts = new Map<string, number>();
    projects.forEach((project) => {
      project.tech_stack.forEach((item) => {
        const clean = item.trim();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      });
    });
    return ['All', ...[...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name]) => name)];
  }, [projects]);

  const tierCounts = useMemo(() => ({
    all: projects.length,
    flagship: projects.filter((p) => p.tier === 'flagship').length,
    shipped: projects.filter((p) => p.tier === 'shipped').length,
    lab: projects.filter((p) => p.tier === 'lab').length,
  }), [projects]);

  const filteredProjects = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const list = projects.filter((project) => {
      if (tier !== 'all' && project.tier !== tier) return false;
      if (tech !== 'All' && !project.tech_stack.some((item) => item.trim().toLowerCase() === tech.toLowerCase())) {
        return false;
      }
      if (!normalizedQuery) return true;
      return `${project.title} ${project.tagline ?? ''} ${project.category ?? ''} ${project.role ?? ''} ${project.tech_stack.join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery);
    });

    if (sortBy === 'newest') {
      return [...list].sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.sort_order - b.sort_order);
    }
    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [projects, query, tier, tech, sortBy]);

  const visibleProjects = filteredProjects.slice(0, visibleCount);
  const hasFilters = query.trim() !== '' || tier !== 'all' || tech !== 'All';

  function selectTech(nextTech: string) {
    setTech(nextTech);
    if (nextTech === 'All') {
      searchParams.delete('tech');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ tech: nextTech }, { replace: true });
    }
  }

  function clearAll() {
    setQuery('');
    setTier('all');
    selectTech('All');
  }

  return (
    <main className="article-page">
      <header className="case-nav">
        <Link className="wordmark" to="/" aria-label={`${author.trim() || 'Portfolio'}, home`}>
          <span className="wordmark-dot" />
          <span className="wordmark-label">{author.trim() || 'Portfolio'}</span>
        </Link>
        <div className="case-nav-actions">
          <Link className="text-link" to="/blog">Writing</Link>
          <ThemeToggleButton dark={dark} onToggle={toggleTheme} />
          <Link className="text-link" to="/">← Portfolio</Link>
        </div>
      </header>
      <section className="section-wrap work-archive">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PROJECT ARCHIVE / SELECTED WORK</p>
            <h1>Ideas, made tangible.</h1>
          </div>
          <p>Every project, experiment, and venture in one place.</p>
        </div>

        <div className="directory-toolbar">
          <div className="directory-filter-rows">
            <div className="work-filters" role="group" aria-label="Filter projects by tier">
              {(['all', 'flagship', 'shipped', 'lab'] as const)
                .filter((key) => key === 'all' || tierCounts[key] > 0)
                .map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={tier === key}
                    className={`filter-pill ${tier === key ? 'is-active' : ''}`}
                    onClick={() => setTier(key)}
                  >
                    {key === 'all' ? 'All' : key.charAt(0).toUpperCase() + key.slice(1)} ({tierCounts[key]})
                  </button>
                ))}
            </div>
            {techOptions.length > 2 && (
              <div className="work-filters" role="group" aria-label="Filter projects by technology">
                {techOptions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={tech === item}
                    className={`filter-pill ${tech === item ? 'is-active' : ''}`}
                    onClick={() => selectTech(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="directory-controls">
            <label className="search-field directory-search">
              <span className="sr-only">Search projects</span>
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search projects…"
              />
            </label>
            <label className="directory-sort">
              <span className="sr-only">Sort projects</span>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value as SortOrder)}>
                <option value="featured">Featured order</option>
                <option value="newest">Newest first</option>
                <option value="title">Title A–Z</option>
              </select>
            </label>
          </div>
        </div>

        {!loading && !error && projects.length > 0 && (
          <p className="blog-count" role="status">
            Showing {visibleProjects.length} of {filteredProjects.length} {hasFilters ? 'matching ' : ''}
            {filteredProjects.length === 1 ? 'project' : 'projects'}
          </p>
        )}

        {loading ? (
          <div className="project-grid project-archive-grid" aria-busy="true" aria-label="Loading projects">
            {[0, 1, 2].map((item) => <div className="blog-skeleton" key={item} />)}
          </div>
        ) : error ? (
          <p className="form-error" role="alert">{error}</p>
        ) : visibleProjects.length ? (
          <>
            <div className="project-grid project-archive-grid">
              {visibleProjects.map((project, index) => (
                <ProjectCard key={project.id} project={project} index={index} styleVariant={cardStyle} />
              ))}
            </div>
            {visibleCount < filteredProjects.length && (
              <div className="directory-pagination">
                <button
                  type="button"
                  className="button button-quiet"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                >
                  Load more projects ({filteredProjects.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="blog-empty-state">
            <span className="blog-empty-mark" aria-hidden="true">{projects.length ? '⌕' : author.trim().slice(0, 1).toUpperCase() || 'W'}</span>
            <p className="eyebrow">{projects.length ? 'NO MATCHES' : 'A QUIET MOMENT'}</p>
            <h2>{projects.length ? 'No projects match those filters.' : 'New work is taking shape.'}</h2>
            <p>{projects.length ? 'Try another search keyword, tier, or technology.' : 'There are no published projects just yet. Check back soon.'}</p>
            {hasFilters && (
              <button type="button" className="button button-quiet" onClick={clearAll}>
                Clear filters
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
