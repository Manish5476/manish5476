import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { seedContent } from '../src/data/seed.ts';
import { normalizeThemeTokens } from '../src/lib/theme.ts';

const url = process.env.VITE_SUPABASE_URL?.trim();
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

if (Boolean(url) !== Boolean(key)) {
  throw new Error('Set both VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY, or neither.');
}

async function fetchRows(table, query) {
  const response = await fetch(`${url}/rest/v1/${table}?${query}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
    },
  });
  if (!response.ok) {
    throw new Error(`Snapshot request for ${table} failed (${response.status}): ${await response.text()}`);
  }
  return response.json();
}

let content = seedContent;
if (url && key) {
  const [configRows, themes, personaRows, projects, experiences, skills, education, certifications, testimonials, blogPosts] = await Promise.all([
    fetchRows('site_config', 'select=*&id=eq.1&limit=1'),
    fetchRows('themes', 'select=*&order=name.asc'),
    fetchRows('personas', 'select=*&is_published=eq.true'),
    fetchRows('projects', 'select=*&is_visible=eq.true&order=sort_order.asc'),
    fetchRows('experiences', 'select=*&is_visible=eq.true&order=sort_order.asc'),
    fetchRows('skills', 'select=*&is_visible=eq.true&order=sort_order.asc'),
    fetchRows('education', 'select=*&is_visible=eq.true&order=sort_order.asc'),
    fetchRows('certifications', 'select=*&is_visible=eq.true&order=sort_order.asc'),
    fetchRows('testimonials', 'select=*&is_visible=eq.true&order=sort_order.asc'),
    fetchRows('blog_posts', `select=*&is_published=eq.true&published_at=lte.${encodeURIComponent(new Date().toISOString())}&order=published_at.desc`),
  ]);
  const config = configRows[0];
  const slugById = new Map(projects.map((project) => [project.id, project.slug]));

  content = {
    config: config
      ? {
          active_theme_id: config.active_theme_id ?? null,
          active_persona_id: config.active_persona_id ?? null,
          full_name: config.full_name ?? seedContent.config.full_name,
          role_title: config.role_title ?? seedContent.config.role_title,
          location: config.location ?? null,
          email: config.email ?? null,
          availability: config.availability ?? seedContent.config.availability,
          links: config.links ?? seedContent.config.links,
          avatar_url: config.avatar_url ?? null,
          calendar_url: config.calendar_url ?? null,
          seo_title: config.seo_title ?? null,
          seo_description: config.seo_description ?? null,
          og_image_url: config.og_image_url ?? null,
        }
      : seedContent.config,
    themes: themes.map((theme) => ({ ...theme, tokens: normalizeThemeTokens(theme.tokens) })),
    personas: personaRows.map((persona) => ({
          id: persona.id,
          theme_id: persona.theme_id ?? null,
          slug: persona.slug,
          label: persona.label,
          headline: persona.headline ?? seedContent.personas[0].headline,
          subheadline: persona.subheadline ?? seedContent.personas[0].subheadline,
          bio: persona.bio ?? '',
          resume_url: persona.resume_url ?? null,
          pinned_project_slugs: (persona.pinned_project_ids ?? [])
            .map((id) => slugById.get(id))
            .filter(Boolean),
          pinned_skill_ids: persona.pinned_skill_ids ?? [],
          section_order: persona.section_order ?? seedContent.personas[0].section_order,
          experience_overrides: persona.experience_overrides ?? {},
          is_published: persona.is_published,
          is_unlisted: persona.is_unlisted,
          expires_at: persona.expires_at,
        })),
    projects,
    experiences: experiences.map((experience) => ({
          ...experience,
          bullets: Array.isArray(experience.bullets) ? experience.bullets : [],
          tags: experience.tags ?? [],
          location: experience.location ?? null,
          start_date: experience.start_date ?? null,
          end_date: experience.end_date ?? null,
        })),
    skills,
    education,
    certifications,
    testimonials,
    blogPosts: blogPosts.map((post) => ({ ...post, tags: post.tags ?? [] })),
  };
}

await mkdir('public', { recursive: true });
await writeFile('public/content.json', JSON.stringify(content, null, 2));
console.log(`Content snapshot ready: ${content.projects.length} projects, ${content.personas.length} personas.`);
