# PORTFOLIO MASTER PLAN
### Career Engine for `Manish5476/manish5476` — React + Supabase + GitHub Pages, in the Spatial 3D Studio design language

> One file. Vision → design system → architecture → database → code skeletons → admin → security → roadmap → checklists.
> Work top to bottom. Tick the checkboxes in Section 20 as you go.

---

## TABLE OF CONTENTS

1. Vision, goals and success metrics
2. How a hiring manager reads the page (the HR lens)
3. Positioning, content tiers and personas
4. What we keep from the existing 3D HTML, and what we replace
5. Design system (Spatial 3D Studio language, extracted tokens)
6. Page and section specification
7. Signature experiences
8. Tech stack
9. System architecture and data flow
10. Repository structure (complete)
11. Database: final consolidated SQL
12. Edge Functions
13. Build scripts and CI/CD
14. Frontend core code skeletons
15. Admin Command Center specification
16. Resume system and JD Matcher
17. Security model
18. Performance, accessibility, SEO, analytics, operations
19. Testing and quality gates
20. Roadmap with checklists and acceptance criteria
21. Content preparation checklist
22. Risks and mitigations
23. Environment variables and secrets
24. Decision log
25. Appendix: commands, first-day setup

---

## 1. VISION, GOALS AND SUCCESS METRICS

**Vision.** A portfolio that behaves like a product: fast, memorable, and fully controlled from a private admin panel. One site, many "lenses" (personas) so you can present yourself accurately for different roles without rebuilding anything.

| # | Goal | Measure |
|---|------|---------|
| G1 | A visitor understands who you are and what you do in 6 seconds | Hero shows name, positioning line, availability, stack, 2 CTAs |
| G2 | Proof over adjectives | Every flagship project has a role, a metric or scale figure, and a live link or demo |
| G3 | Zero-touch updates | Add/edit/hide anything from `/#/admin` in under 2 minutes, no code, no redeploy needed to see it live |
| G4 | Job-specific presentation | Unlimited personas, each with its own headline, bio, pinned projects/skills, section order, theme, and resume PDF |
| G5 | Premium feel, fast load | Lighthouse 95+ mobile, LCP < 2.0 s, public JS < 200 KB gzipped |
| G6 | Free to run, safe to run | GitHub Pages + Supabase free tier, RLS on every table, no secrets in the repo |
| G7 | Honest | Personas change emphasis and wording, never facts (companies, titles, dates, skills you lack) |

**Initial non-goals:** a blog/CMS for articles (later added as an admin-managed Writing section with image covers and published article routes), multi-user collaboration, payments, server-side rendering, WebGL scenes.

## 2. HOW A HIRING MANAGER READS THE PAGE (THE HR LENS)

| Time | Question | What the page must show |
|------|----------|-------------------------|
| 0–6 s | "Relevant to my role?" | Name, one-line positioning, availability badge, stack chips, Resume + Work buttons |
| 6–30 s | "Is there proof?" | 3–4 flagship cards with metrics, role badge, status, live link |
| 30–90 s | "Credible? Can they do the work?" | Experience with outcomes, tech tags, testimonials, GitHub activity |
| 90 s+ | "How do I screen them?" | Resume download (1 click), email, calendar link, contact form |

**Impresses:** real metrics, live demos, clear "my role vs the team", fast load, tidy details, a case study that includes "what I'd do differently".
**Kills it:** slow 3D blocking content, 20 equal-weight projects, vague claims, broken links, resume buried 3 clicks deep, untrue numbers.

**Rule:** the 3D look is seasoning, not the meal. Use it on the hero identity card and flagship project cards. Everything else is flat, fast and scannable.

## 3. POSITIONING, CONTENT TIERS AND PERSONAS

### 3.1 Positioning: engineer + builder without looking unfocused

| Tier | Count | Treatment |
|------|-------|-----------|
| **Flagship** | 3–4 | Large 3D cards + full case study page/drawer |
| **Shipped** | 6–10 | Compact card: one-line outcome, stack, link |
| **Lab** | unlimited | Searchable/filterable archive grid, collapsed by default |

Each project also has `kind` (`project` or `venture`), `status` (`live`, `in_development`, `archived`, `handed_over`), and a truthful `role` (Founder / Solo builder / Lead dev / Contributor).

### 3.2 Personas (the "lens" system)

| Persona | Headline example | Emphasis |
|---------|------------------|----------|
| `engineer` | "Frontend engineer who ships product UIs people enjoy" | Flagship, stack depth, experience |
| `founder` | "Builder of products, from idea to users" | Ventures, users/revenue, product decisions |
| `freelance` | "I build fast, polished web products for teams" | Case studies, process, contact/calendar |
| `<company-slug>` | Role-specific | Pinned projects/skills matching a job description |

A persona controls headline, subheadline, bio, resume PDF, theme, pinned projects/skills, section order, experience emphasis overrides, publish/unlisted state, and optional expiry.

**Guardrail (non-negotiable):** a persona may reorder, hide, and re-word summaries and bullets. It may not change company names, job titles, dates, education, or add skills you don't have. The admin shows a diff against base data.

### 3.3 Share links

- Public default: `https://manish5476.github.io/manish5476/`
- Persona: `https://manish5476.github.io/manish5476/for/<slug>/` (static stub with correct social preview, redirects to `/manish5476/#/for/<slug>`)
- Tracked: `.../for/<slug>/?c=<campaign>` (e.g. `?c=acme-2026-12`)

## 4. WHAT WE KEEP FROM THE EXISTING 3D HTML, AND WHAT WE REPLACE

The existing single-file prototype (`portfolio_3d_supabase.html`) proved the visual language. It is a **design reference only**; the backend and structure are rebuilt properly.

**Keep:** warm drafting-mat dot-grid canvas and dark variant; floating pill HUD (top nav, bottom dock), edge-peeking inspector concept; obsidian 3D identity card with specular glare, topographic SVG lines and click-to-flip; tilt + flip project cards; mono-font eyebrow labels; Mint / Indigo / Amber accents and elevation shadows; Inter + JetBrains Mono; tactile pressed-button states; reduced-motion and coarse-pointer handling.

