import type { CardStyleId } from '../lib/cardLayouts';
import { safeHttpUrl } from '../lib/utils';
import type { BlogPost } from '../types';
import { ShowcaseCard, type ShowcaseStat } from './ShowcaseCard';

function estimateReadingMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function BlogPostCard({
  post,
  index,
  styleVariant = 'editorial',
  featured = false,
}: {
  post: BlogPost;
  index: number;
  styleVariant?: CardStyleId;
  featured?: boolean;
}) {
  const coverUrl = safeHttpUrl(post.cover_url);
  const date = new Date(post.published_at);
  const hasDate = !Number.isNaN(date.getTime());
  const shortDate = hasDate
    ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : 'Recent';
  const readMins = estimateReadingMinutes(post.body_md);

  const stats: ShowcaseStat[] = [
    { label: 'Read time', value: `${readMins} min` },
    { label: 'Published', value: shortDate },
    { label: 'Topic', value: post.tags[0] ?? 'Article' },
  ];

  return (
    <ShowcaseCard
      slug={post.slug}
      styleVariant={styleVariant}
      featured={featured}
      href={`/blog/${post.slug}`}
      kicker={post.tags[0] ?? 'Field Note'}
      pill={`${readMins} min read`}
      title={post.title}
      subtitle={shortDate}
      description={post.excerpt ?? undefined}
      coverUrl={coverUrl}
      coverAlt={post.cover_alt || post.title}
      index={index}
      tags={post.tags}
      stats={stats}
      ctaLabel="Read article"
    />
  );
}
