import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadContent } from '../lib/content';
import type { BlogPost } from '../types';
import { BlogPostCard } from './BlogPostCard';

const MAX_TAG_FILTERS = 6;

export function BlogIndexPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [author, setAuthor] = useState('Manish');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('All');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadContent().then((content) => {
      if (!active) return;
      setPosts([...content.blogPosts].sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime()));
      setAuthor(content.config.full_name);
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

  const tagFilters = useMemo(() => {
    const counts = new Map<string, number>();
    posts.forEach((post) => post.tags.forEach((item) => {
      const clean = item.trim();
      if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
    }));
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_TAG_FILTERS).map(([name]) => name);
    return top.length > 1 ? ['All', ...top] : [];
  }, [posts]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (tag !== 'All' && !post.tags.includes(tag)) return false;
      if (!needle) return true;
      return `${post.title} ${post.excerpt ?? ''} ${post.tags.join(' ')}`.toLowerCase().includes(needle);
    });
  }, [posts, query, tag]);

  const filtering = query.trim() !== '' || tag !== 'All';
  const clearFilters = () => { setQuery(''); setTag('All'); };

  return <main className="article-page">
    <header className="case-nav">
      <Link className="wordmark" to="/" aria-label={`${brand}, home`}><span className="wordmark-dot" /><span className="wordmark-label">{brand}</span></Link>
      <Link className="text-link" to="/">← Back to portfolio</Link>
    </header>
    <section className="section-wrap writing-archive">
      <div className="section-heading">
        <div><p className="eyebrow">FIELD NOTES / WRITING</p><h1>Ideas worth building on.</h1></div>
        <p>Thoughts on engineering, product decisions, and the details behind the work.</p>
      </div>

      {loading && <>
        <p className="sr-only" role="status">Loading articles…</p>
        <div className="blog-grid" aria-hidden="true">
          {[0, 1, 2].map((item) => <div className="blog-skeleton" key={item} />)}
        </div>
      </>}

      {!loading && error && <div className="blog-empty-state">
        <span className="blog-empty-mark" aria-hidden="true">!</span>
        <p className="eyebrow">SOMETHING WENT WRONG</p>
        <h2>The articles did not load.</h2>
        <p role="alert">{error}</p>
        <button type="button" className="button button-quiet" onClick={() => setAttempt((count) => count + 1)}>Try again</button>
      </div>}

      {!loading && !error && posts.length === 0 && <div className="blog-empty-state">
        <span className="blog-empty-mark" aria-hidden="true">{(Array.from(brand)[0] ?? 'M').toUpperCase()}.</span>
        <p className="eyebrow">A QUIET MOMENT</p>
        <h2>New notes are taking shape.</h2>
        <p>There are no published articles just yet. Check back soon.</p>
      </div>}

      {!loading && !error && posts.length > 0 && <>
        {posts.length > 1 && <div className="blog-toolbar">
          {tagFilters.length > 0 && <div className="work-filters" role="group" aria-label="Filter articles by topic">
            {tagFilters.map((item) => <button
              key={item}
              type="button"
              aria-pressed={tag === item}
              className={`filter-pill ${tag === item ? 'is-active' : ''}`}
              onClick={() => setTag(item)}
            >{item}</button>)}
          </div>}
          <label className="search-field blog-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search articles…" aria-label="Search articles" />
          </label>
        </div>}

        {posts.length > 1 && <p className="blog-count" role="status">
          {filtering ? `${filtered.length} of ${posts.length} articles` : `${posts.length} articles`}
        </p>}

        {filtered.length > 0
          ? <div className="blog-grid">{filtered.map((post, index) => <BlogPostCard post={post} index={index} key={post.id} />)}</div>
          : <div className="blog-empty-state">
            <span className="blog-empty-mark" aria-hidden="true">⌕</span>
            <h2>No articles match.</h2>
            <p>Try a different word or topic.</p>
            <button type="button" className="button button-quiet" onClick={clearFilters}>Clear filters</button>
          </div>}
      </>}

      <Link className="writing-archive-link" to="/">Return to the portfolio <span aria-hidden="true">↗</span></Link>
    </section>
  </main>;
}// import { useEffect, useState } from 'react';
// import { Link } from 'react-router-dom';
// import { loadContent } from '../lib/content';
// import type { BlogPost } from '../types';
// import { BlogPostCard } from './BlogPostCard';

// export function BlogIndexPage() {
//   const [posts, setPosts] = useState<BlogPost[]>([]);
//   const [author, setAuthor] = useState('Manish');
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState('');

//   useEffect(() => {
//     let active = true;
//     loadContent().then((content) => {
//       if (!active) return;
//       setPosts(content.blogPosts);
//       setAuthor(content.config.full_name);
//       setLoading(false);
//     }).catch((loadError: unknown) => {
//       console.error('Blog index refresh failed:', loadError);
//       if (active) {
//         setError('Writing could not be loaded. Please try again later.');
//         setLoading(false);
//       }
//     });
//     return () => { active = false; };
//   }, []);

//   useEffect(() => {
//     const previousTitle = document.title;
//     document.title = `Writing — ${author}`;
//     return () => { document.title = previousTitle; };
//   }, [author]);

//   return <main className="article-page">
//     <header className="case-nav">
//       <Link className="wordmark" to="/" aria-label={`${author.trim() || 'Portfolio'}, home`}><span className="wordmark-dot" /><span className="wordmark-label">{author.trim() || 'Portfolio'}</span></Link>
//       <Link className="text-link" to="/">← Back to portfolio</Link>
//     </header>
//     <section className="section-wrap writing-archive">
//       <div className="section-heading">
//         <div><p className="eyebrow">FIELD NOTES / WRITING</p><h1>Ideas worth building on.</h1></div>
//         <p>Thoughts on engineering, product decisions, and the details behind the work.</p>
//       </div>
//       {loading ? <p className="admin-empty">Loading articles…</p>
//         : error ? <p className="form-error" role="alert">{error}</p>
//           : posts.length ? <div className="blog-grid">{posts.map((post, index) => <BlogPostCard post={post} index={index} key={post.id} />)}</div>
//             : <div className="blog-empty-state"><span className="blog-empty-mark" aria-hidden="true">M.</span><p className="eyebrow">A QUIET MOMENT</p><h2>New notes are taking shape.</h2><p>There are no published articles just yet. Check back soon.</p></div>}
//       <Link className="writing-archive-link" to="/">Return to the portfolio <span aria-hidden="true">↗</span></Link>
//     </section>
//   </main>;
// }