| Prototype | Problem | New approach |
|-----------|---------|--------------|
| One `portfolio_state` JSON blob | No structure, per-item visibility, versioning, or queries | Relational tables |
| `auth.role() = 'authenticated'` write policy | Any signed-in user could write if sign-ups were open | `is_admin()` locked to your user UUID |
| Admin UI and URL/key inputs public | Exposes admin surface and keys | Admin only at `/#/admin`, lazy-loaded, config via build-time env |
| `localStorage` as source of truth | Per-browser, easy to lose | Supabase source of truth; localStorage only for viewer conveniences |
| Tailwind via CDN | Slow, no purge, no CSP | Tailwind build via Vite |
| Hash links only, one social preview | Every shared link looks identical | Static OG stubs per persona/project |
| Placeholder QR, demo data | Not real | Real QR generated at build from the live URL |
| Client-rendered, waits for DB | Blank until fetch; fails if Supabase paused | Build-time content snapshot + background refresh |

## 5. DESIGN SYSTEM (SPATIAL 3D STUDIO LANGUAGE)

### 5.1 Color tokens

**Light (Studio Light):** `--bg #f4f3ee`; dot `rgba(17,19,21,0.09)`; pill `rgba(255,255,255,0.86)`; card `rgba(255,255,255,0.92)`; border `rgba(17,19,21,0.08)`; ink `#111317`; ink-2 `#525760`; ink-3 `#7c828d`.

**Dark (Studio Dark):** `--bg #111315`; dot `rgba(255,255,255,0.08)`; pill `rgba(24,27,32,0.84)`; card `rgba(24,27,32,0.90)`; border `rgba(255,255,255,0.09)`; ink `#f4f5f7`; ink-2 `#a1a7b3`; ink-3 `#717885`.

**Accents** (each defines `accent`, `accent-soft`, `accent-border`, `accent-glow`, `accent-ink`):

| Name | accent | accent-ink (light mode text) |
|------|--------|------------------------------|
| Mint | `#14b8a6` | `#0f766e` |
| Indigo | `#6366f1` | `#4338ca` |
| Amber | `#f59e0b` | `#b45309` |

In dark mode `accent-ink = accent`. Every theme must pass WCAG AA contrast for `ink` over `bg` and `accent-ink` over `surface-card` before activation. Obsidian card: `linear-gradient(145deg, #171a20 0%, #0e1014 55%, #12151b 100%)`, border `rgba(255,255,255,0.11)`.

### 5.2 Elevation

| Level | Light | Dark |
|------|-------|------|
| pill | `0 4px 12px rgba(0,0,0,.04), 0 14px 32px rgba(0,0,0,.07)` | `0 6px 16px rgba(0,0,0,.35), 0 16px 40px rgba(0,0,0,.45)` |
| card | `0 8px 24px -6px rgba(0,0,0,.06), 0 2px 6px rgba(0,0,0,.03)` | `0 12px 30px -8px rgba(0,0,0,.45), 0 2px 8px rgba(0,0,0,.3)` |
| 3D | `0 28px 60px -14px rgba(0,0,0,.34), 0 10px 24px -8px rgba(0,0,0,.18)` | `0 32px 70px -12px rgba(0,0,0,.72), 0 12px 28px -8px rgba(0,0,0,.5)` |

### 5.3 Typography

Inter (400/500/600/700/800) and JetBrains Mono (400/500/600), self-host subsets with `font-display: swap` and fallback stacks. Fluid `clamp()` scale: hero 44–88 px, h2 30–44 px, body 16–18 px, mono labels 10–12 px uppercase with `.12–.16em` letter spacing. Body line-height 1.6, display 1.1.

### 5.4 Layout, spacing, radius

4 px base grid; section padding 96 px desktop / 64 px mobile; content max width 72rem. Radius: sm 10 / md 16 / lg 24 / card 20 / pill 9999. Canvas: `radial-gradient(var(--dot) 1.15px, transparent 1.15px)` at 20px. Hero glow: `radial-gradient(circle at 50% 35%, var(--accent-soft), transparent 62%)`.

### 5.5 3D, glare and motion specs

Perspective 1200px; tilt ±9° hero and ±6° project cards, `scale(1.015)`, transition `0.16s cubic-bezier(0.22,1,0.36,1)`; flip `rotateY(180deg)` over `0.72s cubic-bezier(0.22,1,0.36,1)`, with hidden backfaces. Glare follows `--mx`, `--my`, uses white → accent-soft → transparent radial gradient, `mix-blend-mode: screen`. Durations: 120 / 200 / 320 / 520 / 720 ms. Pressed: `translateY(1px) scale(.98)`. Disable tilt on coarse pointers and all 3D transitions for reduced motion. 3D only on hero and flagship cards; others use a simple 2px hover lift.

### 5.6 Component library (build in this order)

`Canvas` · `Pill` · `Button` · `Chip` · `EyebrowLabel` · `StudioCard` · `Tilt` · `FlipCard` · `ObsidianCard` · `MetricTile` · `Drawer` (focus-trapped) · `Modal` · `Tabs` · `Timeline` · `DeviceFrame` · `Tooltip` · `Toast` · `CommandPalette` · `Skeleton` · `CounterNumber`.

### 5.7 Layout variants (later)

`spatial` (default) · `bento` (dark hairline grid) · `editorial` (Swiss monochrome) · `aurora` (glass gradients). Themes carry `layout` + `tokens`; components use tokens, so new themes are data until a new layout is needed.

## 6. PAGE AND SECTION SPECIFICATION

**Global chrome:** floating top pill with availability, optional accent swatches, section links, theme toggle and Resume; scroll-progress hairline. Mobile-first bottom dock: Resume · Copy email · Book a call · Contact. No admin/edit controls on public pages.

