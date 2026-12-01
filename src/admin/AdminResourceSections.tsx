import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { AdminDrawer } from './AdminDrawer';

type ResourceName = 'experience' | 'skills' | 'education' | 'certifications' | 'testimonials' | 'personas';
type FormValue = string | boolean;
type EditorRow = { id: string; title: string; summary: string; values: Record<string, FormValue> };
type Field = {
  key: string;
  label: string;
  type: 'text' | 'url' | 'number' | 'date' | 'textarea' | 'lines' | 'checkbox';
  required?: boolean;
  help?: string;
};

const fieldSets: Record<ResourceName, { title: string; description: string; fields: Field[] }> = {
  experience: {
    title: 'Experience',
    description: 'Add verified roles, dates, outcomes, and skills used.',
    fields: [
      { key: 'company', label: 'Company', type: 'text', required: true },
      { key: 'role', label: 'Job title', type: 'text', required: true },
      { key: 'location', label: 'Location', type: 'text' },
      { key: 'start_date', label: 'Start date', type: 'date' },
      { key: 'end_date', label: 'End date', type: 'date', help: 'Leave blank for current roles.' },
      { key: 'is_current', label: 'Current role', type: 'checkbox' },
      { key: 'bullets', label: 'Outcome bullets', type: 'lines', help: 'One bullet per line.' },
      { key: 'tags', label: 'Skills / tags', type: 'text', help: 'Separate with commas.' },
      { key: 'is_visible', label: 'Show publicly', type: 'checkbox' },
      { key: 'sort_order', label: 'Display order', type: 'number' },
    ],
  },
  skills: {
    title: 'Skills',
    description: 'Keep skills accurate and grouped for quick scanning.',
    fields: [
      { key: 'name', label: 'Skill', type: 'text', required: true },
      { key: 'category', label: 'Category', type: 'text', help: 'For example: Frontend, Cloud, or Tools.' },
      { key: 'proficiency', label: 'Proficiency (1–5)', type: 'number' },
      { key: 'years', label: 'Years of experience', type: 'number' },
      { key: 'is_visible', label: 'Show publicly', type: 'checkbox' },
      { key: 'sort_order', label: 'Display order', type: 'number' },
    ],
  },
  education: {
    title: 'Education',
    description: 'Add education details without changing verified dates or awards.',
    fields: [
      { key: 'institution', label: 'Institution', type: 'text', required: true },
      { key: 'degree', label: 'Degree', type: 'text' },
      { key: 'field', label: 'Field of study', type: 'text' },
      { key: 'start_year', label: 'Start year', type: 'number' },
      { key: 'end_year', label: 'End year', type: 'number' },
      { key: 'notes', label: 'Notes', type: 'textarea' },
      { key: 'is_visible', label: 'Show publicly', type: 'checkbox' },
      { key: 'sort_order', label: 'Display order', type: 'number' },
    ],
  },
  certifications: {
    title: 'Certifications',
    description: 'List current and verifiable credentials.',
    fields: [
      { key: 'name', label: 'Certification', type: 'text', required: true },
      { key: 'issuer', label: 'Issuer', type: 'text' },
      { key: 'issued_on', label: 'Issue date', type: 'date' },
      { key: 'credential_url', label: 'Credential URL', type: 'url' },
      { key: 'is_visible', label: 'Show publicly', type: 'checkbox' },
      { key: 'sort_order', label: 'Display order', type: 'number' },
    ],
  },
  testimonials: {
    title: 'Testimonials',
    description: 'Publish attributed feedback with permission.',
    fields: [
      { key: 'author', label: 'Author', type: 'text', required: true },
      { key: 'role', label: 'Role', type: 'text' },
      { key: 'company', label: 'Company', type: 'text' },
      { key: 'quote', label: 'Quote', type: 'textarea', required: true },
      { key: 'source_url', label: 'Source URL', type: 'url' },
      { key: 'is_visible', label: 'Show publicly', type: 'checkbox' },
      { key: 'sort_order', label: 'Display order', type: 'number' },
    ],
  },
  personas: {
    title: 'Personas',
    description: 'Change emphasis and wording, never underlying career facts.',
    fields: [
      { key: 'slug', label: 'Persona slug', type: 'text', required: true, help: 'Lowercase letters, numbers, and hyphens.' },
      { key: 'label', label: 'Name', type: 'text', required: true },
      { key: 'headline', label: 'Headline', type: 'text' },
      { key: 'subheadline', label: 'Subheadline', type: 'text' },
      { key: 'bio', label: 'Bio', type: 'textarea' },
      { key: 'resume_url', label: 'Résumé PDF URL', type: 'url', help: 'Upload a PDF in the Résumé section, then paste its URL here.' },
      { key: 'section_order', label: 'Section order', type: 'text', help: 'Comma-separated section keys.' },
      { key: 'is_published', label: 'Published', type: 'checkbox' },
      { key: 'is_unlisted', label: 'Unlisted (share-link only)', type: 'checkbox', help: 'Hides from search engines and the sitemap; published personas remain readable via the public API.' },
      { key: 'expires_at', label: 'Expiry date/time (optional)', type: 'text' },
    ],
  },
};

