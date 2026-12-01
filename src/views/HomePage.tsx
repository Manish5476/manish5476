import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { loadContent } from '../lib/content';
import { track } from '../lib/track';
import { safeHttpUrl } from '../lib/utils';
import { orderByPinned, resolvePersona } from '../lib/persona';
import { resolveActiveTheme, useThemeMode } from '../lib/useThemeMode';
import { seedContent } from '../data/seed';
import type { BlogPost, PortfolioContent, Project } from '../types';
import { BlogPostCard } from './BlogPostCard';
import { ProjectCard } from './ProjectCard';
import { ThemeToggleButton } from './ThemeToggleButton';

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

function useScrollSpy(sectionIds: string[]) {
  const [activeId, setActiveId] = useState<string>('');

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-28% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sectionIds]);

  return activeId;
}

function useScrollReveal(depsKey: string) {
  useEffect(() => {
    const nodes = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
    if (!nodes.length) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      nodes.forEach((node) => node.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [depsKey]);
}

function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      if (!barRef.current) return;
      const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = scrollHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollHeight)) : 0;
      barRef.current.style.transform = `scaleX(${progress})`;
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div className="scroll-progress-track" aria-hidden="true">
      <div ref={barRef} className="scroll-progress-bar" />
    </div>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow">{children}</p>;
}

function formatIndex(index: number) {
  return String(index).padStart(2, '0');
}

