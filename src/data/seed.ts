import type { PortfolioContent } from '../types';
import {
  DEFAULT_DARK_PALETTE,
  DEFAULT_LIGHT_PALETTE,
  GALLERY_SLATE_TOKENS,
  VAN_GOGH_OCHRE_TOKENS,
  type ThemeTokens,
} from '../lib/theme.ts';

const studioTokens: ThemeTokens = {
  cardStyle: 'editorial',
  light: DEFAULT_LIGHT_PALETTE,
  dark: DEFAULT_DARK_PALETTE,
};

/** Neutral empty state before live content loads from snapshot/Supabase, plus seeded theme definitions. */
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
    { id: 'default-studio', name: 'Studio Light', slug: 'studio-light', layout: 'spatial', tokens: studioTokens },
    { id: 'gallery-slate', name: 'Gallery Slate', slug: 'gallery-slate', layout: 'orbital', tokens: GALLERY_SLATE_TOKENS },
    { id: 'van-gogh-ochre', name: 'Van Gogh Ochre', slug: 'van-gogh-ochre', layout: 'split-card', tokens: VAN_GOGH_OCHRE_TOKENS },
  ],
  projects: [],
  experiences: [],
  skills: [],
  education: [],
  certifications: [],
  testimonials: [],
  blogPosts: [],
};