| # | Section | Layout and behavior | Data |
|---|---------|--------------------|------|
| 1 | Hero | Persona headline (≤10 words), value line, availability, View work + Download resume; obsidian identity card front/back with avatar, name, role, city, stack, contact links and real QR | site_config, persona |
| 2 | Proof strip | Four counters animate once on view; grayscale employer/client logos | metrics, logos |
| 3 | Flagship | 3–4 alternating large cards, role/status, two metric tiles, stack, case study + live link | flagship projects |
| 4 | Ventures | Mission, status, role, shareable user/revenue counts, link | venture projects |
| 5 | Experience | Expandable vertical timeline; tech tags filter Skills | experiences |
| 6 | Skills | Grouped chips, usage counts derived from project stacks; persona pins first | skills |
| 7 | Lab | Search/filter by tech, year, status; show-more | lab projects |
| 8 | Testimonials | Carousel with source link | testimonials |
| 9 | Education & certifications | Compact two-column list | education, certifications |
| 10 | Contact | Form, email, calendar link/embed, response-time promise, resume preview | site_config, inquiries |
| 11 | Footer | Sitemap, socials, last-updated, built-with note | static |

Case studies at `/#/work/:slug` and drawer: sticky chapter nav for Problem, My role, Approach, Architecture, Key decisions, Results, Gallery, What I'd do differently, Links. Architecture as Mermaid/SVG; screenshots in device frames; Markdown sanitized.

`persona.section_order` orders sections 2–9; Hero and Contact remain fixed.

## 7. SIGNATURE EXPERIENCES

1. Command palette (`Ctrl/⌘ + K`) to jump to projects, sections, resume, contact and theme.
2. Recruiter TL;DR mode: role, top 3 projects with metrics, contact, resume.
3. Resume preview modal with copy-link.
4. Scroll progress and staggered flagship reveals.
5. Interactive architecture diagram with one-sentence decision details.
6. Build-time GitHub strip: pinned repos, language bars, last commit.
7. Optional power-on intro (≤1.2s, skippable, once per session, never blocks content).
8. Optional visitor theme preview switcher.

## 8. TECH STACK

| Layer | Choice |
|-------|--------|
| UI | React 19, TypeScript, Vite |
| Styling | Built/purged Tailwind + CSS variables |
| Motion | Framer Motion |
| Routing | React Router `createHashRouter` |
| Data | TanStack Query, snapshot as `initialData` |
| Forms | React Hook Form + Zod |
| Markdown | `react-markdown` + `rehype-sanitize`; Mermaid lazy-loaded |
| Backend | Supabase: Postgres, Auth, Storage, Edge Functions |
| Email | Resend via Edge Function |
| Analytics | Plausible / Umami / GoatCounter + own `link_visits` |
| CI/CD | GitHub Actions → GitHub Pages |
| Quality | ESLint, Prettier, Vitest, Playwright, Lighthouse CI, Dependabot |
| Monitoring | Sentry free tier, uptime monitor |

Verify current free-tier limits of every third-party service before committing.

## 9. SYSTEM ARCHITECTURE AND DATA FLOW

GitHub Pages serves `index.html`, JS bundle and build-time `content.json`, plus `/for/<slug>/` static OG stubs. The public React site paints from the snapshot, then refreshes from Supabase. Supabase provides Postgres + RLS, Auth, Storage, and Edge Functions for inquiries, publish, and tracking. Admin is lazy-loaded at `/#/admin`; writes use the admin JWT. Publish invokes an Edge Function → GitHub `workflow_dispatch` → snapshot/build/deploy.

**A. Visitor load:** static page → snapshot as query `initialData` → immediate paint → background Supabase refetch; paused/slow Supabase does not block.

**B. Persona resolution:** `/#/for/:slug` resolves published, non-expired persona; fallback to configured active persona, then first live persona. Theme uses persona theme or active theme. Persona applies section order, pins, experience overrides and resume.

**C. Theme:** inject validated theme tokens as CSS variables; set light/dark mode.

**D. Admin edit:** RLS-protected write updates live refresh; Publish triggers workflow and rebuilds snapshot/OG stubs.

**E. Contact:** form → `submit-inquiry` validates, honeypot/rate-limits, stores inquiry, emails via Resend.

**F. Tracking:** `track` records view, resume_download, project_open with persona and campaign; no cookies or raw IPs.

## 10. REPOSITORY STRUCTURE (COMPLETE)

```text
manish5476/
├── .github/workflows/       # deploy.yml, lighthouse.yml, optional backup.yml
├── scripts/                 # build-snapshot.mjs, build-og-stubs.mjs,
│                            # optional build-og-images.mjs, generate-qr.mjs
├── supabase/
│   ├── config.toml
│   ├── migrations/001_portfolio_schema.sql
│   ├── functions/           # submit-inquiry, trigger-publish, track
│   └── seed.sql
├── public/                  # favicon.svg, robots.txt, optional CNAME, fonts/
├── src/
│   ├── main.tsx
│   ├── app/                 # router, providers, error-boundary
│   ├── lib/                 # supabase, database.types, queries, snapshot,
│   │                        # persona, tokens, track, utils
│   ├── features/            # theme, persona, projects, experience, skills,
│   │                        # testimonials, contact, resume, palette, tldr
│   ├── sections/            # Hero, ProofStrip, Flagship, Ventures, Experience,
│   │                        # Skills, Lab, Testimonials, Education, Contact, Footer
│   ├── components/ui/       # Pill, Button, Chip, Drawer, Modal, Tabs, Toast, ...
│   ├── components/three-d/  # Tilt, FlipCard, ObsidianCard, Glare, DeviceFrame
│   ├── pages/               # Home, CaseStudyPage, ResumePrint, NotFound
│   ├── admin/               # AdminLayout, Login, modules, kit, lib
│   ├── generated/content.json # generated in CI; git-ignored
│   └── styles/              # tokens.css, base.css
├── tests/unit/              # persona, tokens, JD matcher
├── tests/e2e/               # load, persona, resume, contact, admin
├── index.html
├── vite.config.ts           # base: '/manish5476/' on GitHub Pages
├── tailwind.config.ts
├── tsconfig.json
├── package.json
├── .env.example
├── .gitignore
└── PORTFOLIO_MASTER_PLAN.md
```

## 11. DATABASE: FINAL CONSOLIDATED SQL

Run once in the Supabase SQL Editor **after** creating the admin user and copying the UID. Replace `PASTE-YOUR-ADMIN-UUID-HERE`.

