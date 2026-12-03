import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';

let adminBootstrapCache: {
  userId: string;
  promise: Promise<{
    siteName: string;
    activeThemeId: string | null;
    themes: Theme[];
    projects: AdminProject[];
  }>;
} | null = null;
import { Link } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Database, Json } from '../lib/database.types';
import { normalizeThemeTokens, type Theme } from '../lib/theme';
import { useThemeMode } from '../lib/useThemeMode';
import { safeHttpUrl } from '../lib/utils';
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
type ProjectFilter = 'all' | 'visible' | 'drafts';

function AdminIcon({ section }: { section: AdminSection }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={adminSectionIcons[section]} />
  </svg>;
}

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

const adminSectionIcons: Record<AdminSection, string> = {
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  profile: 'M20 21a8 8 0 0 0-16 0 M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
  projects: 'm12 3 9 5-9 5-9-5 9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  blog: 'M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5',
  experience: 'M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M10 12v2h4v-2',
  skills: 'm12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z M19 16v5 M16.5 18.5h5',
  education: 'M2 9l10-5 10 5-10 5L2 9z M6 11v5c3.5 3 8.5 3 12 0v-5 M22 9v6',
  certifications: 'M12 3l2.2 2 3-.1.8 2.9 2.4 1.8-1.2 2.8.7 2.9-2.8 1.1-1.2 2.7-2.8-1.1-2.8 1.1-1.2-2.7-2.8-1.1.7-2.9-1.2-2.8 2.4-1.8.8-2.9 3 .1L12 3z M9 12l2 2 4-4',
  testimonials: 'M4 5h16v12H9l-5 4z M8 9h8 M8 13h5',
  personas: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M20 8v6 M17 11h6',
  inquiries: 'M3 5h18v14H3z M3 6l9 7 9-7',
  analytics: 'M3 3v18h18 M7 14l4-4 4 3 6-7',
  resume: 'M6 3h9l5 5v13H6z M14 3v6h6 M9 13h8 M9 17h8',
  publish: 'M12 19V5 M6 11l6-6 6 6 M4 21h16',
  themes: 'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.4-3.4 2 2 0 0 1 1.4-3.4H18a3 3 0 0 0 3-3 8.9 8.9 0 0 0-9-8.2z M7.5 10h.01 M10 7h.01 M15 7h.01 M17 10h.01',
  'jd-matcher': 'M4 4h16v16H4z M8 8h8 M8 12h5 M8 16h3 M16 15l2 2 4-5',
  revisions: 'M3 12a9 9 0 1 0 2.6-6.4L3 8 M3 3v5h5 M12 7v5l3 2',
  'media-backups': 'M3 5h18v14H3z M8 13l3-3 6 7 M14 14l2-2 5 6 M8 9h.01',
};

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
  const [projectSearch, setProjectSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>('all');
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const commandDialogRef = useRef<HTMLDialogElement>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileViewport, setMobileViewport] = useState(false);
  const mobileNavRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const hadMobileNavOpen = useRef(false);
  const [passwordDrawerOpen, setPasswordDrawerOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [themes, setThemes] = useState<Theme[]>([]);
  const [activeThemeId, setActiveThemeId] = useState<string | null>(null);
  const activeTheme = useMemo(
    () => themes.find((theme) => theme.id === activeThemeId) ?? themes[0],
    [themes, activeThemeId],
  );
  const [darkMode, toggleDarkMode] = useThemeMode(activeTheme?.tokens);
  const handleThemesChange = useCallback((nextThemes: Theme[], nextActiveId: string) => {
    setThemes(nextThemes);
    setActiveThemeId(nextActiveId || null);
  }, []);
  const activeSectionLabel = useMemo(
    () => adminSectionGroups.flatMap((group) => group.sections).find((section) => section.id === activeSection)?.label ?? 'Overview',
    [activeSection],
  );
  const filteredProjects = useMemo(() => {
    const query = projectSearch.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesFilter = projectFilter === 'all' || (projectFilter === 'visible' ? project.is_visible : !project.is_visible);
      const matchesSearch = !query || [project.title, project.slug, project.tagline ?? '', project.category ?? '']
        .some((value) => value.toLowerCase().includes(query));
      return matchesFilter && matchesSearch;
    });
  }, [projects, projectFilter, projectSearch]);
  const filteredCommands = useMemo(
    () => adminSectionGroups.flatMap((group) => group.sections.map((section) => ({ ...section, group: group.label })))
      .filter((section) => `${section.label} ${section.group}`.toLowerCase().includes(commandQuery.trim().toLowerCase())),
    [commandQuery],
  );

  useEffect(() => {
    const media = window.matchMedia('(max-width: 860px)');
    const updateViewport = () => {
      setMobileViewport(media.matches);
      if (!media.matches) setMobileNavOpen(false);
    };
    updateViewport();
    media.addEventListener('change', updateViewport);
    return () => media.removeEventListener('change', updateViewport);
  }, []);

  useEffect(() => {
    function handleShortcuts(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && user) {
        event.preventDefault();
        setCommandQuery('');
        setCommandOpen(true);
      }
      if (event.key === 'Escape') setMobileNavOpen(false);
    }
    window.addEventListener('keydown', handleShortcuts);
    return () => window.removeEventListener('keydown', handleShortcuts);
  }, [user]);

  useEffect(() => {
    if (commandOpen) setMobileNavOpen(false);
  }, [commandOpen]);

  useEffect(() => {
    if (!mobileNavOpen) {
      if (hadMobileNavOpen.current) menuButtonRef.current?.focus();
      hadMobileNavOpen.current = false;
      return;
    }

    hadMobileNavOpen.current = true;
    const rail = mobileNavRef.current;
    rail?.querySelector<HTMLButtonElement>('.admin-nav button.is-active')?.focus();
    function keepFocusInRail(event: KeyboardEvent) {
      if (event.key !== 'Tab' || !rail) return;
      const focusable = [...rail.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener('keydown', keepFocusInRail);
    return () => window.removeEventListener('keydown', keepFocusInRail);
  }, [mobileNavOpen]);

  useEffect(() => {
    const dialog = commandDialogRef.current;
    if (!dialog) return;
    if (commandOpen && !dialog.open) dialog.showModal();
    else if (!commandOpen && dialog.open) dialog.close();
  }, [commandOpen]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message);
      if (active) setUser((current) => current?.id === data.session?.user?.id ? current : data.session?.user ?? null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser((current) => current?.id === session?.user?.id ? current : session?.user ?? null);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const userId = user?.id ?? null;

  useEffect(() => {
    if (!supabase || !userId) return;
    let active = true;

    if (!adminBootstrapCache || adminBootstrapCache.userId !== userId) {
      adminBootstrapCache = {
        userId,
        promise: Promise.all([
          supabase.from('site_config').select('full_name,active_theme_id').eq('id', 1).maybeSingle(),
          supabase.from('themes').select('*').order('name'),
          supabase.from('projects').select('*').order('sort_order'),
        ]).then(([configResult, themesResult, projectsResult]) => ({
          siteName: configResult.data?.full_name?.trim() || 'Portfolio',
          activeThemeId: configResult.data?.active_theme_id ?? null,
          themes: (themesResult.data ?? []).map((row) => ({
            id: row.id,
            name: row.name,
            slug: row.slug,
            layout: row.layout,
            tokens: normalizeThemeTokens(row.tokens),
          })),
          projects: (projectsResult.data ?? []).map(toAdminProject),
        })),
      };
    }

    setProjectsLoading(true);
    setError('');
    void adminBootstrapCache.promise
      .then((bootstrap) => {
        if (!active) return;
        setSiteName(bootstrap.siteName);
        setActiveThemeId(bootstrap.activeThemeId);
        setThemes(bootstrap.themes);
        setProjects(bootstrap.projects);
        setProjectsLoading(false);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(loadError instanceof Error ? loadError.message : 'Unable to load admin data.');
        setProjectsLoading(false);
      });
    return () => { active = false; };
  }, [userId]);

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
    else {
      adminBootstrapCache = null;
      setUser(null);
    }
  }

  function openPasswordDrawer() {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
    setPasswordSuccess('');
    setPasswordDrawerOpen(true);
  }

  async function handleUpdatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user?.email) {
      setPasswordError('An active signed-in email session is required to change your password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    if (currentPassword === newPassword) {
      setPasswordError('Choose a new password that differs from your current password.');
      return;
    }

    setPasswordBusy(true);
    setPasswordError('');
    setPasswordSuccess('');

    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });
    if (reauthError) {
      setPasswordBusy(false);
      setPasswordError('Current password is incorrect.');
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordBusy(false);
    if (updateError) {
      setPasswordError(updateError.message);
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordSuccess('Password updated successfully.');
  }

  return <main className="admin-page">
    {!supabase || !user ? <div className="admin-login-shell">
      <header className="admin-hud admin-login-hud">
        <Link className="admin-brand" to="/"><span className="wordmark-dot" /><span>{siteName}</span><kbd>COMMAND CENTER</kbd></Link>
        <Link className="admin-public-link" to="/">View public site <span aria-hidden="true">↗</span></Link>
      </header>
      <section className="admin-login-card">
        <p className="eyebrow">PRIVATE / COMMAND CENTER</p>
        <h1>{supabase ? 'Welcome back.' : 'Setup required.'}</h1>
        {!supabase
          ? <div className="setup-notice" role="status"><strong>Supabase isn't configured yet.</strong><p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to your local <code>.env</code> file after creating the project and applying the migration.</p></div>
          : <form className="admin-form" onSubmit={signIn}>
            <label>Email<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
            <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
            <button className="button button-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'}</button>
            {error && <p className="form-error" role="alert">{error}</p>}
          </form>}
      </section>
    </div> : <div className="admin-shell">
      <header className="admin-hud">
        <div className="admin-hud-identity">
          <button ref={menuButtonRef} className="admin-menu-trigger" type="button" aria-label="Open admin navigation" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(true)}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <Link className="admin-brand" to="/"><span className="wordmark-dot" /><span>{siteName}</span></Link>
          <kbd className="admin-command-badge">COMMAND CENTER</kbd>
          <span className="admin-breadcrumb" aria-current="page"><span aria-hidden="true">/</span> {activeSectionLabel}</span>
        </div>
        <div className="admin-hud-actions">
          <button className="admin-command-trigger" type="button" aria-keyshortcuts="Meta+K Control+K" onClick={() => { setCommandQuery(''); setCommandOpen(true); }}>
            <span>Quick command</span><kbd>⌘ K</kbd>
          </button>
          <button className="admin-mode-toggle" type="button" aria-label={`Switch to ${darkMode ? 'light' : 'dark'} mode`} title={`Switch to ${darkMode ? 'light' : 'dark'} mode`} onClick={toggleDarkMode}>
            {darkMode
              ? <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></svg>
              : <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5z" /></svg>}
          </button>
          <Link className="admin-public-link" to="/">View public site <span aria-hidden="true">↗</span></Link>
        </div>
      </header>
      <div className="admin-workspace">
        {mobileNavOpen && <button className="admin-rail-backdrop" type="button" aria-label="Close admin navigation" onClick={() => setMobileNavOpen(false)} />}
        <aside ref={mobileNavRef} className={`admin-rail${mobileNavOpen ? ' is-open' : ''}`} aria-label="Admin workspace" aria-hidden={mobileViewport && !mobileNavOpen} inert={mobileViewport && !mobileNavOpen}>
          <div className="admin-rail-heading"><span className="eyebrow">WORKSPACE</span><button type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}>×</button></div>
          <nav className="admin-nav" aria-label="Admin sections">
            {adminSectionGroups.map((group) => <div className="admin-nav-group" key={group.label}>
              <span className="admin-nav-group-label">{group.label}</span>
              {group.sections.map((section) => <button className={activeSection === section.id ? 'is-active' : ''} type="button" key={section.id} aria-current={activeSection === section.id ? 'page' : undefined} onClick={() => { setActiveSection(section.id); setMobileNavOpen(false); }}>
                <AdminIcon section={section.id} /><span>{section.label}</span>
                {section.id === 'projects' && projects.length > 0 && <span className="admin-nav-count">{projects.length}</span>}
              </button>)}
            </div>)}
          </nav>
          <footer className="admin-account">
            <div className="admin-account-user"><span className="admin-avatar">{(siteName.trim()[0] || user.email?.[0] || 'M').toUpperCase()}</span><span className="admin-account-email">{user.email || 'Signed in'}</span></div>
            <div className="admin-account-security"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 20 6v5c0 5-3.4 8.2-8 10-4.6-1.8-8-5-8-10V6l8-3z M9 12l2 2 4-4" /></svg><span>RLS Protected</span></div>
            <div className="admin-account-actions">
              <button className="admin-account-btn" type="button" onClick={openPasswordDrawer}>Update password</button>
              <button className="admin-signout" type="button" onClick={() => void signOut()}>Sign out <span aria-hidden="true">↗</span></button>
            </div>
          </footer>
        </aside>
        <section className="admin-main-pane" aria-label={`${activeSectionLabel} workspace`}>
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
          {activeSection === 'themes' && <ThemeSection themes={themes} activeId={activeThemeId ?? ''} onThemesChange={handleThemesChange} />}
          {activeSection === 'jd-matcher' && <JDMatcherSection onCreated={() => setActiveSection('personas')} />}
          {activeSection === 'revisions' && <RevisionHistorySection />}
          {activeSection === 'media-backups' && <MediaBackupSection userId={user.id} />}
          {activeSection === 'inquiries' && <AdminInquiries />}
          {activeSection === 'analytics' && <AdminAnalytics />}
          {activeSection === 'resume' && <AdminResumeSection userId={user.id} />}
          {activeSection === 'publish' && <AdminPublishSection />}
          {activeSection === 'projects' && <>
          <div className="admin-section-heading"><div><p className="eyebrow">PORTFOLIO CONTENT</p><h2>Projects</h2><p className="admin-section-note">Create a draft, then make it visible when it’s ready.</p></div><button className="button button-primary admin-primary-cta" type="button" onClick={startProject}><span aria-hidden="true">+</span> Add project</button></div>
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
            <>
              <div className="admin-table-toolbar">
                <label className="admin-table-search"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg><span className="sr-only">Search projects</span><input type="search" value={projectSearch} onChange={(event) => setProjectSearch(event.target.value)} placeholder="Search projects…" /></label>
                <div className="admin-project-filters" role="group" aria-label="Filter projects by visibility">
                  {(['all', 'visible', 'drafts'] as const).map((filter) => <button type="button" key={filter} aria-pressed={projectFilter === filter} className={projectFilter === filter ? 'is-active' : ''} onClick={() => setProjectFilter(filter)}>{filter === 'all' ? 'All' : filter === 'visible' ? 'Visible' : 'Drafts'}<span>{filter === 'all' ? projects.length : projects.filter((project) => filter === 'visible' ? project.is_visible : !project.is_visible).length}</span></button>)}
                </div>
              </div>
              {filteredProjects.length === 0
                ? <div className="admin-empty"><strong>No matching projects</strong><p>Change your search or visibility filter.</p></div>
                : <div className="admin-table-wrap admin-project-table-wrap"><table className="admin-table admin-crud-table admin-project-table">
                  <thead><tr><th>Project</th><th>Slug / preview</th><th>Tier</th><th>Status</th><th>Visibility</th><th>Actions</th></tr></thead>
                  <tbody>{filteredProjects.map((project) => {
                    const coverUrl = safeHttpUrl(project.cover_url);
                    const previewUrl = safeHttpUrl(project.live_url);
                    return <tr key={project.id}>
                      <td><div className="admin-project-cell">
                        {coverUrl ? <img className="admin-project-thumb" src={coverUrl} alt="" /> : <span className="admin-project-monogram">{project.title.slice(0, 1).toUpperCase() || 'P'}</span>}
                        <div><strong>{project.title}</strong><small>{project.tagline || project.category || 'Portfolio project'}</small></div>
                      </div></td>
                      <td><div className="admin-project-slug"><code>{project.slug}</code>{previewUrl && <a href={previewUrl} target="_blank" rel="noreferrer" aria-label={`Open live preview for ${project.title}`}>↗</a>}</div></td>
                      <td><span className={`admin-status-pill tier-${project.tier}`}>{project.tier.replaceAll('_', ' ')}</span></td>
                      <td><span className={`admin-status-pill status-${project.status}`}>{project.status === 'live' && <i aria-hidden="true" />}{project.status.replaceAll('_', ' ')}</span></td>
                      <td><button className={`admin-visibility-pill${project.is_visible ? ' is-visible' : ''}`} type="button" aria-label={`${project.is_visible ? 'Hide' : 'Show'} ${project.title} on the public site`} onClick={() => void toggleVisibility(project)}><i aria-hidden="true" />{project.is_visible ? 'Visible' : 'Draft'}</button></td>
                      <td><div className="admin-table-actions">
                        <button className="admin-row-action" type="button" onClick={() => editProject(project)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m14 5 5 5M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20z" /></svg>Edit</button>
                        <button className="admin-row-action admin-delete-action" type="button" onClick={() => void deleteProject(project)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg>Delete</button>
                      </div></td>
                    </tr>;
                  })}</tbody>
                </table></div>}
            </>}
          </>}
          {error && !(activeSection === 'projects' && projectEditorOpen) && <p className="form-error" role="alert">{error}</p>}
          </div>
        </section>
      </div>
      <dialog ref={commandDialogRef} className="admin-command-dialog" aria-labelledby="admin-command-title" onClose={() => setCommandOpen(false)} onClick={(event) => { if (event.target === event.currentTarget) setCommandOpen(false); }}>
        <div className="admin-command-panel">
          <header><span id="admin-command-title">Jump to a workspace</span><kbd>ESC</kbd></header>
          <label className="admin-command-search"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg><span className="sr-only">Search admin sections</span><input autoFocus value={commandQuery} onChange={(event) => setCommandQuery(event.target.value)} placeholder="Search sections…" /></label>
          <div className="admin-command-results">
            {filteredCommands.map((section) => <button type="button" key={section.id} onClick={() => { setActiveSection(section.id); setCommandOpen(false); }}>
              <AdminIcon section={section.id} /><span>{section.label}</span><small>{section.group}</small><kbd>↵</kbd>
            </button>)}
            {filteredCommands.length === 0 && <p>No matching sections.</p>}
          </div>
        </div>
      </dialog>
      <AdminDrawer
        open={passwordDrawerOpen}
        title="Account security"
        description="Verify your current password and set a new password for this admin account."
        onClose={() => setPasswordDrawerOpen(false)}
      >
        <form className="admin-form" onSubmit={(event) => void handleUpdatePassword(event)}>
          <label>
            Signed-in email
            <input type="email" value={user.email ?? ''} readOnly disabled />
          </label>
          <label>
            Current password
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
          </label>
          <label>
            New password
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="At least 8 characters"
              required
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </label>
          {passwordError && <p className="form-error" role="alert">{passwordError}</p>}
          {passwordSuccess && <p className="admin-success" role="status">{passwordSuccess}</p>}
          <div className="admin-form-actions">
            <button className="button button-primary" disabled={passwordBusy}>
              {passwordBusy ? 'Updating…' : 'Update password'}
            </button>
            <button className="button button-quiet" type="button" onClick={() => setPasswordDrawerOpen(false)}>
              Close
            </button>
          </div>
        </form>
      </AdminDrawer>
    </div>}
  </main>;
}
