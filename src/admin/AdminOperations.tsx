import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DeveloperPulse } from '../components/DeveloperPulse';
import type { SiteConfig } from '../types';
import { supabase } from '../lib/supabase';
import { uploadAdminAsset } from './media';
import { AdminDrawer } from './AdminDrawer';

type Summary = { projects: number; inquiries: number; visits: number; experiences: number };
type InquiryStatus = 'new' | 'replied' | 'interview' | 'closed';
type Inquiry = {
  id: string;
  name: string;
  email: string;
  message: string;
  persona_slug: string | null;
  campaign: string | null;
  status: InquiryStatus;
  notes: string | null;
  follow_up_on: string | null;
  created_at: string;
};
type Visit = {
  id: number;
  event: 'view' | 'resume_download' | 'project_open' | 'contact_open';
  persona_slug: string | null;
  campaign: string | null;
  project_slug: string | null;
  created_at: string;
};
type AdminShortcut = 'projects' | 'inquiries' | 'analytics' | 'experience' | 'profile' | 'resume' | 'publish';

export function AdminDashboard({ onNavigate }: { onNavigate: (section: AdminShortcut) => void }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [links, setLinks] = useState<SiteConfig['links']>({});
  const [error, setError] = useState('');
  const cards: Array<{ label: string; value: number | undefined; section: AdminShortcut }> = [
    { label: 'Projects', value: summary?.projects, section: 'projects' },
    { label: 'Inquiries', value: summary?.inquiries, section: 'inquiries' },
    { label: 'Visits · 7 days', value: summary?.visits, section: 'analytics' },
    { label: 'Experience entries', value: summary?.experiences, section: 'experience' },
  ];

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    Promise.all([
      supabase.from('projects').select('id', { count: 'exact', head: true }),
      supabase.from('inquiries').select('id', { count: 'exact', head: true }),
      supabase.from('link_visits').select('id', { count: 'exact', head: true }).gte('created_at', since),
      supabase.from('experiences').select('id', { count: 'exact', head: true }),
      supabase.from('site_config').select('links').eq('id', 1).maybeSingle(),
    ]).then(([projects, inquiries, visits, experiences, configResult]) => {
      if (!active) return;
      const failed = [projects.error, inquiries.error, visits.error, experiences.error].find(Boolean);
      if (failed) setError(failed.message);
      else setSummary({
        projects: projects.count ?? 0,
        inquiries: inquiries.count ?? 0,
        visits: visits.count ?? 0,
        experiences: experiences.count ?? 0,
      });
      const rawLinks = configResult.data?.links;
      if (rawLinks && typeof rawLinks === 'object' && !Array.isArray(rawLinks)) {
        const record = rawLinks as Record<string, unknown>;
        setLinks({
          github: typeof record.github === 'string' ? record.github : undefined,
          linkedin: typeof record.linkedin === 'string' ? record.linkedin : undefined,
          x: typeof record.x === 'string' ? record.x : undefined,
          leetcode: typeof record.leetcode === 'string' ? record.leetcode : undefined,
          custom: Array.isArray(record.custom)
            ? record.custom.flatMap((item) => {
                if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
                const { label, url } = item as Record<string, unknown>;
                return typeof label === 'string' && typeof url === 'string' ? [{ label, url }] : [];
              })
            : undefined,
        });
      }
    });
    return () => { active = false; };
  }, []);

  return <section className="admin-operations">
    <div className="admin-section-intro"><p className="eyebrow">COMMAND CENTER</p><h2>Portfolio overview</h2><p>Manage your content, media, and incoming opportunities from one place.</p></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="admin-stat-grid">
      {cards.map(({ label, value, section }) => <button className="admin-stat-card" key={label} onClick={() => onNavigate(section)}>
        <span>{label}</span><strong>{value ?? '—'}</strong><small>Open section ↗</small>
      </button>)}
    </div>
    <div className="admin-quick-links">
      <button className="button button-quiet" onClick={() => onNavigate('profile')}>Edit profile</button>
      <button className="button button-quiet" onClick={() => onNavigate('resume')}>Manage résumés</button>
      <button className="button button-primary" onClick={() => onNavigate('publish')}>Publish updates</button>
    </div>
    <DeveloperPulse links={links} variant="admin" onEditProfile={() => onNavigate('profile')} />
  </section>;
}

