import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import type { ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { loadContent } from '../lib/content';
import { track } from '../lib/track';
import { safeHttpUrl } from '../lib/utils';
import { orderByPinned, resolvePersona } from '../lib/persona';
import { applyTheme } from '../lib/theme';
import { seedContent } from '../data/seed';
import type { BlogPost, PortfolioContent, Project } from '../types';
import { BlogPostCard } from './BlogPostCard';

function useContent() {
  const [content, setContent] = useState<PortfolioContent>(seedContent);
  const [refreshed, setRefreshed] = useState(false);

  useEffect(() => {
    let active = true;
    loadContent()
      .then((next) => {
        if (active) setContent(next);
      })
      .catch((error: unknown) => {
        console.error('Portfolio content refresh failed:', error);
      })
      .finally(() => {
        if (active) setRefreshed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return { content, refreshed };
}

function useTheme(tokens: PortfolioContent['themes'][number]['tokens'] | undefined) {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('portfolio-theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    applyTheme(tokens, dark);
    try {
      localStorage.setItem('portfolio-theme', dark ? 'dark' : 'light');
    } catch {
      // Theme preference remains usable when storage is unavailable.
    }
  }, [dark, tokens]);

  return [dark, () => setDark((value) => !value)] as const;
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow">{children}</p>;
}

function scrollToAnchor(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  const target = document.getElementById(event.currentTarget.hash.slice(1));
  target?.scrollIntoView();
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

function ProjectCard({ project, index }: { project: Project; index: number }) {
  const status = project.status.replaceAll('_', ' ');
  const isVenture = project.kind === 'venture';

  return (
    <article className={`project-card project-card-${index % 2 === 0 ? 'mint' : 'violet'}`}>
      <div className="project-card-topline">
        <span className="project-index">0{index + 1} / {isVenture ? 'VENTURE' : 'PROJECT'}</span>
        <span className="status"><i aria-hidden="true" />{status}</span>
      </div>
      <div className="project-art" aria-hidden="true">
        {safeHttpUrl(project.cover_url) ? <img className="project-art-image" src={safeHttpUrl(project.cover_url)} alt="" /> : isVenture ? (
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
          <Eyebrow>{project.tier}</Eyebrow>
          <h3>{project.title}</h3>
          <p>{project.tagline}</p>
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

function TopNav({ dark, name, availability, hasWriting, onThemeToggle }: {
  dark: boolean;
  name: string;
  availability: string;
  hasWriting: boolean;
  onThemeToggle: () => void;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || 'M';
  return (
    <header className="topbar">
      <a className="wordmark" href="#top" onClick={scrollToAnchor} aria-label={`${name}, home`}><span className="wordmark-dot" />{initial}.</a>
      <nav className="desktop-nav" aria-label="Main navigation">
        <a href="#work" onClick={scrollToAnchor}>Selected work</a>
        <a href="#about" onClick={scrollToAnchor}>About</a>
        <a href="#skills" onClick={scrollToAnchor}>Toolkit</a>
        {hasWriting && <Link to="/blog">Writing</Link>}
      </nav>
      <div className="nav-actions">
        <span className="availability"><i aria-hidden="true" />{availability || 'Open to work'}</span>
        <button className="icon-button theme-toggle" onClick={onThemeToggle} aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}>
          {dark ? '☼' : '◐'}
        </button>
        <a className="nav-cta" href="#contact" onClick={scrollToAnchor}>Let's talk <span aria-hidden="true">↗</span></a>
      </div>
    </header>
  );
}

function IdentityCard({ name, role, availability, links, avatarUrl }: {
  name: string;
  role: string;
  availability: string;
  links: PortfolioContent['config']['links'];
  avatarUrl?: string | null;
}) {
  const [flipped, setFlipped] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [focusedBack, setFocusedBack] = useState(false);
  const flipControl = useRef<HTMLButtonElement>(null);
  const isFlipped = flipped || hovering || focusedBack;
  const publicLinks = getPublicLinks(links);
  const initial = name.trim().charAt(0).toUpperCase() || 'M';

  return (
    <div
      className={`identity-shell ${isFlipped ? 'is-flipped' : ''}`}
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovering(true); }}
      onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHovering(false); }}
      onFocusCapture={(event) => {
        if (event.target instanceof HTMLElement && event.target.closest('.identity-back')) setFocusedBack(true);
      }}
      onBlurCapture={(event) => {
        if (event.target instanceof HTMLElement && event.target.closest('.identity-back')) {
          const nextTarget = event.relatedTarget;
          if (!(nextTarget instanceof HTMLElement) || !nextTarget.closest('.identity-back')) setFocusedBack(false);
        }
      }}
    >
      <div className="identity-card">
        <div className="identity-face identity-front" aria-hidden={isFlipped}>
          <div className="card-glass-shape" aria-hidden="true" />
          <div className="identity-top">
            <span className="identity-chip">DIGITAL BUILDER / 001</span>
            <span className="identity-live"><i aria-hidden="true" />{availability || 'OPEN TO WORK'}</span>
          </div>
          <div className="identity-monogram" aria-hidden="true">{initial}<span>.</span></div>
          <div className="identity-bottom">
            <div><span className="identity-label">NAME / ROLE</span><strong>{name}</strong><span>{role.split('·')[0].trim()}</span></div>
            <span className="identity-mark">MM<br />26</span>
          </div>
          <button
            className="identity-face-trigger"
            type="button"
            tabIndex={isFlipped ? -1 : 0}
            aria-label={`Show ${name}'s profile photo`}
            onClick={(event) => {
              setFlipped(true);
              if (event.detail === 0) requestAnimationFrame(() => flipControl.current?.focus());
            }}
          />
        </div>
        <div className="identity-face identity-back" aria-hidden={!isFlipped}>
          <div className="identity-top"><span className="identity-chip">PROFILE / 002</span><span>↗</span></div>
          {avatarUrl
            ? <img className="identity-avatar" src={avatarUrl} alt={`${name} profile`} />
            : <div className="contact-orbit" aria-hidden="true"><span>{initial}</span></div>}
          {publicLinks.length > 0 && <div className="identity-links">
            <span className="identity-label">FIND ME ON THE INTERNET</span>
            {publicLinks.map((link, index) => <a href={link.url} key={`${link.label}-${link.url}-${index}`} tabIndex={isFlipped ? 0 : -1} target="_blank" rel="noreferrer">{link.label} <span>↗</span></a>)}
          </div>}
        </div>
      </div>
      <button
        ref={flipControl}
        className="flip-control"
        onClick={() => {
          setHovering(false);
          setFocusedBack(false);
          setFlipped(!isFlipped);
        }}
        aria-pressed={isFlipped}
      >
        {isFlipped ? '↶ Back to identity' : '↻ Hover or tap for portrait'}
      </button>
    </div>
  );
}

function Hero({ content, persona }: { content: PortfolioContent; persona: ReturnType<typeof resolvePersona> }) {
  const roles = content.config.role_title.split('·').map((item) => item.trim()).filter(Boolean);

  return (
    <section className="hero section-wrap" id="top">
      <div className="hero-copy">
        <Eyebrow>INDEPENDENT ENGINEER <span className="eyebrow-separator">/</span> PRODUCT BUILDER</Eyebrow>
        <h1>{persona?.headline ?? 'I build software with care.'}</h1>
        <p className="hero-lede">{persona?.subheadline ?? 'Full-stack, mobile, and cloud engineering.'}</p>
        <p className="hero-description">
          {persona?.bio ?? 'Building scalable applications, polished mobile experiences, and reliable cloud infrastructure.'}
        </p>
        <div className="hero-cta-row">
          <a className="button button-primary" href="#work" onClick={scrollToAnchor}>Explore selected work <span aria-hidden="true">↓</span></a>
          <Link className="button button-quiet" to={`/resume/${persona?.slug ?? 'engineer'}`}>Printable résumé <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="hero-footnote"><span className="scroll-indicator" />SCROLL TO EXPLORE <span>01 — 04</span></div>
      </div>
      <div className="hero-aside">
        <div className="card-stage">
          <div className="stage-ring stage-ring-one" />
          <div className="stage-ring stage-ring-two" />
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
          {roles.map((role, index) => <span key={role}><b>0{index + 1}</b>{role}</span>)}
        </div>
      </div>
    </section>
  );
}

function WorkSection({ projects }: { projects: Project[] }) {
  const featured = projects.filter((project) => project.tier === 'flagship');
  const more = projects.filter((project) => project.tier !== 'flagship');
  const [query, setQuery] = useState('');
  const filtered = more.filter((project) =>
    `${project.title} ${project.tagline} ${project.tech_stack.join(' ')}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <section className="section-wrap work-section" id="work">
      <div className="section-heading">
        <div><Eyebrow>01 / SELECTED WORK</Eyebrow><h2>Ideas, made tangible.</h2></div>
        <p>A few things I'm building and learning from.<br />More detail will follow as the work ships.</p>
      </div>
      <div className="project-grid">
        {featured.map((project, index) => <ProjectCard key={project.id} project={project} index={index} />)}
      </div>
      {more.length > 0 && (
        <div className="lab-area">
          <div className="lab-heading"><div><Eyebrow>02 / THE LAB</Eyebrow><h3>Experiments &amp; shipped work</h3></div>
            <label className="search-field"><span className="sr-only">Search projects</span><span aria-hidden="true">⌕</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter projects" /></label>
          </div>
          <div className="lab-grid">
            {filtered.map((project, index) => <ProjectCard key={project.id} project={project} index={index + featured.length} />)}
          </div>
        </div>
      )}
    </section>
  );
}

function FocusStrip({ roleTitle }: { roleTitle: string }) {
  const focus = roleTitle.split('·').map((item) => item.trim()).filter(Boolean);
  return <div className="proof-strip section-wrap" aria-label="Areas of focus">
    <span className="focus-label"><i aria-hidden="true" />FOCUS AREAS</span>
    {focus.map((item) => <span key={item}>{item.toUpperCase()}</span>)}
  </div>;
}

function AboutSection({ content, persona }: { content: PortfolioContent; persona: PortfolioContent['personas'][number] | undefined }) {
  const experiences = content.experiences.flatMap((item) => {
    const override = persona?.experience_overrides?.[item.id];
    if (override?.hidden) return [];
    return [{ ...item, bullets: override?.bullets ?? item.bullets }];
  });
  return <section className="about-section" id="about">
    <div className="section-wrap about-grid">
      <div className="about-title"><Eyebrow>03 / A LITTLE CONTEXT</Eyebrow><h2>Thoughtful systems.<br /><em>Useful outcomes.</em></h2></div>
      <div className="about-copy">
        <p className="about-lede">I enjoy working at the intersection of product thinking and engineering — making complex ideas feel clear, useful, and dependable.</p>
        <p>My current focus spans full-stack development, cross-platform mobile experiences, cloud infrastructure, and practical AI. I value clean interfaces, maintainable systems, and shipping work that solves real problems.</p>
        {experiences.length > 0 ? (
          <div className="experience-list">
            {experiences.map((item) => <article key={item.id}>
              <div><Eyebrow>{item.start_date ?? 'EXPERIENCE'} — {item.is_current ? 'PRESENT' : item.end_date ?? 'NOW'}</Eyebrow><h3>{item.role}</h3><span>{item.company}{item.location ? ` · ${item.location}` : ''}</span></div>
              <ul>{item.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
            </article>)}
          </div>
        ) : <p className="quiet-note">Experience details will be added when verified career history is available.</p>}
      </div>
    </div>
  </section>;
}

function SkillsSection({ content, pinnedSkillIds }: { content: PortfolioContent; pinnedSkillIds: string[] }) {
  const skills = [...content.skills].sort((left, right) => {
    const leftRank = pinnedSkillIds.indexOf(left.id);
    const rightRank = pinnedSkillIds.indexOf(right.id);
    return (leftRank < 0 ? Number.MAX_SAFE_INTEGER : leftRank) - (rightRank < 0 ? Number.MAX_SAFE_INTEGER : rightRank);
  });
  const categories = [...new Set(skills.map((skill) => skill.category ?? 'Other'))];
  return <section className="section-wrap skills-section" id="skills">
    <div className="section-heading"><div><Eyebrow>04 / TOOLKIT</Eyebrow><h2>Tools I work with.</h2></div><p>A practical toolkit that keeps evolving<br />with the problems I'm solving.</p></div>
    <div className="skill-groups">
      {categories.map((category) => <div className="skill-group" key={category}><Eyebrow>{category}</Eyebrow>
        <div className="skill-chips">{skills.filter((skill) => (skill.category ?? 'Other') === category).map((skill) =>
          <span className="skill-chip" key={skill.id}>{skill.name}<span aria-hidden="true">↗</span></span>)}</div>
      </div>)}
    </div>
  </section>;
}

function CredentialsSection({ content }: { content: PortfolioContent }) {
  if (!content.education.length && !content.certifications.length) return null;
  return <section className="section-wrap credentials-section" id="credentials">
    <div className="section-heading"><div><Eyebrow>05 / CREDENTIALS</Eyebrow><h2>Learning &amp; credentials.</h2></div></div>
    <div className="credentials-grid">
      {content.education.map((item) => <article className="credential-card" key={item.id}>
        <Eyebrow>{[item.start_year, item.end_year].filter(Boolean).join(' — ') || 'EDUCATION'}</Eyebrow>
        <h3>{item.institution}</h3>
        <p>{[item.degree, item.field].filter(Boolean).join(' · ')}</p>
        {item.notes && <p>{item.notes}</p>}
      </article>)}
      {content.certifications.map((item) => <article className="credential-card" key={item.id}>
        <Eyebrow>{item.issued_on ?? 'CERTIFICATION'}</Eyebrow><h3>{item.name}</h3><p>{item.issuer}</p>
        {safeHttpUrl(item.credential_url) && <a className="text-link" href={safeHttpUrl(item.credential_url)} target="_blank" rel="noreferrer">Verify credential ↗</a>}
      </article>)}
    </div>
  </section>;
}

function TestimonialsSection({ content }: { content: PortfolioContent }) {
  if (!content.testimonials.length) return null;
  return <section className="section-wrap testimonials-section" id="testimonials">
    <div className="section-heading"><div><Eyebrow>06 / KIND WORDS</Eyebrow><h2>What collaborators say.</h2></div></div>
    <div className="testimonial-grid">{content.testimonials.map((item) => <figure className="testimonial-card" key={item.id}>
      <blockquote>{item.quote}</blockquote><figcaption><strong>{item.author}</strong><span>{[item.role, item.company].filter(Boolean).join(' · ')}</span>
        {safeHttpUrl(item.source_url) && <a href={safeHttpUrl(item.source_url)} target="_blank" rel="noreferrer">Source ↗</a>}</figcaption>
    </figure>)}</div>
  </section>;
}

function BlogSection({ posts }: { posts: BlogPost[] }) {
  if (!posts.length) return null;
  return <section className="section-wrap writing-section" id="writing">
    <div className="section-heading">
      <div><Eyebrow>FIELD NOTES / WRITING</Eyebrow><h2>Ideas worth building on.</h2></div>
      <p>Thoughts on engineering, product decisions, and the details behind the work.</p>
    </div>
    <div className="blog-grid">
      {posts.slice(0, 3).map((post, index) => <BlogPostCard post={post} index={index} key={post.id} />)}
    </div>
    {posts.length > 3 && <Link className="writing-archive-link" to="/blog">Explore all writing <span aria-hidden="true">↗</span></Link>}
  </section>;
}

function ContactSection({ content, persona, campaign }: {
  content: PortfolioContent;
  persona: string;
  campaign: string | null;
}) {
  const [copied, setCopied] = useState(false);
  const [formState, setFormState] = useState('');
  const [busy, setBusy] = useState(false);
  const githubUrl = safeHttpUrl(content.config.links.github);
  const calendarUrl = safeHttpUrl(content.config.calendar_url);
  const publicLinks = getPublicLinks(content.config.links);
  const copyGithub = async () => {
    const url = githubUrl;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      console.error('Unable to copy the profile link:', error);
      setFormState('Copy failed. Open the GitHub link directly instead.');
    }
  };

  async function submitInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      setFormState('The contact form is not connected yet. Please use one of the public links for now.');
      return;
    }
    setBusy(true);
    setFormState('');
    try {
      const response = await fetch(`${url}/functions/v1/submit-inquiry`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', apikey: key },
        body: JSON.stringify({
          name: values.get('name'),
          email: values.get('email'),
          message: values.get('message'),
          website: values.get('website'),
          persona,
          campaign,
        }),
      });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        setFormState(result.error === 'rate_limited'
          ? 'Too many messages were sent. Please try again later.'
          : 'Your message could not be sent. Please try again or use one of the public links.');
        return;
      }
      form.reset();
      setFormState('Thanks — your message has been received.');
    } catch (error) {
      console.error('Contact form request failed:', error);
      setFormState('The message could not be sent. Please try again or use one of the public links.');
    } finally {
      setBusy(false);
    }
  };

  return <section className="contact-section" id="contact"><div className="section-wrap contact-inner">
    <Eyebrow>05 / NEXT STEP</Eyebrow><h2>Have something<br /><em>good to build?</em></h2>
    <p>I'm always interested in thoughtful products, meaningful engineering challenges, and good people to work with.</p>
    {content.config.location && <p className="contact-location">Based in {content.config.location}</p>}
    <div className="contact-actions">
      {content.config.email && <a className="button button-quiet" href={`mailto:${content.config.email}`}>Email me <span aria-hidden="true">↗</span></a>}
      {calendarUrl && <a className="button button-quiet" href={calendarUrl} target="_blank" rel="noreferrer">Schedule a call <span aria-hidden="true">↗</span></a>}
      {publicLinks.map((link, index) => <a
        className={`button ${link.label === 'GitHub' ? 'button-primary' : 'button-quiet'}`}
        href={link.url}
        key={`${link.label}-${link.url}-${index}`}
        target="_blank"
        rel="noreferrer"
      >{link.label} <span aria-hidden="true">↗</span></a>)}
      {githubUrl && <button className="button button-quiet" onClick={() => void copyGithub()}>{copied ? 'Copied profile link' : 'Copy profile link'}</button>}
    </div>
    <form className="contact-form" onSubmit={(event) => void submitInquiry(event)}>
      <div className="contact-form-row">
        <label>Your name<input name="name" autoComplete="name" minLength={2} maxLength={100} required /></label>
        <label>Email address<input name="email" type="email" autoComplete="email" maxLength={200} required /></label>
      </div>
      <label>What would you like to build?<textarea name="message" minLength={10} maxLength={4000} rows={4} required /></label>
      <label className="honeypot" aria-hidden="true">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <div className="contact-submit-row">
        <button className="button button-primary" disabled={busy}>{busy ? 'Sending…' : 'Send a note'} <span aria-hidden="true">↗</span></button>
        {formState && <span className="contact-form-status" role="status">{formState}</span>}
      </div>
    </form>
    <span className="contact-note">Your message is used only to respond to your inquiry.</span>
  </div></section>;
}

function CommandPalette({ open, onClose, projects }: {
  open: boolean;
  onClose: () => void;
  projects: Project[];
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const commands = [
    { label: 'Selected work', href: '#work', keywords: 'projects portfolio' },
    { label: 'About Manish', href: '#about', keywords: 'experience bio' },
    { label: 'Toolkit', href: '#skills', keywords: 'skills stack' },
    { label: 'Contact', href: '#contact', keywords: 'email message' },
    ...projects.map((project) => ({
      label: project.title,
      href: `/work/${project.slug}`,
      keywords: `${project.tagline} ${project.tech_stack.join(' ')}`,
    })),
  ];
  const filtered = commands.filter((command) =>
    `${command.label} ${command.keywords}`.toLowerCase().includes(query.toLowerCase()),
  );

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    inputRef.current?.focus();
    return () => previousFocus.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open, onClose]);

  if (!open) return null;
  return <div className="palette-backdrop" onMouseDown={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <section
      ref={dialogRef}
      className="command-palette"
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation"
      onKeyDown={(event) => {
        if (event.key !== 'Tab' || !dialogRef.current) return;
        const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>('input, a[href], button:not([disabled])')];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
    >
      <label className="palette-input"><span aria-hidden="true">⌕</span><input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Where would you like to go?" /></label>
      <div className="palette-results">
        {filtered.map((command) => command.href.startsWith('/work/')
          ? <Link key={command.href} to={command.href} onClick={onClose}>{command.label}<span>↗</span></Link>
          : <a key={command.href} href={command.href} onClick={onClose}>{command.label}<span>↗</span></a>)}
        {filtered.length === 0 && <p>No matching destinations.</p>}
      </div>
      <div className="palette-hint"><span>↑↓ TO NAVIGATE</span><span>ESC TO CLOSE</span></div>
    </section>
  </div>;
}

export function HomePage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const { content, refreshed } = useContent();
  const [tldr, setTldr] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const trackedView = useRef(false);
  const persona = useMemo(
    () => resolvePersona(slug, content.personas, content.config.active_persona_id),
    [slug, content.personas, content.config.active_persona_id],
  );
  const selectedTheme = content.themes.find(
    (theme) => theme.id === (persona?.theme_id ?? content.config.active_theme_id),
  ) ?? content.themes[0];
  const [dark, toggleTheme] = useTheme(selectedTheme?.tokens);
  const projects = useMemo(() => {
    const visible = content.projects.filter((project) => project.is_visible);
    return persona?.pinned_project_slugs.length
      ? orderByPinned(visible, persona.pinned_project_slugs)
      : visible;
  }, [content.projects, persona]);
  const orderedSections = useMemo(() => {
    const aliases: Record<string, string> = {
      proof: 'proof',
      flagship: 'work',
      ventures: 'work',
      lab: 'work',
      work: 'work',
      experience: 'about',
      about: 'about',
      skills: 'skills',
      education: 'credentials',
      certifications: 'credentials',
      testimonials: 'testimonials',
      blog: 'blog',
    };
    const requested = persona?.section_order.length
      ? persona.section_order
      : ['proof', 'work', 'about', 'skills'];
    const elements: Record<string, ReactNode> = {
      proof: <FocusStrip roleTitle={content.config.role_title} />,
      work: <WorkSection projects={projects} />,
      about: <AboutSection content={content} persona={persona} />,
      skills: <SkillsSection content={content} pinnedSkillIds={persona?.pinned_skill_ids ?? []} />,
      credentials: <CredentialsSection content={content} />,
      testimonials: <TestimonialsSection content={content} />,
      blog: <BlogSection posts={content.blogPosts} />,
    };
    const seen = new Set<string>();
    return requested.flatMap((section) => {
      const key = aliases[section];
      if (!key || seen.has(key) || !elements[key]) return [];
      seen.add(key);
      return [<div key={key}>{elements[key]}</div>];
    });
  }, [persona, content, projects]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    if (!refreshed || trackedView.current) return;
    trackedView.current = true;
    void track('view', { persona: slug ?? persona?.slug, campaign: searchParams.get('c') ?? undefined });
  }, [refreshed, slug, persona?.slug, searchParams]);

  useEffect(() => {
    document.title = content.config.seo_title?.trim() || `${content.config.full_name} — ${persona?.label ?? 'Portfolio'}`;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = description?.content;
    if (description && content.config.seo_description?.trim()) {
      description.content = content.config.seo_description.trim();
    }
    return () => {
      document.title = 'Manish — Software Engineer & Builder';
      if (description && previousDescription !== undefined) description.content = previousDescription;
    };
  }, [content.config.full_name, content.config.seo_title, content.config.seo_description, persona?.label]);

  return <div className={`site-shell ${tldr ? 'tldr-mode' : ''}`}>
    <a className="skip-link" href="#main" onClick={scrollToAnchor}>Skip to content</a>
    <TopNav dark={dark} name={content.config.full_name} availability={content.config.availability} hasWriting={content.blogPosts.length > 0} onThemeToggle={toggleTheme} />
    <main id="main">
      <Hero content={content} persona={persona} />
      {orderedSections}
      <ContactSection content={content} persona={persona?.slug ?? 'engineer'} campaign={searchParams.get('c')} />
    </main>
    <footer className="site-footer section-wrap"><Link className="wordmark" to="/"><span className="wordmark-dot" />{content.config.full_name.trim().charAt(0).toUpperCase() || 'M'}.</Link>
      <span>Designed with intent. Built with care.</span><button className="footer-mode" onClick={() => setTldr((value) => !value)} aria-pressed={tldr}>{tldr ? 'Exit quick view' : 'Recruiter quick view'}</button><Link className="footer-mode" to="/admin">Admin</Link>
      <span>{refreshed ? 'CONTENT UP TO DATE' : 'LOADING LIVE CONTENT'} <i className={`sync-dot ${refreshed ? 'synced' : ''}`} /></span></footer>
    <nav className="mobile-dock" aria-label="Quick links"><a href="#work" onClick={scrollToAnchor}>Work</a><a href="#about" onClick={scrollToAnchor}>About</a><a href="#skills" onClick={scrollToAnchor}>Toolkit</a>{content.blogPosts.length > 0 && <Link to="/blog">Writing</Link>}<a href="#contact" onClick={scrollToAnchor}>Contact</a></nav>
    <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} projects={projects} />
  </div>;
}
