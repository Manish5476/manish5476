import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadContent } from '../lib/content';
import type { BlogPost } from '../types';
import { BlogPostCard } from './BlogPostCard';

export function BlogIndexPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [author, setAuthor] = useState('Manish');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    loadContent().then((content) => {
      if (!active) return;
      setPosts(content.blogPosts);
      setAuthor(content.config.full_name);
      setLoading(false);
    }).catch((loadError: unknown) => {
      console.error('Blog index refresh failed:', loadError);
      if (active) {
        setError('Writing could not be loaded. Please try again later.');
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `Writing — ${author}`;
    return () => { document.title = previousTitle; };
  }, [author]);

  return <main className="article-page">
    <header className="case-nav">
      <Link className="wordmark" to="/" aria-label={`${author.trim() || 'Portfolio'}, home`}><span className="wordmark-dot" /><span className="wordmark-label">{author.trim() || 'Portfolio'}</span></Link>
      <Link className="text-link" to="/">← Back to portfolio</Link>
    </header>
    <section className="section-wrap writing-archive">
      <div className="section-heading">
        <div><p className="eyebrow">FIELD NOTES / WRITING</p><h1>Ideas worth building on.</h1></div>
        <p>Thoughts on engineering, product decisions, and the details behind the work.</p>
      </div>
      {loading ? <p className="admin-empty">Loading articles…</p>
        : error ? <p className="form-error" role="alert">{error}</p>
          : posts.length ? <div className="blog-grid">{posts.map((post, index) => <BlogPostCard post={post} index={index} key={post.id} />)}</div>
            : <div className="blog-empty-state"><span className="blog-empty-mark" aria-hidden="true">M.</span><p className="eyebrow">A QUIET MOMENT</p><h2>New notes are taking shape.</h2><p>There are no published articles just yet. Check back soon.</p></div>}
      <Link className="writing-archive-link" to="/">Return to the portfolio <span aria-hidden="true">↗</span></Link>
    </section>
  </main>;
}