function text(values: Record<string, FormValue>, key: string): string {
  const value = values[key];
  return typeof value === 'string' ? value : '';
}

function checked(values: Record<string, FormValue>, key: string): boolean {
  return values[key] === true;
}

function numberOrNull(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function splitLines(value: string): string[] {
  return value.split('\n').map((item) => item.trim()).filter(Boolean);
}

function splitCsv(value: string): string[] {
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

const emptyValues = (resource: ResourceName): Record<string, FormValue> =>
  Object.fromEntries(fieldSets[resource].fields.map((field) => [
    field.key,
    field.type === 'checkbox'
      ? field.key === 'is_visible' || field.key === 'is_published'
      : field.key === 'sort_order' ? '0' : '',
  ]));

async function loadRows(resource: ResourceName): Promise<EditorRow[]> {
  if (!supabase) throw new Error('Supabase is not configured.');
  switch (resource) {
    case 'experience': {
      const { data, error } = await supabase.from('experiences').select('*').order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: row.id,
        title: row.role,
        summary: `${row.company}${row.is_visible ? ' · Visible' : ' · Hidden'}`,
        values: {
          company: row.company, role: row.role, location: row.location ?? '',
          start_date: row.start_date ?? '', end_date: row.end_date ?? '', is_current: row.is_current,
          bullets: Array.isArray(row.bullets) ? row.bullets.filter((item): item is string => typeof item === 'string').join('\n') : '',
          tags: row.tags.join(', '), is_visible: row.is_visible, sort_order: String(row.sort_order),
        },
      }));
    }
    case 'skills': {
      const { data, error } = await supabase.from('skills').select('*').order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: row.id,
        title: row.name,
        summary: `${row.category ?? 'Uncategorized'}${row.is_visible ? ' · Visible' : ' · Hidden'}`,
        values: {
          name: row.name, category: row.category ?? '', proficiency: row.proficiency?.toString() ?? '',
          years: row.years?.toString() ?? '', is_visible: row.is_visible, sort_order: String(row.sort_order),
        },
      }));
    }
    case 'education': {
      const { data, error } = await supabase.from('education').select('*').order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: row.id,
        title: row.institution,
        summary: [row.degree, row.field].filter(Boolean).join(' · ') || (row.is_visible ? 'Visible' : 'Hidden'),
        values: {
          institution: row.institution, degree: row.degree ?? '', field: row.field ?? '',
          start_year: row.start_year?.toString() ?? '', end_year: row.end_year?.toString() ?? '',
          notes: row.notes ?? '', is_visible: row.is_visible, sort_order: String(row.sort_order),
        },
      }));
    }
    case 'certifications': {
      const { data, error } = await supabase.from('certifications').select('*').order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: row.id,
        title: row.name,
        summary: [row.issuer, row.issued_on].filter(Boolean).join(' · ') || (row.is_visible ? 'Visible' : 'Hidden'),
        values: {
          name: row.name, issuer: row.issuer ?? '', issued_on: row.issued_on ?? '',
          credential_url: row.credential_url ?? '', is_visible: row.is_visible, sort_order: String(row.sort_order),
        },
      }));
    }
    case 'testimonials': {
      const { data, error } = await supabase.from('testimonials').select('*').order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: row.id,
        title: row.author,
        summary: `${row.company ?? row.role ?? 'Testimonial'}${row.is_visible ? ' · Visible' : ' · Hidden'}`,
        values: {
          author: row.author, role: row.role ?? '', company: row.company ?? '',
          quote: row.quote, source_url: row.source_url ?? '', is_visible: row.is_visible,
          sort_order: String(row.sort_order),
        },
      }));
    }
    case 'personas': {
      const { data, error } = await supabase.from('personas').select('*').order('label');
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: row.id,
        title: row.label,
        summary: `/${row.slug}${row.is_published ? ' · Published' : ' · Draft'}`,
        values: {
          slug: row.slug, label: row.label, headline: row.headline ?? '',
          subheadline: row.subheadline ?? '', bio: row.bio ?? '', resume_url: row.resume_url ?? '',
          section_order: row.section_order.join(', '), is_published: row.is_published,
          is_unlisted: row.is_unlisted, expires_at: row.expires_at ?? '',
        },
      }));
    }
  }
}

