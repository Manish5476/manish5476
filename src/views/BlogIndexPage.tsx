import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadContent } from '../lib/content';
import { resolveActiveTheme, useThemeMode } from '../lib/useThemeMode';
import { emptyContent } from '../data/seed';
import type { BlogPost, PortfolioContent } from '../types';
import { normalizeCardStyle } from '../lib/cardLayouts';
import { BlogPostCard } from './BlogPostCard';
import { ThemeToggleButton } from './ThemeToggleButton';

type SortOrder = 'newest' | 'oldest' | 'title';

const MAX_TAG_FILTERS = 10;
const PAGE_SIZE = 9;

export function BlogIndexPage() {
  const [content, setContent] = useState<PortfolioContent>(emptyContent);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [author, setAuthor] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('All');
  const [sortBy, setSortBy] = useState<SortOrder>('newest');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const activeTheme = resolveActiveTheme(content);
  const cardStyle = normalizeCardStyle(activeTheme?.tokens.cardStyle);
  const [dark, toggleTheme] = useThemeMode(activeTheme?.tokens);
  const cardStyle = normalizeCardStyle(resolveActiveTheme(content)?.tokens.cardStyle);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadContent().then((next) => {
      if (!active) return;
      setContent(next);
      setPosts([...next.blogPosts].sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime()));
      setAuthor(next.config.full_name);
      setLoading(false);
    }).catch((loadError: unknown) => {
      console.error('Blog index refresh failed:', loadError);
      if (active) {
        setError('Writing could not be loaded. Please check your connection and try again.');
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [attempt]);

  const brand = author.trim() || 'Portfolio';

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `Writing — ${brand}`;
    return () => { document.title = previousTitle; };
  }, [brand]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, tag, sortBy]);

  const tagFilters = useMemo(() => {
    const counts = new Map<string, number>();
    posts.forEach((post) => post.tags.forEach((item) => {
      const clean = item.trim();
      if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
    }));
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_TAG_FILTERS).map(([name]) => name);
    return top.length > 0 ? ['All', ...top] : [];
  }, [posts]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = posts.filter((post) => {
      if (tag !== 'All' && !post.tags.includes(tag)) return false;
      if (!needle) return true;
      return `${post.title} ${post.excerpt ?? ''} ${post.tags.join(' ')}`.toLowerCase().includes(needle);
    });
    if (sortBy === 'oldest') {
      return [...list].sort((a, b) => new Date(a.published_at).getTime() - new Date(b.published_at).getTime());
    }
    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [posts, query, tag, sortBy]);

  const visiblePosts = filtered.slice(0, visibleCount);
  const filtering = query.trim() !== '' || tag !== 'All';
  const clearFilters = () => { setQuery(''); setTag('All'); };

  return (
    <main className="article-page">
      <header className="case-nav">
        <Link className="wordmark" to="/" aria-label={`${brand}, home`}>
          <span className="wordmark-dot" />
          <span className="wordmark-label">{brand}</span>
        </Link>
        <div className="case-nav-actions">
          <Link className="text-link" to="/work">Projects</Link>
          <ThemeToggleButton dark={dark} onToggle={toggleTheme} />
          <Link className="text-link" to="/">← Portfolio</Link>
        </div>
      </header>
      <section className="section-wrap writing-archive">
        <div className="section-heading">
          <div>
            <p className="eyebrow">FIELD NOTES / WRITING</p>
            <h1>Ideas worth building on.</h1>
          </div>
          <p>Thoughts on engineering, product decisions, and the details behind the work.</p>
        </div>

        {loading && (
          <>
            <p className="sr-only" role="status">Loading articles…</p>
            <div className="blog-grid" aria-hidden="true">
              {[0, 1, 2].map((item) => <div className="blog-skeleton" key={item} />)}
            </div>
          </>
        )}

        {!loading && error && (
          <div className="blog-empty-state">
            <span className="blog-empty-mark" aria-hidden="true">!</span>
            <p className="eyebrow">SOMETHING WENT WRONG</p>
            <h2>The articles did not load.</h2>
            <p role="alert">{error}</p>
            <button type="button" className="button button-quiet" onClick={() => setAttempt((count) => count + 1)}>Try again</button>
          </div>
        )}

        {!loading && !error && posts.length === 0 && (
          <div className="blog-empty-state">
            <span className="blog-empty-mark" aria-hidden="true">{(Array.from(brand)[0] ?? 'M').toUpperCase()}.</span>
            <p className="eyebrow">A QUIET MOMENT</p>
            <h2>New notes are taking shape.</h2>
            <p>There are no published articles just yet. Check back soon.</p>
          </div>
        )}

        {!loading && !error && posts.length > 0 && (
          <>
            <div className="directory-toolbar">
              {tagFilters.length > 0 && (
                <div className="work-filters" role="group" aria-label="Filter articles by topic">
                  {tagFilters.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={tag === item}
                      className={`filter-pill ${tag === item ? 'is-active' : ''}`}
                      onClick={() => setTag(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
              <div className="directory-controls">
                <label className="search-field blog-search">
                  <span aria-hidden="true">⌕</span>
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search articles…"
                    aria-label="Search articles"
                  />
                </label>
                <label className="directory-sort">
                  <span className="sr-only">Sort articles</span>
                  <select value={sortBy} onChange={(event) => setSortBy(event.target.value as SortOrder)}>
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="title">Title A–Z</option>
                  </select>
                </label>
              </div>
            </div>

            <p className="blog-count" role="status">
              {filtering
                ? `Showing ${visiblePosts.length} of ${filtered.length} matching articles`
                : `Showing ${visiblePosts.length} of ${posts.length} ${posts.length === 1 ? 'article' : 'articles'}`}
            </p>

            {visiblePosts.length > 0 ? (
              <>
                <div className="blog-grid">
                  {visiblePosts.map((post, index) => (
                    <BlogPostCard post={post} index={index} styleVariant={cardStyle} key={post.id} />
                  ))}
                </div>
                {visibleCount < filtered.length && (
                  <div className="directory-pagination">
                    <button
                      type="button"
                      className="button button-quiet"
                      onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                    >
                      Load more articles ({filtered.length - visibleCount} remaining)
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="blog-empty-state">
                <span className="blog-empty-mark" aria-hidden="true">⌕</span>
                <h2>No articles match.</h2>
                <p>Try a different word or topic.</p>
                <button type="button" className="button button-quiet" onClick={clearFilters}>Clear filters</button>
              </div>
            )}
          </>
        )}

        <Link className="writing-archive-link" to="/">Return to the portfolio <span aria-hidden="true">↗</span></Link>
      </section>
    </main>
  );
}
