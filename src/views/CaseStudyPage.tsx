import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import { safeHttpUrl } from '../lib/utils';
import { loadContent } from '../lib/content';
import { seedContent } from '../data/seed';
import type { Project } from '../types';

export function CaseStudyPage() {
  const { slug } = useParams();
  const [project, setProject] = useState<Project | undefined>(
    seedContent.projects.find((item) => item.slug === slug),
  );

  useEffect(() => {
    let active = true;
    loadContent().then((content) => {
      if (active) setProject(content.projects.find((item) => item.slug === slug));
    }).catch((error: unknown) => console.error('Project content refresh failed:', error));
    return () => { active = false; };
  }, [slug]);

  if (!project) return <main className="not-found"><p className="eyebrow">PROJECT NOT FOUND</p><h1>This page isn't here.</h1><Link to="/">Back to portfolio</Link></main>;

  return <main className="case-study-page">
    <header className="case-nav"><Link className="wordmark" to="/"><span className="wordmark-dot" />M.</Link><Link className="text-link" to="/#work">← Back to work</Link></header>
    <article className="case-study-content section-wrap">
      <p className="eyebrow">CASE FILE / {project.category ?? 'INDEPENDENT BUILD'}</p>
      <h1>{project.title}<span>.</span></h1>
      <p className="case-lede">{project.tagline}</p>
      <div className="case-meta">
        <div><span>STATUS</span><strong>{project.status.replaceAll('_', ' ')}</strong></div>
        {project.role && <div><span>ROLE</span><strong>{project.role}</strong></div>}
        {project.year && <div><span>YEAR</span><strong>{project.year}</strong></div>}
        {project.team_size && <div><span>TEAM</span><strong>{project.team_size}</strong></div>}
        {project.users_count && <div><span>USERS / SCALE</span><strong>{project.users_count.toLocaleString()}</strong></div>}
      </div>
      <div className="case-art">{safeHttpUrl(project.cover_url) && <img src={safeHttpUrl(project.cover_url)} alt={`${project.title} project cover`} />}
        <span>{project.kind === 'venture' ? 'A∞' : 'TS'}</span><small>PROJECT STUDY / 0{project.sort_order + 1}</small></div>
      {project.case_study_md ? <div className="case-body markdown-body"><ReactMarkdown rehypePlugins={[rehypeSanitize]}>{project.case_study_md}</ReactMarkdown></div> :
        <div className="case-placeholder"><p className="eyebrow">DETAILS BEING PREPARED</p><h2>The work deserves a proper story.</h2><p>This page will grow to include the context, decisions, architecture, and outcomes behind {project.title}. No results or claims are shown until they can be verified.</p></div>}
      {project.architecture_md && <section className="case-body markdown-body"><p className="eyebrow">ARCHITECTURE</p><ReactMarkdown rehypePlugins={[rehypeSanitize]}>{project.architecture_md}</ReactMarkdown></section>}
      {project.retrospective_md && <section className="case-body markdown-body"><p className="eyebrow">RETROSPECTIVE</p><ReactMarkdown rehypePlugins={[rehypeSanitize]}>{project.retrospective_md}</ReactMarkdown></section>}
      {project.gallery_urls?.length ? <div className="case-gallery">{project.gallery_urls.map((url) => safeHttpUrl(url)).filter((url): url is string => Boolean(url)).map((url) => <img src={url} alt={`${project.title} project detail`} key={url} loading="lazy" />)}</div> : null}
      {project.tech_stack.length > 0 && <div className="skill-chips">{project.tech_stack.map((tech) => <span className="skill-chip" key={tech}>{tech}</span>)}</div>}
      <div className="case-links">
        {safeHttpUrl(project.live_url) && <a className="button button-primary" href={safeHttpUrl(project.live_url)} target="_blank" rel="noreferrer">View live project ↗</a>}
        {safeHttpUrl(project.repo_url) && <a className="button button-quiet" href={safeHttpUrl(project.repo_url)} target="_blank" rel="noreferrer">View source ↗</a>}
      </div>
    </article>
  </main>;
}