async function saveRow(
  resource: ResourceName,
  id: string | null,
  values: Record<string, FormValue>,
  nextOrder: number,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const visible = checked(values, 'is_visible');
  const order = numberOrNull(text(values, 'sort_order')) ?? nextOrder;
  switch (resource) {
    case 'experience': {
      const row = {
        company: text(values, 'company').trim(), role: text(values, 'role').trim(),
        location: text(values, 'location').trim() || null, start_date: text(values, 'start_date') || null,
        end_date: checked(values, 'is_current') ? null : text(values, 'end_date') || null,
        is_current: checked(values, 'is_current'), bullets: splitLines(text(values, 'bullets')),
        tags: splitCsv(text(values, 'tags')), is_visible: visible, sort_order: order,
      };
      const result = id
        ? await supabase.from('experiences').update(row).eq('id', id)
        : await supabase.from('experiences').insert(row);
      if (result.error) throw new Error(result.error.message);
      return;
    }
    case 'skills': {
      const row = {
        name: text(values, 'name').trim(), category: text(values, 'category').trim() || null,
        proficiency: numberOrNull(text(values, 'proficiency')), years: numberOrNull(text(values, 'years')),
        is_visible: visible, sort_order: order,
      };
      const result = id
        ? await supabase.from('skills').update(row).eq('id', id)
        : await supabase.from('skills').insert(row);
      if (result.error) throw new Error(result.error.message);
      return;
    }
    case 'education': {
      const row = {
        institution: text(values, 'institution').trim(), degree: text(values, 'degree').trim() || null,
        field: text(values, 'field').trim() || null, start_year: numberOrNull(text(values, 'start_year')),
        end_year: numberOrNull(text(values, 'end_year')), notes: text(values, 'notes').trim() || null,
        is_visible: visible, sort_order: order,
      };
      const result = id
        ? await supabase.from('education').update(row).eq('id', id)
        : await supabase.from('education').insert(row);
      if (result.error) throw new Error(result.error.message);
      return;
    }
    case 'certifications': {
      const row = {
        name: text(values, 'name').trim(), issuer: text(values, 'issuer').trim() || null,
        issued_on: text(values, 'issued_on') || null, credential_url: text(values, 'credential_url').trim() || null,
        is_visible: visible, sort_order: order,
      };
      const result = id
        ? await supabase.from('certifications').update(row).eq('id', id)
        : await supabase.from('certifications').insert(row);
      if (result.error) throw new Error(result.error.message);
      return;
    }
    case 'testimonials': {
      const row = {
        author: text(values, 'author').trim(), role: text(values, 'role').trim() || null,
        company: text(values, 'company').trim() || null, quote: text(values, 'quote').trim(),
        source_url: text(values, 'source_url').trim() || null, is_visible: visible, sort_order: order,
      };
      const result = id
        ? await supabase.from('testimonials').update(row).eq('id', id)
        : await supabase.from('testimonials').insert(row);
      if (result.error) throw new Error(result.error.message);
      return;
    }
    case 'personas': {
      const row = {
        slug: text(values, 'slug').trim().toLowerCase(), label: text(values, 'label').trim(),
        headline: text(values, 'headline').trim() || null, subheadline: text(values, 'subheadline').trim() || null,
        bio: text(values, 'bio').trim() || null, resume_url: text(values, 'resume_url').trim() || null,
        section_order: splitCsv(text(values, 'section_order')), is_published: checked(values, 'is_published'),
        is_unlisted: checked(values, 'is_unlisted'), expires_at: text(values, 'expires_at') || null,
      };
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)) {
        throw new Error('Persona slug must use lowercase letters, numbers, and hyphens.');
      }
      const result = id
        ? await supabase.from('personas').update(row).eq('id', id)
        : await supabase.from('personas').insert(row);
      if (result.error) throw new Error(result.error.message);
    }
  }
}

