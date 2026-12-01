export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>;
  Update: Partial<Row>;
  Relationships: [];
};

type Timestamped = { created_at: string; updated_at: string };
type VisibleOrdered = { is_visible: boolean; sort_order: number };

export type Database = {
  public: {
    Tables: {
      themes: Table<Timestamped & {
        id: string; name: string; slug: string; layout: string; tokens: Json;
      }, 'name' | 'slug'>;
      personas: Table<Timestamped & {
        id: string; slug: string; label: string; headline: string | null;
        subheadline: string | null; bio: string | null; resume_url: string | null;
        theme_id: string | null; pinned_project_ids: string[]; pinned_skill_ids: string[];
        section_order: string[]; experience_overrides: Json; is_published: boolean;
        is_unlisted: boolean; expires_at: string | null;
      }, 'slug' | 'label'>;
      site_config: Table<{
        id: number; active_theme_id: string | null; active_persona_id: string | null;
        full_name: string | null; role_title: string | null; location: string | null;
        email: string | null; avatar_url: string | null; availability: string | null;
        calendar_url: string | null; links: Json; proof_metrics: Json; logos: Json;
        seo_title: string | null; seo_description: string | null; og_image_url: string | null;
        updated_at: string;
      }, 'id'>;
      projects: Table<Timestamped & VisibleOrdered & {
        id: string; slug: string; title: string; tagline: string | null;
        kind: 'project' | 'venture'; tier: 'flagship' | 'shipped' | 'lab';
        status: 'live' | 'in_development' | 'archived' | 'handed_over';
        role: string | null; category: string | null; year: number | null;
        team_size: number | null; users_count: number | null; tech_stack: string[];
        metrics: Json; cover_url: string | null; gallery_urls: string[];
        case_study_md: string | null; architecture_md: string | null;
        retrospective_md: string | null; live_url: string | null; repo_url: string | null;
      }, 'slug' | 'title'>;
      experiences: Table<Timestamped & VisibleOrdered & {
        id: string; company: string; role: string; location: string | null;
        start_date: string | null; end_date: string | null; is_current: boolean;
        bullets: Json; tags: string[];
      }, 'company' | 'role'>;
      skills: Table<{ id: string; name: string; category: string | null; proficiency: number | null;
        years: number | null; is_visible: boolean; sort_order: number; updated_at: string }, 'name'>;
      education: Table<VisibleOrdered & {
        id: string; institution: string; degree: string | null; field: string | null;
        start_year: number | null; end_year: number | null; notes: string | null;
      }, 'institution'>;
      certifications: Table<VisibleOrdered & {
        id: string; name: string; issuer: string | null; issued_on: string | null;
        credential_url: string | null;
      }, 'name'>;
      testimonials: Table<VisibleOrdered & {
        id: string; author: string; role: string | null; company: string | null;
        quote: string; avatar_url: string | null; source_url: string | null;
      }, 'author' | 'quote'>;
      blog_posts: Table<Timestamped & {
        id: string; slug: string; title: string; excerpt: string; body_md: string;
        cover_url: string | null; cover_alt: string; tags: string[];
        published_at: string; is_published: boolean;
      }, 'slug' | 'title'>;
      inquiries: Table<{
        id: string; name: string; email: string; message: string; persona_slug: string | null;
        campaign: string | null; ip_hash: string | null;
        status: 'new' | 'replied' | 'interview' | 'closed'; notes: string | null;
        follow_up_on: string | null; created_at: string;
      }, 'name' | 'email' | 'message'>;
      link_visits: Table<{
        id: number; persona_slug: string | null; campaign: string | null;
        event: 'view' | 'resume_download' | 'project_open' | 'contact_open';
        project_slug: string | null; created_at: string;
      }, 'event'>;
      content_revisions: Table<{
        id: number; table_name: string; row_id: string; operation: string;
        data: Json; created_at: string;
      }, 'table_name' | 'row_id' | 'operation' | 'data'>;
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