```sql
create or replace function public.is_admin()
returns boolean language sql stable as $$
  select (select auth.uid()) = 'PASTE-YOUR-ADMIN-UUID-HERE'::uuid
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create table public.themes (
  id uuid primary key default gen_random_uuid(), name text not null,
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  layout text not null default 'spatial', tokens jsonb not null default '{}',
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table public.personas (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'), label text not null,
  headline text, subheadline text, bio text, resume_url text,
  theme_id uuid references public.themes(id) on delete set null,
  pinned_project_ids uuid[] not null default '{}',
  pinned_skill_ids uuid[] not null default '{}',
  section_order text[] not null default
    '{proof,flagship,ventures,experience,skills,lab,testimonials,education}',
  experience_overrides jsonb not null default '{}',
  is_published boolean not null default true, is_unlisted boolean not null default false,
  expires_at timestamptz, created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create table public.site_config (
  id int primary key default 1 check (id = 1),
  active_theme_id uuid references public.themes(id) on delete set null,
  active_persona_id uuid references public.personas(id) on delete set null,
  full_name text, role_title text, location text, email text, avatar_url text,
  availability text default 'Open to work', calendar_url text,
  links jsonb not null default '{}', proof_metrics jsonb not null default '[]',
  logos jsonb not null default '[]', seo_title text, seo_description text,
  og_image_url text, updated_at timestamptz default now()
);
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'), title text not null,
  tagline text, kind text not null default 'project' check (kind in ('project','venture')),
  tier text not null default 'shipped' check (tier in ('flagship','shipped','lab')),
  status text not null default 'live'
    check (status in ('live','in_development','archived','handed_over')),
  role text, category text, year int, team_size int, users_count int,
  tech_stack text[] not null default '{}', metrics jsonb not null default '[]',
  cover_url text, gallery_urls text[] not null default '{}', case_study_md text,
  architecture_md text, retrospective_md text, live_url text, repo_url text,
  is_visible boolean not null default true, sort_order int not null default 0,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table public.experiences (
  id uuid primary key default gen_random_uuid(), company text not null,
  role text not null, location text, start_date date, end_date date,
  is_current boolean not null default false, bullets jsonb not null default '[]',
  tags text[] not null default '{}', is_visible boolean not null default true,
  sort_order int not null default 0, created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create table public.skills (
  id uuid primary key default gen_random_uuid(), name text not null,
  category text, proficiency int check (proficiency between 1 and 5),
  years numeric(3,1), is_visible boolean not null default true,
  sort_order int not null default 0, updated_at timestamptz default now()
);
create table public.education (
  id uuid primary key default gen_random_uuid(), institution text not null,
  degree text, field text, start_year int, end_year int, notes text,
  is_visible boolean not null default true, sort_order int not null default 0
);
create table public.certifications (
  id uuid primary key default gen_random_uuid(), name text not null,
  issuer text, issued_on date, credential_url text,
  is_visible boolean not null default true, sort_order int not null default 0
);
create table public.testimonials (
  id uuid primary key default gen_random_uuid(), author text not null,
  role text, company text, quote text not null, avatar_url text,
  source_url text, is_visible boolean not null default true, sort_order int not null default 0
);
create table public.inquiries (
  id uuid primary key default gen_random_uuid(), name text not null,
  email text not null, message text not null, persona_slug text, campaign text,
  ip_hash text, status text not null default 'new'
    check (status in ('new','replied','interview','closed')),
  notes text, follow_up_on date, created_at timestamptz default now()
);
create table public.link_visits (
  id bigint generated always as identity primary key, persona_slug text,
  campaign text, event text not null
    check (event in ('view','resume_download','project_open','contact_open')),
  project_slug text, created_at timestamptz default now()
);
create table public.content_revisions (
  id bigint generated always as identity primary key, table_name text not null,
  row_id uuid not null, operation text not null, data jsonb not null,
  created_at timestamptz default now()
);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['themes','personas','projects','experiences','skills']
  loop execute format('create trigger trg_%1$s_touch before update on public.%1$s
    for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

create or replace function public.log_revision()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.content_revisions (table_name, row_id, operation, data)
  values (tg_table_name, old.id, tg_op, to_jsonb(old));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['themes','personas','projects','experiences','skills','testimonials']
  loop execute format('create trigger trg_%1$s_rev before update or delete on public.%1$s
    for each row execute function public.log_revision()', t);
  end loop;
end $$;

create index on public.projects (tier, sort_order) where is_visible;
create index on public.projects (kind) where is_visible;
create index on public.experiences (sort_order) where is_visible;
create index on public.skills (category, sort_order) where is_visible;
create index on public.personas (slug) where is_published;
create index on public.inquiries (created_at desc);
create index on public.link_visits (persona_slug, created_at desc);
create index on public.content_revisions (table_name, row_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['themes','personas','site_config','projects','experiences',
    'skills','education','certifications','testimonials','inquiries','link_visits','content_revisions']
  loop execute format('alter table public.%I enable row level security', t); end loop;
end $$;

create policy "read themes" on public.themes for select using (true);
create policy "read site_config" on public.site_config for select using (true);
create policy "read personas" on public.personas for select
  using ((is_published and (expires_at is null or expires_at > now())) or public.is_admin());
create policy "read projects" on public.projects for select using (is_visible or public.is_admin());
create policy "read experiences" on public.experiences for select using (is_visible or public.is_admin());
create policy "read skills" on public.skills for select using (is_visible or public.is_admin());
create policy "read education" on public.education for select using (is_visible or public.is_admin());
create policy "read certifications" on public.certifications for select using (is_visible or public.is_admin());
create policy "read testimonials" on public.testimonials for select using (is_visible or public.is_admin());
create policy "admin read inquiries" on public.inquiries for select using (public.is_admin());
create policy "admin update inquiries" on public.inquiries for update
  using (public.is_admin()) with check (public.is_admin());
create policy "admin delete inquiries" on public.inquiries for delete using (public.is_admin());
create policy "admin read visits" on public.link_visits for select using (public.is_admin());
create policy "admin read revisions" on public.content_revisions for select using (public.is_admin());

do $$
declare t text;
begin
  foreach t in array array['themes','personas','site_config','projects','experiences',
    'skills','education','certifications','testimonials']
  loop
    execute format('create policy "admin insert %1$s" on public.%1$s for insert with check (public.is_admin())', t);
    execute format('create policy "admin update %1$s" on public.%1$s for update
      using (public.is_admin()) with check (public.is_admin())', t);
    execute format('create policy "admin delete %1$s" on public.%1$s for delete using (public.is_admin())', t);
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('portfolio-media','portfolio-media',true,5242880,array['image/webp','image/png','image/jpeg','image/svg+xml']),
  ('resumes','resumes',true,5242880,array['application/pdf'])
on conflict (id) do nothing;
create policy "public read media" on storage.objects for select
  using (bucket_id in ('portfolio-media','resumes'));
create policy "admin upload media" on storage.objects for insert
  with check (bucket_id in ('portfolio-media','resumes') and public.is_admin());
create policy "admin update media" on storage.objects for update
  using (bucket_id in ('portfolio-media','resumes') and public.is_admin());
create policy "admin delete media" on storage.objects for delete
  using (bucket_id in ('portfolio-media','resumes') and public.is_admin());

-- Seed two themes, a default persona, and site configuration.
insert into public.themes (name, slug, layout, tokens) values
('Studio Light','studio-light','spatial',
 '{"mode":"light","bg":"#f4f3ee","dot":"rgba(17,19,21,0.09)","surface-pill":"rgba(255,255,255,0.86)","surface-card":"rgba(255,255,255,0.92)","border":"rgba(17,19,21,0.08)","ink":"#111317","ink-2":"#525760","ink-3":"#7c828d","accent":"#14b8a6","accent-soft":"rgba(20,184,166,0.12)","accent-border":"rgba(20,184,166,0.34)","accent-glow":"rgba(20,184,166,0.45)","accent-ink":"#0f766e","font-display":"Inter","font-mono":"JetBrains Mono"}'),
('Studio Dark','studio-dark','spatial',
 '{"mode":"dark","bg":"#111315","dot":"rgba(255,255,255,0.08)","surface-pill":"rgba(24,27,32,0.84)","surface-card":"rgba(24,27,32,0.90)","border":"rgba(255,255,255,0.09)","ink":"#f4f5f7","ink-2":"#a1a7b3","ink-3":"#717885","accent":"#6366f1","accent-soft":"rgba(99,102,241,0.13)","accent-border":"rgba(99,102,241,0.35)","accent-glow":"rgba(99,102,241,0.45)","accent-ink":"#6366f1","font-display":"Inter","font-mono":"JetBrains Mono"}');
insert into public.personas (slug,label,headline,bio,theme_id)
values ('default','Default','Your headline here','Short bio. Edit from admin.',
  (select id from public.themes where slug='studio-light'));
insert into public.site_config (id,active_theme_id,active_persona_id,full_name,role_title)
values (1,(select id from public.themes where slug='studio-light'),
  (select id from public.personas where slug='default'),'Your Name','Your Role');
```