export function AdminInquiries() {
  const [rows, setRows] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.from('inquiries').select('*').order('created_at', { ascending: false }).limit(100).then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setError(loadError.message);
      else setRows((data ?? []) as Inquiry[]);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function save(row: Inquiry) {
    if (!supabase) return;
    setBusyId(row.id);
    setError('');
    const { error: saveError } = await supabase.from('inquiries').update({
      status: row.status,
      notes: row.notes,
      follow_up_on: row.follow_up_on,
    }).eq('id', row.id);
    setBusyId(null);
    if (saveError) setError(saveError.message);
    else setSelectedId(null);
  }

  const selected = rows.find((row) => row.id === selectedId);

  return <section className="admin-operations">
    <div className="admin-section-intro"><p className="eyebrow">CONTACT PIPELINE</p><h2>Inquiries</h2><p>Private messages are visible only to the authenticated administrator.</p></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <p className="admin-empty">Loading inquiries…</p> : rows.length === 0 ? <div className="admin-empty"><strong>No inquiries yet</strong><p>New contact form submissions will appear here.</p></div> :
      <div className="admin-table-wrap"><table className="admin-table admin-crud-table">
        <thead><tr><th>From</th><th>Message</th><th>Received</th><th>Status</th><th>Follow-up</th><th>Action</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>
          <td><strong>{row.name}</strong><small>{row.email}</small></td>
          <td className="admin-inquiry-preview">{row.message}</td>
          <td>{new Date(row.created_at).toLocaleDateString()}</td><td>{row.status}</td><td>{row.follow_up_on || '—'}</td>
          <td><button className="visibility-control" type="button" onClick={() => setSelectedId(row.id)}>Review</button></td>
        </tr>)}</tbody>
      </table></div>}
    <AdminDrawer open={Boolean(selected)} title={selected?.name ?? 'Review inquiry'} description={selected?.email ?? ''} onClose={() => setSelectedId(null)}>
      {selected && <div className="admin-inquiry-editor">
        <div className="admin-inquiry-message">{selected.message}</div>
        {(selected.persona_slug || selected.campaign) && <div className="admin-inquiry-meta">{selected.persona_slug && <span>Persona: {selected.persona_slug}</span>}{selected.campaign && <span>Campaign: {selected.campaign}</span>}</div>}
        <div className="admin-inquiry-controls">
          <label>Status<select value={selected.status} onChange={(event) => {
            const status = event.target.value;
            if (status === 'new' || status === 'replied' || status === 'interview' || status === 'closed') {
              setRows((current) => current.map((item) => item.id === selected.id ? { ...item, status } : item));
            }
          }}><option value="new">New</option><option value="replied">Replied</option><option value="interview">Interview</option><option value="closed">Closed</option></select></label>
          <label>Follow-up<input type="date" value={selected.follow_up_on ?? ''} onChange={(event) => setRows((current) => current.map((item) => item.id === selected.id ? { ...item, follow_up_on: event.target.value || null } : item))} /></label>
          <label className="admin-inquiry-notes">Private notes<textarea value={selected.notes ?? ''} rows={5} onChange={(event) => setRows((current) => current.map((item) => item.id === selected.id ? { ...item, notes: event.target.value || null } : item))} /></label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="admin-form-actions"><button className="button button-primary" type="button" disabled={busyId === selected.id} onClick={() => void save(selected)}>{busyId === selected.id ? 'Saving…' : 'Save inquiry'}</button></div>
      </div>}
    </AdminDrawer>
  </section>;
}

export function AdminAnalytics() {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    supabase.from('link_visits').select('*').gte('created_at', since).order('created_at', { ascending: false }).limit(1000)
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) setError(loadError.message);
        else setVisits((data ?? []) as Visit[]);
        setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const events = useMemo(() => {
    const counts = new Map<string, number>();
    for (const visit of visits) counts.set(visit.event, (counts.get(visit.event) ?? 0) + 1);
    return [...counts.entries()];
  }, [visits]);

  return <section className="admin-operations">
    <div className="admin-section-intro"><p className="eyebrow">TRAFFIC</p><h2>Analytics</h2><p>Recorded portfolio events from the last 30 days. This is aggregate activity, not visitor identity.</p></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <p className="admin-empty">Loading analytics…</p> : <><div className="admin-stat-grid">
      {['view', 'resume_download', 'project_open', 'contact_open'].map((event) => <article className="admin-stat-card" key={event}>
        <span>{event.replaceAll('_', ' ')}</span><strong>{events.find(([key]) => key === event)?.[1] ?? 0}</strong><small>Last 30 days</small>
      </article>)}
    </div>
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Event</th><th>Persona</th><th>Project</th><th>Campaign</th><th>When</th></tr></thead><tbody>
      {visits.slice(0, 100).map((visit) => <tr key={visit.id}><td>{visit.event.replaceAll('_', ' ')}</td><td>{visit.persona_slug ?? '—'}</td><td>{visit.project_slug ?? '—'}</td><td>{visit.campaign ?? '—'}</td><td>{new Date(visit.created_at).toLocaleString()}</td></tr>)}
      {visits.length === 0 && <tr><td colSpan={5}>No tracked events yet.</td></tr>}
    </tbody></table></div></>}
  </section>;
}

