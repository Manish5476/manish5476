import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MarkdownViewer } from '../components/MarkdownViewer';
import { safeHttpUrl } from '../lib/utils';
import { loadContent } from '../lib/content';
import { track } from '../lib/track';
import { resolveActiveTheme, useThemeMode } from '../lib/useThemeMode';
import { seedContent } from '../data/seed';
import type { PortfolioContent, Project } from '../types';
import { ThemeToggleButton } from './ThemeToggleButton';

export function CaseStudyPage() {
  const { slug } = useParams();
  const [content, setContent] = useState<PortfolioContent>(seedContent);
  const [loadedProject, setProject] = useState<Project | undefined>(
    seedContent.projects.find((item) => item.slug === slug),
  );
  const [author, setAuthor] = useState(seedContent.config.full_name);
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [dark, toggleTheme] = useThemeMode(resolveActiveTheme(content)?.tokens);
  const trackedSlug = useRef<string | null>(null);

  useEffect(() => {
    setShowLivePreview(false);
    let active = true;
    loadContent().then((next) => {
      if (!active) return;
      setContent(next);
      setProject(next.projects.find((item) => item.slug === slug));
      setAuthor(next.config.full_name);
    }).catch((error: unknown) => console.error('Project content refresh failed:', error));
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    if (!loadedProject) return;
    const previousTitle = document.title;
    document.title = `${loadedProject.title} — ${author.trim() || 'Portfolio'}`;
    return () => { document.title = previousTitle; };
  }, [loadedProject, author]);

  useEffect(() => {
    if (!loadedProject?.slug || trackedSlug.current === loadedProject.slug) return;
    trackedSlug.current = loadedProject.slug;
    void track('project_open', { project: loadedProject.slug });
  }, [loadedProject?.slug]);

  if (!loadedProject) {
    return (
      <main className="not-found">
        <p className="eyebrow">PROJECT NOT FOUND</p>
        <h1>This page isn't here.</h1>
        <Link to="/">Back to portfolio</Link>
      </main>
    );
  }

  const normalizeProjectKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  const loadedProjectKey = normalizeProjectKey(loadedProject.slug);
  const loadedTitleKey = normalizeProjectKey(loadedProject.title);
  const seedProject = seedContent.projects.find((item) =>
    normalizeProjectKey(item.slug) === loadedProjectKey ||
    normalizeProjectKey(item.title) === loadedTitleKey,
  );
  const taglineContainsFormHelp = /paste the full website address|slug above is only used|short description|reviewers accurate context|project details/i.test(loadedProject.tagline ?? '');
  const project = taglineContainsFormHelp && seedProject
    ? { ...loadedProject, ...seedProject, live_url: loadedProject.live_url ?? seedProject.live_url }
    : loadedProject;
  const liveUrl = safeHttpUrl(project.live_url);
  const repoUrl = safeHttpUrl(project.repo_url);
  const coverUrl = safeHttpUrl(project.cover_url);
  const tagline = taglineContainsFormHelp ? seedProject?.tagline : project.tagline?.trim();
  const category = project.category?.trim().length && project.category.trim().length > 1
    ? project.category
    : seedProject?.category ?? 'Selected project';
  const metrics = project.metrics.filter((metric) => metric.label.trim() && metric.value.trim());
  const brandName = author.trim() || 'Portfolio';

  return (
    <main className="case-study-page">
      <header className="case-nav">
        <Link className="wordmark" to="/" aria-label={`${brandName}, home`}>
          <span className="wordmark-dot" />
          <span className="wordmark-label">{brandName}</span>
        </Link>
        <div className="case-nav-actions">
          <ThemeToggleButton dark={dark} onToggle={toggleTheme} />
          <Link className="text-link" to="/#work">← Back to work</Link>
        </div>
      </header>
      <article className="case-study-content">
        <div className="case-project-heading">
          <div className="case-project-heading-copy">
            <p className="eyebrow">{category}</p>
            <h1>{project.title}<span>.</span></h1>
            {tagline && <p className="case-lede">{tagline}</p>}
          </div>
          <div className="case-project-actions">
            {liveUrl && (
              <a className="button button-primary" href={liveUrl} target="_blank" rel="noreferrer">
                Visit live project <span aria-hidden="true">↗</span>
              </a>
            )}
            {liveUrl && (
              <button
                type="button"
                className="button button-quiet"
                aria-pressed={showLivePreview}
                onClick={() => setShowLivePreview((open) => !open)}
              >
                {showLivePreview ? 'Show cover preview' : 'Interactive preview'}
              </button>
            )}
            {repoUrl && (
              <a className="button button-quiet" href={repoUrl} target="_blank" rel="noreferrer">
                View source <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
        </div>

        <div className="case-feature-grid">
          <section className={`case-showcase ${liveUrl && showLivePreview ? 'has-live-preview' : ''}`} aria-label={`${project.title} project preview`}>
            {liveUrl && showLivePreview ? (
              <>
                <div className="case-showcase-bar">
                  <div className="case-showcase-label"><span className="case-live-indicator" />LIVE PREVIEW</div>
                  <div className="case-showcase-bar-actions">
                    <button type="button" className="case-showcase-toggle" onClick={() => setShowLivePreview(false)}>
                      Close preview
                    </button>
                    <a className="case-showcase-toggle" href={liveUrl} target="_blank" rel="noreferrer">
                      Open tab ↗
                    </a>
                  </div>
                </div>
                <iframe
                  className="case-live-frame"
                  src={liveUrl}
                  title={`${project.title} live preview`}
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  allow="fullscreen"
                />
              </>
            ) : coverUrl ? (
              <>
                <img className="case-cover-image" src={coverUrl} alt={`${project.title} project cover`} />
                {liveUrl && (
                  <button
                    type="button"
                    className="case-showcase-launch"
                    onClick={() => setShowLivePreview(true)}
                  >
                    <span className="case-live-indicator" />
                    Preview live site
                  </button>
                )}
              </>
            ) : (
              <div className="case-showcase-fallback">
                <span className="case-showcase-orbit case-showcase-orbit-one" />
                <span className="case-showcase-orbit case-showcase-orbit-two" />
                <p>{project.title}</p>
                <span>{category}</span>
                {liveUrl && (
                  <button
                    type="button"
                    className="case-showcase-launch"
                    onClick={() => setShowLivePreview(true)}
                  >
                    <span className="case-live-indicator" />
                    Preview live site
                  </button>
                )}
              </div>
            )}
          </section>

          <aside className="case-overview">
            <div>
              <p className="eyebrow">PROJECT OVERVIEW</p>
              <h2>{project.kind === 'venture' ? 'A venture in progress' : 'Built for real-world workflows'}</h2>
            </div>
            <dl className="case-facts">
              <div><dt>STATUS</dt><dd><span className="case-status-dot" />{project.status.replaceAll('_', ' ')}</dd></div>
              {project.role && <div><dt>MY ROLE</dt><dd>{project.role}</dd></div>}
              {project.year && <div><dt>YEAR</dt><dd>{project.year}</dd></div>}
              {project.team_size != null && <div><dt>TEAM</dt><dd>{project.team_size}</dd></div>}
              {project.users_count != null && <div><dt>USERS / SCALE</dt><dd>{project.users_count.toLocaleString()}</dd></div>}
            </dl>
            {metrics.length > 0 && (
              <div className="case-overview-metrics">
                {metrics.slice(0, 2).map((metric) => (
                  <div key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong></div>
                ))}
              </div>
            )}
            {liveUrl && (
              <p className="case-preview-note">
                {showLivePreview
                  ? 'If the embedded site blocks framing, use “Open tab” or “Visit live project”.'
                  : 'Click “Interactive preview” above to embed the live site, or open it in a new tab.'}
              </p>
            )}
          </aside>
        </div>

        {project.tech_stack.length > 0 && (
          <section className="case-tech-section">
            <p className="eyebrow">BUILT WITH</p>
            <div className="skill-chips">{project.tech_stack.map((tech) => <span className="skill-chip" key={tech}>{tech}</span>)}</div>
          </section>
        )}

        {project.case_study_md ? (
          <section className="case-story">
            <div className="case-section-heading"><p className="eyebrow">THE STORY</p><h2>Thoughtfully built, end to end.</h2></div>
            <div className="case-body"><MarkdownViewer content={project.case_study_md} /></div>
          </section>
        ) : <p className="case-empty">Project story coming soon.</p>}

        {project.gallery_urls?.length ? (
          <section className="case-gallery-section">
            <div className="case-section-heading"><p className="eyebrow">IN THE PRODUCT</p><h2>A closer look.</h2></div>
            <div className="case-gallery">
              {project.gallery_urls
                .map((url) => safeHttpUrl(url))
                .filter((url): url is string => Boolean(url))
                .map((url) => <img src={url} alt={`${project.title} project detail`} key={url} loading="lazy" />)}
            </div>
          </section>
        ) : null}

        {(project.architecture_md || project.retrospective_md) && (
          <section className="case-extras" aria-label="Additional project details">
            {project.architecture_md && (
              <details className="case-extra">
                <summary><span>Architecture</span><small>System design and data flow</small></summary>
                <MarkdownViewer content={project.architecture_md} />
              </details>
            )}
            {project.retrospective_md && (
              <details className="case-extra">
                <summary><span>Retrospective</span><small>Improvements and lessons</small></summary>
                <MarkdownViewer content={project.retrospective_md} />
              </details>
            )}
          </section>
        )}

        {(liveUrl || repoUrl) && (
          <footer className="case-footer">
            <div><p className="eyebrow">WANT TO EXPLORE?</p><h2>See the project for yourself.</h2></div>
            <div className="case-project-actions">
              {liveUrl && <a className="button button-primary" href={liveUrl} target="_blank" rel="noreferrer">Visit live project <span aria-hidden="true">↗</span></a>}
              {repoUrl && <a className="button button-quiet" href={repoUrl} target="_blank" rel="noreferrer">View source <span aria-hidden="true">↗</span></a>}
            </div>
          </footer>
        )}
      </article>
    </main>
  );
}