Verification: `select count(*) from public.themes` → 2; `site_config` → 1 row; verify RLS is enabled on all public tables. Negative tests from logged-out app must fail or return nothing: project insert, hidden project read, inquiries read, storage upload. Turn off public sign-ups and enable MFA on Supabase and GitHub.

## 12. EDGE FUNCTIONS

Deploy using Supabase CLI and confirm current docs on JWT/publishable-key behavior. Public-facing functions validate input and enforce controls server-side.

### 12.1 `submit-inquiry`

`supabase/functions/submit-inquiry/index.ts`: allow only the production origin; handle OPTIONS and POST; reject malformed JSON; honeypot returns success without storing; validate name (2–100 chars), email and message (10–4000 chars); create service-role client; hash forwarded IP with `IP_SALT`; rate-limit to 5 inquiries/hour per hash; insert inquiry; optionally notify via Resend; return explicit errors for validation, rate limit, or storage failure. Never expose service credentials.

### 12.2 `trigger-publish`

`supabase/functions/trigger-publish/index.ts`: validate the caller's Supabase JWT, fetch the authenticated user and require exact `ADMIN_UID`; dispatch the `deploy.yml` workflow in `Manish5476/manish5476` using a fine-grained GitHub token restricted to Actions read/write for that repo. Return an explicit failure if GitHub does not return 204.

### 12.3 `track`

Accept `{ event, persona, campaign, project }`; validate allowed events, insert into `link_visits` with service role. No cookies or raw IPs. Rate-limit by coarse DB count or in memory. Client tracking failures are non-blocking.

Secrets: `IP_SALT`, `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_TO`, `ADMIN_UID`, `GH_TOKEN`. Supabase supplies URL and service-role credentials to functions.

## 13. BUILD SCRIPTS AND CI/CD

### 13.1 `scripts/build-snapshot.mjs`

Fetch only public data using the publishable key (RLS-filtered): site_config, themes, personas, projects, experiences, skills, education, certifications, testimonials. Fail the build on non-2xx responses. Write `src/generated/content.json` with `builtAt` and all content arrays.

### 13.2 `scripts/build-og-stubs.mjs`

For each published persona and visible flagship, write `dist/for/<slug>/index.html` or `dist/work/<slug>/index.html` with title, description, OG tags, image, canonical URL, `noindex` for unlisted persona, and redirect to the relevant hash route while preserving search parameters.

### 13.3 `.github/workflows/deploy.yml`

On pushes to `main`, `workflow_dispatch`, and nightly schedule: checkout, setup Node 22 with npm cache, `npm ci`, build snapshot, `npm run build`, build OG stubs, copy `dist/index.html` to `dist/404.html`, upload Pages artifact, deploy Pages. Permissions: `contents: read`, `pages: write`, `id-token: write`; concurrency group `pages`. Set repository Variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Pages source: GitHub Actions.

### 13.4 Backup workflow (optional, recommended)

Scheduled export of public/admin tables to JSON using a read-only DB connection secret or service-key function; store as private artifact/repo. Admin JSON export provides manual backup. Supabase free plan has no PITR.

