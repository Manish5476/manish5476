import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { emptyContent } from '../data/seed';
import { loadContent } from '../lib/content';
import { orderByPinned, resolvePersona } from '../lib/persona';
import { track } from '../lib/track';
import { resolveActiveTheme, useThemeMode } from '../lib/useThemeMode';
import { safeHttpUrl } from '../lib/utils';
import type { PortfolioContent } from '../types';
import { ThemeToggleButton } from './ThemeToggleButton';

export function ResumePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [content, setContent] = useState<PortfolioContent>(emptyContent);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    loadContent().then((next) => {
      if (active) {
        setContent(next);
        setLoading(false);
      }
    }).catch((error: unknown) => {
      console.error('Résumé content refresh failed:', error);
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const livePersonas = useMemo(
    () => content.personas.filter(
      (item) => item.is_published && !item.is_unlisted && (!item.expires_at || Date.parse(item.expires_at) > Date.now()),
    ),
    [content.personas],
  );
  const persona = resolvePersona(slug, content.personas, content.config.active_persona_id);
  const [dark, toggleTheme] = useThemeMode(resolveActiveTheme(content, persona)?.tokens);
  const campaign = searchParams.get('c');
  const resumePdfUrl = safeHttpUrl(persona?.resume_url);

  const experiences = useMemo(
    () =>
      content.experiences.flatMap((item) => {
        const override = persona?.experience_overrides?.[item.id];
        if (override?.hidden) return [];
        return [{ ...item, bullets: override?.bullets ?? item.bullets }];
      }),
    [content.experiences, persona?.experience_overrides],
  );

  const projects = useMemo(() => {
    const visible = content.projects.filter((project) => project.is_visible);
    return persona?.pinned_project_slugs.length
      ? orderByPinned(visible, persona.pinned_project_slugs)
      : visible;
  }, [content.projects, persona?.pinned_project_slugs]);

  const skillGroups = useMemo(() => {
    const pinnedIds = persona?.pinned_skill_ids ?? [];
    const sorted = [...content.skills].sort((left, right) => {
      const leftRank = pinnedIds.indexOf(left.id);
      const rightRank = pinnedIds.indexOf(right.id);
      return (leftRank < 0 ? Number.MAX_SAFE_INTEGER : leftRank) - (rightRank < 0 ? Number.MAX_SAFE_INTEGER : rightRank);
    });
    const categories = [...new Set(sorted.map((skill) => skill.category ?? 'Core'))];
    return categories.map((category) => ({
      category,
      items: sorted.filter((skill) => (skill.category ?? 'Core') === category),
    }));
  }, [content.skills, persona?.pinned_skill_ids]);

  const publicLinks = useMemo(() => {
    const entries = [
      { label: 'GitHub', url: content.config.links.github },
      { label: 'LinkedIn', url: content.config.links.linkedin },
      { label: 'X', url: content.config.links.x },
      ...(content.config.links.custom ?? []),
    ];
    return entries.flatMap(({ label, url }) => {
      const href = safeHttpUrl(url);
      return label.trim() && href ? [{ label: label.trim(), href }] : [];
    });
  }, [content.config.links]);

  useEffect(() => {
    const brand = content.config.full_name.trim() || 'Portfolio';
    document.title = `${brand} — ${persona?.label ? `${persona.label} ` : ''}Résumé`;
    return () => { document.title = brand; };
  }, [content.config.full_name, persona?.label]);

  function trackResumeDownload() {
    void track('resume_download', { persona: slug ?? persona?.slug, campaign });
  }

  function handlePrint() {
    trackResumeDownload();
    window.print();
  }

  if (loading) {
    return (
      <main className="resume-page" aria-busy="true">
        <div className="loading-skeleton-hero">
          <div className="ui-skeleton ui-skeleton-pill" />
          <div className="ui-skeleton ui-skeleton-title" />
          <div className="ui-skeleton ui-skeleton-text" />
          <div className="ui-skeleton ui-skeleton-banner" />
        </div>
      </main>
    );
  }

  return (
    <main className="resume-page">
      <header className="case-nav resume-toolbar">
        <Link className="wordmark" to="/" aria-label={`${content.config.full_name.trim() || 'Portfolio'}, home`}>
          <span className="wordmark-dot" />
          <span className="wordmark-label">{content.config.full_name.trim() || 'Portfolio'}</span>
        </Link>
        <div className="resume-toolbar-actions">
          {livePersonas.length > 1 && (
            <label className="resume-persona-select">
              <span className="sr-only">Choose résumé persona</span>
              <select
                value={persona?.slug ?? ''}
                onChange={(event) => {
                  const nextSlug = event.target.value;
                  navigate(`/resume/${nextSlug}${campaign ? `?c=${encodeURIComponent(campaign)}` : ''}`);
                }}
              >
                {livePersonas.map((item) => (
                  <option key={item.slug} value={item.slug}>{item.label}</option>
                ))}
              </select>
            </label>
          )}
          <ThemeToggleButton dark={dark} onToggle={toggleTheme} />
          {resumePdfUrl && (
            <a
              className="button button-quiet"
              href={resumePdfUrl}
              target="_blank"
              rel="noreferrer"
              download
              onClick={trackResumeDownload}
            >
              Download PDF ↓
            </a>
          )}
          <button type="button" className="button button-primary" onClick={handlePrint}>
            Print / Save as PDF ↓
          </button>
          <Link className="text-link" to={persona?.slug ? `/for/${persona.slug}` : '/'}>Back to portfolio</Link>
        </div>
      </header>
      <article className="resume-document">
        <header className="resume-heading">
          <div>
            <h1>{content.config.full_name}</h1>
            <p>{persona?.subheadline || content.config.role_title}</p>
          </div>
          <div className="resume-contact">
            {content.config.location && <span>{content.config.location}</span>}
            {content.config.email && <a href={`mailto:${content.config.email}`}>{content.config.email}</a>}
            {publicLinks.map((link) => (
              <a key={`${link.label}-${link.href}`} href={link.href} target="_blank" rel="noreferrer">
                {link.href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
              </a>
            ))}
          </div>
        </header>

        {persona?.bio && (
          <section>
            <h2>Summary{persona.label ? ` · ${persona.label}` : ''}</h2>
            <p>{persona.bio}</p>
          </section>
        )}

        {experiences.length > 0 && (
          <section>
            <h2>Experience</h2>
            {experiences.map((item) => (
              <article className="resume-entry" key={item.id}>
                <div className="resume-entry-heading">
                  <strong>{item.role}</strong>
                  <span>{item.company}{item.location ? ` · ${item.location}` : ''}</span>
                  <small>{item.start_date ?? ''}{item.start_date && ' — '}{item.is_current ? 'Present' : item.end_date ?? ''}</small>
                </div>
                {item.bullets.length > 0 && (
                  <ul>{item.bullets.map((bullet, idx) => <li key={`${item.id}-${idx}`}>{bullet}</li>)}</ul>
                )}
              </article>
            ))}
          </section>
        )}

        {projects.length > 0 && (
          <section>
            <h2>Selected Projects</h2>
            {projects.map((project) => (
              <article className="resume-entry" key={project.id}>
                <div className="resume-entry-heading">
                  <strong>{project.title}</strong>
                  {project.role && <span>{project.role}</span>}
                  {project.year && <small>{project.year}</small>}
                </div>
                {project.tagline && <p className="resume-project-tagline">{project.tagline}</p>}
                {project.tech_stack.length > 0 && (
                  <p className="resume-project-stack">{project.tech_stack.join(' · ')}</p>
                )}
              </article>
            ))}
          </section>
        )}

        {skillGroups.length > 0 && (
          <section>
            <h2>Skills</h2>
            <div className="resume-skill-groups">
              {skillGroups.map((group) => (
                <p key={group.category}>
                  <strong>{group.category}:</strong> {group.items.map((skill) => skill.name).join(' · ')}
                </p>
              ))}
            </div>
          </section>
        )}

        {content.education.length > 0 && (
          <section>
            <h2>Education</h2>
            {content.education.map((edu) => (
              <article className="resume-entry" key={edu.id}>
                <div className="resume-entry-heading">
                  <strong>{edu.institution}</strong>
                  <span>{[edu.degree, edu.field].filter(Boolean).join(' · ')}</span>
                  {(edu.start_year || edu.end_year) && (
                    <small>{[edu.start_year, edu.end_year].filter(Boolean).join(' — ')}</small>
                  )}
                </div>
                {edu.notes && <p className="resume-project-tagline">{edu.notes}</p>}
              </article>
            ))}
          </section>
        )}

        {content.certifications.length > 0 && (
          <section>
            <h2>Certifications</h2>
            {content.certifications.map((cert) => {
              const credentialUrl = safeHttpUrl(cert.credential_url);
              return (
                <article className="resume-entry" key={cert.id}>
                  <div className="resume-entry-heading">
                    <strong>{cert.name}</strong>
                    {cert.issuer && <span>{cert.issuer}</span>}
                    {cert.issued_on && <small>{cert.issued_on}</small>}
                  </div>
                  {credentialUrl && (
                    <p className="resume-project-stack">
                      <a href={credentialUrl} target="_blank" rel="noreferrer">{credentialUrl}</a>
                    </p>
                  )}
                </article>
              );
            })}
          </section>
        )}

        <p className="resume-disclaimer">Résumé content reflects only the verified information currently available in the portfolio.</p>
      </article>
    </main>
  );
}