async function deleteRow(resource: ResourceName, id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const result = resource === 'experience'
    ? await supabase.from('experiences').delete().eq('id', id)
    : resource === 'skills'
      ? await supabase.from('skills').delete().eq('id', id)
      : resource === 'education'
        ? await supabase.from('education').delete().eq('id', id)
        : resource === 'certifications'
          ? await supabase.from('certifications').delete().eq('id', id)
          : resource === 'testimonials'
            ? await supabase.from('testimonials').delete().eq('id', id)
            : await supabase.from('personas').delete().eq('id', id);
  if (result.error) throw new Error(result.error.message);
}

export function AdminResourceSection({ resource }: { resource: ResourceName }) {
  const [rows, setRows] = useState<EditorRow[]>([]);
  const [values, setValues] = useState<Record<string, FormValue>>(() => emptyValues(resource));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const spec = fieldSets[resource];

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await loadRows(resource));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : `Unable to load ${spec.title.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [resource, spec.title]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await saveRow(resource, editingId, values, rows.length);
      await refresh();
      setValues(emptyValues(resource));
      setEditingId(null);
      setEditorOpen(false);
      setMessage(`${spec.title} saved.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : `Unable to save ${spec.title.toLowerCase()}.`);
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: EditorRow) {
    if (!window.confirm(`Permanently delete "${row.title}"?`)) return;
    setError('');
    try {
      await deleteRow(resource, row.id);
      setRows((current) => current.filter((item) => item.id !== row.id));
      if (editingId === row.id) {
        setEditingId(null);
        setValues(emptyValues(resource));
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete this item.');
    }
  }

  function edit(row: EditorRow) {
    setEditingId(row.id);
    setValues(row.values);
    setError('');
    setMessage('');
    setEditorOpen(true);
  }

  function startNew() {
    setEditingId(null);
    setValues(emptyValues(resource));
    setError('');
    setMessage('');
    setEditorOpen(true);
  }

  return <section className="admin-resource-section">
    <div className="admin-section-heading">
      <div><p className="eyebrow">PORTFOLIO CONTENT</p><h2>{spec.title}</h2><p className="admin-section-note">{spec.description}</p></div>
      <button className="button button-primary" type="button" onClick={startNew}>Add {spec.title.toLowerCase().replace(/s$/, '')}</button>
    </div>
    {error && !editorOpen && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="admin-success" role="status">{message}</p>}
    {loading ? <p className="admin-empty">Loading {spec.title.toLowerCase()}…</p> : rows.length === 0 && !error
      ? <div className="admin-empty"><strong>No {spec.title.toLowerCase()} added yet</strong><p>Add your first item to get started.</p></div>
      : rows.length > 0 && <div className="admin-table-wrap"><table className="admin-table admin-crud-table">
        <thead><tr><th>Item</th><th>Details</th><th>Actions</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>
          <td><strong>{row.title}</strong></td><td>{row.summary}</td>
          <td><div className="admin-project-actions"><button className="visibility-control" type="button" onClick={() => edit(row)}>Edit</button><button className="visibility-control danger-control" type="button" onClick={() => void remove(row)}>Delete</button></div></td>
        </tr>)}</tbody>
      </table></div>}
    <AdminDrawer open={editorOpen} title={editingId ? `Edit ${spec.title.toLowerCase().replace(/s$/, '')}` : `Add ${spec.title.toLowerCase().replace(/s$/, '')}`} description={spec.description} onClose={() => setEditorOpen(false)}>
      <form className="admin-section-form" onSubmit={(event) => void save(event)}>
        <div className="admin-resource-fields">
          {spec.fields.map((field) => <label className={field.type === 'checkbox' ? 'admin-checkbox-field' : ''} key={field.key}>
            {field.type === 'checkbox'
              ? <><input type="checkbox" checked={checked(values, field.key)} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.checked }))} /><span>{field.label}</span></>
              : <><span>{field.label}</span>
                {field.type === 'textarea' || field.type === 'lines'
                  ? <textarea value={text(values, field.key)} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} required={field.required} rows={field.type === 'lines' ? 4 : 3} />
                  : <input type={field.type} value={text(values, field.key)} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} required={field.required} min={field.type === 'number' ? '0' : undefined} step={field.key === 'years' ? '0.1' : field.type === 'number' ? '1' : undefined} /> }
                {field.help && <small className="admin-help">{field.help}</small>}
              </>}
          </label>)}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="admin-form-actions"><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Add item'}</button>
          <button className="button button-quiet" type="button" onClick={() => setEditorOpen(false)}>Cancel</button>
        </div>
      </form>
    </AdminDrawer>
  </section>;
}
