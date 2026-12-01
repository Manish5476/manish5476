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
}: {
  post: BlogPost;
  index: number;
  styleVariant?: CardStyleId;
}) {
  const coverUrl = safeHttpUrl(post.cover_url);
  const date = new Date(post.published_at);
  const hasDate = !Number.isNaN(date.getTime());
  const shortDate = hasDate
    ? date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    : 'Recent';
  const readMins = estimateReadingMinutes(post.body_md);
  const primaryTag = post.tags[0]?.trim() || 'Article';

  const stats: ShowcaseStat[] = [
    { label: 'Read time', value: `${readMins} min` },
    { label: 'Published', value: shortDate },
    { label: 'Topic', value: primaryTag },
  ];

  return (
    <ShowcaseCard
      styleVariant={styleVariant}
      href={`/blog/${post.slug}`}
      title={post.title}
      subtitle={shortDate}
      description={post.excerpt?.trim() || undefined}
      kicker={primaryTag}
      pill={`${readMins} min read`}
      coverUrl={coverUrl}
      coverAlt={post.cover_alt || post.title}
      ctaLabel="Read post"
      badgeText={`NOTE ${String(index + 1).padStart(2, '0')}`}
      stats={stats}
      tags={post.tags.slice(1)}
      accentIndex={index}
    />
  );
}
