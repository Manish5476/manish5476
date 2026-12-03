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

  const stats: ShowcaseStat[] = project.metrics
    .filter((metric) => metric.label.trim() && metric.value.trim())
    .slice(0, 3);

  if (stats.length < 3 && project.year) {
    stats.push({ label: 'Year', value: String(project.year) });
  }
  if (stats.length < 3 && project.tech_stack.length > 0) {
    stats.push({ label: 'Stack', value: `${project.tech_stack.length} tools` });
  }
  if (stats.length < 3) {
    stats.push({ label: 'Status', value: status });
  }

  return (
    <ShowcaseCard
      slug={project.slug}
      styleVariant={styleVariant}
      href={`/work/${project.slug}`}
      externalHref={liveUrl}
      externalLabel="Open live site"
      kicker={project.category ?? (project.kind === 'venture' ? 'Venture' : 'Project')}
      pill={project.tier}
      title={project.title}
      subtitle={project.role ?? undefined}
      description={project.tagline ?? undefined}
      coverUrl={coverUrl}
      index={index}
      status={status}
      statusKey={project.status}
      tags={project.tech_stack}
      stats={stats}
      ctaLabel="Case study"
    />
  );
}
