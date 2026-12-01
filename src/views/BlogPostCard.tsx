import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../lib/utils';
import type { BlogPost } from '../types';

export function BlogPostCard({ post, index }: { post: BlogPost; index: number }) {
  const coverUrl = safeHttpUrl(post.cover_url);
  const date = new Date(post.published_at);
  const hasDate = !Number.isNaN(date.getTime());
  const initial = (Array.from(post.title.trim())[0] ?? 'M').toUpperCase();
  const extraTags = post.tags.slice(1, 3);

  return <article className="blog-card">
    <Link className="blog-card-link" to={`/blog/${post.slug}`} aria-label={`Read ${post.title}`}>
      <div className="blog-card-cover">
        {coverUrl
          ? <img src={coverUrl} alt={post.cover_alt || post.title} loading="lazy" />
          : <div className={`blog-cover-art blog-cover-art-${(index % 3) + 1}`} aria-hidden="true"><span>{initial}.</span></div>}
        <span className="blog-cover-index">NOTE / {String(index + 1).padStart(2, '0')}</span>
      </div>
      <div className="blog-card-copy">
        <div className="blog-card-meta">
          {hasDate
            ? <time dateTime={post.published_at}>{date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</time>
            : <span>Recently</span>}
          <span>{post.tags[0] ?? 'Writing'}</span>
        </div>
        <h3>{post.title}</h3>
        {post.excerpt && <p>{post.excerpt}</p>}
        {extraTags.length > 0 && <div className="blog-card-tags">{extraTags.map((tag) => <span key={tag}>{tag}</span>)}</div>}
        <span className="blog-read-link">Read the story <span aria-hidden="true">↗</span></span>
      </div>
    </Link>
  </article>;
}
// import { Link } from 'react-router-dom';

// import { safeHttpUrl } from '../lib/utils';
// import type { BlogPost } from '../types';

// export function BlogPostCard({ post, index }: { post: BlogPost; index: number }) {
//   const coverUrl = safeHttpUrl(post.cover_url);
//   const date = new Date(post.published_at);

//   return <article className="blog-card">
//     <Link className="blog-card-link" to={`/blog/${post.slug}`} aria-label={`Read ${post.title}`}>
//       <div className="blog-card-cover">
//         {coverUrl
//           ? <img src={coverUrl} alt={post.cover_alt || post.title} loading="lazy" />
//           : <div className={`blog-cover-art blog-cover-art-${(index % 3) + 1}`} aria-hidden="true"><span>M.</span></div>}
//         <span className="blog-cover-index">NOTE / {String(index + 1).padStart(2, '0')}</span>
//       </div>
//       <div className="blog-card-copy">
//         <div className="blog-card-meta">
//           <time dateTime={post.published_at}>{Number.isNaN(date.getTime()) ? 'Recently' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</time>
//           <span>{post.tags[0] ?? 'Writing'}</span>
//         </div>
//         <h3>{post.title}</h3>
//         <p>{post.excerpt}</p>
//         {post.tags.length > 1 && <div className="blog-card-tags">{post.tags.slice(1, 3).map((tag) => <span key={tag}>{tag}</span>)}</div>}
//         <span className="blog-read-link">Read the story <span aria-hidden="true">↗</span></span>
//       </div>
//     </Link>
//   </article>;
// }
