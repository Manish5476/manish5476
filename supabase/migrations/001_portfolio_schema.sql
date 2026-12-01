-- Replace the UUID below with the sole administrator's Supabase Auth user ID.
create or replace function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select (select auth.uid()) = 'PASTE-YOUR-ADMIN-UUID-HERE'::uuid
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end
$$;

create table public.themes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  layout text not null default 'spatial',
  tokens jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.personas (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  label text not null,
  headline text,
  subheadline text,
  bio text,
  resume_url text,
  theme_id uuid references public.themes(id) on delete set null,
  pinned_project_ids uuid[] not null default '{}',
  pinned_skill_ids uuid[] not null default '{}',
  section_order text[] not null default '{proof,flagship,ventures,experience,skills,lab,testimonials,education}',
  experience_overrides jsonb not null default '{}',
  is_published boolean not null default true,
  is_unlisted boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.site_config (
  id int primary key default 1 check (id = 1),
  active_theme_id uuid references public.themes(id) on delete set null,
  active_persona_id uuid references public.personas(id) on delete set null,
  full_name text,
  role_title text,
  location text,
  email text,
  avatar_url text,
  availability text default 'Open to work',
  calendar_url text,
  links jsonb not null default '{}',
  proof_metrics jsonb not null default '[]',
  logos jsonb not null default '[]',
  seo_title text,
  seo_description text,
  og_image_url text,
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  tagline text,
  kind text not null default 'project' check (kind in ('project','venture')),
  tier text not null default 'shipped' check (tier in ('flagship','shipped','lab')),
  status text not null default 'live' check (status in ('live','in_development','archived','handed_over')),
  role text,
  category text,
  year int,
  team_size int,
  users_count int,
  tech_stack text[] not null default '{}',
  metrics jsonb not null default '[]',
  cover_url text,
  gallery_urls text[] not null default '{}',
  case_study_md text,
  architecture_md text,
  retrospective_md text,
  live_url text check (live_url is null or live_url ~ '^https?://'),
  repo_url text check (repo_url is null or repo_url ~ '^https?://'),
  is_visible boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.experiences (
  id uuid primary key default gen_random_uuid(),
  company text not null,
  role text not null,
  location text,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  bullets jsonb not null default '[]',
  tags text[] not null default '{}',
  is_visible boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  proficiency int check (proficiency between 1 and 5),
  years numeric(3,1),
  is_visible boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.education (
  id uuid primary key default gen_random_uuid(),
  institution text not null,
  degree text,
  field text,
  start_year int,
  end_year int,
  notes text,
  is_visible boolean not null default true,
  sort_order int not null default 0
);

create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  issuer text,
  issued_on date,
  credential_url text check (credential_url is null or credential_url ~ '^https?://'),
  is_visible boolean not null default true,
  sort_order int not null default 0
);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  role text,
  company text,
  quote text not null,
  avatar_url text,
  source_url text check (source_url is null or source_url ~ '^https?://'),
  is_visible boolean not null default true,
  sort_order int not null default 0
);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  persona_slug text,
  campaign text,
  ip_hash text,
  status text not null default 'new' check (status in ('new','replied','interview','closed')),
  notes text,
  follow_up_on date,
  created_at timestamptz not null default now()
);

create table public.link_visits (
  id bigint generated always as identity primary key,
  persona_slug text,
  campaign text,
  event text not null check (event in ('view','resume_download','project_open','contact_open')),
  project_slug text,
  created_at timestamptz not null default now()
);

create table public.content_revisions (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id uuid not null,
  operation text not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create or replace function public.log_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.content_revisions (table_name, row_id, operation, data)
  values (tg_table_name, old.id, tg_op, to_jsonb(old));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;

do $$
declare table_name text;
begin
  foreach table_name in array array['themes','personas','projects','experiences','skills','site_config']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()',
      'trg_' || table_name || '_touch', table_name);
  end loop;
  foreach table_name in array array['themes','personas','projects','experiences','skills','testimonials']
  loop
    execute format('create trigger %I before update or delete on public.%I for each row execute function public.log_revision()',
      'trg_' || table_name || '_revision', table_name);
  end loop;
end
$$;

create index projects_tier_order_idx on public.projects (tier, sort_order) where is_visible;
create index projects_kind_idx on public.projects (kind) where is_visible;
create index experiences_order_idx on public.experiences (sort_order) where is_visible;
create index skills_category_order_idx on public.skills (category, sort_order) where is_visible;
create index personas_slug_idx on public.personas (slug) where is_published;
create index inquiries_created_idx on public.inquiries (created_at desc);
create index link_visits_persona_created_idx on public.link_visits (persona_slug, created_at desc);
create index content_revisions_record_created_idx on public.content_revisions (table_name, row_id, created_at desc);

