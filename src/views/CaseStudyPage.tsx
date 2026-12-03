import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MarkdownViewer } from '../components/MarkdownViewer';
import { CaseStudyLoadingSkeleton } from '../components/Skeleton';
import { emptyContent } from '../data/seed';
import { loadContent } from '../lib/content';
import { track } from '../lib/track';
import { resolveActiveTheme, useThemeMode } from '../lib/useThemeMode';
import { safeHttpUrl } from '../lib/utils';
import type { PortfolioContent, Project } from '../types';
import { ThemeToggleButton } from './ThemeToggleButton';

export function CaseStudyPage() {
  const { slug } = useParams();
  const [content, setContent] = useState<PortfolioContent>(emptyContent);
  const [loadedProject, setProject] = useState<Project | undefined>(undefined);
  const [author, setAuthor] = useState('');
  const [loading, setLoading] = useState(true);
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [previewMayBeBlocked, setPreviewMayBeBlocked] = useState(false);
  const [dark, toggleTheme] = useThemeMode(resolveActiveTheme(content)?.tokens);
  const trackedSlug = useRef<string | null>(null);

  useEffect(() => {
    setShowLivePreview(false);
    setPreviewLoaded(false);
    setPreviewMayBeBlocked(false);
    setLoading(true);
    let active = true;
    loadContent().then((next) => {
      if (!active) return;
      setContent(next);
      setProject(next.projects.find((item) => item.slug === slug));
      setAuthor(next.config.full_name);
      setLoading(false);
    }).catch((error: unknown) => {
      console.error('Project content refresh failed:', error);
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    if (!showLivePreview || previewLoaded) return;
    const timer = window.setTimeout(() => setPreviewMayBeBlocked(true), 4500);
    return () => window.clearTimeout(timer);
  }, [showLivePreview, previewLoaded]);

  useEffect(() => {
    if (!loadedProject) return;
    const previousTitle = document.title;
    const descriptionMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = descriptionMeta?.content;
    const brand = author.trim() || 'Portfolio';
    document.title = `${loadedProject.title} — ${brand}`;
    const summaryText = loadedProject.tagline?.trim()
      || [loadedProject.category, loadedProject.role].filter(Boolean).join(' · ')
      || `${loadedProject.title} project case study`;
    if (descriptionMeta) descriptionMeta.content = summaryText;
    return () => {
      document.title = previousTitle;
      if (descriptionMeta && previousDescription !== undefined) {
        descriptionMeta.content = previousDescription;
      }
    };
  }, [loadedProject, author]);

  useEffect(() => {
    if (!loadedProject?.slug || trackedSlug.current === loadedProject.slug) return;
    trackedSlug.current = loadedProject.slug;
    void track('project_open', { project: loadedProject.slug });
  }, [loadedProject?.slug]);

  const nextProject = useMemo(() => {
    if (!loadedProject) return undefined;
    const visible = content.projects.filter((item) => item.is_visible);
    if (visible.length <= 1) return undefined;
    const currentIndex = visible.findIndex((item) => item.slug === loadedProject.slug);
    if (currentIndex < 0) return visible[0];
    return visible[(currentIndex + 1) % visible.length];
  }, [content.projects, loadedProject]);

  if (loading) return <CaseStudyLoadingSkeleton />;

  if (!loadedProject) {
    return (
      <main className="not-found">
        <p className="eyebrow">PROJECT NOT FOUND</p>
        <h1>This page isn't here.</h1>
        <Link className="button button-primary" to="/work">Browse all projects</Link>
      </main>
    );
  }

  const project = loadedProject;
  const liveUrl = safeHttpUrl(project.live_url);
  const repoUrl = safeHttpUrl(project.repo_url);
  const coverUrl = safeHttpUrl(project.cover_url);
  const tagline = project.tagline?.trim();
  const category = project.category?.trim() || (project.kind === 'venture' ? 'Venture' : 'Project');
  const metrics = project.metrics.filter((metric) => metric.label.trim() && metric.value.trim());
  const galleryUrls = (project.gallery_urls ?? [])
    .map((url) => safeHttpUrl(url))
    .filter((url): url is string => Boolean(url));
  const brandName = author.trim() || 'Portfolio';

  function toggleInteractivePreview() {
    setPreviewLoaded(false);
    setPreviewMayBeBlocked(false);
    setShowLivePreview((open) => !open);
  }

  return (
    <main className="case-study-page">
      <header className="case-nav">
        <Link className="wordmark" to="/" aria-label={`${brandName}, home`}>
          <span className="wordmark-dot" />
          <span className="wordmark-label">{brandName}</span>
        </Link>
        <div className="case-nav-actions">
          <ThemeToggleButton dark={dark} onToggle={toggleTheme} />
          <Link className="text-link" to="/work">← All work</Link>
        </div>
      </header>

      <article className="case-study-content">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <ol>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/work">Work</Link></li>
            <li><span aria-current="page">{project.title}</span></li>
          </ol>
        </nav>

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
                onClick={toggleInteractivePreview}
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
                  <div className="case-showcase-label">
                    <span className="case-live-indicator" />
                    {previewLoaded ? 'LIVE PREVIEW' : previewMayBeBlocked ? 'PREVIEW BLOCKED BY SITE?' : 'CONNECTING PREVIEW…'}
                  </div>
                  <div className="case-showcase-bar-actions">
                    <button type="button" className="case-showcase-toggle" onClick={() => setShowLivePreview(false)}>
                      Show cover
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
                  onLoad={() => {
                    setPreviewLoaded(true);
                    setPreviewMayBeBlocked(false);
                  }}
                />
                {previewMayBeBlocked && (
                  <div className="case-frame-fallback" role="status">
                    <p>This site may restrict embedded previews (X-Frame-Options / CSP).</p>
                    <div className="case-project-actions">
                      <a className="button button-primary" href={liveUrl} target="_blank" rel="noreferrer">
                        Open live site in new tab ↗
                      </a>
                      <button type="button" className="button button-quiet" onClick={() => setShowLivePreview(false)}>
                        Back to cover
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : coverUrl ? (
              <>
                <img className="case-cover-image" src={coverUrl} alt={`${project.title} project cover`} />
                {liveUrl && (
                  <button
                    type="button"
                    className="case-showcase-launch"
                    onClick={() => {
                      setPreviewLoaded(false);
                      setPreviewMayBeBlocked(false);
                      setShowLivePreview(true);
                    }}
                  >
                    <span className="case-live-indicator" />
                    Interactive preview
                  </button>
                )}
              </>
            ) : (
              <div className="case-showcase-fallback">
                <span className="case-showcase-orbit case-showcase-orbit-one" aria-hidden="true" />
                <span className="case-showcase-orbit case-showcase-orbit-two" aria-hidden="true" />
                <p>{project.title}</p>
                <span>{category}</span>
                {liveUrl && (
                  <button
                    type="button"
                    className="case-showcase-launch"
                    onClick={() => {
                      setPreviewLoaded(false);
                      setPreviewMayBeBlocked(false);
                      setShowLivePreview(true);
                    }}
                  >
                    <span className="case-live-indicator" />
                    Interactive preview
                  </button>
                )}
              </div>
            )}
          </section>

          <aside className="case-overview">
            <div>
              <p className="eyebrow">PROJECT FACTS</p>
              <h2>{project.kind === 'venture' ? 'Venture overview' : 'Key details'}</h2>
            </div>
            <dl className="case-facts">
              <div>
                <dt>STATUS</dt>
                <dd><span className="case-status-dot" />{project.status.replaceAll('_', ' ')}</dd>
              </div>
              {project.role && <div><dt>ROLE</dt><dd>{project.role}</dd></div>}
              {project.year && <div><dt>YEAR</dt><dd>{project.year}</dd></div>}
              {project.team_size != null && <div><dt>TEAM</dt><dd>{project.team_size}</dd></div>}
              {project.users_count != null && <div><dt>SCALE</dt><dd>{project.users_count.toLocaleString()}</dd></div>}
            </dl>
            {metrics.length > 0 && (
              <div className="case-overview-metrics">
                {metrics.slice(0, 4).map((metric) => (
                  <div key={metric.label}>
                    <span>{metric.label}</span>
                    <strong>{metric.value}</strong>
                  </div>
                ))}
              </div>
            )}
            {liveUrl && (
              <p className="case-preview-note">
                {showLivePreview
                  ? 'If the remote host blocks embedding, open it in a dedicated tab above.'
                  : 'Cover shown by default. Switch to interactive preview to embed the live URL.'}
              </p>
            )}
          </aside>
        </div>

        {project.tech_stack.length > 0 && (
          <section className="case-tech-section">
            <p className="eyebrow">BUILT WITH</p>
            <div className="skill-chips">
              {project.tech_stack.map((tech) => <span className="skill-chip" key={tech}>{tech}</span>)}
            </div>
          </section>
        )}

        {project.case_study_md ? (
          <section className="case-story">
            <div className="case-section-heading">
              <p className="eyebrow">THE STORY</p>
              <h2>Architecture &amp; execution.</h2>
            </div>
            <div className="case-body"><MarkdownViewer content={project.case_study_md} /></div>
          </section>
        ) : (
          <p className="case-empty">Full written case study coming soon.</p>
        )}

        {galleryUrls.length > 0 && (
          <section className="case-gallery-section">
            <div className="case-section-heading">
              <p className="eyebrow">GALLERY</p>
              <h2>Closer inspection.</h2>
            </div>
            <div className="case-gallery">
              {galleryUrls.map((url) => (
                <img src={url} alt={`${project.title} project screenshot`} key={url} loading="lazy" />
              ))}
            </div>
          </section>
        )}

        {(project.architecture_md || project.retrospective_md) && (
          <section className="case-extras" aria-label="Technical breakdown">
            {project.architecture_md && (
              <details className="case-extra">
                <summary><span>Architecture</span><small>System design and data flow</small></summary>
                <MarkdownViewer content={project.architecture_md} />
              </details>
            )}
            {project.retrospective_md && (
              <details className="case-extra">
                <summary><span>Retrospective</span><small>Learnings and next steps</small></summary>
                <MarkdownViewer content={project.retrospective_md} />
              </details>
            )}
          </section>
        )}

        {(liveUrl || repoUrl || nextProject) && (
          <footer className="case-footer">
            {nextProject ? (
              <div className="case-next-wrap">
                <div>
                  <p className="eyebrow">NEXT PROJECT</p>
                  <h2>{nextProject.title}</h2>
                  {nextProject.tagline && <p className="case-next-tagline">{nextProject.tagline}</p>}
                </div>
                <div className="case-project-actions">
                  <Link className="button button-primary" to={`/work/${nextProject.slug}`}>
                    Read next case study <span aria-hidden="true">→</span>
                  </Link>
                  <Link className="button button-quiet" to="/work">All projects</Link>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <p className="eyebrow">EXPLORE MORE</p>
                  <h2>See the project in action.</h2>
                </div>
                <div className="case-project-actions">
                  {liveUrl && <a className="button button-primary" href={liveUrl} target="_blank" rel="noreferrer">Visit live project <span aria-hidden="true">↗</span></a>}
                  {repoUrl && <a className="button button-quiet" href={repoUrl} target="_blank" rel="noreferrer">View source <span aria-hidden="true">↗</span></a>}
                </div>
              </>
            )}
          </footer>
        )}
      </article>
    </main>
  );
}
