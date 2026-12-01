import { seedContent } from '../data/seed';
import type { Json } from './database.types';
import type { PortfolioContent, Project } from '../types';
import { supabase } from './supabase';

const projectFields =
  'id,slug,title,tagline,kind,tier,status,role,category,year,tech_stack,metrics,cover_url,case_study_md,live_url,repo_url,is_visible,sort_order';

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
  for (const key of ['github', 'linkedin', 'x'] as const) {
    const link = value[key];
    if (typeof link === 'string') links[key] = link;
  }
  return links;
}

export async function loadContent(): Promise<PortfolioContent> {
  let snapshot = seedContent;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}content.json`);
    if (response.ok) snapshot = (await response.json()) as PortfolioContent;
  } catch (error) {
    console.warn('Build-time content snapshot was unavailable; using bundled starter content.', error);
  }
  if (!supabase) return snapshot;

  const [configResult, projectsResult, skillsResult, experiencesResult, personasResult] =
    await Promise.all([
      supabase.from('site_config').select('*').eq('id', 1).maybeSingle(),
      supabase.from('projects').select(projectFields).eq('is_visible', true).order('sort_order'),
      supabase.from('skills').select('id,name,category,sort_order').eq('is_visible', true).order('sort_order'),
      supabase.from('experiences').select('*').eq('is_visible', true).order('sort_order'),
      supabase.from('personas').select('*').eq('is_published', true),
    ]);

  const errors = [
    configResult.error,
    projectsResult.error,
    skillsResult.error,
    experiencesResult.error,
    personasResult.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    console.error('Unable to refresh portfolio content from Supabase:', errors);
    return snapshot;
  }

  const projects = (projectsResult.data ?? []).map((project) => ({
    ...project,
    metrics: parseMetrics(project.metrics),
  })) satisfies Project[];
  const projectSlugById = new Map(projects.map((project) => [project.id, project.slug]));
  return {
    config: configResult.data
      ? {
          active_persona_id: configResult.data.active_persona_id,
          full_name: configResult.data.full_name ?? seedContent.config.full_name,
          role_title: configResult.data.role_title ?? seedContent.config.role_title,
          location: configResult.data.location,
          email: configResult.data.email,
          availability: configResult.data.availability ?? seedContent.config.availability,
          links: parseLinks(configResult.data.links),
        }
      : snapshot.config,
    personas: (personasResult.data ?? []).map((persona) => ({
          id: persona.id,
          slug: persona.slug,
          label: persona.label,
          headline: persona.headline ?? seedContent.personas[0].headline,
          subheadline: persona.subheadline ?? seedContent.personas[0].subheadline,
          bio: persona.bio ?? '',
          pinned_project_slugs: (persona.pinned_project_ids ?? [])
            .map((id: string) => projectSlugById.get(id))
            .filter((slug: string | undefined): slug is string => Boolean(slug)),
          section_order: persona.section_order ?? seedContent.personas[0].section_order,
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
  };
}
