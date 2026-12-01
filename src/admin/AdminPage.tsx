import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Database, Json } from '../lib/database.types';
import { isValidProjectSlug, slugifyProjectTitle } from './project-form';
import { ProfileSection } from './ProfileSection';
import { BlogSection } from './BlogSection';
import { uploadAdminAsset } from './media';
import { ImageDropzone } from './ImageDropzone';
import { AdminResourceSection } from './AdminResourceSections';
import { ThemeSection } from './ThemeSection';
import { PersonaSection } from './PersonaSection';
import { JDMatcherSection } from './JDMatcherSection';
import { RevisionHistorySection } from './RevisionHistorySection';
import { MediaBackupSection } from './MediaBackupSection';
import { MarkdownEditor } from './MarkdownEditor';
import { AdminDrawer } from './AdminDrawer';
import {
  AdminAnalytics,
  AdminDashboard,
  AdminInquiries,
  AdminPublishSection,
  AdminResumeSection,
} from './AdminOperations';

type AdminSection =
  | 'overview' | 'profile' | 'projects' | 'blog' | 'experience' | 'skills' | 'education'
  | 'certifications' | 'testimonials' | 'personas' | 'inquiries' | 'analytics'
  | 'resume' | 'publish' | 'themes' | 'jd-matcher' | 'revisions' | 'media-backups';

const adminSectionGroups: Array<{ label: string; sections: Array<{ id: AdminSection; label: string }> }> = [
  { label: 'Workspace', sections: [
    { id: 'overview', label: 'Overview' },
    { id: 'profile', label: 'Profile' },
  ] },
  { label: 'Content', sections: [
    { id: 'projects', label: 'Projects' },
    { id: 'blog', label: 'Writing / blog' },
    { id: 'experience', label: 'Experience' },
    { id: 'skills', label: 'Skills' },
    { id: 'education', label: 'Education' },
    { id: 'certifications', label: 'Certifications' },
    { id: 'testimonials', label: 'Testimonials' },
  ] },
  { label: 'Presentation', sections: [
    { id: 'personas', label: 'Personas' },
    { id: 'themes', label: 'Themes' },
    { id: 'jd-matcher', label: 'JD Matcher' },
  ] },
  { label: 'Operations', sections: [
    { id: 'revisions', label: 'Revisions' },
    { id: 'media-backups', label: 'Media & backups' },
    { id: 'resume', label: 'Résumés' },
  ] },
  { label: 'Audience', sections: [
    { id: 'inquiries', label: 'Inquiries' },
    { id: 'analytics', label: 'Analytics' },
  ] },
  { label: 'Deployment', sections: [
    { id: 'publish', label: 'Publish' },
  ] },
];

type AdminProject = {
  id: string;
  title: string;
  slug: string;
  tagline: string | null;
  kind: 'project' | 'venture';
  tier: 'flagship' | 'shipped' | 'lab';
  status: 'live' | 'in_development' | 'archived' | 'handed_over';
  is_visible: boolean;
  sort_order: number;
  live_url: string | null;
  repo_url: string | null;
  role: string | null;
  category: string | null;
  year: number | null;
  team_size: number | null;
  users_count: number | null;
  tech_stack: string[];
  metrics: { label: string; value: string }[];
  cover_url: string | null;
  gallery_urls: string[];
  case_study_md: string | null;
  architecture_md: string | null;
  retrospective_md: string | null;
};
type ProjectDraft = Pick<AdminProject, 'title' | 'slug' | 'tagline' | 'kind' | 'tier' | 'status'> & {
  live_url: string;
  repo_url: string;
  role: string;
  category: string;
  year: string;
  team_size: string;
  users_count: string;
  tech_stack: string;
  metrics: string;
  cover_url: string;
  gallery_urls: string;
  case_study_md: string;
  architecture_md: string;
  retrospective_md: string;
};
type GitHubRepository = {
  full_name: string;
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  language: string | null;
  topics: string[];
  private: boolean;
  default_branch: string;
  updated_at: string;
};
type GitHubRepositoriesResponse = { repositories: GitHubRepository[]; truncated: boolean };

function parseProjectMetrics(value: Json): AdminProject['metrics'] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    return typeof item.label === 'string' && typeof item.value === 'string'
      ? [{ label: item.label, value: item.value }]
      : [];
  });
}

