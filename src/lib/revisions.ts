import type { Json } from './database.types';

export type VersionedTable = 'themes' | 'personas' | 'projects' | 'experiences' | 'skills' | 'testimonials' | 'blog_posts';

const fields: Record<VersionedTable, string[]> = {
  themes: ['id', 'name', 'slug', 'layout', 'tokens'],
  personas: ['id', 'slug', 'label', 'headline', 'subheadline', 'bio', 'resume_url', 'theme_id', 'pinned_project_ids', 'pinned_skill_ids', 'section_order', 'experience_overrides', 'is_published', 'is_unlisted', 'expires_at'],
  projects: ['id', 'slug', 'title', 'tagline', 'kind', 'tier', 'status', 'role', 'category', 'year', 'team_size', 'users_count', 'tech_stack', 'metrics', 'cover_url', 'gallery_urls', 'case_study_md', 'architecture_md', 'retrospective_md', 'live_url', 'repo_url', 'is_visible', 'sort_order'],
  experiences: ['id', 'company', 'role', 'location', 'start_date', 'end_date', 'is_current', 'bullets', 'tags', 'is_visible', 'sort_order'],
  skills: ['id', 'name', 'category', 'proficiency', 'years', 'is_visible', 'sort_order'],
  testimonials: ['id', 'author', 'role', 'company', 'quote', 'avatar_url', 'source_url', 'is_visible', 'sort_order'],
  blog_posts: ['id', 'slug', 'title', 'excerpt', 'body_md', 'cover_url', 'cover_alt', 'tags', 'published_at', 'is_published'],
};

const required: Record<VersionedTable, string[]> = {
  themes: ['name', 'slug'],
  personas: ['slug', 'label'],
  projects: ['slug', 'title'],
  experiences: ['company', 'role'],
  skills: ['name'],
  testimonials: ['author', 'quote'],
  blog_posts: ['slug', 'title'],
};

export function buildRestorePayload(tableName: string, rowId: string, value: Json): Record<string, Json | undefined> | null {
  if (!Object.hasOwn(fields, tableName)) return null;
  const table = tableName as VersionedTable;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string, Json | undefined>;
  if (data.id !== rowId || required[table].some((key) => typeof data[key] !== 'string')) return null;
  return Object.fromEntries(fields[table]
    .filter((key) => key in data)
    .map((key) => [key, data[key]]));
}
