import { useMemo, useState, type FormEvent } from 'react';
import type { Json } from '../lib/database.types';
import { matchJobDescription, type MatchExperience, type MatchProject, type MatchSkill } from '../lib/jd-matcher';
import { supabase } from '../lib/supabase';

type PersonaPayload = {
  id: string;
  label: string;
  slug: string;
};

function strings(value: Json): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function JDMatcherSection({ onCreated }: { onCreated: (persona: PersonaPayload) => void }) {
  const [description, setDescription] = useState('');
  const [skills, setSkills] = useState<MatchSkill[]>([]);
  const [projects, setProjects] = useState<MatchProject[]>([]);
  const [experiences, setExperiences] = useState<MatchExperience[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [personaName, setPersonaName] = useState('');
  const [personaSlug, setPersonaSlug] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [created, setCreated] = useState<PersonaPayload | null>(null);

  async function loadContent() {
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    const [skillResult, projectResult, experienceResult] = await Promise.all([
      supabase.from('skills').select('id,name,is_visible').eq('is_visible', true),
      supabase.from('projects').select('id,slug,title,tagline,tech_stack,is_visible').eq('is_visible', true),
      supabase.from('experiences').select('role,company,tags,bullets,is_visible').eq('is_visible', true),
    ]);
    setBusy(false);
    const failure = [skillResult.error, projectResult.error, experienceResult.error].find(Boolean);
    if (failure) {
      setError(failure.message);
      return;
    }
    setSkills((skillResult.data ?? []).map(({ id, name }) => ({ id, name })));
    setProjects((projectResult.data ?? []).map(({ id, slug, title, tagline, tech_stack }) => ({
      id, slug, title, tagline, tech_stack,
    })));
    setExperiences((experienceResult.data ?? []).map(({ role, company, tags, bullets }) => ({
      role, company, tags, bullets: strings(bullets),
    })));
    setLoaded(true);
    setMessage('Portfolio facts loaded. Matching runs locally in this browser.');
  }

  const report = useMemo(
    () => loaded && description.trim()
      ? matchJobDescription(description, skills, projects, experiences)
      : null,
    [description, experiences, loaded, projects, skills],
  );

  async function createPersona(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !report) return;
    const slug = personaSlug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      setError('Use a lowercase slug with hyphens, such as frontend-engineer.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    setCreated(null);
    const { data, error: createError } = await supabase.from('personas').insert({
      slug,
      label: personaName.trim(),
      headline: null,
      subheadline: null,
      bio: null,
      theme_id: null,
      pinned_project_ids: report.topProjects.map(({ project }) => project.id),
      pinned_skill_ids: report.suggestedSkillIds,
      section_order: ['proof', 'work', 'about', 'skills'],
      experience_overrides: {},
      is_published: false,
      is_unlisted: false,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
    }).select('id,label,slug').single();
    setBusy(false);
    if (createError) {
      setError(createError.message);
      return;
    }
    setCreated(data);
    setMessage('Unpublished draft persona created. Add its headline and bio before publishing.');
  }

  return <section className="admin-operations">
    <div className="admin-section-intro"><p className="eyebrow">ROLE PREPARATION</p><h2>Job description matcher</h2><p>Compare a job description against published portfolio skills, projects, and experience. Matching is a keyword overlap signal—not a hiring prediction—and gaps are never added as claims.</p></div>
    <div className="admin-section-form">
      <label>Paste job description<textarea rows={10} maxLength={30000} value={description} onChange={(event) => {
        setDescription(event.target.value);
        setCreated(null);
        setMessage('');
      }} placeholder="Paste the role description here…" /></label>
      <div className="admin-form-actions"><button className="button button-primary" type="button" disabled={busy || !description.trim()} onClick={() => void loadContent()}>{busy ? 'Loading…' : loaded ? 'Refresh portfolio facts' : 'Analyze against portfolio'}</button>
        <span className="admin-help">Job description text is processed in this browser and is not sent to an AI service.</span></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="admin-success" role="status">{message}</p>}
    </div>
    {report && <div className="admin-matcher-results">
      <div className="admin-match-score"><span>Keyword overlap</span><strong>{report.score}%</strong><small>{report.matchedKeywords.length} matched out of {report.jobKeywords.length} recognized terms</small></div>
      <div className="admin-matcher-columns">
        <section className="admin-section-form"><h3>Evidence found</h3><p className="admin-help">These terms appear in the loaded portfolio data.</p><div className="admin-chip-list">{report.matchedKeywords.map((term) => <span className="admin-match-chip" key={term}>{term}</span>)}{!report.matchedKeywords.length && <span className="admin-help">No recognized matches yet.</span>}</div></section>
        <section className="admin-section-form"><h3>Potential gaps</h3><p className="admin-help">These terms appeared in the job description but not in your current portfolio. Add them only if they reflect real experience.</p><div className="admin-chip-list">{report.gaps.map((term) => <span className="admin-gap-chip" key={term}>{term}</span>)}{!report.gaps.length && <span className="admin-help">No recognized gaps.</span>}</div></section>
      </div>
      <section className="admin-section-form"><h3>Top matching projects</h3>{report.topProjects.length
        ? <ol className="admin-matching-projects">{report.topProjects.map(({ project, matchingKeywords }) => <li key={project.id}><strong>{project.title}</strong><span>{matchingKeywords.join(' · ')}</span></li>)}</ol>
        : <p className="admin-help">No visible project matches the recognized terms yet.</p>}</section>
      <section className="admin-section-form"><h3>Suggested skill pins</h3><p className="admin-help">Only skills already present in your portfolio are suggested.</p><div className="admin-chip-list">{report.suggestedSkillIds.map((id) => <span className="admin-match-chip" key={id}>{skills.find((skill) => skill.id === id)?.name}</span>)}{!report.suggestedSkillIds.length && <span className="admin-help">No recorded skills match.</span>}</div></section>
      {!created ? <form className="admin-section-form" onSubmit={(event) => void createPersona(event)}>
        <h3>Create an unpublished persona draft</h3><p className="admin-help">Suggested pins are copied in; you supply truthful positioning and decide whether to publish.</p>
        <div className="admin-profile-grid">
          <label>Persona name<input required maxLength={60} value={personaName} onChange={(event) => setPersonaName(event.target.value)} placeholder="Frontend Engineer" /></label>
          <label>Persona slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={personaSlug} onChange={(event) => setPersonaSlug(event.target.value)} placeholder="frontend-engineer" /></label>
          <label>Optional expiry<input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} /></label>
        </div>
        <div className="admin-form-actions"><button className="button button-primary" disabled={busy || !report.jobKeywords.length}>{busy ? 'Creating…' : 'Create draft persona'}</button></div>
      </form> : <div className="admin-section-form"><strong>{created.label} draft is ready</strong><button className="button button-primary" type="button" onClick={() => onCreated(created)}>Edit the draft persona</button></div>}
    </div>}
  </section>;
}
