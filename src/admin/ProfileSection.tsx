import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { safeHttpUrl } from '../lib/utils';
import { uploadAdminAsset } from './media';
import { ImageDropzone } from './ImageDropzone';
import { AdminDrawer } from './AdminDrawer';

type CustomLinkDraft = { label: string; url: string };

type ProfileDraft = {
  full_name: string;
  role_title: string;
  homepage_persona_id: string;
  headline: string;
  subheadline: string;
  bio: string;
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
  leetcode: string;
  custom_links: CustomLinkDraft[];
};

const emptyDraft: ProfileDraft = {
  full_name: '',
  role_title: '',
  homepage_persona_id: '',
  headline: '',
  subheadline: '',
  bio: '',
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
  leetcode: '',
  custom_links: [],
};

export function ProfileSection({ userId, onNameChange }: { userId: string; onNameChange: (name: string) => void }) {
  const [draft, setDraft] = useState<ProfileDraft>(emptyDraft);
  const [homepagePersonaLabel, setHomepagePersonaLabel] = useState('');
  const [homepagePersonaWarning, setHomepagePersonaWarning] = useState('');
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<'avatar' | 'og' | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }
    let active = true;
    Promise.all([
      supabase.from('site_config').select('*').eq('id', 1).maybeSingle(),
      supabase.from('personas').select('id,slug,label,headline,subheadline,bio').eq('is_published', true),
    ]).then(([{ data, error: loadError }, { data: personas, error: personaError }]) => {
      if (!active) return;
      if (loadError) setError(loadError.message);
      if (personaError) setHomepagePersonaWarning(`Homepage copy could not be loaded: ${personaError.message}`);
      if (data) {
        const homepagePersona = personas?.find((persona) => persona.id === data.active_persona_id) ?? personas?.[0];
        setHomepagePersonaLabel(homepagePersona ? `${homepagePersona.label} (${homepagePersona.slug})` : '');
        if (!homepagePersona && !personaError) {
          setHomepagePersonaWarning('No published persona is available. Create and publish one in Personas first.');
        }
        const links = data.links && typeof data.links === 'object' && !Array.isArray(data.links)
          ? data.links as Record<string, unknown>
          : {};
        setDraft({
          full_name: data.full_name ?? '',
          role_title: data.role_title ?? '',
          homepage_persona_id: homepagePersona?.id ?? '',
          headline: homepagePersona?.headline ?? '',
          subheadline: homepagePersona?.subheadline ?? '',
          bio: homepagePersona?.bio ?? '',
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
          leetcode: typeof links.leetcode === 'string' ? links.leetcode : '',
          custom_links: Array.isArray(links.custom) ? links.custom.flatMap((item) => {
            if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
            const { label, url } = item as Record<string, unknown>;
            return typeof label === 'string' && typeof url === 'string' ? [{ label, url }] : [];
          }) : [],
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

  function updateCustomLink(index: number, field: keyof CustomLinkDraft, value: string) {
    setDraft((current) => ({
      ...current,
      custom_links: current.custom_links.map((link, linkIndex) =>
        linkIndex === index ? { ...link, [field]: value } : link,
      ),
    }));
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
    if (draft.custom_links.some((link) => !link.label.trim() || !safeHttpUrl(link.url))) {
      setError('Enter a label and a valid HTTP(S) URL for each additional public link, or remove the incomplete row.');
      return;
    }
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
        ...(draft.leetcode.trim() ? { leetcode: draft.leetcode.trim() } : {}),
        ...(draft.custom_links.length ? {
          custom: draft.custom_links.map((link) => ({ label: link.label.trim(), url: link.url.trim() })),
        } : {}),
      },
    });
    if (saveError) {
      setBusy(false);
      setError(saveError.message);
      return;
    }
    onNameChange(draft.full_name.trim());
    if (draft.homepage_persona_id) {
      const { data: savedPersona, error: personaSaveError } = await supabase
        .from('personas')
        .update({
          headline: draft.headline.trim(),
          subheadline: draft.subheadline.trim(),
          bio: draft.bio.trim(),
        })
        .eq('id', draft.homepage_persona_id)
        .select('id')
        .maybeSingle();
      if (personaSaveError || !savedPersona) {
        setBusy(false);
        setError(`Profile details saved, but homepage copy could not be saved${personaSaveError ? `: ${personaSaveError.message}` : '.'}`);
        return;
      }
    }
    setBusy(false);
    setMessage(draft.homepage_persona_id ? 'Profile settings and homepage copy saved.' : 'Profile settings saved.');
    setEditorOpen(false);
  }

  if (loading) return <p className="admin-empty">Loading profile settings…</p>;

  return <section className="admin-operations">
    <div className="admin-section-heading">
      <div><p className="eyebrow">YOUR PUBLIC IDENTITY</p><h2>Profile &amp; site settings</h2><p className="admin-section-note">These details appear across your portfolio and résumé.</p></div>
      <button className="button button-primary" type="button" onClick={() => setEditorOpen(true)}>Edit profile</button>
    </div>
    {error && !editorOpen && <p className="form-error" role="alert">{error}</p>}
    {homepagePersonaWarning && <p className="admin-help">{homepagePersonaWarning}</p>}
    {message && <p className="admin-success" role="status">{message}</p>}
    <div className="admin-profile-summary-grid">
      <article><span>Full name</span><strong>{draft.full_name || 'Not set'}</strong></article>
      <article><span>Role</span><strong>{draft.role_title || 'Not set'}</strong></article>
      <article><span>Location</span><strong>{draft.location || 'Not set'}</strong></article>
      <article><span>Contact</span><strong>{draft.email || 'Not set'}</strong></article>
    </div>
    <AdminDrawer open={editorOpen} title="Edit profile and site settings" description="Update your public identity, homepage copy, media, links, and search appearance." onClose={() => setEditorOpen(false)} wide>
    <form className="admin-section-form" onSubmit={(event) => void save(event)}>
    <div className="admin-profile-grid">
      <label>Full name<input value={draft.full_name} onChange={(event) => update('full_name', event.target.value)} required maxLength={120} /></label>
      <label>Role on identity card<input value={draft.role_title} onChange={(event) => update('role_title', event.target.value)} maxLength={200} /></label>
      <label>Location<input value={draft.location} onChange={(event) => update('location', event.target.value)} maxLength={120} /></label>
      <label>Contact email<input type="email" value={draft.email} onChange={(event) => update('email', event.target.value)} maxLength={200} /></label>
      <label>Availability<input value={draft.availability} onChange={(event) => update('availability', event.target.value)} maxLength={120} placeholder="Open to work" /></label>
      <label>Calendar URL<input type="url" value={draft.calendar_url} onChange={(event) => update('calendar_url', event.target.value)} placeholder="https://…" /></label>
    </div>

    <fieldset className="admin-fieldset"><legend>Homepage text</legend>
      <p className="admin-help">{homepagePersonaWarning || (homepagePersonaLabel
        ? `Editing the default homepage persona: ${homepagePersonaLabel}. These fields control the large headline, subtitle, and introduction on your public homepage. Other personas can be customized in Personas.`
        : 'Create and publish a persona in Personas before editing homepage text.')}</p>
      <div className="admin-profile-grid">
        <label className="admin-span-all">Main headline<input value={draft.headline} onChange={(event) => update('headline', event.target.value)} disabled={!draft.homepage_persona_id} required maxLength={180} /></label>
        <label className="admin-span-all">Subtitle<input value={draft.subheadline} onChange={(event) => update('subheadline', event.target.value)} disabled={!draft.homepage_persona_id} required maxLength={240} /></label>
        <label className="admin-span-all">Homepage introduction<textarea value={draft.bio} onChange={(event) => update('bio', event.target.value)} disabled={!draft.homepage_persona_id} maxLength={1000} rows={4} /></label>
      </div>
    </fieldset>

    <div className="admin-upload-grid">
      <div className="admin-upload-card">
        <div><h3>Profile photo</h3><p>JPG, PNG, or WebP; resized to a lightweight WebP.</p></div>
        {draft.avatar_url && <img className="admin-avatar-preview" src={draft.avatar_url} alt="Current profile" />}
        <ImageDropzone label={uploading === 'avatar' ? 'Uploading…' : 'Choose profile image'} disabled={uploading !== null} onFile={(file) => void uploadImage('avatar_url', file)} />
      </div>
      <div className="admin-upload-card">
        <div><h3>Social preview image</h3><p>Optional image used when portfolio links are shared.</p></div>
        {draft.og_image_url && <img className="admin-og-preview" src={draft.og_image_url} alt="Current social preview" />}
        <ImageDropzone label={uploading === 'og' ? 'Uploading…' : 'Choose preview image'} disabled={uploading !== null} onFile={(file) => void uploadImage('og_image_url', file)} />
      </div>
    </div>

    <fieldset className="admin-fieldset"><legend>Public links</legend><div className="admin-profile-grid">
      <label>GitHub<input type="url" value={draft.github} onChange={(event) => update('github', event.target.value)} placeholder="https://github.com/username" /></label>
      <label>LinkedIn<input type="url" value={draft.linkedin} onChange={(event) => update('linkedin', event.target.value)} placeholder="https://linkedin.com/in/…" /></label>
      <label>X / Twitter<input type="url" value={draft.x} onChange={(event) => update('x', event.target.value)} placeholder="https://x.com/username" /></label>
      <label>LeetCode<input type="url" value={draft.leetcode} onChange={(event) => update('leetcode', event.target.value)} placeholder="https://leetcode.com/u/username" /></label>
    </div>
      <div className="admin-custom-links">
        <div><strong>Other public links</strong><p className="admin-help">Add a website, blog, YouTube, or any other HTTP(S) profile.</p></div>
        {draft.custom_links.map((link, index) => <div className="admin-custom-link-row" key={`${index}-${link.label}`}>
          <label>Link label<input value={link.label} onChange={(event) => updateCustomLink(index, 'label', event.target.value)} maxLength={40} required placeholder="Personal website" /></label>
          <label>Link URL<input type="url" value={link.url} onChange={(event) => updateCustomLink(index, 'url', event.target.value)} maxLength={500} required placeholder="https://example.com" /></label>
          <button className="visibility-control danger-control" type="button" onClick={() => update('custom_links', draft.custom_links.filter((_, linkIndex) => linkIndex !== index))} aria-label={`Remove ${link.label || 'additional'} public link`}>Remove</button>
        </div>)}
        <button className="button button-quiet" type="button" onClick={() => update('custom_links', [...draft.custom_links, { label: '', url: '' }])}>+ Add another link</button>
      </div>
    </fieldset>

    <fieldset className="admin-fieldset"><legend>Search appearance</legend><div className="admin-profile-grid">
      <label>SEO title<input value={draft.seo_title} onChange={(event) => update('seo_title', event.target.value)} maxLength={70} /></label>
      <label className="admin-span-all">SEO description<textarea value={draft.seo_description} onChange={(event) => update('seo_description', event.target.value)} maxLength={180} rows={3} /></label>
    </div></fieldset>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="admin-form-actions"><button className="button button-primary" disabled={busy || uploading !== null}>{busy ? 'Saving…' : 'Save profile settings'}</button><button className="button button-quiet" type="button" onClick={() => setEditorOpen(false)}>Cancel</button></div>
    </form>
    </AdminDrawer>
  </section>;
}
