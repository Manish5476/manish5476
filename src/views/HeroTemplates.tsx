import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { HeroLayoutId } from '../lib/heroLayouts';
import { safeHttpUrl } from '../lib/utils';
import type { BlogPost, Persona, PortfolioContent, Project } from '../types';

export type HeroProps = {
  layout: HeroLayoutId;
  content: PortfolioContent;
  persona: Persona | undefined;
  projects: Project[];
  blogPosts: BlogPost[];
  isCustomPersona: boolean;
  campaign: string | null;
  totalSections: number;
  dark: boolean;
  onThemeToggle: () => void;
  onContactOpen: () => void;
};

function formatIndex(index: number) {
  return String(index).padStart(2, '0');
}

function scrollToWork(event: React.MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  document.getElementById('work')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function getPublicLinks(links: PortfolioContent['config']['links']) {
  const entries = [
    { label: 'GitHub', url: links.github },
    { label: 'LinkedIn', url: links.linkedin },
    { label: 'X', url: links.x },
    ...(links.custom ?? []),
  ];
  return entries.flatMap(({ label, url }) => {
    const href = safeHttpUrl(url);
    return label.trim() && href ? [{ label: label.trim(), url: href }] : [];
  });
}

function IdentityCard({
  name,
  role,
  availability,
  links,
  avatarUrl,
}: {
  name: string;
  role: string;
  availability: string;
  links: PortfolioContent['config']['links'];
  avatarUrl?: string | null;
}) {
  const [flipped, setFlipped] = useState(false);
  const [focusedBack, setFocusedBack] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const flipControl = useRef<HTMLButtonElement>(null);
  const isFlipped = flipped || focusedBack;
  const publicLinks = getPublicLinks(links);
  const nameWords = name.trim().split(/\s+/).filter(Boolean);
  const initial = name.trim().charAt(0).toUpperCase() || 'P';
  const markInitials = nameWords.length >= 2
    ? `${nameWords[0][0]}${nameWords[nameWords.length - 1][0]}`.toUpperCase()
    : name.trim().slice(0, 2).toUpperCase() || 'PF';

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || !shellRef.current) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const rect = shellRef.current.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;

    const rotateY = (px - 0.5) * 18;
    const rotateX = (py - 0.5) * -18;

    shellRef.current.classList.add('is-tilting');
    shellRef.current.style.setProperty('--rx', `${rotateX.toFixed(2)}deg`);
    shellRef.current.style.setProperty('--ry', `${rotateY.toFixed(2)}deg`);
    shellRef.current.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    shellRef.current.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  }, []);

  const handlePointerLeave = useCallback(() => {
    if (!shellRef.current) return;
    shellRef.current.classList.remove('is-tilting');
    shellRef.current.style.setProperty('--rx', '0deg');
    shellRef.current.style.setProperty('--ry', '0deg');
    shellRef.current.style.setProperty('--mx', '50%');
    shellRef.current.style.setProperty('--my', '50%');
  }, []);

  return (
    <div className="identity-wrapper">
      <div
        ref={shellRef}
        className={`identity-shell ${isFlipped ? 'is-flipped' : ''}`}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onFocusCapture={(event) => {
          if (event.target instanceof HTMLElement && event.target.closest('.identity-back')) {
            setFocusedBack(true);
          }
        }}
        onBlurCapture={(event) => {
          if (event.target instanceof HTMLElement && event.target.closest('.identity-back')) {
            const nextTarget = event.relatedTarget;
            if (!(nextTarget instanceof HTMLElement) || !nextTarget.closest('.identity-back')) {
              setFocusedBack(false);
            }
          }
        }}
      >
        <div className="identity-card">
          <div className="identity-face identity-front" aria-hidden={isFlipped}>
            <div className="card-glass-shape" aria-hidden="true" />
            <div className="identity-glare" aria-hidden="true" />
            <div className="identity-top">
              <span className="identity-chip">DIGITAL BUILDER</span>
              {availability.trim() && (
                <span className="identity-live" title={availability}>
                  <i aria-hidden="true" />
                  <span>{availability}</span>
                </span>
              )}
            </div>
            {avatarUrl ? (
              <img className="identity-front-photo" src={avatarUrl} alt="" />
            ) : (
              <div className="identity-monogram" aria-hidden="true">
                {initial}
                <span>.</span>
              </div>
            )}
            <div className="identity-bottom">
              <div>
                <span className="identity-label">NAME / ROLE</span>
                <strong>{name.trim() || 'Portfolio'}</strong>
                {role.trim() && <span>{role.split('·')[0].trim()}</span>}
              </div>
              <span className="identity-mark">
                {markInitials}
              </span>
            </div>
            <button
              className="identity-face-trigger"
              type="button"
              tabIndex={isFlipped ? -1 : 0}
              aria-label={`Flip ${name}'s identity card`}
              onClick={(event) => {
                setFlipped(true);
                if (event.detail === 0) requestAnimationFrame(() => flipControl.current?.focus());
              }}
            />
          </div>
          <div className="identity-face identity-back" aria-hidden={!isFlipped}>
            <div className="identity-glare" aria-hidden="true" />
            <div className="identity-top">
              <span className="identity-chip">PROFILE / 002</span>
              <span>↗</span>
            </div>
            {avatarUrl ? (
              <img className="identity-avatar" src={avatarUrl} alt={`${name} profile`} />
            ) : (
              <div className="contact-orbit" aria-hidden="true">
                <span>{initial}</span>
              </div>
            )}
            {publicLinks.length > 0 && (
              <div className="identity-links">
                <span className="identity-label">FIND ME ON THE INTERNET</span>
                {publicLinks.map((link, index) => (
                  <a
                    href={link.url}
                    key={`${link.label}-${link.url}-${index}`}
                    tabIndex={isFlipped ? 0 : -1}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {link.label} <span>↗</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <button
        ref={flipControl}
        type="button"
        className="flip-control"
        onClick={() => {
          setFocusedBack(false);
          setFlipped(!isFlipped);
        }}
        aria-pressed={isFlipped}
      >
        {isFlipped ? '↶ Back to identity' : '↻ Tilt to inspect · Tap to flip'}
      </button>
    </div>
  );
}

function SpatialHero({ content, persona, isCustomPersona, campaign, totalSections }: HeroProps) {
  const roles = content.config.role_title.split('·').map((item) => item.trim()).filter(Boolean);
  const resumePath = `/resume/${persona?.slug ?? 'engineer'}${campaign ? `?c=${encodeURIComponent(campaign)}` : ''}`;

  return (
    <section className="hero section-wrap" id="top">
      <div className="hero-copy">
        <div className="hero-eyebrow-row">
          {(roles.length > 0 || content.config.full_name.trim()) && (
            <p className="eyebrow">
              {(roles.length ? roles.slice(0, 2) : [content.config.full_name.trim()]).map((roleItem, idx) => (
                <span key={roleItem}>
                  {idx > 0 && <span className="eyebrow-separator"> / </span>}
                  {roleItem.toUpperCase()}
                </span>
              ))}
            </p>
          )}
          {isCustomPersona && persona?.label && (
            <span className="persona-badge">TAILORED FOR · {persona.label.toUpperCase()}</span>
          )}
        </div>
        <h1>{persona?.headline || content.config.role_title || content.config.full_name}</h1>
        {persona?.subheadline && <p className="hero-lede">{persona.subheadline}</p>}
        {persona?.bio && <p className="hero-description">{persona.bio}</p>}
        <div className="hero-cta-row">
          <a className="button button-primary" href="#work" onClick={scrollToWork}>
            Explore selected work <span aria-hidden="true">↓</span>
          </a>
          <Link className="button button-quiet" to={resumePath}>
            Printable résumé <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className="hero-footnote">
          <span className="scroll-indicator" />
          SCROLL TO EXPLORE <span>01 — {formatIndex(Math.max(1, totalSections))}</span>
        </div>
      </div>
      <div className="hero-aside">
        <div className="card-stage">
          <div className="stage-ring stage-ring-one" aria-hidden="true" />
          <div className="stage-ring stage-ring-two" aria-hidden="true" />
          <IdentityCard
            name={content.config.full_name}
            role={content.config.role_title}
            availability={content.config.availability}
            links={content.config.links}
            avatarUrl={safeHttpUrl(content.config.avatar_url)}
          />
          <span className="stage-note note-top">FIG. 01 — IDENTITY</span>
          <span className="stage-note note-bottom">DESIGNED TO BUILD</span>
        </div>
        <div className="role-list">
          {roles.map((role, index) => (
            <span key={role}>
              <b>{formatIndex(index + 1)}</b>
              {role}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function OrbitalHero({ content, persona, projects, blogPosts, isCustomPersona, campaign }: HeroProps) {
  const avatarUrl = safeHttpUrl(content.config.avatar_url);
  const initial = content.config.full_name.trim().charAt(0).toUpperCase() || 'P';
  const resumePath = `/resume/${persona?.slug ?? 'default'}${campaign ? `?c=${encodeURIComponent(campaign)}` : ''}`;
  const roles = content.config.role_title.split('·').map((item) => item.trim()).filter(Boolean);
  const featured = projects[0];
  const latestPost = blogPosts[0];
  const eyebrowParts = [content.config.full_name.trim(), content.config.availability.trim()].filter(Boolean);

  return (
    <section className="hero-orbital section-wrap" id="top">
      <div className="hero-orbital-header">
        <div className="hero-eyebrow-row hero-orbital-eyebrows">
          {eyebrowParts.length > 0 && <p className="eyebrow">{eyebrowParts.join(' · ').toUpperCase()}</p>}
          {isCustomPersona && persona?.label && (
            <span className="persona-badge">TAILORED FOR · {persona.label.toUpperCase()}</span>
          )}
        </div>
        <h1>{persona?.headline?.trim() || content.config.full_name.trim() || 'Portfolio'}</h1>
        {(persona?.subheadline?.trim() || content.config.role_title.trim() || persona?.bio?.trim()) && (
          <p className="hero-orbital-sub">
            {[persona?.subheadline?.trim() || content.config.role_title.trim(), persona?.bio?.trim()].filter(Boolean).join(' — ')}
          </p>
        )}
        <div className="hero-cta-row hero-orbital-actions">
          <a className="button button-primary" href="#work" onClick={scrollToWork}>
            Explore selected work <span aria-hidden="true">→</span>
          </a>
          <Link className="button button-quiet" to={resumePath}>
            Printable résumé <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>

      <div className="hero-orbital-stage">
        <div className="hero-orbital-arc" aria-hidden="true" />
        <Link className="orbital-float orbital-float-left" to={featured ? `/work/${featured.slug}` : '/work'}>
          <span className="orbital-float-badge">✦</span>
          <strong>{featured ? featured.title : 'Work Archive'}</strong>
          {featured?.tagline && <small>{featured.tagline}</small>}
        </Link>

        <div className="orbital-centerpiece">
          {avatarUrl ? (
            <img src={avatarUrl} alt={content.config.full_name || 'Profile'} />
          ) : (
            <div className="orbital-monogram" aria-hidden="true">{initial}<span>.</span></div>
          )}
          <div className="orbital-pill-cluster">
            {roles.slice(0, 3).map((role, index) => (
              <span className={`orbital-chip orbital-chip-${index + 1}`} key={role}>
                <b>{formatIndex(index + 1)}</b> {role}
              </span>
            ))}
          </div>
        </div>

        <Link className="orbital-float orbital-float-right" to={latestPost ? `/blog/${latestPost.slug}` : '/blog'}>
          <span className="orbital-float-badge">✎</span>
          <strong>{latestPost ? latestPost.title : `${content.skills.length} Skills & Tools`}</strong>
          <small>{latestPost?.excerpt || content.skills.slice(0, 4).map((s) => s.name).join(' · ')}</small>
        </Link>
      </div>

      <div className="hero-orbital-footer">
        <span>
          {[content.config.location?.trim(), `${projects.length} visible ${projects.length === 1 ? 'project' : 'projects'}`]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {content.config.availability.trim() && <span>{content.config.availability}</span>}
      </div>
    </section>
  );
}

function AgencyHero({ content, persona, projects, blogPosts, isCustomPersona, campaign }: HeroProps) {
  const avatarUrl = safeHttpUrl(content.config.avatar_url);
  const initial = content.config.full_name.trim().charAt(0).toUpperCase() || 'P';
  const resumePath = `/resume/${persona?.slug ?? 'default'}${campaign ? `?c=${encodeURIComponent(campaign)}` : ''}`;
  const roles = content.config.role_title.split('·').map((item) => item.trim()).filter(Boolean);
  const spotlight = projects[0];
  const rawHeadline = persona?.headline?.trim() || content.config.full_name.trim() || 'Portfolio';
  const headlineWords = rawHeadline.split(/\s+/);
  const splitAt = Math.max(1, Math.ceil(headlineWords.length / 2));
  const leadHeadline = headlineWords.slice(0, splitAt).join(' ');
  const accentHeadline = headlineWords.slice(splitAt).join(' ');
  const agencyDesc = persona?.bio?.trim() || persona?.subheadline?.trim() || content.config.role_title.trim();

  return (
    <section className="hero-agency section-wrap" id="top">
      <div className="hero-agency-copy">
        <div className="hero-eyebrow-row">
          {content.config.availability.trim() && (
            <span className="agency-pill"><i aria-hidden="true" /> {content.config.availability}</span>
          )}
          {isCustomPersona && persona?.label && (
            <span className="persona-badge">FOR · {persona.label.toUpperCase()}</span>
          )}
        </div>
        <h1>
          {leadHeadline} {accentHeadline && <em>{accentHeadline}</em>}
        </h1>
        {agencyDesc && <p className="hero-description">{agencyDesc}</p>}
        <div className="hero-cta-row">
          <a className="button button-primary" href="#work" onClick={scrollToWork}>
            Explore selected work <span aria-hidden="true">→</span>
          </a>
          <Link className="button button-quiet" to={resumePath}>
            Printable résumé <span aria-hidden="true">↗</span>
          </Link>
        </div>

        <div className="agency-stats" aria-label="Portfolio summary">
          <div>
            <strong>{projects.length}</strong>
            <span>Projects</span>
          </div>
          <div>
            <strong>{content.skills.length}</strong>
            <span>Core tools</span>
          </div>
          <div>
            <strong>{content.experiences.length || roles.length}</strong>
            <span>{content.experiences.length ? 'Roles' : 'Focus areas'}</span>
          </div>
          <div>
            <strong>{blogPosts.length}</strong>
            <span>Field notes</span>
          </div>
        </div>

        {spotlight && (
          <Link className="agency-spotlight" to={`/work/${spotlight.slug}`}>
            <div className="agency-spotlight-thumb" aria-hidden="true">
              {safeHttpUrl(spotlight.cover_url) ? (
                <img src={safeHttpUrl(spotlight.cover_url)} alt="" />
              ) : (
                <span>{spotlight.title.slice(0, 2).toUpperCase()}</span>
              )}
            </div>
            <div>
              <p className="eyebrow">LATEST WORK</p>
              <strong>{spotlight.title}</strong>
              <small>{spotlight.tagline || spotlight.category || 'Explore case study'}</small>
            </div>
            <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>

      <div className="hero-agency-visual">
        <div className="agency-portrait-card">
          <div className="agency-portrait-glow" aria-hidden="true" />
          {avatarUrl ? (
            <img src={avatarUrl} alt={content.config.full_name} />
          ) : (
            <div className="agency-portrait-monogram" aria-hidden="true">
              <span>{initial}</span>
              <small>{content.config.full_name}</small>
            </div>
          )}
          {roles.length > 0 && (
            <div className="agency-ribbon" aria-hidden="true">
              {roles.join('  ·  ')}
            </div>
          )}
        </div>
        <div className="agency-floating-cards">
          {roles.slice(0, 3).map((role, index) => (
            <a className="agency-mini-card" href="#work" onClick={scrollToWork} key={role}>
              <span className="agency-mini-index">{formatIndex(index + 1)}</span>
              <div>
                <strong>{role}</strong>
                <small>Explore related work</small>
              </div>
              <span aria-hidden="true">→</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

function BentoHero({ content, persona, projects, blogPosts, isCustomPersona, campaign, dark, onThemeToggle, onContactOpen }: HeroProps) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const avatarUrl = safeHttpUrl(content.config.avatar_url);
  const initial = content.config.full_name.trim().charAt(0).toUpperCase() || 'M';
  const resumePath = `/resume/${persona?.slug ?? 'engineer'}${campaign ? `?c=${encodeURIComponent(campaign)}` : ''}`;
  const publicLinks = getPublicLinks(content.config.links);
  const dayLabel = now.toLocaleDateString(undefined, { weekday: 'long' });
  const timeLabel = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });

  return (
    <section className="hero-bento section-wrap" id="top">
      <div className="bento-frame">
        <article className="bento-tile bento-intro">
          <div className="bento-intro-top">
            <span className="bento-monogram">{initial}.</span>
            <div className="bento-clock">
              <span>{dayLabel}</span>
              <strong>{timeLabel}</strong>
            </div>
          </div>
          <div className="bento-intro-copy">
            {isCustomPersona && persona?.label && (
              <span className="persona-badge">FOR · {persona.label.toUpperCase()}</span>
            )}
            <h1>HELLO: I'M {content.config.full_name.toUpperCase()} — {persona?.headline ?? content.config.role_title}</h1>
            <p>{persona?.bio || persona?.subheadline}</p>
          </div>
          <div className="bento-social-row">
            {content.config.email && (
              <a href={`mailto:${content.config.email}`} onClick={onContactOpen}>EMAIL</a>
            )}
            {publicLinks.map((link) => (
              <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label.toUpperCase()}</a>
            ))}
          </div>
        </article>

        <article className="bento-tile bento-portrait">
          {avatarUrl ? (
            <img src={avatarUrl} alt={content.config.full_name} />
          ) : (
            <div className="bento-portrait-fallback" aria-hidden="true">
              <span>{initial}</span>
            </div>
          )}
        </article>

        <div className="bento-rail">
          <article className="bento-tile bento-status">
            <span className="bento-kicker">Status</span>
            <strong><i aria-hidden="true" /> {content.config.availability || 'AVAILABLE'}</strong>
          </article>
          <button type="button" className="bento-tile bento-mode" onClick={onThemeToggle} aria-label={`Switch to ${dark ? 'light' : 'dark'} mode`}>
            <span className="bento-mode-icon" aria-hidden="true">{dark ? '☼' : '◐'}</span>
            <strong>SWITCH TO {dark ? 'LIGHT' : 'DARK'} MODE.</strong>
          </button>
          <Link className="bento-tile bento-nav-tile" to="/work">
            <span className="bento-kicker">Works ({projects.length})</span>
            <strong>VIEW MY WORK</strong>
            <span className="bento-arrow" aria-hidden="true">↗</span>
          </Link>
          <a className="bento-tile bento-nav-tile" href="#about" onClick={(e) => { e.preventDefault(); document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' }); }}>
            <span className="bento-kicker">About</span>
            <strong>EXPERIENCE</strong>
            <span className="bento-arrow" aria-hidden="true">↗</span>
          </a>
        </div>

        <a
          className="bento-tile bento-contact-tile"
          href="#contact"
          onClick={(event) => {
            event.preventDefault();
            document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
            onContactOpen();
          }}
        >
          <span className="bento-kicker">Say Hello</span>
          <strong>LET'S WORK TOGETHER</strong>
          <span className="bento-arrow" aria-hidden="true">↗</span>
        </a>

        <Link className="bento-tile bento-journal-tile" to={blogPosts.length ? '/blog' : resumePath}>
          <div className="bento-tile-head">
            <span className="bento-kicker">{blogPosts.length ? 'Journal' : 'Résumé'}</span>
            <span className="bento-arrow" aria-hidden="true">↗</span>
          </div>
          <strong>{blogPosts.length ? 'THOUGHTS, NOTES & PROCESS.' : 'PRINTABLE RÉSUMÉ.'}</strong>
          <div className="bento-thumbs">
            {(blogPosts.length ? blogPosts.slice(0, 3) : projects.slice(0, 3)).map((item) => (
              <span className="bento-thumb-chip" key={item.id}>{item.title}</span>
            ))}
          </div>
        </Link>

        <Link className="bento-tile bento-resume-tile" to={resumePath}>
          <div className="bento-tile-head">
            <span className="bento-kicker">Résumé</span>
            <span className="bento-arrow" aria-hidden="true">↗</span>
          </div>
          <strong>VIEW &amp; EXPORT PDF</strong>
        </Link>

        <div className="bento-tile bento-stack-tile">
          <span className="bento-kicker">Tools I Use</span>
          <strong>MY DAILY STACK</strong>
          <div className="bento-stack-chips">
            {content.skills.slice(0, 6).map((skill) => (
              <span key={skill.id}>{skill.name}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function SplitCardHero({ content, persona, projects, isCustomPersona, campaign }: HeroProps) {
  const resumePath = `/resume/${persona?.slug ?? 'engineer'}${campaign ? `?c=${encodeURIComponent(campaign)}` : ''}`;
  const avatarUrl = safeHttpUrl(content.config.avatar_url);
  const topTech = [...new Set(projects.flatMap((project) => project.tech_stack))].slice(0, 4);

  return (
    <section className="hero-split-card section-wrap" id="top">
      <div className="split-card-shell">
        <div className="split-card-list">
          {projects.slice(0, 3).map((project) => {
            const cover = safeHttpUrl(project.cover_url);
            return (
              <article className="split-preview-card" key={project.id}>
                {cover && <img className="split-preview-bg" src={cover} alt="" loading="lazy" />}
                <div className="split-preview-scrim" />
                <div className="split-preview-top">
                  <div>
                    <h3>{project.title}</h3>
                    <span>{project.category ?? project.tier.toUpperCase()}</span>
                  </div>
                  <span className="split-tier-badge">{project.tier.toUpperCase()}</span>
                </div>
                <div className="split-preview-bottom">
                  {avatarUrl ? (
                    <img className="split-mini-avatar" src={avatarUrl} alt="" />
                  ) : (
                    <span className="split-mini-monogram">{project.title.slice(0, 2).toUpperCase()}</span>
                  )}
                  <div className="split-preview-actions">
                    <Link className="split-pill-btn" to={`/work/${project.slug}`}>More info</Link>
                    <Link className="split-circle-btn" to={`/work/${project.slug}`} aria-label={`Open ${project.title}`}>+</Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="split-editorial-pane">
          <div className="split-editorial-meta">
            <span>{content.config.location || 'REMOTE'}</span>
            <span>{content.config.availability || 'AVAILABLE'}</span>
            {isCustomPersona && persona?.label && <span>{persona.label.toUpperCase()}</span>}
          </div>
          <div className="split-editorial-center">
            <h1>{content.config.full_name.trim() || 'Portfolio'}</h1>
            {(persona?.headline?.trim() || content.config.role_title.trim()) && (
              <p className="split-editorial-sub">{persona?.headline?.trim() || content.config.role_title.trim()}</p>
            )}
            {(persona?.bio?.trim() || content.config.role_title.trim()) && (
              <p className="split-editorial-bio">{persona?.bio?.trim() || content.config.role_title.trim()}</p>
            )}
            {topTech.length > 0 && (
              <div className="split-editorial-pills">
                {topTech.map((tech) => (
                  <Link key={tech} to={`/work?tech=${encodeURIComponent(tech)}`}>{tech}</Link>
                ))}
              </div>
            )}
            <div className="hero-cta-row hero-orbital-actions">
              <Link className="button button-primary" to="/work">
                Browse all projects <span aria-hidden="true">→</span>
              </Link>
              <Link className="button button-quiet" to={resumePath}>
                Printable résumé <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </div>
          <div className="split-editorial-foot">
            <span className="split-star" aria-hidden="true">✴</span>
            <p>{persona?.subheadline || content.config.role_title}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function HeroTemplate(props: HeroProps) {
  switch (props.layout) {
    case 'orbital':
      return <OrbitalHero {...props} />;
    case 'agency':
      return <AgencyHero {...props} />;
    case 'bento':
      return <BentoHero {...props} />;
    case 'split-card':
      return <SplitCardHero {...props} />;
    case 'spatial':
    default:
      return <SpatialHero {...props} />;
  }
}
