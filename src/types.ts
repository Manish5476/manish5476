export type Persona = {
  id?: string;
  slug: string;
  label: string;
  headline: string;
  subheadline: string;
  bio: string;
  pinned_project_slugs: string[];
  section_order: string[];
  is_published: boolean;
  is_unlisted?: boolean;
  expires_at?: string | null;
};

export type Project = {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  kind: 'project' | 'venture';
  tier: 'flagship' | 'shipped' | 'lab';
  status: 'live' | 'in_development' | 'archived' | 'handed_over';
  role: string | null;
  category: string | null;
  year: number | null;
  tech_stack: string[];
  metrics: { label: string; value: string }[];
  cover_url: string | null;
  case_study_md: string | null;
  live_url: string | null;
  repo_url: string | null;
  is_visible: boolean;
  sort_order: number;
};

export type Experience = {
  id: string;
  company: string;
  role: string;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  bullets: string[];
  tags: string[];
  is_visible: boolean;
  sort_order: number;
};

export type SiteConfig = {
  active_persona_id?: string | null;
  full_name: string;
  role_title: string;
  location: string | null;
  email: string | null;
  availability: string;
  links: { github?: string; linkedin?: string; x?: string };
};

export type PortfolioContent = {
  config: SiteConfig;
  personas: Persona[];
  projects: Project[];
  experiences: Experience[];
  skills: { id: string; name: string; category: string | null; sort_order: number }[];
};