function scrollToId(id: string) {
  const target = document.getElementById(id);
  target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function scrollToAnchor(event: MouseEvent<HTMLAnchorElement>) {
  const hash = event.currentTarget.hash;
  if (!hash) return;
  event.preventDefault();
  scrollToId(hash.slice(1));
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

function TopNav({
  dark,
  name,
  availability,
  hasWriting,
  activeSection,
  onThemeToggle,
  onOpenPalette,
  onOpenContact,
}: {
  dark: boolean;
  name: string;
  availability: string;
  hasWriting: boolean;
  activeSection: string;
  onThemeToggle: () => void;
  onOpenPalette: () => void;
  onOpenContact: () => void;
}) {
  const brandName = name.trim() || 'Portfolio';
  return (
    <header className="topbar">
      <a className="wordmark" href="#top" onClick={scrollToAnchor} aria-label={`${brandName}, home`}>
        <span className="wordmark-dot" />
        <span className="wordmark-label">{brandName}</span>
      </a>
      <nav className="desktop-nav" aria-label="Main navigation">
        <a href="#work" className={activeSection === 'work' ? 'is-active' : undefined} onClick={scrollToAnchor}>
          Selected work
        </a>
        <a href="#about" className={activeSection === 'about' ? 'is-active' : undefined} onClick={scrollToAnchor}>
          About
        </a>
        <a href="#skills" className={activeSection === 'skills' ? 'is-active' : undefined} onClick={scrollToAnchor}>
          Toolkit
        </a>
        {hasWriting && <Link to="/blog">Writing</Link>}
      </nav>
      <div className="nav-actions">
        <span className="availability">
          <i aria-hidden="true" />
          {availability || 'Open to work'}
        </span>
        <button
          type="button"
          className="cmd-trigger"
          onClick={onOpenPalette}
          aria-label="Open quick navigation (Command K)"
        >
          <span>⌘K</span>
        </button>
        <ThemeToggleButton dark={dark} onToggle={onThemeToggle} />
        <a
          className="nav-cta"
          href="#contact"
          onClick={(event) => {
            scrollToAnchor(event);
            onOpenContact();
          }}
        >
          Let's talk <span aria-hidden="true">↗</span>
        </a>
      </div>
    </header>
  );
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
  const initial = name.trim().charAt(0).toUpperCase() || 'M';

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
            <span className="identity-chip">DIGITAL BUILDER / 001</span>
            <span className="identity-live">
              <i aria-hidden="true" />
              {availability || 'OPEN TO WORK'}
            </span>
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
              <strong>{name}</strong>
              <span>{role.split('·')[0].trim()}</span>
            </div>
            <span className="identity-mark">
              MM
              <br />
              26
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

function Hero({
  content,
  persona,
  isCustomPersona,
  campaign,
  totalSections,
}: {
  content: PortfolioContent;
  persona: ReturnType<typeof resolvePersona>;
  isCustomPersona: boolean;
  campaign: string | null;
  totalSections: number;
}) {
  const roles = content.config.role_title
    .split('·')
    .map((item) => item.trim())
    .filter(Boolean);
  const resumePath = `/resume/${persona?.slug ?? 'engineer'}${campaign ? `?c=${encodeURIComponent(campaign)}` : ''}`;

  return (
    <section className="hero section-wrap" id="top">
      <div className="hero-copy">
        <div className="hero-eyebrow-row">
          <Eyebrow>
            INDEPENDENT ENGINEER <span className="eyebrow-separator">/</span> PRODUCT BUILDER
          </Eyebrow>
          {isCustomPersona && persona?.label && (
            <span className="persona-badge">TAILORED FOR · {persona.label.toUpperCase()}</span>
          )}
        </div>
        <h1>{persona?.headline ?? 'I build software with care.'}</h1>
        <p className="hero-lede">{persona?.subheadline ?? 'Full-stack, mobile, and cloud engineering.'}</p>
        <p className="hero-description">
          {persona?.bio ?? 'Building scalable applications, polished mobile experiences, and reliable cloud infrastructure.'}
        </p>
        <div className="hero-cta-row">
          <a className="button button-primary" href="#work" onClick={scrollToAnchor}>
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

function WorkSection({ projects, sectionIndex }: { projects: Project[]; sectionIndex: number }) {
  const [activeTech, setActiveTech] = useState<string>('All');

  const topTechFilters = useMemo(() => {
    const counts = new Map<string, number>();
    projects.forEach((project) => {
      project.tech_stack.forEach((tech) => {
        const clean = tech.trim();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      });
    });
    const sorted = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([tech]) => tech);
    return sorted.length > 1 ? ['All', ...sorted] : [];
  }, [projects]);

  const filteredProjects = useMemo(() => {
    if (activeTech === 'All') return projects;
    return projects.filter((project) =>
      project.tech_stack.some((tech) => tech.trim().toLowerCase() === activeTech.toLowerCase()),
    );
  }, [projects, activeTech]);

  const featured = filteredProjects.filter((project) => project.tier === 'flagship');
  const more = filteredProjects.filter((project) => project.tier !== 'flagship');
  const previewLimit = 4;
  const featuredPreview = featured.slice(0, previewLimit);
  const morePreview = more.slice(0, previewLimit - featuredPreview.length);
  const visibleCount = featuredPreview.length + morePreview.length;
  const hasMoreProjects = filteredProjects.length > visibleCount || activeTech !== 'All';

  return (
    <section className="section-wrap work-section" id="work" data-reveal="">
      <div className="section-heading">
        <div>
          <Eyebrow>{formatIndex(sectionIndex)} / SELECTED WORK</Eyebrow>
          <h2>Ideas, made tangible.</h2>
        </div>
        <p>
          A few things I'm building and learning from.
          <br />
          More detail will follow as the work ships.
        </p>
      </div>

      {topTechFilters.length > 0 && (
        <div className="work-filters" role="tablist" aria-label="Filter projects by technology">
          {topTechFilters.map((tech) => (
            <button
              key={tech}
              type="button"
              role="tab"
              aria-selected={activeTech === tech}
              className={`filter-pill ${activeTech === tech ? 'is-active' : ''}`}
              onClick={() => setActiveTech(tech)}
            >
              {tech}
            </button>
          ))}
        </div>
      )}

      <div className="project-grid">
        {featuredPreview.map((project, index) => (
          <ProjectCard key={project.id} project={project} index={index} />
        ))}
      </div>

      {morePreview.length > 0 && (
        <div className="lab-area">
          <div className="lab-heading">
            <div>
              <Eyebrow>THE LAB / EXPERIMENTS</Eyebrow>
              <h3>Experiments &amp; shipped work</h3>
            </div>
          </div>
          <div className="lab-grid">
            {morePreview.map((project, index) => (
              <ProjectCard key={project.id} project={project} index={index + featuredPreview.length} />
            ))}
          </div>
        </div>
      )}

      {hasMoreProjects && (
        <div className="work-view-all">
          <p>
            Showing {visibleCount} of {filteredProjects.length} {activeTech === 'All' ? 'projects' : `${activeTech} projects`}
          </p>
          <Link className="button button-quiet" to="/work">
            View all projects <span aria-hidden="true">↗</span>
          </Link>
        </div>
      )}
    </section>
  );
}

function FocusStrip({ roleTitle }: { roleTitle: string }) {
  const focus = roleTitle
    .split('·')
    .map((item) => item.trim())
    .filter(Boolean);
  return (
    <div className="proof-strip section-wrap" aria-label="Areas of focus">
      <span className="focus-label">
        <i aria-hidden="true" />
        FOCUS AREAS
      </span>
      {focus.map((item) => (
        <span key={item}>{item.toUpperCase()}</span>
      ))}
    </div>
  );
}

function AboutSection({
  content,
  persona,
  sectionIndex,
}: {
  content: PortfolioContent;
  persona: PortfolioContent['personas'][number] | undefined;
  sectionIndex: number;
}) {
  const experiences = content.experiences.flatMap((item) => {
    const override = persona?.experience_overrides?.[item.id];
    if (override?.hidden) return [];
    return [{ ...item, bullets: override?.bullets ?? item.bullets }];
  });
  return (
    <section className="about-section" id="about" data-reveal="">
      <div className="section-wrap about-grid">
        <div className="about-title">
          <Eyebrow>{formatIndex(sectionIndex)} / A LITTLE CONTEXT</Eyebrow>
          <h2>
            Thoughtful systems.
            <br />
            <em>Useful outcomes.</em>
          </h2>
        </div>
        <div className="about-copy">
          <p className="about-lede">
            I enjoy working at the intersection of product thinking and engineering — making complex ideas feel clear, useful, and dependable.
          </p>
          <p>
            My current focus spans full-stack development, cross-platform mobile experiences, cloud infrastructure, and practical AI. I value clean interfaces, maintainable systems, and shipping work that solves real problems.
          </p>
          {experiences.length > 0 ? (
            <div className="experience-list">
              {experiences.map((item) => (
                <article key={item.id}>
                  <div>
                    <Eyebrow>
                      {item.start_date ?? 'EXPERIENCE'} — {item.is_current ? 'PRESENT' : item.end_date ?? 'NOW'}
                    </Eyebrow>
                    <h3>{item.role}</h3>
                    <span>
                      {item.company}
                      {item.location ? ` · ${item.location}` : ''}
                    </span>
                  </div>
                  <ul>
                    {item.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          ) : (
            <p className="quiet-note">Experience details will be added when verified career history is available.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function SkillsSection({
  content,
  pinnedSkillIds,
  sectionIndex,
}: {
  content: PortfolioContent;
  pinnedSkillIds: string[];
  sectionIndex: number;
}) {
  const skills = [...content.skills].sort((left, right) => {
    const leftRank = pinnedSkillIds.indexOf(left.id);
    const rightRank = pinnedSkillIds.indexOf(right.id);
    return (leftRank < 0 ? Number.MAX_SAFE_INTEGER : leftRank) - (rightRank < 0 ? Number.MAX_SAFE_INTEGER : rightRank);
  });
  const categories = [...new Set(skills.map((skill) => skill.category ?? 'Other'))];
  return (
    <section className="section-wrap skills-section" id="skills" data-reveal="">
      <div className="section-heading">
        <div>
          <Eyebrow>{formatIndex(sectionIndex)} / TOOLKIT</Eyebrow>
          <h2>Tools I work with.</h2>
        </div>
        <p>
          A practical toolkit that keeps evolving
          <br />
          with the problems I'm solving.
        </p>
      </div>
      <div className="skill-groups">
        {categories.map((category) => (
          <div className="skill-group" key={category}>
            <Eyebrow>{category}</Eyebrow>
            <div className="skill-chips">
              {skills
                .filter((skill) => (skill.category ?? 'Other') === category)
                .map((skill) => (
                  <span className="skill-chip" key={skill.id}>
                    {skill.name}
                    <span aria-hidden="true">↗</span>
                  </span>
                ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function CredentialsSection({ content, sectionIndex }: { content: PortfolioContent; sectionIndex: number }) {
  if (!content.education.length && !content.certifications.length) return null;
  return (
    <section className="section-wrap credentials-section" id="credentials" data-reveal="">
      <div className="section-heading">
        <div>
          <Eyebrow>{formatIndex(sectionIndex)} / CREDENTIALS</Eyebrow>
          <h2>Learning &amp; credentials.</h2>
        </div>
      </div>
      <div className="credentials-grid">
        {content.education.map((item) => (
          <article className="credential-card" key={item.id}>
            <Eyebrow>{[item.start_year, item.end_year].filter(Boolean).join(' — ') || 'EDUCATION'}</Eyebrow>
            <h3>{item.institution}</h3>
            <p>{[item.degree, item.field].filter(Boolean).join(' · ')}</p>
            {item.notes && <p>{item.notes}</p>}
          </article>
        ))}
        {content.certifications.map((item) => (
          <article className="credential-card" key={item.id}>
            <Eyebrow>{item.issued_on ?? 'CERTIFICATION'}</Eyebrow>
            <h3>{item.name}</h3>
            <p>{item.issuer}</p>
            {safeHttpUrl(item.credential_url) && (
              <a className="text-link" href={safeHttpUrl(item.credential_url)} target="_blank" rel="noreferrer">
                Verify credential ↗
              </a>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function TestimonialsSection({ content, sectionIndex }: { content: PortfolioContent; sectionIndex: number }) {
  if (!content.testimonials.length) return null;
  return (
    <section className="section-wrap testimonials-section" id="testimonials" data-reveal="">
      <div className="section-heading">
        <div>
          <Eyebrow>{formatIndex(sectionIndex)} / KIND WORDS</Eyebrow>
          <h2>What collaborators say.</h2>
        </div>
      </div>
      <div className="testimonial-grid">
        {content.testimonials.map((item) => (
          <figure className="testimonial-card" key={item.id}>
            <blockquote>{item.quote}</blockquote>
            <figcaption>
              <strong>{item.author}</strong>
              <span>{[item.role, item.company].filter(Boolean).join(' · ')}</span>
              {safeHttpUrl(item.source_url) && (
                <a href={safeHttpUrl(item.source_url)} target="_blank" rel="noreferrer">
                  Source ↗
                </a>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function BlogSection({ posts, sectionIndex }: { posts: BlogPost[]; sectionIndex: number }) {
  if (!posts.length) return null;
  return (
    <section className="section-wrap writing-section" id="writing" data-reveal="">
      <div className="section-heading">
        <div>
          <Eyebrow>{formatIndex(sectionIndex)} / FIELD NOTES</Eyebrow>
          <h2>Ideas worth building on.</h2>
        </div>
        <p>Thoughts on engineering, product decisions, and the details behind the work.</p>
      </div>
      <div className="blog-grid">
        {posts.slice(0, 3).map((post, index) => (
          <BlogPostCard post={post} index={index} key={post.id} />
        ))}
      </div>
      {posts.length > 3 && (
        <Link className="writing-archive-link" to="/blog">
          Explore all writing <span aria-hidden="true">↗</span>
        </Link>
      )}
    </section>
  );
}

function ContactSection({
  content,
  persona,
  campaign,
  sectionIndex,
  onContactOpen,
}: {
  content: PortfolioContent;
  persona: string;
  campaign: string | null;
  sectionIndex: number;
  onContactOpen: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [formState, setFormState] = useState<{ text: string; isError?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const githubUrl = safeHttpUrl(content.config.links.github);
  const calendarUrl = safeHttpUrl(content.config.calendar_url);
  const publicLinks = getPublicLinks(content.config.links);
  const contactEmail = content.config.email?.trim() || null;

  const copyGithub = async () => {
    const url = githubUrl;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      console.error('Unable to copy the profile link:', error);
      setFormState({ text: 'Copy failed. Open the GitHub link directly instead.', isError: true });
    }
  };

  async function submitInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onContactOpen();
    const form = event.currentTarget;
    const values = new FormData(form);
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      setFormState({
        text: contactEmail
          ? 'The contact form is not connected yet. Email directly or use one of the public links above.'
          : 'The contact form is not connected yet. Please use one of the public links for now.',
        isError: true,
      });
      return;
    }
    setBusy(true);
    setFormState(null);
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
      const result = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        setFormState({
          text:
            result.error === 'rate_limited'
              ? 'Too many messages were sent. Please try again later.'
              : 'Your message could not be sent right now. Please try again or reach out directly below.',
          isError: true,
        });
        return;
      }
      form.reset();
      setFormState({ text: 'Thanks — your message has been received.' });
    } catch (error) {
      console.error('Contact form request failed:', error);
      setFormState({
        text: 'The message could not be sent right now. Please reach out directly using email or the public links.',
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="contact-section" id="contact" data-reveal="">
      <div className="section-wrap contact-inner">
        <Eyebrow>{formatIndex(sectionIndex)} / NEXT STEP</Eyebrow>
        <h2>
          Have something
          <br />
          <em>good to build?</em>
        </h2>
        <p>
          I'm always interested in thoughtful products, meaningful engineering challenges, and good people to work with.
        </p>
        {content.config.location && <p className="contact-location">Based in {content.config.location}</p>}
        <div className="contact-actions">
          {contactEmail && (
            <a className="button button-quiet" href={`mailto:${contactEmail}`} onClick={onContactOpen}>
              Email me <span aria-hidden="true">↗</span>
            </a>
          )}
          {calendarUrl && (
            <a className="button button-quiet" href={calendarUrl} target="_blank" rel="noreferrer" onClick={onContactOpen}>
              Schedule a call <span aria-hidden="true">↗</span>
            </a>
          )}
          {publicLinks.map((link, index) => (
            <a
              className={`button ${link.label === 'GitHub' ? 'button-primary' : 'button-quiet'}`}
              href={link.url}
              key={`${link.label}-${link.url}-${index}`}
              target="_blank"
              rel="noreferrer"
            >
              {link.label} <span aria-hidden="true">↗</span>
            </a>
          ))}
          {githubUrl && (
            <button type="button" className="button button-quiet" onClick={() => void copyGithub()}>
              {copied ? 'Copied profile link' : 'Copy profile link'}
            </button>
          )}
        </div>
        <form
          className="contact-form"
          onFocusCapture={onContactOpen}
          onSubmit={(event) => void submitInquiry(event)}
        >
          <div className="contact-form-row">
            <label>
              Your name
              <input name="name" autoComplete="name" minLength={2} maxLength={100} required />
            </label>
            <label>
              Email address
              <input name="email" type="email" autoComplete="email" maxLength={200} required />
            </label>
          </div>
          <label>
            What would you like to build?
            <textarea name="message" minLength={10} maxLength={4000} rows={4} required />
          </label>
          <label className="honeypot" aria-hidden="true">
            Leave this field empty
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
          <div className="contact-submit-row">
            <button className="button button-primary" disabled={busy}>
              {busy ? 'Sending…' : 'Send a note'} <span aria-hidden="true">↗</span>
            </button>
            {formState && (
              <span className="contact-form-status" role="status">
                {formState.text}{' '}
                {formState.isError && contactEmail && (
                  <>
                    Direct email:{' '}
                    <a href={`mailto:${contactEmail}`} onClick={onContactOpen}>
                      {contactEmail}
                    </a>
                  </>
                )}
              </span>
            )}
          </div>
        </form>
        <span className="contact-note">
          Your message is used only to respond to your inquiry.
          {contactEmail && (
            <>
              {' '}Prefer email?{' '}
              <a href={`mailto:${contactEmail}`} onClick={onContactOpen}>
                {contactEmail}
              </a>
            </>
          )}
        </span>
      </div>
    </section>
  );
}

function CommandPalette({
  open,
  onClose,
  projects,
  personaSlug,
}: {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  personaSlug: string;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  const commands = useMemo(
    () => [
      { label: 'Selected work', href: '#work', keywords: 'projects portfolio', group: 'Section' },
      { label: 'About', href: '#about', keywords: 'experience bio', group: 'Section' },
      { label: 'Toolkit', href: '#skills', keywords: 'skills stack', group: 'Section' },
      { label: 'Contact', href: '#contact', keywords: 'email message', group: 'Section' },
      { label: 'Printable résumé', href: `/resume/${personaSlug}`, keywords: 'cv pdf download', group: 'Page' },
      { label: 'All projects archive', href: '/work', keywords: 'all projects list', group: 'Page' },
      ...projects.map((project) => ({
        label: project.title,
        href: `/work/${project.slug}`,
        keywords: `${project.tagline} ${project.tech_stack.join(' ')}`,
        group: 'Project',
      })),
    ],
    [projects, personaSlug],
  );

  const filtered = useMemo(
    () =>
      commands.filter((command) =>
        `${command.label} ${command.keywords} ${command.group}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [commands, query],
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    inputRef.current?.focus();
    return () => previousFocus.current?.focus();
  }, [open]);

  const executeCommand = useCallback(
    (href: string) => {
      onClose();
      if (href.startsWith('#')) {
        window.requestAnimationFrame(() => scrollToId(href.slice(1)));
      } else {
        navigate(href);
      }
    },
    [navigate, onClose],
  );

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (event.key === 'Enter' && filtered[selectedIndex]) {
        event.preventDefault();
        executeCommand(filtered[selectedIndex].href);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, filtered, selectedIndex, executeCommand]);

  if (!open) return null;

  return (
    <div
      className="palette-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Quick navigation"
        onKeyDown={(event) => {
          if (event.key !== 'Tab' || !dialogRef.current) return;
          const focusable = [
            ...dialogRef.current.querySelectorAll<HTMLElement>('input, a[href], button:not([disabled])'),
          ];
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
        <label className="palette-input">
          <span aria-hidden="true">⌕</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Jump to a section, project, or résumé…"
          />
        </label>
        <div className="palette-results" role="listbox">
          {filtered.map((command, index) => {
            const isSelected = index === selectedIndex;
            const commonProps = {
              className: isSelected ? 'is-selected' : undefined,
              onMouseEnter: () => setSelectedIndex(index),
            };
            return command.href.startsWith('#') ? (
              <a
                key={command.href}
                href={command.href}
                {...commonProps}
                onClick={(event) => {
                  event.preventDefault();
                  executeCommand(command.href);
                }}
              >
                <span className="palette-item-label">
                  <small>{command.group}</small>
                  {command.label}
                </span>
                <span>↵</span>
              </a>
            ) : (
              <Link key={command.href} to={command.href} {...commonProps} onClick={onClose}>
                <span className="palette-item-label">
                  <small>{command.group}</small>
                  {command.label}
                </span>
                <span>↗</span>
              </Link>
            );
          })}
          {filtered.length === 0 && <p>No matching destinations.</p>}
        </div>
        <div className="palette-hint">
          <span>↑↓ TO NAVIGATE · ↵ TO OPEN</span>
          <span>ESC TO CLOSE</span>
        </div>
      </section>
    </div>
  );
}

export function HomePage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const { content, refreshed } = useContent();
  const [tldr, setTldr] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const trackedView = useRef(false);
  const trackedContactOpen = useRef(false);

  const persona = useMemo(
    () => resolvePersona(slug, content.personas, content.config.active_persona_id),
    [slug, content.personas, content.config.active_persona_id],
  );
  const selectedTheme = resolveActiveTheme(content, persona);
  const [dark, toggleTheme] = useThemeMode(selectedTheme?.tokens);

  const projects = useMemo(() => {
    const visible = content.projects.filter((project) => project.is_visible);
    return persona?.pinned_project_slugs.length ? orderByPinned(visible, persona.pinned_project_slugs) : visible;
  }, [content.projects, persona]);

  const { orderedSections, contactSectionIndex } = useMemo(() => {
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
    const requested = persona?.section_order.length ? persona.section_order : ['proof', 'work', 'about', 'skills'];
    const seen = new Set<string>();
    const nodes: ReactNode[] = [];
    let counter = 0;

    requested.forEach((section) => {
      const key = aliases[section];
      if (!key || seen.has(key)) return;

      if (key === 'proof') {
        seen.add(key);
        nodes.push(
          <div key={key}>
            <FocusStrip roleTitle={content.config.role_title} />
          </div>,
        );
        return;
      }

      if (key === 'credentials' && !content.education.length && !content.certifications.length) return;
      if (key === 'testimonials' && !content.testimonials.length) return;
      if (key === 'blog' && !content.blogPosts.length) return;

      seen.add(key);
      counter += 1;

      const elementMap: Record<string, ReactNode> = {
        work: <WorkSection projects={projects} sectionIndex={counter} />,
        about: <AboutSection content={content} persona={persona} sectionIndex={counter} />,
        skills: (
          <SkillsSection
            content={content}
            pinnedSkillIds={persona?.pinned_skill_ids ?? []}
            sectionIndex={counter}
          />
        ),
        credentials: <CredentialsSection content={content} sectionIndex={counter} />,
        testimonials: <TestimonialsSection content={content} sectionIndex={counter} />,
        blog: <BlogSection posts={content.blogPosts} sectionIndex={counter} />,
      };

      if (elementMap[key]) {
        nodes.push(<div key={key}>{elementMap[key]}</div>);
      }
    });

    return { orderedSections: nodes, contactSectionIndex: counter + 1 };
  }, [persona, content, projects]);

  const navSectionIds = useMemo(() => ['work', 'about', 'skills', 'contact'], []);
  const activeSection = useScrollSpy(navSectionIds);
  useScrollReveal(`${persona?.id ?? 'default'}-${projects.length}-${tldr}`);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const campaign = searchParams.get('c');
  const notifyContactOpen = useCallback(() => {
    if (trackedContactOpen.current) return;
    trackedContactOpen.current = true;
    void track('contact_open', { persona: slug ?? persona?.slug, campaign });
  }, [slug, persona?.slug, campaign]);

  useEffect(() => {
    if (!refreshed || trackedView.current) return;
    trackedView.current = true;
    void track('view', { persona: slug ?? persona?.slug, campaign });
  }, [refreshed, slug, persona?.slug, campaign]);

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

  return (
    <div className={`site-shell ${tldr ? 'tldr-mode' : ''}`}>
      <ScrollProgressBar />
      <a className="skip-link" href="#main" onClick={scrollToAnchor}>
        Skip to content
      </a>
      <TopNav
        dark={dark}
        name={content.config.full_name}
        availability={content.config.availability}
        hasWriting={content.blogPosts.length > 0}
        activeSection={activeSection}
        onThemeToggle={toggleTheme}
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenContact={notifyContactOpen}
      />
      <main id="main">
        <Hero
          content={content}
          persona={persona}
          isCustomPersona={Boolean(slug)}
          campaign={campaign}
          totalSections={contactSectionIndex}
        />
        {orderedSections}
        <ContactSection
          content={content}
          persona={persona?.slug ?? 'engineer'}
          campaign={campaign}
          sectionIndex={contactSectionIndex}
          onContactOpen={notifyContactOpen}
        />
      </main>
      <footer className="site-footer section-wrap">
        <Link className="wordmark" to="/">
          <span className="wordmark-dot" />
          <span className="wordmark-label">{content.config.full_name.trim() || 'Portfolio'}</span>
        </Link>
        <span>Designed with intent. Built with care.</span>
        <button
          type="button"
          className="footer-mode"
          onClick={() => setTldr((value) => !value)}
          aria-pressed={tldr}
        >
          {tldr ? 'Exit quick view' : 'Recruiter quick view'}
        </button>
        <Link className="footer-mode" to="/admin">
          Admin
        </Link>
        <span>
          {refreshed ? 'CONTENT UP TO DATE' : 'LOADING LIVE CONTENT'}{' '}
          <i className={`sync-dot ${refreshed ? 'synced' : ''}`} />
        </span>
      </footer>
      <nav className="mobile-dock" aria-label="Quick links">
        <a href="#work" className={activeSection === 'work' ? 'is-active' : undefined} onClick={scrollToAnchor}>
          Work
        </a>
        <a href="#about" className={activeSection === 'about' ? 'is-active' : undefined} onClick={scrollToAnchor}>
          About
        </a>
        <a href="#skills" className={activeSection === 'skills' ? 'is-active' : undefined} onClick={scrollToAnchor}>
          Toolkit
        </a>
        {content.blogPosts.length > 0 && <Link to="/blog">Writing</Link>}
        <a
          href="#contact"
          className={activeSection === 'contact' ? 'is-active' : undefined}
          onClick={(event) => {
            scrollToAnchor(event);
            notifyContactOpen();
          }}
        >
          Contact
        </a>
      </nav>
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        projects={projects}
        personaSlug={persona?.slug ?? 'engineer'}
      />
    </div>
  );
}
