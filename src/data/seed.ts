import type { PortfolioContent } from '../types';
import { normalizeThemeTokens } from '../lib/theme.ts';

const defaultTokens = normalizeThemeTokens({});

/** Neutral empty shell used only as a structural fallback when no data source has loaded yet. */
export const emptyContent: PortfolioContent = {
  config: {
    active_theme_id: null,
    active_persona_id: null,
    full_name: '',
    role_title: '',
    location: null,
    email: null,
    availability: '',
    links: {},
  },
  personas: [],
  themes: [
    { id: 'default-theme', name: 'Default Theme', slug: 'default-theme', layout: 'spatial', tokens: defaultTokens },
  ],
  projects: [],
  experiences: [],
  skills: [],
  education: [],
  certifications: [],
  testimonials: [],
  blogPosts: [],
};

export const seedContent = emptyContent;
