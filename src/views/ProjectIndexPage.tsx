import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadContent } from '../lib/content';
import { resolveActiveTheme, useThemeMode } from '../lib/useThemeMode';
import { seedContent } from '../data/seed';
import type { PortfolioContent, Project } from '../types';
import { ProjectCard } from './ProjectCard';
import { ThemeToggleButton } from './ThemeToggleButton';

export function ProjectIndexPage() {
  const [content, setContent] = useState<PortfolioContent>(seedContent);
  const [projects, setProjects] = useState<Project[]>(seedContent.projects);
  const [author, setAuthor] = useState(seedContent.config.full_name);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dark, toggleTheme] = useThemeMode(resolveActiveTheme(content)?.tokens);

  useEffect(() => {
    let active = true;
    loadContent().then((next) => {
      if (!active) return;
      setContent(next);
      setProjects(next.projects.filter((project) => project.is_visible));
      setAuthor(next.config.full_name);
      setLoading(false);
    }).catch((loadError: unknown) => {
      console.error('Project archive refresh failed:', loadError);
      if (active) {
        setError('Projects could not be loaded. Please try again later.');
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `Selected work — ${author}`;
    return () => { document.title = previousTitle; };
  }, [author]);

  const filteredProjects = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return projects;
    return projects.filter((project) =>
      `${project.title} ${project.tagline ?? ''} ${project.category ?? ''} ${project.tech_stack.join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [projects, query]);

  return <main className="article-page">
    <header className="case-nav">
      <Link className="wordmark" to="/" aria-label={`${author.trim() || 'Portfolio'}, home`}>
        <span className="wordmark-dot" /><span className="wordmark-label">{author.trim() || 'Portfolio'}</span>
      </Link>
      <div className="case-nav-actions">
        <ThemeToggleButton dark={dark} onToggle={toggleTheme} />
        <Link className="text-link" to="/">← Back to portfolio</Link>
      </div>
    </header>
    <section className="section-wrap work-archive">
      <div className="section-heading">
        <div><p className="eyebrow">PROJECT ARCHIVE / SELECTED WORK</p><h1>Ideas, made tangible.</h1></div>
        <p>Every project, experiment, and venture in one place.</p>
      </div>
      <label className="search-field work-archive-search">
        <span className="sr-only">Search projects</span><span aria-hidden="true">⌕</span>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects" />
      </label>
      {loading ? <p className="admin-empty" role="status">Loading projects…</p>
        : error ? <p className="form-error" role="alert">{error}</p>
          : filteredProjects.length
            ? <div className="project-grid project-archive-grid">
              {filteredProjects.map((project, index) => <ProjectCard key={project.id} project={project} index={index} />)}
            </div>
            : <div className="blog-empty-state">
              <span className="blog-empty-mark" aria-hidden="true">M.</span>
              <p className="eyebrow">{projects.length ? 'NO MATCHES' : 'A QUIET MOMENT'}</p>
              <h2>{projects.length ? 'No projects match that search.' : 'New work is taking shape.'}</h2>
              <p>{projects.length ? 'Try another title, category, or technology.' : 'There are no published projects just yet. Check back soon.'}</p>
            </div>}
    </section>
  </main>;
}
