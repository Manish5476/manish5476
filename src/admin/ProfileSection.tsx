import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { uploadAdminAsset } from './media';

type ProfileDraft = {
  full_name: string;
  role_title: string;
  location: string;
  email: string;
  availability: string;
  calendar_url: string;
  avatar_url: string;
  og_image_url: string;
  seo_title: string;
  seo_description: string;
  github: string;
  linkedin: string;
  x: string;
};

const emptyDraft: ProfileDraft = {
  full_name: '',
  role_title: '',
  location: '',
  email: '',
  availability: '',
  calendar_url: '',
  avatar_url: '',
  og_image_url: '',
  seo_title: '',
  seo_description: '',
  github: '',
  linkedin: '',
  x: '',
};

export function ProfileSection({ userId }: { userId: string }) {
  const [draft, setDraft] = useState<ProfileDraft>(emptyDraft);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<'avatar' | 'og' | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.from('site_config').select('*').eq('id', 1).maybeSingle().then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setError(loadError.message);
      else if (data) {
        const links = data.links && typeof data.links === 'object' && !Array.isArray(data.links)
          ? data.links as Record<string, unknown>
          : {};
        setDraft({
          full_name: data.full_name ?? '',
          role_title: data.role_title ?? '',
          location: data.location ?? '',
          email: data.email ?? '',
          availability: data.availability ?? '',
          calendar_url: data.calendar_url ?? '',
          avatar_url: data.avatar_url ?? '',
          og_image_url: data.og_image_url ?? '',
          seo_title: data.seo_title ?? '',
          seo_description: data.seo_description ?? '',
          github: typeof links.github === 'string' ? links.github : '',
          linkedin: typeof links.linkedin === 'string' ? links.linkedin : '',
          x: typeof links.x === 'string' ? links.x : '',
        });
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  function update<K extends keyof ProfileDraft>(field: K, value: ProfileDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
    setMessage('');
    setError('');
  }

  async function uploadImage(field: 'avatar_url' | 'og_image_url', file?: File) {
    if (!file) return;
    setUploading(field === 'avatar_url' ? 'avatar' : 'og');
    setError('');
    try {
      const url = await uploadAdminAsset(userId, 'portfolio-media', file);
      update(field, url);
      setMessage('Image uploaded. Save profile settings to publish the change.');
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Image upload failed.');
    } finally {
      setUploading(null);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { error: saveError } = await supabase.from('site_config').upsert({
      id: 1,
      full_name: draft.full_name.trim() || null,
      role_title: draft.role_title.trim() || null,
      location: draft.location.trim() || null,
      email: draft.email.trim() || null,
      availability: draft.availability.trim() || null,
      calendar_url: draft.calendar_url.trim() || null,
      avatar_url: draft.avatar_url.trim() || null,
      og_image_url: draft.og_image_url.trim() || null,
      seo_title: draft.seo_title.trim() || null,
      seo_description: draft.seo_description.trim() || null,
      links: {
        ...(draft.github.trim() ? { github: draft.github.trim() } : {}),
        ...(draft.linkedin.trim() ? { linkedin: draft.linkedin.trim() } : {}),
        ...(draft.x.trim() ? { x: draft.x.trim() } : {}),
      },
    });
    setBusy(false);
    if (saveError) setError(saveError.message);
    else setMessage('Profile settings saved.');
  }

  if (loading) return <p className="admin-empty">Loading profile settings…</p>;

  return <form className="admin-section-form" onSubmit={(event) => void save(event)}>
    <div className="admin-section-intro"><p className="eyebrow">YOUR PUBLIC IDENTITY</p><h2>Profile &amp; site settings</h2><p>These details appear across your portfolio and résumé.</p></div>
    <div className="admin-profile-grid">
      <label>Full name<input value={draft.full_name} onChange={(event) => update('full_name', event.target.value)} required maxLength={120} /></label>
      <label>Role / positioning<input value={draft.role_title} onChange={(event) => update('role_title', event.target.value)} maxLength={200} /></label>
      <label>Location<input value={draft.location} onChange={(event) => update('location', event.target.value)} maxLength={120} /></label>
      <label>Contact email<input type="email" value={draft.email} onChange={(event) => update('email', event.target.value)} maxLength={200} /></label>
      <label>Availability<input value={draft.availability} onChange={(event) => update('availability', event.target.value)} maxLength={120} placeholder="Open to work" /></label>
      <label>Calendar URL<input type="url" value={draft.calendar_url} onChange={(event) => update('calendar_url', event.target.value)} placeholder="https://…" /></label>
    </div>

    <div className="admin-upload-grid">
      <div className="admin-upload-card">
        <div><h3>Profile photo</h3><p>JPG, PNG, or WebP; resized to a lightweight WebP.</p></div>
        {draft.avatar_url && <img className="admin-avatar-preview" src={draft.avatar_url} alt="Current profile" />}
        <label className="button button-quiet admin-file-button">{uploading === 'avatar' ? 'Uploading…' : 'Choose profile image'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading !== null} onChange={(event) => void uploadImage('avatar_url', event.target.files?.[0])} /></label>
      </div>
      <div className="admin-upload-card">
        <div><h3>Social preview image</h3><p>Optional image used when portfolio links are shared.</p></div>
        {draft.og_image_url && <img className="admin-og-preview" src={draft.og_image_url} alt="Current social preview" />}
        <label className="button button-quiet admin-file-button">{uploading === 'og' ? 'Uploading…' : 'Choose preview image'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading !== null} onChange={(event) => void uploadImage('og_image_url', event.target.files?.[0])} /></label>
      </div>
    </div>

    <fieldset className="admin-fieldset"><legend>Public links</legend><div className="admin-profile-grid">
      <label>GitHub<input type="url" value={draft.github} onChange={(event) => update('github', event.target.value)} placeholder="https://github.com/username" /></label>
      <label>LinkedIn<input type="url" value={draft.linkedin} onChange={(event) => update('linkedin', event.target.value)} placeholder="https://linkedin.com/in/…" /></label>
      <label>X / Twitter<input type="url" value={draft.x} onChange={(event) => update('x', event.target.value)} placeholder="https://x.com/username" /></label>
    </div></fieldset>

    <fieldset className="admin-fieldset"><legend>Search appearance</legend><div className="admin-profile-grid">
      <label>SEO title<input value={draft.seo_title} onChange={(event) => update('seo_title', event.target.value)} maxLength={70} /></label>
      <label className="admin-span-all">SEO description<textarea value={draft.seo_description} onChange={(event) => update('seo_description', event.target.value)} maxLength={180} rows={3} /></label>
    </div></fieldset>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="admin-success" role="status">{message}</p>}
    <div className="admin-form-actions"><button className="button button-primary" disabled={busy || uploading !== null}>{busy ? 'Saving…' : 'Save profile settings'}</button></div>
  </form>;
}
