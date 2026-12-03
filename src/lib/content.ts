import { emptyContent } from '../data/seed';
import type { Json } from './database.types';
import type { BlogPost, PortfolioContent, Project } from '../types';
import { supabase } from './supabase';
import { normalizeThemeTokens } from './theme';

let contentLoadPromise: Promise<PortfolioContent> | null = null;

const projectFields =
  'id,slug,title,tagline,kind,tier,status,role,category,year,team_size,users_count,tech_stack,metrics,cover_url,gallery_urls,case_study_md,architecture_md,retrospective_md,live_url,repo_url,is_visible,sort_order';

function parseMetrics(value: Json): Project['metrics'] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const label = item.label;
    const metricValue = item.value;
    if (typeof label !== 'string' || typeof metricValue !== 'string') return [];
    return [{ label, value: metricValue }];
  });
}

function parseLinks(value: Json): PortfolioContent['config']['links'] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const links: PortfolioContent['config']['links'] = {};
  for (const key of ['github', 'linkedin', 'x', 'leetcode'] as const) {
    const link = value[key];
    if (typeof link === 'string') links[key] = link;
  }
  if (Array.isArray(value.custom)) {
    links.custom = value.custom.flatMap((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
      const { label, url } = item;
      return typeof label === 'string' && typeof url === 'string' ? [{ label, url }] : [];
    });
  }
  return links;
}

function parseExperienceOverrides(value: unknown): NonNullable<PortfolioContent['personas'][number]['experience_overrides']> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const overrides: NonNullable<PortfolioContent['personas'][number]['experience_overrides']> = {};
  for (const [id, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const raw = entry as Record<string, unknown>;
    const hidden = raw.hidden === true;
    const bullets = Array.isArray(raw.bullets)
      ? raw.bullets.filter((bullet): bullet is string => typeof bullet === 'string')
      : undefined;
    if (hidden || bullets) overrides[id] = {
      ...(hidden ? { hidden: true } : {}),
      ...(bullets ? { bullets } : {}),
    };
  }
  return overrides;
}

async function loadContentOnce(): Promise<PortfolioContent> {
  let snapshot = emptyContent;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}content.json`);
    if (response.ok) {
      const loaded = await response.json() as PortfolioContent;
      snapshot = {
        ...loaded,
        themes: (loaded.themes ?? []).map((theme) => ({
          ...theme,
          tokens: normalizeThemeTokens(theme.tokens),
        })),
        blogPosts: loaded.blogPosts ?? [],
        personas: loaded.personas.map((persona) => ({
          ...persona,
          experience_overrides: parseExperienceOverrides(persona.experience_overrides),
        })),
      };
    }
  } catch (error) {
    console.warn('Build-time content snapshot was unavailable:', error);
  }
  if (!supabase) return snapshot;

  const [configResult, themesResult, projectsResult, skillsResult, experiencesResult, personasResult, educationResult, certificationsResult, testimonialsResult, blogPostsResult] =
    await Promise.all([
      supabase.from('site_config').select('*').eq('id', 1).maybeSingle(),
      supabase.from('themes').select('*').order('name'),
      supabase.from('projects').select(projectFields).eq('is_visible', true).order('sort_order'),
      supabase.from('skills').select('id,name,category,sort_order').eq('is_visible', true).order('sort_order'),
      supabase.from('experiences').select('*').eq('is_visible', true).order('sort_order'),
      supabase.from('personas').select('*').eq('is_published', true),
      supabase.from('education').select('*').eq('is_visible', true).order('sort_order'),
      supabase.from('certifications').select('*').eq('is_visible', true).order('sort_order'),
      supabase.from('testimonials').select('*').eq('is_visible', true).order('sort_order'),
      supabase.from('blog_posts').select('*').eq('is_published', true).lte('published_at', new Date().toISOString()).order('published_at', { ascending: false }),
    ]);

  const errors = [
    configResult.error,
    themesResult.error,
    projectsResult.error,
    skillsResult.error,
    experiencesResult.error,
    personasResult.error,
    educationResult.error,
    certificationsResult.error,
    testimonialsResult.error,
    blogPostsResult.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    console.error('Unable to refresh portfolio content from Supabase:', errors);
    return snapshot;
  }

  const projects = (projectsResult.data ?? []).map((project) => ({
    ...project,
    metrics: parseMetrics(project.metrics),
  })) satisfies Project[];
  const blogPosts = (blogPostsResult.data ?? []).map((post) => ({
    ...post,
    tags: post.tags ?? [],
  })) satisfies BlogPost[];
  const projectSlugById = new Map(projects.map((project) => [project.id, project.slug]));
  return {
    config: configResult.data
      ? {
          active_theme_id: configResult.data.active_theme_id,
          active_persona_id: configResult.data.active_persona_id,
          full_name: configResult.data.full_name ?? '',
          role_title: configResult.data.role_title ?? '',
          location: configResult.data.location,
          email: configResult.data.email,
          availability: configResult.data.availability ?? '',
          links: parseLinks(configResult.data.links),
          avatar_url: configResult.data.avatar_url,
          calendar_url: configResult.data.calendar_url,
          seo_title: configResult.data.seo_title,
          seo_description: configResult.data.seo_description,
          og_image_url: configResult.data.og_image_url,
        }
      : emptyContent.config,
    themes: (themesResult.data ?? []).map((theme) => ({
      ...theme,
      tokens: normalizeThemeTokens(theme.tokens),
    })),
    personas: (personasResult.data ?? []).map((persona) => ({
          id: persona.id,
          theme_id: persona.theme_id,
          slug: persona.slug,
          label: persona.label,
          headline: persona.headline ?? '',
          subheadline: persona.subheadline ?? '',
          bio: persona.bio ?? '',
          resume_url: persona.resume_url ?? null,
          pinned_project_slugs: (persona.pinned_project_ids ?? [])
            .map((id: string) => projectSlugById.get(id))
            .filter((slug: string | undefined): slug is string => Boolean(slug)),
          pinned_skill_ids: persona.pinned_skill_ids ?? [],
          section_order: persona.section_order ?? ['proof', 'work', 'about', 'skills', 'blog'],
          experience_overrides: parseExperienceOverrides(persona.experience_overrides),
          is_published: persona.is_published,
          is_unlisted: persona.is_unlisted,
          expires_at: persona.expires_at,
        })),
    projects,
    experiences: (experiencesResult.data ?? []).map((experience) => ({
          ...experience,
          bullets: Array.isArray(experience.bullets)
            ? experience.bullets.filter((bullet): bullet is string => typeof bullet === 'string')
            : [],
          tags: experience.tags ?? [],
          location: experience.location ?? null,
          start_date: experience.start_date ?? null,
          end_date: experience.end_date ?? null,
        })),
    skills: (skillsResult.data ?? []).map((skill) => ({
      ...skill,
      category: skill.category ?? null,
    })),
    education: educationResult.data ?? [],
    certifications: certificationsResult.data ?? [],
    testimonials: testimonialsResult.data ?? [],
    blogPosts,
  };
}

export function loadContent(): Promise<PortfolioContent> {
  if (!contentLoadPromise) {
    contentLoadPromise = loadContentOnce().finally(() => {
      contentLoadPromise = null;
    });
  }
  return contentLoadPromise;
}
