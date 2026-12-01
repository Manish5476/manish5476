import { useEffect, useState, type FormEvent } from 'react';
import type { Json } from '../lib/database.types';
import { supabase } from '../lib/supabase';
import { AdminDrawer } from './AdminDrawer';

type PersonaRow = {
  id: string;
  slug: string;
  label: string;
  headline: string | null;
  subheadline: string | null;
  bio: string | null;
  resume_url: string | null;
  theme_id: string | null;
  pinned_project_ids: string[];
  pinned_skill_ids: string[];
  section_order: string[];
  experience_overrides: Json;
  is_published: boolean;
  is_unlisted: boolean;
  expires_at: string | null;
};
type ProjectOption = { id: string; title: string; is_visible: boolean };
type SkillOption = { id: string; name: string; is_visible: boolean };
type ExperienceOption = { id: string; company: string; role: string; bullets: string[]; is_visible: boolean };
type ThemeOption = { id: string; name: string };
type OverrideDraft = { hidden: boolean; bullets: string };
type PersonaDraft = Omit<PersonaRow, 'id' | 'experience_overrides' | 'expires_at' | 'is_published' | 'is_unlisted'> & {
  id: string | null;
  expires_at: string;
  is_published: boolean;
  is_unlisted: boolean;
  experience_overrides: Record<string, OverrideDraft>;
};

const sectionOptions = [
  { key: 'proof', label: 'Proof strip' },
  { key: 'work', label: 'Projects and ventures' },
  { key: 'about', label: 'Experience' },
  { key: 'skills', label: 'Skills' },
  { key: 'credentials', label: 'Education and certifications' },
  { key: 'testimonials', label: 'Testimonials' },
  { key: 'blog', label: 'Writing / blog' },
];

function emptyDraft(): PersonaDraft {
  return {
    id: null, slug: '', label: '', headline: '', subheadline: '', bio: '', resume_url: '',
    theme_id: null, pinned_project_ids: [], pinned_skill_ids: [],
    section_order: sectionOptions.map((item) => item.key),
    experience_overrides: {}, is_published: false, is_unlisted: false, expires_at: '',
  };
}

function parseBullets(value: Json): string[] {
  return Array.isArray(value) ? value.filter((bullet): bullet is string => typeof bullet === 'string') : [];
}

function parseOverrides(value: Json): PersonaDraft['experience_overrides'] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const parsed: PersonaDraft['experience_overrides'] = {};
  for (const [id, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const hidden = entry.hidden === true;
    const bullets = Array.isArray(entry.bullets)
      ? entry.bullets.filter((bullet): bullet is string => typeof bullet === 'string').join('\n')
      : '';
    if (hidden || bullets) parsed[id] = { hidden, bullets };
  }
  return parsed;
}

