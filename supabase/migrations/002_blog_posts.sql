create table public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null,
  excerpt text not null default '',
  body_md text not null default '',
  cover_url text check (cover_url is null or cover_url ~ '^https?://'),
  cover_alt text not null default '',
  tags text[] not null default '{}',
  published_at timestamptz not null default now(),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index blog_posts_published_at_idx
  on public.blog_posts (published_at desc)
  where is_published;

alter table public.blog_posts enable row level security;

create policy "public read published blog posts" on public.blog_posts for select
  using ((is_published and published_at <= now()) or public.is_admin());
create policy "admin insert blog posts" on public.blog_posts for insert
  with check (public.is_admin());
create policy "admin update blog posts" on public.blog_posts for update
  using (public.is_admin()) with check (public.is_admin());
create policy "admin delete blog posts" on public.blog_posts for delete
  using (public.is_admin());

create trigger trg_blog_posts_touch
  before update on public.blog_posts
  for each row execute function public.touch_updated_at();
create trigger trg_blog_posts_revision
  before update or delete on public.blog_posts
  for each row execute function public.log_revision();

alter table public.personas
  alter column section_order
  set default '{proof,work,about,skills,credentials,testimonials,blog}';

update public.personas
set section_order = array_append(section_order, 'blog')
where not ('blog' = any(section_order));
