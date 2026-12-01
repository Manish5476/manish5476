import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import { loadContent } from '../lib/content';
import { safeHttpUrl } from '../lib/utils';
import type { BlogPost } from '../types';

type Article = { post: BlogPost; author: string };

function readingTime(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function BlogPostPage() {
  const { slug } = useParams();
  const [article, setArticle] = useState<Article>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadContent().then((content) => {
      if (!active) return;
      const post = content.blogPosts.find((item) => item.slug === slug);
      setArticle(post ? { post, author: content.config.full_name } : undefined);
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
    document.title = `${article.post.title} — ${article.author}`;
    if (description && article.post.excerpt) description.content = article.post.excerpt;
    return () => {
      document.title = previousTitle;
      if (description && previousDescription !== undefined) description.content = previousDescription;
    };
  }, [article]);

  if (loading) return <main className="not-found"><p className="eyebrow">LOADING ARTICLE</p><p>Please wait…</p></main>;
  if (!article) return <main className="not-found"><p className="eyebrow">{error ? 'ARTICLE UNAVAILABLE' : 'ARTICLE NOT FOUND'}</p><h1>{error || 'This story is not here.'}</h1><Link className="button button-primary" to="/">Back to portfolio</Link></main>;

  const { post, author } = article;
  const coverUrl = safeHttpUrl(post.cover_url);
  const date = new Date(post.published_at);

  return <main className="article-page">
    <header className="case-nav">
      <Link className="wordmark" to="/" aria-label={`${author.trim() || 'Portfolio'}, home`}><span className="wordmark-dot" /><span className="wordmark-label">{author.trim() || 'Portfolio'}</span></Link>
      <Link className="text-link" to="/blog">← All writing</Link>
    </header>
    <article className="article-content section-wrap">
      <header className="article-heading">
        <p className="eyebrow">FIELD NOTES / {post.tags[0] ?? 'WRITING'}</p>
        <h1>{post.title}<span>.</span></h1>
        <p className="article-excerpt">{post.excerpt}</p>
        <div className="article-meta">
          <span>{author}</span>
          <span>{Number.isNaN(date.getTime()) ? 'Recently' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</span>
          <span>{readingTime(post.body_md)} min read</span>
        </div>
      </header>
      {coverUrl && <figure className="article-cover"><img src={coverUrl} alt={post.cover_alt || post.title} /><figcaption>{post.cover_alt || post.title}</figcaption></figure>}
      <div className="article-body markdown-body">
        <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{post.body_md}</ReactMarkdown>
      </div>
      {post.tags.length > 0 && <footer className="article-tags" aria-label="Article tags">{post.tags.map((tag) => <span key={tag}>{tag}</span>)}</footer>}
      <div className="article-end"><span>END OF NOTE</span><Link className="text-link" to="/">Back to the studio ↗</Link></div>
    </article>
  </main>;
}
