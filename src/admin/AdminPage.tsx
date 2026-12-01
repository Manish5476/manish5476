import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { isValidProjectSlug, slugifyProjectTitle } from './project-form';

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
};
type ProjectDraft = Pick<AdminProject, 'title' | 'slug' | 'tagline' | 'kind' | 'tier' | 'status'> & {
  live_url: string;
};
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
};

export function Component() {
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProjectDraft>(emptyDraft);
  const [slugEdited, setSlugEdited] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(false);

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
    setProjectsLoading(true);
    setError('');
    supabase.from('projects').select('id,title,slug,tagline,kind,tier,status,is_visible,sort_order,live_url').order('sort_order')
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) setError(queryError.message);
        else setProjects((data ?? []) as AdminProject[]);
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

    setBusy(true);
    setError('');
    const payload = {
      ...draft,
      title: draft.title.trim(),
      slug,
      tagline: draft.tagline?.trim() || null,
      live_url: liveUrl || null,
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
      .select('id,title,slug,tagline,kind,tier,status,is_visible,sort_order,live_url')
      .order('sort_order');
    if (refreshError) {
      setError(refreshError.message);
      return;
    }
    setProjects((data ?? []) as AdminProject[]);
    setEditingId(null);
    setDraft(emptyDraft);
    setSlugEdited(false);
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
    });
    setSlugEdited(true);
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
    <header className="case-nav"><Link className="wordmark" to="/"><span className="wordmark-dot" />M.</Link><Link className="text-link" to="/">View public site ↗</Link></header>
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
          <div className="admin-section-heading"><div><p className="eyebrow">PORTFOLIO CONTENT</p><h2>Projects</h2><p className="admin-section-note">Create a draft, then make it visible when it’s ready.</p></div><button className="button button-quiet" onClick={() => {
            setEditingId(null);
            setDraft(emptyDraft);
            setSlugEdited(false);
            setError('');
          }}>Add a project</button></div>
          <form className="admin-project-form" onSubmit={(event) => void saveProject(event)}>
            <p className="eyebrow">{editingId ? 'EDIT PROJECT' : 'NEW DRAFT'}</p>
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
            <label><span>Live project URL <span className="admin-label-note">Optional</span></span><input type="url" value={draft.live_url} onChange={(event) => {
              setDraft({ ...draft, live_url: event.target.value });
              setError('');
            }} placeholder="https://apex-infinity.example" autoCapitalize="none" /></label>
            <p className="admin-help">Paste the full website address here. The slug above is only used in the portfolio page URL.</p>
            <label>Short description<textarea value={draft.tagline ?? ''} onChange={(event) => setDraft({ ...draft, tagline: event.target.value })} maxLength={300} rows={3} placeholder="What does this project do?" /></label>
            <div className="admin-form-row">
              <label>Kind<select value={draft.kind} onChange={(event) => { if (isProjectKind(event.target.value)) setDraft({ ...draft, kind: event.target.value }); }}><option value="project">Project</option><option value="venture">Venture</option></select></label>
              <label>Tier<select value={draft.tier} onChange={(event) => { if (isProjectTier(event.target.value)) setDraft({ ...draft, tier: event.target.value }); }}><option value="flagship">Flagship</option><option value="shipped">Shipped</option><option value="lab">Lab</option></select></label>
              <label>Status<select value={draft.status} onChange={(event) => { if (isProjectStatus(event.target.value)) setDraft({ ...draft, status: event.target.value }); }}><option value="in_development">In development</option><option value="live">Live</option><option value="handed_over">Handed over</option><option value="archived">Archived</option></select></label>
            </div>
            <div className="admin-form-actions"><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create hidden draft'}</button>
              {editingId && <button className="button button-quiet" type="button" onClick={() => { setEditingId(null); setDraft(emptyDraft); setSlugEdited(false); }}>Cancel</button>}</div>
          </form>
          {projectsLoading ? <p className="admin-empty">Loading projects…</p> :
            projects.length === 0 ? error ? null : <div className="admin-empty"><strong>No projects yet</strong><p>Add your first project above. It will stay hidden until you make it visible.</p></div> :
            <ul className="admin-project-list">{projects.map((project) => <li key={project.id}><div><strong>{project.title}</strong><span>{project.slug} · {project.tier} · {project.status}</span></div>
              <div className="admin-project-actions"><button className="visibility-control" onClick={() => editProject(project)}>Edit</button><button className="visibility-control" onClick={() => void toggleVisibility(project)}>{project.is_visible ? 'Visible' : 'Hidden'}</button><button className="visibility-control danger-control" onClick={() => void deleteProject(project)}>Delete</button></div></li>)}</ul>}
        </div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="admin-footnote">The database RLS policies are the security boundary. This screen does not grant access by itself.</p>
    </section>
  </main>;
}