## 14. FRONTEND CORE CODE SKELETONS

### 14.1 `src/lib/supabase.ts`

```ts
import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

export const supabase = createClient<Database>(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: true, autoRefreshToken: true } },
);
```

### 14.2 Snapshot as initial data

Import generated `content.json` as a typed `ContentSnapshot`. TanStack Query fetchers use `content.projects` as `initialData`, derive `initialDataUpdatedAt` from `builtAt`, and refetch after a 60-second `staleTime`. Throw Supabase errors.

### 14.3 Theme application

`applyTokens(tokens)` sets each CSS custom property (except `mode`), `document.documentElement.dataset.mode`, and `.dark` based on mode. Tailwind colors reference `var(--bg)`, ink variants, accent, surfaces, border; fonts use Inter and JetBrains Mono.

### 14.4 Persona resolution

Choose requested persona only if published and unexpired; otherwise configured active persona, then first live persona. `orderByPinned` stably puts pinned IDs first. Experience overrides may hide entries or replace bullets only—never company, role, or dates.

### 14.5 Tilt hook

`useTilt(max = 9)` returns element ref and pointer handlers. Disable for coarse pointers and reduced motion. Map pointer coordinates to ±max rotateX/rotateY and set `--mx` / `--my`; reset transform on leave.

FlipCard toggles on click and Enter/Space, sets `aria-pressed`, shows a visible focus ring, and manages `tabindex` so hidden-face links cannot receive focus.

### 14.6 Router

Use `createHashRouter` with `/`, `/for/:slug`, `/work/:slug`, `/resume/:slug?`, lazy `/admin` and `/admin/*`, and a `*` NotFound route.

### 14.7 Contact form call

POST to `${VITE_SUPABASE_URL}/functions/v1/submit-inquiry` with content-type and publishable-key headers, JSON body `{ name, email, message, persona, campaign, website }`.

## 15. ADMIN COMMAND CENTER SPECIFICATION

Route `/#/admin`, lazy-loaded, Supabase email/password login, guarded by AuthContext. UI guard is cosmetic; RLS is the real lock. Match public floating pill/studio-card language and reuse inspector drawer for quick edits.

| Module | Capabilities |
|--------|--------------|
| Dashboard | Active theme/persona, last publish status/time, inquiry count, 7-day traffic, quick links |
| Personas | CRUD/duplicate, copy, theme/order/pins, experience overrides with base diff, resume upload, share/tracked links, publish/unlist/expiry, set default |
| JD Matcher | Paste job description, match report, create draft persona |
| Themes | Token editor/live preview/contrast check; block activation on failure; duplicate/activate |
| Projects | CRUD, tier/status/kind/role, Markdown, uploads/gallery, metrics, slug, reorder, visibility, live-link checker |
| Experience / Skills / Education / Certifications | CRUD, reorder, tags, visibility |
| Testimonials | CRUD, reorder, source link |
| Inquiries | Pipeline new → replied → interview → closed, notes, follow-up, delete |
| Analytics | Views, resume downloads and project opens by persona/campaign |
| Media library | Browse, rename, delete, usage, unused flags |
| Revisions | Per-record history, diff, restore |
| Publish | Trigger function, optional GitHub workflow status |
| Settings | Site config, SEO, metrics/logos, Export/Import JSON |

Generic `<ResourceTable>` + `<ResourceForm>` use per-table Zod schemas. Media pipeline resizes to max 2000px, converts to WebP (~0.82), strips metadata, names with slug/hash, enforces bucket limits and stores URL. Drafts are `is_visible=false`; support visitor/persona preview using admin RLS. Admin lists use a right-edge quick-edit drawer.

## 16. RESUME SYSTEM AND JD MATCHER

### 16.1 Three outputs from one source of truth

1. Uploaded public PDF per persona in Supabase Storage; stable `resume-<slug>.pdf`; preview and one-click download.
2. ATS-safe printable `/#/resume/:slug`: single-column real text, Summary, Experience, Skills, Education, Certifications, Projects.
3. Build-generated `/resume.txt` per persona for paste-in forms.

### 16.2 Resume content rules

One page for <8 years experience. Bullets are Action + scope + result. No tables/images for core ATS content. Persona versions retain identical facts. Never include a home address or sensitive personal data.

### 16.3 JD Matcher (admin/client-side)

Paste JD; tokenize/normalize/synonym-map (`reactjs` → `react`, `postgres` → `postgresql`); compare skills, project stacks and experience tags. Report score, matched keywords, honest gaps, top 5 matching projects and suggested skill pins. Create an unpublished draft persona with slug, pins and section order; user writes headline/bio. Optional tracked link and expiry. Never suggests claiming missing skills.

## 17. SECURITY MODEL

| Concern | Control |
|---------|---------|
| Who can write | `is_admin()` locked to admin UID on every content table and storage bucket |
| Public reads | Only visible/published, non-expired rows |
| Frontend keys | Project URL + publishable key only |
| Secrets | Service-role, Resend, GitHub token, IP salt only in Edge Function secrets |
| Sign-ups | Disabled |
| Admin accounts | Strong unique password, MFA on Supabase and GitHub |
| Inquiries | Edge Function only; validation, honeypot, rate limit; optional Turnstile |
| XSS | Markdown sanitized with `rehype-sanitize`; no stored-content `dangerouslySetInnerHTML`; validate http/https URLs |
| CSP | Meta CSP: scripts self; connect only Supabase/analytics; images self/storage/data; frame only calendar; styles self and inline only if necessary |
| Uploads | Admin-only, MIME allow-list, size limits, client re-encode |
| Supply chain | Lockfile, Dependabot, `npm audit`, pinned actions |
| Privacy | No cookies, no raw IPs, privacy-friendly analytics |
| Public buckets | Treat all media/resume URLs as public |
| Revision growth | Prune revisions older than 12 months |

RLS launch tests: anon cannot insert/update/delete; cannot read hidden rows, inquiries, visits, revisions; non-admin authenticated user cannot write; admin can perform authorized work.

## 18. PERFORMANCE, ACCESSIBILITY, SEO, ANALYTICS, OPERATIONS