alter table public.themes enable row level security;
alter table public.personas enable row level security;
alter table public.site_config enable row level security;
alter table public.projects enable row level security;
alter table public.experiences enable row level security;
alter table public.skills enable row level security;
alter table public.education enable row level security;
alter table public.certifications enable row level security;
alter table public.testimonials enable row level security;
alter table public.inquiries enable row level security;
alter table public.link_visits enable row level security;
alter table public.content_revisions enable row level security;

create policy "public read themes" on public.themes for select using (true);
create policy "public read config" on public.site_config for select using (true);
create policy "public read published personas" on public.personas for select
  using ((is_published and (expires_at is null or expires_at > now())) or public.is_admin());
create policy "public read visible projects" on public.projects for select using (is_visible or public.is_admin());
create policy "public read visible experiences" on public.experiences for select using (is_visible or public.is_admin());
create policy "public read visible skills" on public.skills for select using (is_visible or public.is_admin());
create policy "public read visible education" on public.education for select using (is_visible or public.is_admin());
create policy "public read visible certifications" on public.certifications for select using (is_visible or public.is_admin());
create policy "public read visible testimonials" on public.testimonials for select using (is_visible or public.is_admin());
create policy "admin read inquiries" on public.inquiries for select using (public.is_admin());
create policy "admin update inquiries" on public.inquiries for update
  using (public.is_admin()) with check (public.is_admin());
create policy "admin delete inquiries" on public.inquiries for delete using (public.is_admin());
create policy "admin read visits" on public.link_visits for select using (public.is_admin());
create policy "admin read revisions" on public.content_revisions for select using (public.is_admin());

do $$
declare table_name text;
begin
  foreach table_name in array array['themes','personas','site_config','projects','experiences',
    'skills','education','certifications','testimonials']
  loop
    execute format('create policy %I on public.%I for insert with check (public.is_admin())',
      'admin insert ' || table_name, table_name);
    execute format('create policy %I on public.%I for update using (public.is_admin()) with check (public.is_admin())',
      'admin update ' || table_name, table_name);
    execute format('create policy %I on public.%I for delete using (public.is_admin())',
      'admin delete ' || table_name, table_name);
  end loop;
end
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('portfolio-media','portfolio-media',true,5242880,array['image/webp','image/png','image/jpeg','image/svg+xml']),
  ('resumes','resumes',true,5242880,array['application/pdf'])
on conflict (id) do nothing;

create policy "public read portfolio assets" on storage.objects for select
  using (bucket_id in ('portfolio-media','resumes'));
create policy "admin upload portfolio assets" on storage.objects for insert
  with check (bucket_id in ('portfolio-media','resumes') and public.is_admin());
create policy "admin update portfolio assets" on storage.objects for update
  using (bucket_id in ('portfolio-media','resumes') and public.is_admin())
  with check (bucket_id in ('portfolio-media','resumes') and public.is_admin());
create policy "admin delete portfolio assets" on storage.objects for delete
  using (bucket_id in ('portfolio-media','resumes') and public.is_admin());

insert into public.themes (name, slug, layout, tokens) values
  ('Studio Light','studio-light','spatial','{"mode":"light","bg":"#f4f3ee","ink":"#111317","ink-2":"#525760","ink-3":"#7c828d","accent":"#14b8a6","accent-ink":"#0f766e"}'),
  ('Studio Dark','studio-dark','spatial','{"mode":"dark","bg":"#111315","ink":"#f4f5f7","ink-2":"#a1a7b3","ink-3":"#717885","accent":"#6366f1","accent-ink":"#6366f1"}')
on conflict (slug) do nothing;

insert into public.personas (slug, label, headline, subheadline, bio, theme_id)
values ('engineer','Engineer','I build software with care.','Full-stack, mobile, and cloud engineering.','Building scalable applications, polished mobile experiences, and reliable cloud infrastructure.',
  (select id from public.themes where slug = 'studio-light'))
on conflict (slug) do nothing;

insert into public.site_config (id, active_theme_id, active_persona_id, full_name, role_title, availability, links)
values (1,(select id from public.themes where slug = 'studio-light'),
  (select id from public.personas where slug = 'engineer'),
  'Manish','Full-Stack & Mobile Developer · Cloud Architecture · AI','Building thoughtful software',
  '{"github":"https://github.com/manish5476"}')
on conflict (id) do nothing;
