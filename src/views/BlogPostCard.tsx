import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../lib/utils';
import type { BlogPost } from '../types';

function estimateReadingMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function BlogPostCard({ post, index }: { post: BlogPost; index: number }) {
  const coverUrl = safeHttpUrl(post.cover_url);
  const date = new Date(post.published_at);
  const hasDate = !Number.isNaN(date.getTime());
  const readMins = estimateReadingMinutes(post.body_md);
  const extraTags = post.tags.slice(1, 3);

  return (
    <article className="blog-card">
      <Link className="blog-card-link" to={`/blog/${post.slug}`} aria-label={`Read ${post.title}`}>
        <div className="blog-card-cover">
          {coverUrl ? (
            <img src={coverUrl} alt={post.cover_alt || post.title} loading="lazy" />
          ) : (
            <div className={`blog-cover-art blog-cover-art-${(index % 3) + 1}`} aria-hidden="true">
              <span className="blog-cover-tag">{post.tags[0] ?? 'Field Note'}</span>
              <strong className="blog-cover-headline">{post.title}</strong>
            </div>
          )}
          <span className="blog-cover-index">NOTE {String(index + 1).padStart(2, '0')} · {readMins} MIN</span>
        </div>
        <div className="blog-card-copy">
          <div className="blog-card-meta">
            {hasDate ? (
              <time dateTime={post.published_at}>
                {date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
              </time>
            ) : (
              <span>Recently</span>
            )}
            <span>{post.tags[0] ?? 'Writing'}</span>
          </div>
          <h3>{post.title}</h3>
          {post.excerpt && <p>{post.excerpt}</p>}
          {extraTags.length > 0 && (
            <div className="blog-card-tags">
              {extraTags.map((tag) => <span key={tag}>{tag}</span>)}
            </div>
          )}
          <span className="blog-read-link">Read article <span aria-hidden="true">↗</span></span>
        </div>
      </Link>
    </article>
  );
}