**Performance:** public JS <200 KB gzipped; split admin, Markdown editor, Mermaid, palette and PDF modal. Mobile LCP <2.0s, CLS <0.05. WebP with dimensions, lazy-load below-fold images, preload LCP image and primary font. Self-host font subsets. Initialize 3D lazily and only on hover-capable devices.

**Accessibility (WCAG 2.2 AA):** semantic landmarks, one h1, logical headings; visible focus; keyboard flip cards; focus-trapped drawers/modals, Esc closes and focus returns; reduced-motion disables tilt/flip/counters/intro; contrast enforced; required image alt text; screen-reader pass on drawer/forms/palette.

**SEO/sharing:** persona/project OG stubs; build sitemap/robots; unlisted personas noindex and excluded from sitemap. JSON-LD Person with `sameAs` and CreativeWork for flagship projects. Canonicals and meaningful per-persona titles/descriptions; optional 1200×630 OG images.

**Analytics:** privacy-friendly provider plus `link_visits` events: view, resume_download, project_open, contact_open.

**Operations:** nightly rebuild/keep-alive; uptime monitors for site and function health; Sentry and function logs; backups and JSON export; weekly Dependabot; quarterly free-tier review.

## 19. TESTING AND QUALITY GATES

| Gate | Standard |
|------|----------|
| Unit (Vitest) | `resolvePersona`, `applyExperienceOverrides` invariants, `applyTokens`, JD matching, slug validation, contrast |
| E2E (Playwright) | Snapshot home; persona link; resume; contact success/rate limit; admin edit reflected publicly; publish; keyboard flip/drawer |
| DB tests | Scripted anon-key RLS negative tests |
| Lighthouse CI | Mobile Performance, Accessibility, Best Practices, SEO ≥95 |
| Cross-device | Chrome, Safari, Firefox, Edge; iOS Safari, Android Chrome; 360 / 768 / 1024 / 1440 / 1920 widths |
| Content QA | No lorem ipsum, links work, metrics true, alt text, spelling, resume facts match |

CI blocks merges when unit/e2e/Lighthouse gates fail.

## 20. ROADMAP WITH CHECKLISTS AND ACCEPTANCE CRITERIA

Launch target: Phases 0–6. A live site with three great case studies beats a perfect system that never ships.

Checklist marks describe implementation in the repository; pushing and configuring the production Supabase/GitHub secrets are separate deployment steps.

