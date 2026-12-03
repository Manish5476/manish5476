import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MarkdownViewer } from '../components/MarkdownViewer';
import { ArticleLoadingSkeleton } from '../components/Skeleton';
import { emptyContent } from '../data/seed';
import { loadContent } from '../lib/content';
import { resolveActiveTheme, useThemeMode } from '../lib/useThemeMode';
import { safeHttpUrl } from '../lib/utils';
import type { BlogPost, PortfolioContent } from '../types';
import { ThemeToggleButton } from './ThemeToggleButton';

type Article = { post: BlogPost; author: string };

function readingTime(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function BlogPostPage() {
  const { slug } = useParams();
  const [content, setContent] = useState<PortfolioContent>(emptyContent);
  const [article, setArticle] = useState<Article>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dark, toggleTheme] = useThemeMode(resolveActiveTheme(content)?.tokens);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadContent().then((next) => {
      if (!active) return;
      setContent(next);
      const post = next.blogPosts.find((item) => item.slug === slug);
      setArticle(post ? { post, author: next.config.full_name } : undefined);
      setLoading(false);
    }).catch((loadError: unknown) => {
      console.error('Blog article refresh failed:', loadError);
      if (active) {
        setError('This article could not be loaded. Please try again later.');
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    if (!article) return;
    const previousTitle = document.title;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = description?.content;
    const brand = article.author.trim() || 'Portfolio';
    document.title = `${article.post.title} — ${brand}`;
    if (description && article.post.excerpt) description.content = article.post.excerpt;
    return () => {
      document.title = previousTitle;
      if (description && previousDescription !== undefined) description.content = previousDescription;
    };
  }, [article]);

  if (loading) return <ArticleLoadingSkeleton />;
  if (!article) {
    return (
      <main className="not-found">
        <p className="eyebrow">{error ? 'ARTICLE UNAVAILABLE' : 'ARTICLE NOT FOUND'}</p>
        <h1>{error || 'This story is not here.'}</h1>
        <Link className="button button-primary" to="/">Back to portfolio</Link>
      </main>
    );
  }

  const { post, author } = article;
  const brandName = author.trim() || 'Portfolio';
  const coverUrl = safeHttpUrl(post.cover_url);
  const date = new Date(post.published_at);
  const minutes = readingTime(post.body_md);

  return (
    <main className="article-page">
      <header className="case-nav">
        <Link className="wordmark" to="/" aria-label={`${brandName}, home`}>
          <span className="wordmark-dot" />
          <span className="wordmark-label">{brandName}</span>
        </Link>
        <div className="case-nav-actions">
          <ThemeToggleButton dark={dark} onToggle={toggleTheme} />
          <Link className="text-link" to="/blog">← All writing</Link>
        </div>
      </header>
      <article className="article-content section-wrap">
        <nav className="breadcrumbs article-breadcrumbs" aria-label="Breadcrumb">
          <ol>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/blog">Writing</Link></li>
            <li><span aria-current="page">{post.title}</span></li>
          </ol>
        </nav>

        <header className="article-heading">
          <div className="article-kicker-row">
            <span className="article-category-chip">{post.tags[0] ?? 'Field Note'}</span>
            <span>{minutes} min read</span>
          </div>
          <h1>{post.title}<span>.</span></h1>
          {post.excerpt && <p className="article-excerpt">{post.excerpt}</p>}
          <div className="article-meta">
            <span>{brandName}</span>
            <span>
              {Number.isNaN(date.getTime())
                ? 'Recently'
                : date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
            </span>
            <span>{minutes} min read</span>
          </div>
        </header>

        {coverUrl && (
          <figure className="article-cover">
            <img src={coverUrl} alt={post.cover_alt || post.title} />
            {post.cover_alt && <figcaption>{post.cover_alt}</figcaption>}
          </figure>
        )}

        <div className="article-body">
          <MarkdownViewer content={post.body_md} />
        </div>

        {post.tags.length > 0 && (
          <footer className="article-tags" aria-label="Article tags">
            {post.tags.map((tag) => <span key={tag}>{tag}</span>)}
          </footer>
        )}

        <div className="article-end">
          <Link className="text-link" to="/blog">← Explore all writing</Link>
          <Link className="text-link" to="/">Back to portfolio ↗</Link>
        </div>
      </article>
    </main>
  );
}
