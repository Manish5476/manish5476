import { useEffect, useState } from 'react';
import type { Database, Json } from '../lib/database.types';
import { buildRestorePayload, type VersionedTable } from '../lib/revisions';
import { supabase } from '../lib/supabase';

type Revision = Database['public']['Tables']['content_revisions']['Row'];

function record(value: Json): Record<string, Json | undefined> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function restoreValues(revision: Revision): Record<string, Json | undefined> | null {
  return buildRestorePayload(revision.table_name, revision.row_id, revision.data);
}

function summary(revision: Revision): string {
  const data = record(revision.data);
  if (!data) return 'Content snapshot';
  for (const key of ['title', 'label', 'name', 'role', 'company', 'author']) {
    if (typeof data[key] === 'string') return data[key];
  }
  return 'Content snapshot';
}

export function RevisionHistorySection() {
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const { data, error: loadError } = await supabase.from('content_revisions').select('*')
      .order('created_at', { ascending: false }).limit(100);
    if (loadError) setError(loadError.message);
    else setRevisions(data ?? []);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  async function restore(revision: Revision) {
    if (!supabase) return;
    const payload = restoreValues(revision);
    if (!payload) {
      setError('This revision has an unsupported table or invalid snapshot; it cannot be restored.');
      return;
    }
    if (revision.operation !== 'UPDATE' && revision.operation !== 'DELETE') {
      setError(`Restore is not supported for ${revision.operation.toLowerCase()} revisions.`);
      return;
    }
    const verb = revision.operation === 'DELETE' ? 'recreate this deleted record' : 'replace the current record with this version';
    if (!window.confirm(`Restore "${summary(revision)}" and ${verb}? This action creates another revision.`)) return;
    setBusyId(revision.id);
    setError('');
    setMessage('');
    let failure: string | null = null;
    switch (revision.table_name as VersionedTable) {
      case 'themes': {
        const result = revision.operation === 'DELETE'
          ? await supabase.from('themes').insert(payload as Database['public']['Tables']['themes']['Insert']).select('id').single()
          : await supabase.from('themes').update(payload as Database['public']['Tables']['themes']['Update']).eq('id', revision.row_id).select('id').maybeSingle();
        failure = result.error?.message ?? (!result.data ? 'The revision target no longer exists.' : null);
        break;
      }
      case 'personas': {
        const result = revision.operation === 'DELETE'
          ? await supabase.from('personas').insert(payload as Database['public']['Tables']['personas']['Insert']).select('id').single()
          : await supabase.from('personas').update(payload as Database['public']['Tables']['personas']['Update']).eq('id', revision.row_id).select('id').maybeSingle();
        failure = result.error?.message ?? (!result.data ? 'The revision target no longer exists.' : null);
        break;
      }
      case 'projects': {
        const result = revision.operation === 'DELETE'
          ? await supabase.from('projects').insert(payload as Database['public']['Tables']['projects']['Insert']).select('id').single()
          : await supabase.from('projects').update(payload as Database['public']['Tables']['projects']['Update']).eq('id', revision.row_id).select('id').maybeSingle();
        failure = result.error?.message ?? (!result.data ? 'The revision target no longer exists.' : null);
        break;
      }
      case 'experiences': {
        const result = revision.operation === 'DELETE'
          ? await supabase.from('experiences').insert(payload as Database['public']['Tables']['experiences']['Insert']).select('id').single()
          : await supabase.from('experiences').update(payload as Database['public']['Tables']['experiences']['Update']).eq('id', revision.row_id).select('id').maybeSingle();
        failure = result.error?.message ?? (!result.data ? 'The revision target no longer exists.' : null);
        break;
      }
      case 'skills': {
        const result = revision.operation === 'DELETE'
          ? await supabase.from('skills').insert(payload as Database['public']['Tables']['skills']['Insert']).select('id').single()
          : await supabase.from('skills').update(payload as Database['public']['Tables']['skills']['Update']).eq('id', revision.row_id).select('id').maybeSingle();
        failure = result.error?.message ?? (!result.data ? 'The revision target no longer exists.' : null);
        break;
      }
      case 'testimonials': {
        const result = revision.operation === 'DELETE'
          ? await supabase.from('testimonials').insert(payload as Database['public']['Tables']['testimonials']['Insert']).select('id').single()
          : await supabase.from('testimonials').update(payload as Database['public']['Tables']['testimonials']['Update']).eq('id', revision.row_id).select('id').maybeSingle();
        failure = result.error?.message ?? (!result.data ? 'The revision target no longer exists.' : null);
        break;
      }
      case 'blog_posts': {
        const result = revision.operation === 'DELETE'
          ? await supabase.from('blog_posts').insert(payload as Database['public']['Tables']['blog_posts']['Insert']).select('id').single()
          : await supabase.from('blog_posts').update(payload as Database['public']['Tables']['blog_posts']['Update']).eq('id', revision.row_id).select('id').maybeSingle();
        failure = result.error?.message ?? (!result.data ? 'The revision target no longer exists.' : null);
        break;
      }
    }
    setBusyId(null);
    if (failure) setError(failure);
    else {
      setMessage('Revision restored. The previous current version is also recorded in history.');
      await load();
    }
  }

  return <section className="admin-operations">
    <div className="admin-section-intro"><p className="eyebrow">CHANGE HISTORY</p><h2>Revisions</h2><p>Snapshots are recorded before edits and deletes for themes, personas, projects, blog posts, experience, skills, and testimonials. Restoring is admin-only and creates a new revision.</p></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="admin-success" role="status">{message}</p>}
    {loading ? <p className="admin-empty">Loading revisions…</p> : revisions.length === 0
      ? <div className="admin-empty"><strong>No revisions yet</strong><p>Changes made after the revision trigger was enabled will appear here.</p></div>
      : <div className="admin-revision-list">{revisions.map((revision) => {
        const restorable = Boolean(restoreValues(revision)) && (revision.operation === 'UPDATE' || revision.operation === 'DELETE');
        return <article className="admin-revision-card" key={revision.id}>
          <div className="admin-revision-heading"><div><strong>{summary(revision)}</strong><span>{revision.table_name} · {revision.operation}</span></div><time>{new Date(revision.created_at).toLocaleString()}</time></div>
          <details><summary>View saved snapshot</summary><pre>{JSON.stringify(revision.data, null, 2)}</pre></details>
          <button className="button button-quiet" type="button" disabled={!restorable || busyId === revision.id} onClick={() => void restore(revision)}>{busyId === revision.id ? 'Restoring…' : revision.operation === 'DELETE' ? 'Restore deleted record' : 'Restore this version'}</button>
        </article>;
      })}</div>}
  </section>;
}
