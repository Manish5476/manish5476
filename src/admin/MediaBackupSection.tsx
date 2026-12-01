import { useCallback, useEffect, useState } from 'react';
import type { Database } from '../lib/database.types';
import { supabase } from '../lib/supabase';

type BackupTables = {
  site_config: Database['public']['Tables']['site_config']['Row'][];
  themes: Database['public']['Tables']['themes']['Row'][];
  personas: Database['public']['Tables']['personas']['Row'][];
  projects: Database['public']['Tables']['projects']['Row'][];
  experiences: Database['public']['Tables']['experiences']['Row'][];
  skills: Database['public']['Tables']['skills']['Row'][];
  education: Database['public']['Tables']['education']['Row'][];
  certifications: Database['public']['Tables']['certifications']['Row'][];
  testimonials: Database['public']['Tables']['testimonials']['Row'][];
  blog_posts?: Database['public']['Tables']['blog_posts']['Row'][];
};
type PortfolioBackup = { format: 'manish-portfolio-content'; version: 1; exportedAt: string; tables: BackupTables };
type AssetBucket = 'portfolio-media' | 'resumes';
type MediaAsset = { bucket: AssetBucket; name: string; url: string; used: boolean; updatedAt: string | null };
type ListedFile = { id: string | null; name: string; updated_at: string | null; created_at: string | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function parseBackup(value: unknown): PortfolioBackup | null {
  if (
    !isRecord(value) ||
    value.format !== 'manish-portfolio-content' ||
    value.version !== 1 ||
    typeof value.exportedAt !== 'string' ||
    Number.isNaN(Date.parse(value.exportedAt)) ||
    !isRecord(value.tables)
  ) return null;
  const tables = value.tables;
  const requiredTables = ['site_config', 'themes', 'personas', 'projects', 'experiences', 'skills', 'education', 'certifications', 'testimonials'] as const;
  if (!requiredTables.every((name) => Array.isArray(tables[name]) && (tables[name] as unknown[]).every((row) =>
    isRecord(row) && (name === 'site_config' ? typeof row.id === 'number' : typeof row.id === 'string'),
  ))) return null;
  if (tables.blog_posts !== undefined && !(Array.isArray(tables.blog_posts) && tables.blog_posts.every((row) => isRecord(row) && typeof row.id === 'string'))) {
    return null;
  }
  return value as unknown as PortfolioBackup;
}

function canonicalPath(url: string): string | null {
  try {
    return new URL(url).pathname;
  } catch {
    return null;
  }
}

function collectUrls(value: unknown, urls: string[]) {
  if (typeof value === 'string') {
    if (/^https?:\/\//i.test(value)) urls.push(value);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => collectUrls(item, urls));
    return;
  }
  if (isRecord(value)) Object.values(value).forEach((item) => collectUrls(item, urls));
}

export function MediaBackupSection({ userId }: { userId: string }) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [backup, setBackup] = useState<PortfolioBackup | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadAssets = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const client = supabase;
    const listStorageFiles = async (bucket: AssetBucket) => {
      const files: ListedFile[] = [];
      for (let offset = 0; ; offset += 100) {
        const { data, error: listError } = await client.storage.from(bucket).list(userId, {
          limit: 100,
          offset,
          sortBy: { column: 'created_at', order: 'desc' },
        });
        if (listError) throw new Error(listError.message);
        files.push(...(data ?? []));
        if (!data || data.length < 100) return files;
      }
    };
    let config;
    let projects;
    let personas;
    let testimonials;
    let blogPosts;
    let mediaFiles: ListedFile[] = [];
    let resumeFiles: ListedFile[] = [];
    try {
      [config, projects, personas, testimonials, blogPosts, mediaFiles, resumeFiles] = await Promise.all([
        client.from('site_config').select('avatar_url,og_image_url,logos').eq('id', 1).maybeSingle(),
        client.from('projects').select('cover_url,gallery_urls'),
        client.from('personas').select('resume_url'),
        client.from('testimonials').select('avatar_url'),
        client.from('blog_posts').select('cover_url'),
        listStorageFiles('portfolio-media'),
        listStorageFiles('resumes'),
      ]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to list uploaded media.');
      setLoading(false);
      return;
    }
    const failure = [config.error, projects.error, personas.error, testimonials.error, blogPosts.error].find(Boolean);
    if (failure) {
      setError(failure.message);
      setLoading(false);
      return;
    }
    const used = new Set<string>();
    const addUsed = (url: string | null) => {
      if (url) {
        const path = canonicalPath(url);
        if (path) used.add(path);
      }
    };
    addUsed(config.data?.avatar_url ?? null);
    addUsed(config.data?.og_image_url ?? null);
    const logoUrls: string[] = [];
    collectUrls(config.data?.logos, logoUrls);
    logoUrls.forEach(addUsed);
    for (const project of projects.data ?? []) {
      addUsed(project.cover_url);
      for (const url of project.gallery_urls ?? []) addUsed(url);
    }
    for (const persona of personas.data ?? []) addUsed(persona.resume_url);
    for (const testimonial of testimonials.data ?? []) addUsed(testimonial.avatar_url);
    for (const post of blogPosts.data ?? []) addUsed(post.cover_url);

    const entries: MediaAsset[] = [];
    for (const [bucket, files] of [['portfolio-media', mediaFiles], ['resumes', resumeFiles]] as const) {
      for (const file of files) {
        if (file.id === null) continue;
        const path = `${userId}/${file.name}`;
        const url = supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
        entries.push({
          bucket,
          name: file.name,
          url,
          used: used.has(canonicalPath(url) ?? ''),
          updatedAt: file.updated_at ?? file.created_at ?? null,
        });
      }
    }
    setAssets(entries);
    setLoading(false);
  }, [userId]);

  useEffect(() => { void loadAssets(); }, [loadAssets]);

  async function removeAsset(asset: MediaAsset) {
    if (!supabase || asset.used || !window.confirm(`Permanently delete unused ${asset.bucket === 'resumes' ? 'résumé' : 'image'} "${asset.name}"?`)) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { error: removeError } = await supabase.storage.from(asset.bucket).remove([`${userId}/${asset.name}`]);
    setBusy(false);
    if (removeError) setError(removeError.message);
    else {
      setMessage(`${asset.name} deleted.`);
      await loadAssets();
    }
  }

  async function exportBackup() {
    if (!supabase) return;
    setBusy(true);
    setError('');
    setMessage('');
    const [site_config, themes, personas, projects, experiences, skills, education, certifications, testimonials, blog_posts] = await Promise.all([
      supabase.from('site_config').select('*'),
      supabase.from('themes').select('*'),
      supabase.from('personas').select('*'),
      supabase.from('projects').select('*'),
      supabase.from('experiences').select('*'),
      supabase.from('skills').select('*'),
      supabase.from('education').select('*'),
      supabase.from('certifications').select('*'),
      supabase.from('testimonials').select('*'),
      supabase.from('blog_posts').select('*'),
    ]);
    const failure = [site_config.error, themes.error, personas.error, projects.error, experiences.error, skills.error, education.error, certifications.error, testimonials.error, blog_posts.error].find(Boolean);
    setBusy(false);
    if (failure) {
      setError(`Backup export failed: ${failure.message}`);
      return;
    }
    const document: PortfolioBackup = {
      format: 'manish-portfolio-content',
      version: 1,
      exportedAt: new Date().toISOString(),
      tables: {
        site_config: site_config.data ?? [],
        themes: themes.data ?? [],
        personas: personas.data ?? [],
        projects: projects.data ?? [],
        experiences: experiences.data ?? [],
        skills: skills.data ?? [],
        education: education.data ?? [],
        certifications: certifications.data ?? [],
        testimonials: testimonials.data ?? [],
        blog_posts: blog_posts.data ?? [],
      },
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' }));
    const link = window.document.createElement('a');
    link.href = url;
    link.download = `portfolio-content-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Content backup downloaded. Private inquiries, analytics, and storage file contents are intentionally excluded.');
  }

  async function inspectImport(file?: File) {
    setBackup(null);
    setError('');
    setMessage('');
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Choose a JSON backup smaller than 10 MB.');
      const parsed = parseBackup(JSON.parse(await file.text()) as unknown);
      if (!parsed) throw new Error('Unsupported or invalid backup. Choose a version 1 portfolio content JSON export.');
      setBackup(parsed);
      setMessage('Backup validated. Import merges rows by ID and does not delete existing content.');
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : 'Backup file could not be read.');
    }
  }

  async function importBackup() {
    if (!supabase || !backup || !window.confirm('Merge this backup into the current portfolio? Matching IDs will be updated; existing rows not in the file will remain.')) return;
    const client = supabase;
    setBusy(true);
    setError('');
    setMessage('');
    const tables = backup.tables;
    const steps = [
      ['themes', () => client.from('themes').upsert(tables.themes, { onConflict: 'id' })],
      ['projects', () => client.from('projects').upsert(tables.projects, { onConflict: 'id' })],
      ['experiences', () => client.from('experiences').upsert(tables.experiences, { onConflict: 'id' })],
      ['skills', () => client.from('skills').upsert(tables.skills, { onConflict: 'id' })],
      ['education', () => client.from('education').upsert(tables.education, { onConflict: 'id' })],
      ['certifications', () => client.from('certifications').upsert(tables.certifications, { onConflict: 'id' })],
      ['testimonials', () => client.from('testimonials').upsert(tables.testimonials, { onConflict: 'id' })],
      ['blog posts', () => tables.blog_posts?.length ? client.from('blog_posts').upsert(tables.blog_posts, { onConflict: 'id' }) : Promise.resolve({ error: null })],
      ['personas', () => client.from('personas').upsert(tables.personas, { onConflict: 'id' })],
      ['site settings', () => client.from('site_config').upsert(tables.site_config, { onConflict: 'id' })],
    ] as const;
    for (const [label, apply] of steps) {
      const { error: importError } = await apply();
      if (importError) {
        setBusy(false);
        setError(`Import stopped at ${label}: ${importError.message}. Earlier tables may already be imported; the operation is safe to retry.`);
        return;
      }
    }
    setBusy(false);
    setBackup(null);
    setMessage('Backup merged. Rows absent from the file were not deleted.');
  }

  const unusedCount = assets.filter((asset) => !asset.used).length;
  return <section className="admin-operations">
    <div className="admin-section-intro"><p className="eyebrow">ASSETS &amp; SAFETY</p><h2>Media library &amp; backups</h2><p>Review uploaded files and remove unreferenced assets. Export/import only portfolio content; private inquiries, analytics, and file bytes are not included.</p></div>
    <section className="admin-section-form">
      <div className="admin-section-heading"><div><h3>Media library</h3><p className="admin-help">{assets.length} files · {unusedCount} currently unused. Only files uploaded under this admin account are listed.</p></div><button className="button button-quiet" type="button" disabled={loading || busy} onClick={() => void loadAssets()}>Refresh</button></div>
      {loading ? <p className="admin-empty">Scanning storage…</p> : assets.length === 0 ? <p className="admin-empty">No uploaded assets found for this account.</p> : <div className="admin-media-grid">{assets.map((asset) => <article className="admin-media-card" key={`${asset.bucket}/${asset.name}`}>
        {asset.bucket === 'portfolio-media' ? <img src={asset.url} alt="" loading="lazy" /> : <div className="admin-media-pdf">PDF</div>}
        <div><strong>{asset.name}</strong><span>{asset.bucket} · {asset.used ? 'In use' : 'Unused'}{asset.updatedAt ? ` · ${new Date(asset.updatedAt).toLocaleDateString()}` : ''}</span></div>
        <div className="admin-media-actions"><a className="text-link" href={asset.url} target="_blank" rel="noreferrer">Open ↗</a>{!asset.used && <button className="visibility-control danger-control" type="button" disabled={busy} onClick={() => void removeAsset(asset)}>Delete</button>}</div>
      </article>)}</div>}
    </section>
    <section className="admin-section-form">
      <h3>Content backup</h3>
      <p className="admin-help">Export saves profile settings, themes, personas, projects, blog posts, experience, skills, education, certifications, and testimonials as JSON. It excludes visitor inquiries and analytics.</p>
      <div className="admin-form-actions"><button className="button button-primary" type="button" disabled={busy} onClick={() => void exportBackup()}>{busy ? 'Working…' : 'Download JSON backup'}</button>
        <label className="button button-quiet admin-file-button">Choose backup to import<input type="file" accept="application/json,.json" disabled={busy} onChange={(event) => void inspectImport(event.target.files?.[0])} /></label></div>
      {backup && <div className="admin-backup-preview"><strong>Backup ready · {new Date(backup.exportedAt).toLocaleString()}</strong><span>{Object.entries(backup.tables).map(([table, rows]) => `${table}: ${rows?.length ?? 0}`).join(' · ')}</span><button className="button button-primary" type="button" disabled={busy} onClick={() => void importBackup()}>{busy ? 'Importing…' : 'Merge backup'}</button></div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="admin-success" role="status">{message}</p>}
    </section>
  </section>;
}