### Phase 0 — Content prep (starts now, runs in parallel)
- [ ] One-line positioning for engineer, founder, freelance
- [ ] Draft 3 flagship case studies (problem, role, approach, result, what I'd change)
- [ ] Rewrite experience bullets as Action + scope + result
- [ ] Capture screenshots / short recordings at consistent ratios
- [ ] Professional photo (plain background)
- [ ] Resume PDFs per persona (one page, ATS-safe)
- [ ] Project/venture list with tier, status, role and truthful metrics

**Acceptance:** documents ready; every number is real.

### Phase 1 — Supabase foundation
- [ ] Create Supabase project and admin user; copy UID
- [ ] Run consolidated SQL with UID replaced
- [ ] Turn off public sign-ups; enable MFA
- [ ] Run RLS negative tests
- [ ] Note project URL + publishable key

**Acceptance:** tables + RLS exist; anonymous writes and hidden reads fail.

### Phase 2 — Repo, CI/CD, skeleton
- [x] Use existing repo `Manish5476/manish5476`
- [x] Scaffold Vite + React + TS + Tailwind
- [x] Add Supabase client, schema types, `.env.example`
- [x] Snapshot script + deploy workflow; Pages source = GitHub Actions
- [ ] Set repo Variables (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`)
- [ ] Hash router + provider shell

**Acceptance:** empty page is live and logs real Supabase data.

### Phase 3 — Design system
- [x] Tokens → CSS variables; theme selection; light + dark theme rows
- [ ] Canvas, Pill, Button, Chip, StudioCard, ObsidianCard
- [ ] Tilt + FlipCard (pointer, keyboard, reduced-motion)
- [ ] Drawer, Modal, Tabs, Toast, Skeleton, DeviceFrame
- [ ] Component test page with all states, light and dark

**Acceptance:** components work with keyboard, touch and reduced motion; contrast passes.

### Phase 4 — Public site
- [ ] Hero + identity card (front/back, real QR)
- [ ] Proof strip, Flagship, case-study drawer + page
- [ ] Experience, Skills, Ventures, Lab, Testimonials, Education
- [x] Contact section (UI only)
- [x] Persona-aware section ordering
- [ ] Mobile pass at all breakpoints

**Acceptance:** sections render from live data; Lighthouse ≥95 mobile.

### Phase 5 — Edge Functions + Admin v1
- [ ] Deploy `submit-inquiry`; connect contact form
- [x] Admin login + RLS-protected section forms
- [x] Projects, Experience, Skills, Settings, Media upload
- [x] Persona editor + Set as default; Themes activate
- [x] `trigger-publish` + Publish button

**Acceptance:** run the site from admin without touching code; form spam blocked.

### Phase 6 — Personas, resume, share links (LAUNCH GATE)
- [ ] `/for/:slug` routing; OG stubs; tracked `?c=` links
- [ ] Per-persona resume PDF upload + preview
- [x] Printable ATS resume route
- [ ] Analytics events + basic dashboard
- [ ] Content QA, link check, accessibility audit
- [ ] Add site to GitHub profile and LinkedIn

**Acceptance:** three personas live with different PDFs; shared links show correct previews.

### Phase 7 — Signature features
- [x] Command palette
- [x] Recruiter TL;DR mode
- [ ] Interactive architecture diagram
- [ ] Live GitHub strip (build-time)
- [ ] Optional intro / theme switcher

### Phase 8 — Admin v2
- [x] JD Matcher + unpublished draft persona
- [x] Revisions + restore
- [x] Inquiry pipeline
- [x] Analytics dashboard
- [x] Export / Import JSON, media usage cleanup
- [x] Responsive admin navigation and section-based project editor with sanitized Markdown preview

### Phase 9 — Hardening
- [ ] CSP meta tag
- [ ] Backup workflow
- [ ] Sentry + uptime monitor
- [ ] Playwright + Lighthouse CI gates
- [ ] Revision pruning job

### Phase 10 — Iterate
- [ ] Review analytics after 2 weeks: persona, project, resume downloads
- [ ] Improve weakest case study first
- [ ] Add layout variants only when needed

**Realistic effort:** Phases 2–4 are the core. A few focused hours daily: roughly 3–4 weeks to launch-quality Phases 0–6, then iterate.

## 21. CONTENT PREPARATION CHECKLIST

**Per flagship case study (150–300 words + assets)**
- [ ] One-sentence summary/tagline
- [ ] Problem and context
- [ ] My role (and team size)
- [ ] Approach and architecture (diagram)
- [ ] 2–3 key decisions and trade-offs
- [ ] Results: real metric or scale (users, records, modules)
- [ ] What I'd do differently
- [ ] Cover image, 3–6 gallery images or one loop video
- [ ] Live URL, public repo URL if available

**Per experience entry**
- [ ] Company, title, exact dates and location matching resume
- [ ] 3–5 Action + scope + result bullets
- [ ] Tech tags

**Site-wide**
- [ ] Positioning line per persona, 2–3 sentence bio
- [ ] Availability, calendar, email, GitHub, LinkedIn
- [ ] Four true proof metrics; logos you may show
- [ ] 2–4 testimonials with permission

If you lack a metric, give scale or a concrete outcome. Never invent numbers.

## 22. RISKS AND MITIGATIONS

| Risk | Mitigation |
|------|------------|
| Scope creep; never finishing | Phase gates; launch at Phase 6; nothing from Phase 7+ before Phase 4 works |
| Too many projects dilute story | Tier system; only 3–4 flagships above the fold |
| 3D hurts speed/accessibility | 3D only hero + flagship, lazy-loaded, reduced-motion respected |
| Supabase free project pauses | Build-time snapshot + nightly keep-alive |
| Spam on contact form | Honeypot, validation, rate limit, optional Turnstile |
| Persona claims drift from truth | One source of facts; overrides limited to emphasis/wording; admin diff |
| Social previews all identical | OG stubs per persona/project; share clean `/for/<slug>/` URLs |
| Data loss | Revisions, JSON export, backup workflow |
| Third-party free tiers change | Quarterly review; critical features avoid paid-only dependency |
| Mistake with public buckets | Treat everything uploaded as public; private docs stay elsewhere |

## 23. ENVIRONMENT VARIABLES AND SECRETS

| Name | Where | Public? |
|------|-------|---------|
| `VITE_SUPABASE_URL` | `.env` locally; GitHub Variable `SUPABASE_URL` in CI | Yes |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env` locally; GitHub Variable in CI | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Functions only (auto-provided) | **Never in repo/frontend** |
| `ADMIN_UID` | Edge Function secret | Private |
| `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_TO` | Edge Function secrets | Private |
| `IP_SALT` | Edge Function secret | Private |
| `GH_TOKEN` | Edge Function secret; fine-grained PAT, Actions read/write on this repo only, expiry reminder | Private |

`.env.example`:

```dotenv
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLISHABLE-KEY
```

## 24. DECISION LOG

| Decision | Choice | Trade-off accepted |
|----------|--------|--------------------|
| Framework | React + Vite | Lightweight output, easy motion libraries |
| Data strategy | Build snapshot + live background refresh | Publish rebuild needed; refresh covers gap |
| Schema | Relational tables, not one JSON blob | More migrations, much better control/queries |
| Admin auth | Single hardcoded admin UID in RLS | Adding collaborator changes one function |
| Inquiries | Edge Function only | More setup, less spam |
| Routing | Hash router + static OG stubs | Share `/for/<slug>/`, not hash URLs |
| Images | Client-side WebP compression | Compression once per admin upload |
| Personas | Emphasis changes only, never facts | Less rewrite flexibility by design |
| Projects + ventures | One table with `kind` | Filter in queries |
| 3D | CSS 3D only, no WebGL | Less spectacle, better performance/accessibility |
| Themes | Tokens first; layouts later | New layouts deferred until needed |

## 25. APPENDIX: COMMANDS AND FIRST-DAY SETUP

**Scaffold**

```bash
npm create vite@latest manish5476 -- --template react-ts
cd manish5476
npm i @supabase/supabase-js @tanstack/react-query react-router-dom framer-motion \
  react-hook-form zod @hookform/resolvers react-markdown rehype-sanitize
npm i -D tailwindcss postcss autoprefixer vitest @playwright/test eslint prettier
npx tailwindcss init -p
```

**Supabase CLI**

```bash
npm i -D supabase
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase gen types typescript --project-id YOUR_PROJECT_REF > src/lib/database.types.ts
npx supabase functions deploy submit-inquiry --no-verify-jwt
npx supabase functions deploy track --no-verify-jwt
npx supabase functions deploy trigger-publish
npx supabase secrets set ADMIN_UID=... IP_SALT=... RESEND_API_KEY=... MAIL_FROM=... MAIL_TO=... GH_TOKEN=...
```

Confirm current CLI flags and JWT behavior in Supabase docs; they change.

**`vite.config.ts`**

```ts
export default defineConfig({ base: '/manish5476/', plugins: [react()] });
```

**First-day checklist**
1. Create Supabase project and admin user; run Section 11 SQL; disable sign-ups.
2. Use the existing repo `Manish5476/manish5476`; Pages will use the project-site path.
3. Scaffold, add Supabase client, snapshot script and deploy workflow.
4. Set repo Variables; Pages source = GitHub Actions; push to `main`.
5. Confirm live URL loads and snapshot contains seed rows.

**Definition of done for the whole project**
- A stranger understands who you are within 6 seconds.
- Every flagship has a live link/demo and at least one true proof metric.
- Resume downloads in one click on every persona.
- Mobile load under 2 seconds; Lighthouse ≥95 across the board.
- Add a project, change a headline, or switch theme from admin in under 2 minutes.
- Nothing on the page is untrue.

---
*End of master plan.*