export function AdminResumeSection({ userId }: { userId: string }) {
  const [personas, setPersonas] = useState<Array<{ id: string; slug: string; label: string; resume_url: string | null }>>([]);
  const [selectedId, setSelectedId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.from('personas').select('id,slug,label,resume_url').order('label').then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setError(loadError.message);
      else {
        setPersonas(data ?? []);
        setSelectedId(data?.[0]?.id ?? '');
      }
    });
    return () => { active = false; };
  }, []);

  async function upload(file?: File) {
    if (!file || !supabase || !selectedId) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const url = await uploadAdminAsset(userId, 'resumes', file);
      const { error: updateError } = await supabase.from('personas').update({ resume_url: url }).eq('id', selectedId);
      if (updateError) setError(updateError.message);
      else {
        setPersonas((current) => current.map((item) => item.id === selectedId ? { ...item, resume_url: url } : item));
        setMessage('Résumé uploaded and assigned to this persona.');
      }
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Résumé upload failed.');
    } finally {
      setBusy(false);
    }
  }

  const selected = personas.find((persona) => persona.id === selectedId);
  return <section className="admin-operations">
    <div className="admin-section-intro"><p className="eyebrow">DOCUMENTS</p><h2>Résumé library &amp; maker</h2><p>Upload an ATS-friendly PDF for a persona or open its live persona-tailored printable résumé.</p></div>
    <div className="admin-section-form">
      <label>Persona<select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>{personas.map((persona) => <option value={persona.id} key={persona.id}>{persona.label}</option>)}</select></label>
      <div className="admin-form-actions">
        {selected && <Link className="button button-quiet" to={`/resume/${selected.slug}`} target="_blank">Open résumé builder ↗</Link>}
        {selected?.resume_url && <a className="button button-quiet" href={selected.resume_url} target="_blank" rel="noreferrer">View uploaded PDF ↗</a>}
        <label className="button button-primary admin-file-button">{busy ? 'Uploading…' : 'Upload résumé PDF'}<input type="file" accept="application/pdf,.pdf" disabled={busy || !selectedId} onChange={(event) => void upload(event.target.files?.[0])} /></label>
      </div>
      <p className="admin-help">PDF only, maximum 5 MB. Files are stored in the public résumé bucket and appear as a Download PDF button on that persona’s résumé page.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="admin-success" role="status">{message}</p>}
    </div>
  </section>;
}

export function AdminPublishSection() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function publish() {
    if (!supabase) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { error: invokeError } = await supabase.functions.invoke('trigger-publish', { body: {} });
      if (invokeError) {
        setError(invokeError.name === 'FunctionsFetchError'
          ? `Could not reach trigger-publish. Deploy the Edge Function to this Supabase project and set SITE_ORIGIN to ${window.location.origin} (origin only, without a path).`
          : `Publish request failed: ${invokeError.message}. Check the function's ADMIN_UID, GH_REPOSITORY, and GH_TOKEN secrets.`);
        return;
      }
      setMessage('Publish workflow started. Check GitHub Actions for its status.');
    } catch (invokeError) {
      setError(`Publish request failed: ${invokeError instanceof Error ? invokeError.message : 'Unexpected request error.'}`);
    } finally {
      setBusy(false);
    }
  }
  return <section className="admin-operations">
    <div className="admin-section-intro"><p className="eyebrow">DEPLOYMENT</p><h2>Publish changes</h2><p>Publishing triggers the GitHub Pages build. Content changes are already saved in Supabase.</p></div>
    <div className="admin-section-form"><p>Use this after editing content if you also want fresh metadata, share-card pages, and a new static snapshot.</p>
      <button className="button button-primary" disabled={busy} onClick={() => void publish()}>{busy ? 'Starting…' : 'Publish portfolio'}</button>
      {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="admin-success" role="status">{message}</p>}
    </div>
  </section>;
}
