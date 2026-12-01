import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { seedContent } from '../data/seed';
import { loadContent } from '../lib/content';
import { resolvePersona } from '../lib/persona';
import { safeHttpUrl } from '../lib/utils';
import type { PortfolioContent } from '../types';

export function ResumePage() {
  const { slug } = useParams();
  const [content, setContent] = useState<PortfolioContent>(seedContent);

  useEffect(() => {
    let active = true;
    loadContent().then((next) => {
      if (active) setContent(next);
    }).catch((error: unknown) => console.error('Résumé content refresh failed:', error));
    return () => { active = false; };
  }, []);

  const persona = resolvePersona(slug, content.personas, content.config.active_persona_id);

  useEffect(() => {
    document.title = `${content.config.full_name} — Résumé`;
    return () => { document.title = 'Manish — Software Engineer & Builder'; };
  }, [content.config.full_name]);

  return <main className="resume-page">
    <header className="case-nav resume-toolbar">
      <Link className="wordmark" to="/" aria-label={`${content.config.full_name.trim() || 'Portfolio'}, home`}><span className="wordmark-dot" /><span className="wordmark-label">{content.config.full_name.trim() || 'Portfolio'}</span></Link>
      <div><button className="button button-primary" onClick={() => window.print()}>Print / Save as PDF ↓</button><Link className="text-link" to="/">Back to portfolio</Link></div>
    </header>
    <article className="resume-document">
      <header className="resume-heading">
        <div><h1>{content.config.full_name}</h1><p>{content.config.role_title}</p></div>
        <div className="resume-contact">
          {content.config.location && <span>{content.config.location}</span>}
          {content.config.email && <a href={`mailto:${content.config.email}`}>{content.config.email}</a>}
          {safeHttpUrl(content.config.links.github) && <a href={safeHttpUrl(content.config.links.github)}>{safeHttpUrl(content.config.links.github)?.replace('https://', '')}</a>}
        </div>
      </header>
      {persona?.bio && <section><h2>Summary</h2><p>{persona.bio}</p></section>}
      {content.experiences.length > 0 && <section><h2>Experience</h2>
        {content.experiences.map((item) => <article className="resume-entry" key={item.id}>
          <div className="resume-entry-heading"><strong>{item.role}</strong><span>{item.company}</span><small>{item.start_date ?? ''}{item.start_date && ' — '}{item.is_current ? 'Present' : item.end_date ?? ''}</small></div>
          {item.bullets.length > 0 && <ul>{item.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}
        </article>)}
      </section>}
      {content.skills.length > 0 && <section><h2>Skills</h2><p>{content.skills.map((skill) => skill.name).join(' · ')}</p></section>}
      {content.projects.length > 0 && <section><h2>Selected Projects</h2>
        {content.projects.filter((project) => project.is_visible).map((project) => <article className="resume-entry" key={project.id}>
          <div className="resume-entry-heading"><strong>{project.title}</strong><span>{project.tagline}</span></div>
          {project.tech_stack.length > 0 && <p>{project.tech_stack.join(' · ')}</p>}
        </article>)}
      </section>}
      <p className="resume-disclaimer">Résumé content reflects only the verified information currently available in the portfolio.</p>
    </article>
  </main>;
}