function toAdminProject(row: Database['public']['Tables']['projects']['Row']): AdminProject {
  return { ...row, metrics: parseProjectMetrics(row.metrics) };
}
type ProjectKind = ProjectDraft['kind'];
type ProjectTier = ProjectDraft['tier'];
type ProjectStatus = ProjectDraft['status'];

function isProjectKind(value: string): value is ProjectKind {
  return value === 'project' || value === 'venture';
}

function isProjectTier(value: string): value is ProjectTier {
  return value === 'flagship' || value === 'shipped' || value === 'lab';
}

function isProjectStatus(value: string): value is ProjectStatus {
  return value === 'live' || value === 'in_development' || value === 'archived' || value === 'handed_over';
}

const emptyDraft: ProjectDraft = {
  title: '',
  slug: '',
  tagline: '',
  kind: 'project',
  tier: 'shipped',
  status: 'in_development',
  live_url: '',
  repo_url: '',
  role: '',
  category: '',
  year: '',
  team_size: '',
  users_count: '',
  tech_stack: '',
  metrics: '',
  cover_url: '',
  gallery_urls: '',
  case_study_md: '',
  architecture_md: '',
  retrospective_md: '',
};

export function Component() {
  const [user, setUser] = useState<User | null>(null);
  const [siteName, setSiteName] = useState('Portfolio');
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProjectDraft>(emptyDraft);
  const [slugEdited, setSlugEdited] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [githubRepositories, setGitHubRepositories] = useState<GitHubRepository[]>([]);
  const [githubLoading, setGitHubLoading] = useState(false);
  const [githubStatus, setGitHubStatus] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [projectEditorOpen, setProjectEditorOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message);
      if (active) setUser(data.session?.user ?? null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !user) return;
    let active = true;
    supabase.from('site_config').select('full_name').eq('id', 1).maybeSingle().then(({ data, error: nameError }) => {
      if (!active) return;
      if (nameError) setError(nameError.message);
      else setSiteName(data?.full_name?.trim() || 'Portfolio');
    });
    setProjectsLoading(true);
    setError('');
    supabase.from('projects').select('*').order('sort_order')
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) setError(queryError.message);
        else setProjects((data ?? []).map(toAdminProject));
        setProjectsLoading(false);
      });
    return () => { active = false; };
  }, [user]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (signInError) setError(signInError.message);
    else setUser(data.user);
  }

  async function toggleVisibility(project: AdminProject) {
    if (!supabase) return;
    const { error: updateError } = await supabase.from('projects').update({ is_visible: !project.is_visible }).eq('id', project.id);
    if (updateError) setError(updateError.message);
    else setProjects((items) => items.map((item) => item.id === project.id ? { ...item, is_visible: !item.is_visible } : item));
  }

  async function loadGitHubRepositories() {
    if (!supabase) return;
    setGitHubLoading(true);
    setGitHubStatus('');
    const { data, error: invokeError } = await supabase.functions.invoke<GitHubRepositoriesResponse>(
      'github-repositories',
      { body: {} },
    );
    setGitHubLoading(false);
    if (invokeError) {
      setGitHubStatus(`Could not load GitHub repositories. Confirm the github-repositories function is deployed and GH_REPOSITORIES_TOKEN is configured. (${invokeError.message})`);
      return;
    }
    if (!data || !Array.isArray(data.repositories)) {
      setGitHubStatus('The GitHub repository service returned an invalid response.');
      return;
    }
    setGitHubRepositories(data.repositories);
    setGitHubStatus(data.truncated ? 'Showing the first 1,000 repositories. Narrow the GitHub token to the repositories you need.' : `${data.repositories.length} repositories loaded.`);
  }

  function importRepository(fullName: string) {
    const repository = githubRepositories.find((item) => item.full_name === fullName);
    if (!repository) return;
    const title = repository.name;
    setDraft((current) => ({
      ...current,
      title,
      slug: slugifyProjectTitle(title),
      tagline: repository.description ?? current.tagline,
      repo_url: repository.html_url,
      live_url: repository.homepage ?? current.live_url,
      tech_stack: [...new Set([repository.language, ...repository.topics].filter((item): item is string => Boolean(item)))].join(', '),
    }));
    setSlugEdited(false);
    setError('');
  }

  async function uploadCover(file?: File) {
    if (!file || !user) return;
    setUploadingCover(true);
    setError('');
    try {
      const coverUrl = await uploadAdminAsset(user.id, 'portfolio-media', file);
      setDraft((current) => ({ ...current, cover_url: coverUrl }));
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Project image upload failed.');
    } finally {
      setUploadingCover(false);
    }
  }

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const slug = draft.slug.trim();
    const liveUrl = draft.live_url.trim();
    if (!isValidProjectSlug(slug)) {
      setError('Use a short slug like “apex-infinity”. Put the full website address in Live project URL.');
      return;
    }
    if (liveUrl && !/^https?:\/\/\S+$/i.test(liveUrl)) {
      setError('Live project URL must start with https:// or http://.');
      return;
    }
    const repoUrl = draft.repo_url.trim();
    if (repoUrl && !/^https?:\/\/\S+$/i.test(repoUrl)) {
      setError('Repository URL must start with https:// or http://.');
      return;
    }
    const metrics = draft.metrics.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
      const separator = line.indexOf('|');
      return separator < 1
        ? null
        : { label: line.slice(0, separator).trim(), value: line.slice(separator + 1).trim() };
    });
    if (metrics.some((metric) => !metric || !metric.label || !metric.value)) {
      setError('Enter each proof metric on its own line as “Label | Value”.');
      return;
    }
    const integerFields = [
      ['year', draft.year],
      ['team size', draft.team_size],
      ['user count', draft.users_count],
    ] as const;
    for (const [label, value] of integerFields) {
      if (value && (!Number.isInteger(Number(value)) || Number(value) < 0)) {
        setError(`${label} must be a non-negative whole number.`);
        return;
      }
    }

    setBusy(true);
    setError('');
    const payload = {
      ...draft,
      title: draft.title.trim(),
      slug,
      tagline: draft.tagline?.trim() || null,
      live_url: liveUrl || null,
      repo_url: repoUrl || null,
      role: draft.role.trim() || null,
      category: draft.category.trim() || null,
      year: draft.year ? Number(draft.year) : null,
      team_size: draft.team_size ? Number(draft.team_size) : null,
      users_count: draft.users_count ? Number(draft.users_count) : null,
      tech_stack: [...new Set(draft.tech_stack.split(',').map((item) => item.trim()).filter(Boolean))],
      metrics: metrics.filter((metric): metric is { label: string; value: string } => metric !== null),
      cover_url: draft.cover_url.trim() || null,
      gallery_urls: draft.gallery_urls.split('\n').map((item) => item.trim()).filter(Boolean),
      case_study_md: draft.case_study_md.trim() || null,
      architecture_md: draft.architecture_md.trim() || null,
      retrospective_md: draft.retrospective_md.trim() || null,
    };
    const result = editingId
      ? await supabase.from('projects').update(payload).eq('id', editingId)
      : await supabase.from('projects').insert({
          ...payload,
          is_visible: false,
          sort_order: projects.length,
        });
    setBusy(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }

    const { data, error: refreshError } = await supabase
      .from('projects')
      .select('*')
      .order('sort_order');
    if (refreshError) {
      setError(refreshError.message);
      return;
    }
    setProjects((data ?? []).map(toAdminProject));
    setEditingId(null);
    setDraft(emptyDraft);
    setSlugEdited(false);
    setProjectEditorOpen(false);
  }

  function editProject(project: AdminProject) {
    setEditingId(project.id);
    setDraft({
      title: project.title,
      slug: project.slug,
      tagline: project.tagline ?? '',
      kind: project.kind,
      tier: project.tier,
      status: project.status,
      live_url: project.live_url ?? '',
      repo_url: project.repo_url ?? '',
      role: project.role ?? '',
      category: project.category ?? '',
      year: project.year?.toString() ?? '',
      team_size: project.team_size?.toString() ?? '',
      users_count: project.users_count?.toString() ?? '',
      tech_stack: project.tech_stack.join(', '),
      metrics: project.metrics.map((metric) => `${metric.label} | ${metric.value}`).join('\n'),
      cover_url: project.cover_url ?? '',
      gallery_urls: project.gallery_urls.join('\n'),
      case_study_md: project.case_study_md ?? '',
      architecture_md: project.architecture_md ?? '',
      retrospective_md: project.retrospective_md ?? '',
    });
    setSlugEdited(true);
    setProjectEditorOpen(true);
  }

  function startProject() {
    setEditingId(null);
    setDraft(emptyDraft);
    setSlugEdited(false);
    setError('');
    setProjectEditorOpen(true);
  }

  async function deleteProject(project: AdminProject) {
    if (!supabase || !window.confirm(`Permanently delete "${project.title}"?`)) return;
    const { error: deleteError } = await supabase.from('projects').delete().eq('id', project.id);
    if (deleteError) setError(deleteError.message);
    else setProjects((items) => items.filter((item) => item.id !== project.id));
  }

  async function signOut() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
    else setUser(null);
  }

  return <main className="admin-page">
    <header className="case-nav"><Link className="wordmark" to="/"><span className="wordmark-dot" /><span className="wordmark-label">{siteName}</span></Link><Link className="text-link" to="/">View public site ↗</Link></header>
    <section className="admin-panel">
      <p className="eyebrow">PRIVATE / COMMAND CENTER</p>
      <h1>{user ? 'Content, at a glance.' : 'Welcome back.'}</h1>
      {!supabase ? <div className="setup-notice" role="status"><strong>Supabase isn't configured yet.</strong><p>Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to your local `.env` file after creating the project and applying the migration.</p></div> :
        !user ? <form className="admin-form" onSubmit={signIn}>
          <label>Email<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          <button className="button button-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'}</button>
        </form> : <div className="admin-content">
          <div className="admin-toolbar"><p>Signed in as {user.email}</p><button className="button button-quiet" onClick={signOut}>Sign out</button></div>
          <nav className="admin-nav" aria-label="Admin sections">
            {adminSectionGroups.map((group) => <div className="admin-nav-group" key={group.label}>
              <span className="admin-nav-group-label">{group.label}</span>
              {group.sections.map((section) => <button className={activeSection === section.id ? 'is-active' : ''} type="button" key={section.id} aria-current={activeSection === section.id ? 'page' : undefined} onClick={() => setActiveSection(section.id)}>{section.label}</button>)}
            </div>)}
          </nav>
          <div className="admin-main-content">
          {activeSection === 'overview' && <AdminDashboard onNavigate={(section) => setActiveSection(section)} />}
          {activeSection === 'profile' && <ProfileSection userId={user.id} onNameChange={(name) => setSiteName(name.trim() || 'Portfolio')} />}
          {activeSection === 'blog' && <BlogSection userId={user.id} />}
          {activeSection === 'experience' && <AdminResourceSection resource="experience" />}
          {activeSection === 'skills' && <AdminResourceSection resource="skills" />}
          {activeSection === 'education' && <AdminResourceSection resource="education" />}
          {activeSection === 'certifications' && <AdminResourceSection resource="certifications" />}
          {activeSection === 'testimonials' && <AdminResourceSection resource="testimonials" />}
          {activeSection === 'personas' && <PersonaSection />}
          {activeSection === 'themes' && <ThemeSection />}
          {activeSection === 'jd-matcher' && <JDMatcherSection onCreated={() => setActiveSection('personas')} />}
          {activeSection === 'revisions' && <RevisionHistorySection />}
          {activeSection === 'media-backups' && <MediaBackupSection userId={user.id} />}
          {activeSection === 'inquiries' && <AdminInquiries />}
          {activeSection === 'analytics' && <AdminAnalytics />}
          {activeSection === 'resume' && <AdminResumeSection userId={user.id} />}
          {activeSection === 'publish' && <AdminPublishSection />}
          {activeSection === 'projects' && <>
          <div className="admin-section-heading"><div><p className="eyebrow">PORTFOLIO CONTENT</p><h2>Projects</h2><p className="admin-section-note">Create a draft, then make it visible when it’s ready.</p></div><button className="button button-primary" type="button" onClick={startProject}>Add project</button></div>
          <AdminDrawer open={projectEditorOpen} title={editingId ? 'Edit project' : 'Add project'} description="Create a draft, then make it visible when it’s ready." onClose={() => setProjectEditorOpen(false)} wide>
          <form className="admin-project-form" onSubmit={(event) => void saveProject(event)}>
            <p className="eyebrow">{editingId ? 'EDIT PROJECT' : 'NEW DRAFT'}</p>
            <section className="admin-github-import" aria-label="Import project from GitHub">
              <div><strong>Start from a GitHub repository</strong><p>Select one of your public or private repositories to prefill the project details.</p></div>
              <button className="button button-quiet" type="button" onClick={() => void loadGitHubRepositories()} disabled={githubLoading}>{githubLoading ? 'Loading repositories…' : 'Load repositories'}</button>
              {githubRepositories.length > 0 && <label>Repository<select defaultValue="" onChange={(event) => importRepository(event.target.value)}>
                <option value="" disabled>Choose a repository</option>
                {githubRepositories.map((repository) => <option key={repository.full_name} value={repository.full_name}>{repository.full_name}{repository.private ? ' · Private' : ''}</option>)}
              </select></label>}
              {githubStatus && <p className={githubStatus.startsWith('Could not') ? 'form-error' : 'admin-help'} role={githubStatus.startsWith('Could not') ? 'alert' : 'status'}>{githubStatus}</p>}
            </section>
            <section className="admin-form-section">
              <div className="admin-form-section-heading"><span>01 / IDENTITY</span><p>What this project is and where people can find it.</p></div>
              <div className="admin-project-basics">
              <label>Project title<input value={draft.title} onChange={(event) => {
                const title = event.target.value;
                setDraft((current) => ({
                  ...current,
                  title,
                  slug: slugEdited && current.slug ? current.slug : slugifyProjectTitle(title),
                }));
              }} required maxLength={120} placeholder="Apex Infinity" /></label>
              <label>Project slug<input value={draft.slug} onChange={(event) => {
                setSlugEdited(true);
                setDraft({ ...draft, slug: event.target.value.toLowerCase() });
                setError('');
              }} required maxLength={100} autoCapitalize="none" spellCheck={false} aria-describedby="project-slug-help" aria-invalid={Boolean(draft.slug) && !isValidProjectSlug(draft.slug)} />
                <span className="admin-help" id="project-slug-help">Auto-created from the title. Use lowercase words and hyphens, e.g. <code>apex-infinity</code>.</span>
              </label>
              </div>
              <div className="admin-profile-grid">
            <label><span>Live project URL <span className="admin-label-note">Optional</span></span><input type="url" value={draft.live_url} onChange={(event) => {
              setDraft({ ...draft, live_url: event.target.value });
              setError('');
            }} placeholder="https://apex-infinity.example" autoCapitalize="none" /></label>
            <label>Repository URL<input type="url" value={draft.repo_url} onChange={(event) => setDraft({ ...draft, repo_url: event.target.value })} placeholder="https://github.com/owner/repository" autoCapitalize="none" /></label>
              </div>
              <p className="admin-help">Paste the full website address here. The slug above is only used in the portfolio page URL.</p>
              <label>Short description<textarea value={draft.tagline ?? ''} onChange={(event) => setDraft({ ...draft, tagline: event.target.value })} maxLength={300} rows={3} placeholder="What does this project do?" /></label>
            </section>
            <section className="admin-form-section">
              <div className="admin-form-section-heading"><span>02 / PROJECT DETAILS</span><p>Give reviewers accurate context, scope, and proof.</p></div>
            <div className="admin-form-row">
              <label>Your role<input value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })} placeholder="Solo builder, Lead developer…" /></label>
              <label>Category<input value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} placeholder="Product, Venture…" /></label>
              <label>Year<input type="number" min="0" step="1" value={draft.year} onChange={(event) => setDraft({ ...draft, year: event.target.value })} /></label>
            </div>
            <div className="admin-form-row">
              <label>Team size<input type="number" min="0" step="1" value={draft.team_size} onChange={(event) => setDraft({ ...draft, team_size: event.target.value })} /></label>
              <label>Users / scale<input type="number" min="0" step="1" value={draft.users_count} onChange={(event) => setDraft({ ...draft, users_count: event.target.value })} /></label>
              <label>Tech stack<input value={draft.tech_stack} onChange={(event) => setDraft({ ...draft, tech_stack: event.target.value })} placeholder="React, TypeScript, Supabase" /></label>
            </div>
            <div className="admin-form-row">
              <label>Kind<select value={draft.kind} onChange={(event) => { if (isProjectKind(event.target.value)) setDraft({ ...draft, kind: event.target.value }); }}><option value="project">Project</option><option value="venture">Venture</option></select></label>
              <label>Tier<select value={draft.tier} onChange={(event) => { if (isProjectTier(event.target.value)) setDraft({ ...draft, tier: event.target.value }); }}><option value="flagship">Flagship</option><option value="shipped">Shipped</option><option value="lab">Lab</option></select></label>
              <label>Status<select value={draft.status} onChange={(event) => { if (isProjectStatus(event.target.value)) setDraft({ ...draft, status: event.target.value }); }}><option value="in_development">In development</option><option value="live">Live</option><option value="handed_over">Handed over</option><option value="archived">Archived</option></select></label>
            </div>
            <label>Proof metrics <span className="admin-help">One per line as <code>Label | Value</code>; only use verified numbers.</span><textarea rows={3} value={draft.metrics} onChange={(event) => setDraft({ ...draft, metrics: event.target.value })} placeholder={'Example\nUsers | 1,200\nLoad time | 1.4 s'} /></label>
            </section>
            <section className="admin-form-section">
              <div className="admin-form-section-heading"><span>03 / VISUALS</span><p>Show the work with a cover and supporting screenshots.</p></div>
              <div className="admin-project-basics">
              <label>Cover image URL<input type="url" value={draft.cover_url} onChange={(event) => setDraft({ ...draft, cover_url: event.target.value })} placeholder="https://…" /></label>
              <ImageDropzone label={uploadingCover ? 'Uploading image…' : 'Upload cover image'} disabled={uploadingCover} onFile={(file) => void uploadCover(file)} />
              </div>
            <label>Gallery image URLs <span className="admin-help">One URL per line.</span><textarea rows={2} value={draft.gallery_urls} onChange={(event) => setDraft({ ...draft, gallery_urls: event.target.value })} /></label>
            </section>
            <section className="admin-form-section">
              <div className="admin-form-section-heading"><span>04 / CASE STUDY NOTES</span><p>Write the complete story with a formatted editor and live preview.</p></div>
              <p className="admin-help">Build a complete, scannable project story. The preview is sanitized and uses the same Markdown renderer as the public case study.</p>
              <MarkdownEditor
                label="Case study"
                description="Problem, role, approach, outcome, and lessons"
                rows={10}
                value={draft.case_study_md}
                onChange={(case_study_md) => setDraft((current) => ({ ...current, case_study_md }))}
                placeholder="Tell the story with headings and concise evidence-backed sections."
                outline={'## Context\n\n## The problem\n\n## My role\n\n## Approach\n\n## Key decisions\n\n## Outcome\n\n## What I learned'}
              />
              <div className="admin-markdown-grid">
                <MarkdownEditor
                  label="Architecture notes"
                  description="System design and trade-offs"
                  rows={9}
                  value={draft.architecture_md}
                  onChange={(architecture_md) => setDraft((current) => ({ ...current, architecture_md }))}
                  placeholder={'## System overview\n\n## Key components\n\n## Data flow\n\n## Trade-offs'}
                  outline={'## System overview\n\n## Key components\n\n## Data flow\n\n## Trade-offs'}
                />
                <MarkdownEditor
                  label="Retrospective"
                  description="What you would improve next"
                  rows={9}
                  value={draft.retrospective_md}
                  onChange={(retrospective_md) => setDraft((current) => ({ ...current, retrospective_md }))}
                  placeholder={'## What worked\n\n## What I would change\n\n## Next steps'}
                  outline={'## What worked\n\n## What I would change\n\n## Next steps'}
                />
              </div>
            </section>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="admin-form-actions"><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create hidden draft'}</button>
              <button className="button button-quiet" type="button" onClick={() => setProjectEditorOpen(false)}>Cancel</button></div>
          </form>
          </AdminDrawer>
          {projectsLoading ? <p className="admin-empty">Loading projects…</p> :
            projects.length === 0 ? error ? null : <div className="admin-empty"><strong>No projects yet</strong><p>Add your first project. It will stay hidden until you make it visible.</p></div> :
            <div className="admin-table-wrap"><table className="admin-table admin-crud-table">
              <thead><tr><th>Project</th><th>Slug</th><th>Tier / Status</th><th>Visibility</th><th>Actions</th></tr></thead>
              <tbody>{projects.map((project) => <tr key={project.id}>
                <td><strong>{project.title}</strong></td><td>{project.slug}</td><td>{project.tier} · {project.status.replaceAll('_', ' ')}</td>
                <td><button className="visibility-control" type="button" onClick={() => void toggleVisibility(project)}>{project.is_visible ? 'Visible' : 'Hidden'}</button></td>
                <td><div className="admin-project-actions"><button className="visibility-control" type="button" onClick={() => editProject(project)}>Edit</button><button className="visibility-control danger-control" type="button" onClick={() => void deleteProject(project)}>Delete</button></div></td>
              </tr>)}</tbody>
            </table></div>}
          </>}
          {error && !(activeSection === 'projects' && projectEditorOpen) && <p className="form-error" role="alert">{error}</p>}
          <p className="admin-footnote">The database RLS policies are the security boundary. This screen does not grant access by itself.</p>
          </div>
        </div>}
      {!user && error && <p className="form-error" role="alert">{error}</p>}
    </section>
  </main>;
}
