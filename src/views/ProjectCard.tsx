import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../lib/utils';
import type { Project } from '../types';
import { track } from '../lib/track';

export function ProjectCard({ project, index }: { project: Project; index: number }) {
  const status = project.status.replaceAll('_', ' ');
  const isVenture = project.kind === 'venture';
  const coverUrl = safeHttpUrl(project.cover_url);

  return (
    <article className={`project-card project-card-${index % 2 === 0 ? 'mint' : 'violet'}`}>
      <div className="project-card-topline">
        <span className="project-index">{String(index + 1).padStart(2, '0')} / {isVenture ? 'VENTURE' : 'PROJECT'}</span>
        <span className="status"><i aria-hidden="true" />{status}</span>
      </div>
      <div className={`project-art ${coverUrl ? 'has-project-cover' : ''}`} aria-hidden="true">
        {coverUrl ? <img className="project-art-image" src={coverUrl} alt="" loading="lazy" /> : isVenture ? (
          <div className="venture-mark"><span>APEX</span><span>∞</span></div>
        ) : (
          <div className="trip-mark">
            <span className="trip-orbit orbit-one" />
            <span className="trip-orbit orbit-two" />
            <span className="trip-center">TS</span>
          </div>
        )}
        <span className="art-caption">{project.category ?? 'INDEPENDENT BUILD'}</span>
      </div>
      <div className="project-card-copy">
        <div>
          <p className="eyebrow">{project.tier}</p>
          <h3>{project.title}</h3>
          {project.tagline && <p>{project.tagline}</p>}
        </div>
        <div className="project-detail-row">
          {project.metrics.length ? (
            project.metrics.slice(0, 2).map((metric) => (
              <div className="project-metric" key={metric.label}>
                <span>{metric.label}</span><strong>{metric.value}</strong>
              </div>
            ))
          ) : (
            <div className="project-metric proof-pending">
              <span>CASE STUDY</span><strong>Details in progress</strong>
            </div>
          )}
          <Link
            className="text-link"
            to={`/work/${project.slug}`}
            onClick={() => void track('project_open', { project: project.slug })}
            aria-label={`Read about ${project.title}`}
          >
            Explore <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
