import type { CardStyleId } from '../lib/cardLayouts';
import { safeHttpUrl } from '../lib/utils';
import type { Project } from '../types';
import { ShowcaseCard, type ShowcaseStat } from './ShowcaseCard';

export function ProjectCard({
  project,
  index,
  styleVariant = 'editorial',
}: {
  project: Project;
  index: number;
  styleVariant?: CardStyleId;
}) {
  const status = project.status.replaceAll('_', ' ');
  const coverUrl = safeHttpUrl(project.cover_url);
  const liveUrl = safeHttpUrl(project.live_url);
  const tech = project.tech_stack.map((item) => item.trim()).filter(Boolean);
  const customMetrics: ShowcaseStat[] = project.metrics
    .filter((metric) => metric.label.trim() && metric.value.trim())
    .map((metric) => ({ label: metric.label.trim(), value: metric.value.trim() }));

  const fallbackStats: ShowcaseStat[] = [
    { label: 'Status', value: status },
    ...(project.year ? [{ label: 'Year', value: String(project.year) }] : []),
    ...(tech.length ? [{ label: 'Stack', value: `${tech.length} tools` }] : []),
  ];

  const stats = customMetrics.length > 0 ? customMetrics : fallbackStats;

  return (
    <ShowcaseCard
      styleVariant={styleVariant}
      href={`/work/${project.slug}`}
      title={project.title}
      subtitle={project.role?.trim() || project.category?.trim() || undefined}
      description={project.tagline?.trim() || undefined}
      kicker={project.category?.trim() || (project.kind === 'venture' ? 'Venture' : 'Project')}
      pill={project.tier}
      coverUrl={coverUrl}
      coverAlt={coverUrl ? `${project.title} preview` : ''}
      externalHref={liveUrl}
      externalLabel={`Open live site for ${project.title}`}
      ctaLabel="Case study"
      badgeText={status}
      stats={stats}
      tags={tech}
      accentIndex={index}
    />
  );
}
