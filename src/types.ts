export type Persona = {
  id?: string;
  theme_id?: string | null;
  slug: string;
  label: string;
  headline: string;
  subheadline: string;
  bio: string;
  resume_url?: string | null;
  pinned_project_slugs: string[];
  pinned_skill_ids?: string[];
  section_order: string[];
  experience_overrides?: Record<string, { hidden?: boolean; bullets?: string[] }>;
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
  team_size?: number | null;
  users_count?: number | null;
  tech_stack: string[];
  metrics: { label: string; value: string }[];
  cover_url: string | null;
  gallery_urls?: string[];
  case_study_md: string | null;
  architecture_md?: string | null;
  retrospective_md?: string | null;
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

export type Education = {
  id: string;
  institution: string;
  degree: string | null;
  field: string | null;
  start_year: number | null;
  end_year: number | null;
  notes: string | null;
  is_visible: boolean;
  sort_order: number;
};

export type Certification = {
  id: string;
  name: string;
  issuer: string | null;
  issued_on: string | null;
  credential_url: string | null;
  is_visible: boolean;
  sort_order: number;
};

export type Testimonial = {
  id: string;
  author: string;
  role: string | null;
  company: string | null;
  quote: string;
  avatar_url: string | null;
  source_url: string | null;
  is_visible: boolean;
  sort_order: number;
};

export type BlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body_md: string;
  cover_url: string | null;
  cover_alt: string;
  tags: string[];
  published_at: string;
  is_published: boolean;
};

export type SiteLink = {
  label: string;
  url: string;
};

export type SiteConfig = {
  active_theme_id?: string | null;
  active_persona_id?: string | null;
  full_name: string;
  role_title: string;
  location: string | null;
  email: string | null;
  availability: string;
  links: { github?: string; linkedin?: string; x?: string; leetcode?: string; custom?: SiteLink[] };
  avatar_url?: string | null;
  calendar_url?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  og_image_url?: string | null;
};

export type GitHubAccountSummary = {
  username: string;
  name: string;
  avatarUrl: string | null;
  profileUrl: string;
  publicRepos: number;
  followers: number;
  following: number;
  stars: number;
};

export type GitHubRepoSummary = {
  name: string;
  fullName: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  updatedAt: string;
  url: string;
  homepage: string | null;
};

export type GitHubLanguageShare = {
  name: string;
  count: number;
  percent: number;
};

export type LeetCodeSummary = {
  username: string;
  profileUrl: string;
  ranking: number | null;
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  totalQuestions: number;
};

export type DeveloperStatsSnapshot = {
  generatedAt: string;
  source: 'snapshot' | 'live' | 'fallback';
  github: {
    accounts: GitHubAccountSummary[];
    totalRepos: number;
    totalStars: number;
    totalFollowers: number;
    topLanguages: GitHubLanguageShare[];
    recentRepos: GitHubRepoSummary[];
  } | null;
  leetcode: LeetCodeSummary | null;
};

export type PortfolioContent = {
  config: SiteConfig;
  themes: import('./lib/theme').Theme[];
  personas: Persona[];
  projects: Project[];
  experiences: Experience[];
  skills: { id: string; name: string; category: string | null; sort_order: number }[];
  education: Education[];
  certifications: Certification[];
  testimonials: Testimonial[];
  blogPosts: BlogPost[];
};
