import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../lib/utils';
import type { Project } from '../types';

const MAX_TECH_CHIPS = 4;

export function ProjectCard({ project, index }: { project: Project; index: number }) {
  const status = project.status.replaceAll('_', ' ');
  const isVenture = project.kind === 'venture';
  const coverUrl = safeHttpUrl(project.cover_url);
  const liveUrl = safeHttpUrl(project.live_url);
  const tech = project.tech_stack.map((item) => item.trim()).filter(Boolean);
  const extraTech = Math.max(0, tech.length - MAX_TECH_CHIPS);
  const metrics = project.metrics.filter((metric) => metric.label.trim() && metric.value.trim()).slice(0, 2);

  return (
    <article className={`project-card project-card-${index % 2 === 0 ? 'mint' : 'violet'}`}>
      <div className={`project-art ${coverUrl ? 'has-project-cover' : ''}`}>
        {coverUrl ? (
          <img className="project-art-image" src={coverUrl} alt="" loading="lazy" />
        ) : (
          <div className="project-art-studio" aria-hidden="true">
            <span className="project-art-kicker">{project.category ?? 'INDEPENDENT BUILD'}</span>
            <strong className="project-art-title">{project.title}</strong>
            {project.year && <span className="project-art-year">{project.year}</span>}
          </div>
        )}
        <div className="project-art-badges">
          <span className="status" data-status={project.status}><i aria-hidden="true" />{status}</span>
          <span className="project-tier-pill">{project.tier}</span>
        </div>
      </div>

      <div className="project-card-copy">
        <div className="project-card-head">
          <div className="project-card-meta">
            <span className="project-index">{String(index + 1).padStart(2, '0')} · {isVenture ? 'VENTURE' : 'PROJECT'}</span>
            {project.category && <span>{project.category}</span>}
          </div>
          <h3>{project.title}</h3>
          {project.tagline && <p className="project-tagline">{project.tagline}</p>}
          {tech.length > 0 && (
            <ul className="project-tech" aria-label="Technologies used">
              {tech.slice(0, MAX_TECH_CHIPS).map((item) => <li key={item}>{item}</li>)}
              {extraTech > 0 && <li className="project-tech-more">+{extraTech}</li>}
            </ul>
          )}
        </div>

        <div className="project-detail-row">
          {metrics.length > 0 ? (
            <div className="project-metrics-inline">
              {metrics.map((metric) => (
                <div className="project-metric" key={metric.label}>
                  <span>{metric.label}</span>
                  <strong>{metric.value}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="project-metric">
              <span>{project.role ? 'ROLE' : 'STATUS'}</span>
              <strong>{project.role ? project.role.split('—')[0].trim() : status}</strong>
            </div>
          )}
          <div className="project-card-actions">
            {liveUrl && (
              <a
                className="project-ext-link"
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open live site for ${project.title}`}
              >
                Live ↗
              </a>
            )}
            <Link
              className="text-link project-card-link"
              to={`/work/${project.slug}`}
              aria-label={`Read case study for ${project.title}`}
            >
              Case study <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