function localDateTime(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function normalizeSections(sections: string[]): string[] {
  const aliases: Record<string, string> = {
    flagship: 'work',
    ventures: 'work',
    lab: 'work',
    experience: 'about',
    education: 'credentials',
    certifications: 'credentials',
  };
  const allowed = new Set(sectionOptions.map((item) => item.key));
  return [...new Set(sections.map((section) => aliases[section] ?? section).filter((section) => allowed.has(section)))];
}

export function PersonaSection() {
  const [personas, setPersonas] = useState<PersonaRow[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [skills, setSkills] = useState<SkillOption[]>([]);
  const [experiences, setExperiences] = useState<ExperienceOption[]>([]);
  const [themes, setThemes] = useState<ThemeOption[]>([]);
  const [activeId, setActiveId] = useState('');
  const [draft, setDraft] = useState<PersonaDraft>(emptyDraft);
  const [editorOpen, setEditorOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function refresh() {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const [personaResult, projectResult, skillResult, experienceResult, themeResult, configResult] = await Promise.all([
      supabase.from('personas').select('*').order('label'),
      supabase.from('projects').select('id,title,is_visible').order('sort_order'),
      supabase.from('skills').select('id,name,is_visible').order('sort_order'),
      supabase.from('experiences').select('id,company,role,bullets,is_visible').order('sort_order'),
      supabase.from('themes').select('id,name').order('name'),
      supabase.from('site_config').select('active_persona_id').eq('id', 1).maybeSingle(),
    ]);
    const failure = [personaResult.error, projectResult.error, skillResult.error, experienceResult.error, themeResult.error, configResult.error].find(Boolean);
    if (failure) {
      setError(failure.message);
      setLoading(false);
      return;
    }
    setPersonas(personaResult.data ?? []);
    setProjects(projectResult.data ?? []);
    setSkills(skillResult.data ?? []);
    setExperiences((experienceResult.data ?? []).map((item) => ({ ...item, bullets: parseBullets(item.bullets) })));
    setThemes(themeResult.data ?? []);
    setActiveId(configResult.data?.active_persona_id ?? '');
    setLoading(false);
  }

  useEffect(() => { void refresh(); }, []);

  function edit(persona: PersonaRow) {
    setDraft({
      ...persona,
      section_order: normalizeSections(persona.section_order),
      expires_at: localDateTime(persona.expires_at),
      experience_overrides: parseOverrides(persona.experience_overrides),
    });
    setError('');
    setMessage('');
    setEditorOpen(true);
  }

  function startNew() {
    setDraft(emptyDraft());
    setError('');
    setMessage('');
    setEditorOpen(true);
  }

  function toggleSelection(field: 'pinned_project_ids' | 'pinned_skill_ids', id: string) {
    setDraft((current) => {
      const selected = current[field];
      return {
        ...current,
        [field]: selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id],
      };
    });
  }

  function toggleSection(key: string) {
    setDraft((current) => ({
      ...current,
      section_order: current.section_order.includes(key)
        ? current.section_order.filter((item) => item !== key)
        : [...current.section_order, key],
    }));
  }

  function moveSection(index: number, direction: -1 | 1) {
    setDraft((current) => {
      const next = [...current.section_order];
      const destination = index + direction;
      if (destination < 0 || destination >= next.length) return current;
      [next[index], next[destination]] = [next[destination], next[index]];
      return { ...current, section_order: next };
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const slug = draft.slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      setError('Persona slug must use lowercase letters, numbers, and hyphens.');
      return;
    }
    const overrides: Record<string, { hidden?: true; bullets?: string[] }> = {};
    for (const experience of experiences) {
      const override = draft.experience_overrides[experience.id];
      if (!override) continue;
      const bullets = override.bullets.split('\n').map((item) => item.trim()).filter(Boolean);
      const changedBullets = bullets.join('\n') !== experience.bullets.join('\n');
      if (override.hidden || changedBullets) {
        overrides[experience.id] = {
          ...(override.hidden ? { hidden: true as const } : {}),
          ...(changedBullets ? { bullets } : {}),
        };
      }
    }
    setBusy(true);
    setError('');
    setMessage('');
    const payload = {
      slug,
      label: draft.label.trim(),
      headline: draft.headline?.trim() || null,
      subheadline: draft.subheadline?.trim() || null,
      bio: draft.bio?.trim() || null,
      resume_url: draft.resume_url?.trim() || null,
      theme_id: draft.theme_id || null,
      pinned_project_ids: draft.pinned_project_ids,
      pinned_skill_ids: draft.pinned_skill_ids,
      section_order: draft.section_order,
      experience_overrides: overrides,
      is_published: draft.is_published,
      is_unlisted: draft.is_unlisted,
      expires_at: draft.expires_at ? new Date(draft.expires_at).toISOString() : null,
    };
    const result = draft.id
      ? await supabase.from('personas').update(payload).eq('id', draft.id)
      : await supabase.from('personas').insert(payload);
    setBusy(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setMessage('Persona saved.');
    await refresh();
    setEditorOpen(false);
  }

  async function setDefault(id: string) {
    if (!supabase) return;
    setBusy(true);
    setError('');
    const { error: updateError } = await supabase.from('site_config').update({ active_persona_id: id }).eq('id', 1);
    setBusy(false);
    if (updateError) setError(updateError.message);
    else {
      setActiveId(id);
      setMessage('Default persona updated.');
    }
  }

  async function remove(persona: PersonaRow) {
    if (!supabase || !window.confirm(`Permanently delete the "${persona.label}" persona?`)) return;
    setError('');
    const { error: deleteError } = await supabase.from('personas').delete().eq('id', persona.id);
    if (deleteError) setError(deleteError.message);
    else {
      if (activeId === persona.id) setActiveId('');
      if (draft.id === persona.id) setDraft(emptyDraft());
      await refresh();
    }
  }

  return <section className="admin-operations">
    <div className="admin-section-heading">
      <div><p className="eyebrow">PERSONA LENSES</p><h2>Personas</h2><p className="admin-section-note">Change emphasis and wording while preserving verified career facts.</p></div>
      <button className="button button-primary" type="button" onClick={startNew}>New persona</button>
    </div>
    {error && !editorOpen && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="admin-success" role="status">{message}</p>}
    {loading ? <p className="admin-empty">Loading personas…</p> : personas.length === 0
      ? <div className="admin-empty"><strong>No personas yet</strong><p>Create a persona to tailor emphasis for a role or audience.</p></div>
      : <div className="admin-table-wrap"><table className="admin-table admin-crud-table">
        <thead><tr><th>Name</th><th>URL</th><th>State</th><th>Actions</th></tr></thead>
        <tbody>{personas.map((persona) => <tr key={persona.id}>
          <td><strong>{persona.label}</strong></td><td>/{persona.slug}</td>
          <td>{persona.is_published ? 'Published' : 'Draft'}{activeId === persona.id ? ' · Default' : ''}</td>
          <td><div className="admin-project-actions">
            <button className="visibility-control" type="button" onClick={() => edit(persona)}>Edit</button>
            {activeId !== persona.id && <button className="visibility-control" type="button" disabled={busy} onClick={() => void setDefault(persona.id)}>Set default</button>}
            <button className="visibility-control danger-control" type="button" onClick={() => void remove(persona)}>Delete</button>
          </div></td>
        </tr>)}</tbody>
      </table></div>}
    <AdminDrawer open={editorOpen} title={draft.id ? 'Edit persona' : 'New persona'} description="Adjust persona copy, pinned content, visibility, and section order." onClose={() => setEditorOpen(false)} wide>
    <form className="admin-section-form" onSubmit={(event) => void save(event)}>
      <p className="eyebrow">{draft.id ? 'EDIT PERSONA' : 'NEW PERSONA'}</p>
      <div className="admin-profile-grid">
        <label>Name<input required maxLength={60} value={draft.label} onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))} /></label>
        <label>Slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={draft.slug} onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value }))} /></label>
        <label>Theme<select value={draft.theme_id ?? ''} onChange={(event) => setDraft((current) => ({ ...current, theme_id: event.target.value || null }))}><option value="">Use default theme</option>{themes.map((theme) => <option value={theme.id} key={theme.id}>{theme.name}</option>)}</select></label>
        <label>Headline<input maxLength={200} value={draft.headline ?? ''} onChange={(event) => setDraft((current) => ({ ...current, headline: event.target.value }))} /></label>
        <label>Subheadline<input maxLength={240} value={draft.subheadline ?? ''} onChange={(event) => setDraft((current) => ({ ...current, subheadline: event.target.value }))} /></label>
        <label>Résumé PDF URL<input type="url" value={draft.resume_url ?? ''} onChange={(event) => setDraft((current) => ({ ...current, resume_url: event.target.value }))} /><small className="admin-help">You can upload and assign a PDF in Résumés.</small></label>
        <label className="admin-span-all">Bio<textarea rows={3} maxLength={1200} value={draft.bio ?? ''} onChange={(event) => setDraft((current) => ({ ...current, bio: event.target.value }))} /></label>
        <label className="admin-span-all">Expires at (optional)<input type="datetime-local" value={draft.expires_at} onChange={(event) => setDraft((current) => ({ ...current, expires_at: event.target.value }))} /></label>
      </div>
      <fieldset className="admin-fieldset"><legend>Pinned projects</legend><div className="admin-check-grid">
        {projects.map((project) => <label className="admin-checkbox-field" key={project.id}><input type="checkbox" checked={draft.pinned_project_ids.includes(project.id)} onChange={() => toggleSelection('pinned_project_ids', project.id)} /><span>{project.title}{!project.is_visible ? ' · hidden draft' : ''}</span></label>)}
        {!projects.length && <p className="admin-help">Add projects before pinning them here.</p>}
      </div></fieldset>
      <fieldset className="admin-fieldset"><legend>Pinned skills</legend><div className="admin-check-grid">
        {skills.map((skill) => <label className="admin-checkbox-field" key={skill.id}><input type="checkbox" checked={draft.pinned_skill_ids.includes(skill.id)} onChange={() => toggleSelection('pinned_skill_ids', skill.id)} /><span>{skill.name}{!skill.is_visible ? ' · hidden' : ''}</span></label>)}
        {!skills.length && <p className="admin-help">Add skills before pinning them here.</p>}
      </div></fieldset>
      <fieldset className="admin-fieldset"><legend>Public section order</legend><div className="admin-check-grid">
        {sectionOptions.map(({ key, label }) => {
          const index = draft.section_order.indexOf(key);
          return <div className="admin-order-row" key={key}>
            <label className="admin-checkbox-field"><input type="checkbox" checked={index >= 0} onChange={() => toggleSection(key)} /><span>{label}</span></label>
            {index >= 0 && <div><button className="visibility-control" type="button" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => moveSection(index, -1)}>↑</button><button className="visibility-control" type="button" aria-label={`Move ${label} down`} disabled={index === draft.section_order.length - 1} onClick={() => moveSection(index, 1)}>↓</button></div>}
          </div>;
        })}
      </div></fieldset>
      <fieldset className="admin-fieldset"><legend>Experience emphasis · base-data comparison</legend><p className="admin-help">Company, title, dates, and skills are locked to the base record. You may hide a role for this persona or edit only its summary bullets.</p>
        {experiences.map((experience) => {
          const override = draft.experience_overrides[experience.id] ?? { hidden: false, bullets: experience.bullets.join('\n') };
          return <div className="admin-override-card" key={experience.id}>
            <div className="admin-override-facts"><strong>{experience.role} · {experience.company}</strong><span>Base facts remain unchanged</span><p>Verified bullets: {experience.bullets.join(' • ') || 'No bullets yet'}</p></div>
            <label className="admin-checkbox-field"><input type="checkbox" checked={override.hidden} onChange={(event) => setDraft((current) => ({ ...current, experience_overrides: { ...current.experience_overrides, [experience.id]: { ...override, hidden: event.target.checked } } }))} /><span>Hide for this persona</span></label>
            <label>Persona summary bullets<textarea rows={3} value={override.bullets} onChange={(event) => setDraft((current) => ({ ...current, experience_overrides: { ...current.experience_overrides, [experience.id]: { ...override, bullets: event.target.value } } }))} /></label>
            <p className="admin-help">Diff from base: {override.bullets.split('\n').map((item) => item.trim()).filter(Boolean).join(' • ') || 'No summary bullets.'}</p>
          </div>;
        })}
        {!experiences.length && <p className="admin-help">Add verified roles in Experience before creating persona-specific summaries.</p>}
      </fieldset>
      <div className="admin-check-grid">
        <label className="admin-checkbox-field"><input type="checkbox" checked={draft.is_published} onChange={(event) => setDraft((current) => ({ ...current, is_published: event.target.checked }))} /><span>Published</span></label>
        <label className="admin-checkbox-field"><input type="checkbox" checked={draft.is_unlisted} onChange={(event) => setDraft((current) => ({ ...current, is_unlisted: event.target.checked }))} /><span>Unlisted (share-link only)</span></label>
      </div>
      <p className="admin-help">Unlisted hides a persona from search engines and the sitemap, but published personas remain readable via the public API—avoid putting private information in them.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="admin-form-actions"><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Save persona'}</button><button className="button button-quiet" type="button" onClick={() => setEditorOpen(false)}>Cancel</button></div>
    </form>
    </AdminDrawer>
  </section>;
}
