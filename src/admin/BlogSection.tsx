import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Database } from '../lib/database.types';
import { supabase } from '../lib/supabase';
import { safeHttpUrl } from '../lib/utils';
import { isValidProjectSlug, slugifyProjectTitle } from './project-form';
import { uploadAdminAsset } from './media';
import { ImageDropzone } from './ImageDropzone';
import { MarkdownEditor } from './MarkdownEditor';
import { AdminDrawer } from './AdminDrawer';

type BlogPostRow = Database['public']['Tables']['blog_posts']['Row'];
type BlogPostDraft = {
  title: string;
  slug: string;
  excerpt: string;
  body_md: string;
  cover_url: string;
  cover_alt: string;
  tags: string;
  published_at: string;
  is_published: boolean;
};

function localDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function newDraft(): BlogPostDraft {
  return {
    title: '',
    slug: '',
    excerpt: '',
    body_md: '',
    cover_url: '',
    cover_alt: '',
    tags: '',
    published_at: localDateTime(new Date().toISOString()),
    is_published: false,
  };
}

function toDraft(post: BlogPostRow): BlogPostDraft {
  return {
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    body_md: post.body_md,
    cover_url: post.cover_url ?? '',
    cover_alt: post.cover_alt,
    tags: post.tags.join(', '),
    published_at: localDateTime(post.published_at),
    is_published: post.is_published,
  };
}

function statusLabel(post: BlogPostRow): string {
  if (!post.is_published) return 'Draft';
  return new Date(post.published_at).getTime() > Date.now() ? 'Scheduled' : 'Published';
}

export function BlogSection({ userId }: { userId: string }) {
  const [posts, setPosts] = useState<BlogPostRow[]>([]);
  const [draft, setDraft] = useState<BlogPostDraft>(newDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [slugEdited, setSlugEdited] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function refresh() {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: loadError } = await supabase.from('blog_posts').select('*').order('updated_at', { ascending: false });
    if (loadError) setError(loadError.message);
    else setPosts(data ?? []);
    setLoading(false);
  }

  useEffect(() => { void refresh(); }, []);

  function update<K extends keyof BlogPostDraft>(field: K, value: BlogPostDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
    setError('');
    setMessage('');
  }

  function startNew() {
    setEditingId(null);
    setDraft(newDraft());
    setSlugEdited(false);
    setError('');
    setMessage('');
    setEditorOpen(true);
  }

  function edit(post: BlogPostRow) {
    setEditingId(post.id);
    setDraft(toDraft(post));
    setSlugEdited(true);
    setError('');
    setMessage('');
    setEditorOpen(true);
  }

  async function uploadCover(file?: File) {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const url = await uploadAdminAsset(userId, 'portfolio-media', file);
      update('cover_url', url);
      setMessage('Cover uploaded. Save the post to publish the change.');
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Cover upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const slug = draft.slug.trim().toLowerCase();
    if (!isValidProjectSlug(slug)) {
      setError('Use lowercase letters, numbers, and hyphens for the article URL.');
      return;
    }
    const coverUrl = draft.cover_url.trim();
    if (coverUrl && !safeHttpUrl(coverUrl)) {
      setError('Cover image URL must use HTTP or HTTPS.');
      return;
    }
    if (draft.is_published && (!draft.excerpt.trim() || !draft.body_md.trim())) {
      setError('Add an excerpt and article text before publishing.');
      return;
    }
    if (draft.is_published && coverUrl && !draft.cover_alt.trim()) {
      setError('Add descriptive alt text for the cover image before publishing.');
      return;
    }
    const publishedAt = new Date(draft.published_at);
    if (Number.isNaN(publishedAt.getTime())) {
      setError('Choose a valid publication date and time.');
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');
    const payload = {
      title: draft.title.trim(),
      slug,
      excerpt: draft.excerpt.trim(),
      body_md: draft.body_md.trim(),
      cover_url: coverUrl || null,
      cover_alt: draft.cover_alt.trim(),
      tags: [...new Set(draft.tags.split(',').map((tag) => tag.trim()).filter(Boolean))],
      published_at: publishedAt.toISOString(),
      is_published: draft.is_published,
    };
    const result = editingId
      ? await supabase.from('blog_posts').update(payload).eq('id', editingId).select('*').single()
      : await supabase.from('blog_posts').insert(payload).select('*').single();
    setBusy(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    const savedPost = result.data;
    setPosts((current) => [savedPost, ...current.filter((post) => post.id !== savedPost.id)]
      .sort((left, right) => right.updated_at.localeCompare(left.updated_at)));
    setEditingId(savedPost.id);
    setDraft(toDraft(savedPost));
    setSlugEdited(true);
    setMessage(`${statusLabel(savedPost)} saved.`);
    setEditorOpen(false);
  }

  async function remove(post: BlogPostRow) {
    if (!supabase || !window.confirm(`Permanently delete "${post.title}"?`)) return;
    setError('');
    setMessage('');
    const { error: deleteError } = await supabase.from('blog_posts').delete().eq('id', post.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setPosts((current) => current.filter((item) => item.id !== post.id));
    if (editingId === post.id) startNew();
    setMessage('Article deleted.');
  }

  return <section className="admin-resource-section">
    <div className="admin-section-heading">
      <div>
      <p className="eyebrow">PUBLISH YOUR THINKING</p>
      <h2>Writing &amp; blog</h2>
      <p className="admin-section-note">Draft articles here, add a cover image, and publish them to the homepage and their own readable article page.</p>
      <p className="admin-help">Requires the <code>002_blog_posts.sql</code> migration in your Supabase SQL Editor.</p>
      </div>
      <button className="button button-primary" type="button" onClick={startNew}>New article</button>
    </div>
    {error && !editorOpen && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="admin-success" role="status">{message}</p>}
    <AdminDrawer open={editorOpen} title={editingId ? 'Edit article' : 'New article'} description="Write a draft, add a cover image, and choose whether to publish." onClose={() => setEditorOpen(false)} wide>
    <form className="admin-section-form blog-editor-form" onSubmit={(event) => void save(event)}>
      <div className="admin-section-heading">
        <div><p className="eyebrow">{editingId ? 'EDIT ARTICLE' : 'NEW ARTICLE'}</p><h3>{editingId ? draft.title || 'Untitled article' : 'Create a field note'}</h3></div>
        {editingId && <button className="button button-quiet" type="button" onClick={startNew}>New article</button>}
      </div>
      <div className="admin-profile-grid">
        <label className="admin-span-all">Title<input
          value={draft.title}
          onChange={(event) => {
            const title = event.target.value;
            update('title', title);
            if (!slugEdited) update('slug', slugifyProjectTitle(title));
          }}
          required
          maxLength={180}
        /></label>
        <label>Article URL slug<input value={draft.slug} onChange={(event) => { setSlugEdited(true); update('slug', event.target.value); }} required maxLength={180} placeholder="thoughtful-engineering" /></label>
        <label>Publish date and time<input type="datetime-local" value={draft.published_at} onChange={(event) => update('published_at', event.target.value)} required /></label>
        <label className="admin-span-all">Short excerpt<textarea value={draft.excerpt} onChange={(event) => update('excerpt', event.target.value)} maxLength={320} rows={3} required /></label>
        <label className="admin-span-all">Tags<input value={draft.tags} onChange={(event) => update('tags', event.target.value)} maxLength={300} placeholder="Engineering, Product, Learning" /><span className="admin-help">Separate tags with commas.</span></label>
      </div>

      <div className="blog-cover-editor">
        <div className="blog-cover-editor-heading"><div><strong>Cover image</strong><p>Upload a JPG, PNG, or WebP; it will be optimized as WebP.</p></div></div>
        <ImageDropzone label={uploading ? 'Uploading…' : 'Upload cover'} disabled={uploading} onFile={(file) => void uploadCover(file)} />
        {draft.cover_url && safeHttpUrl(draft.cover_url) && <img className="blog-cover-preview" src={safeHttpUrl(draft.cover_url) ?? ''} alt={draft.cover_alt || 'Blog cover preview'} />}
        <label>Image URL<input type="url" value={draft.cover_url} onChange={(event) => update('cover_url', event.target.value)} placeholder="Upload an image or paste an HTTPS URL" /></label>
        <label>Image description (alt text)<input value={draft.cover_alt} onChange={(event) => update('cover_alt', event.target.value)} maxLength={200} required={draft.is_published && Boolean(draft.cover_url)} /></label>
      </div>

      <MarkdownEditor
        label="Article"
        value={draft.body_md}
        onChange={(body) => update('body_md', body)}
        description="Write a complete post in Markdown. Preview is sanitized before display."
        placeholder="Start with the problem or idea you want to explore…"
        rows={14}
      />
      <label className="blog-publish-toggle"><input type="checkbox" checked={draft.is_published} onChange={(event) => update('is_published', event.target.checked)} /> Publish this article</label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="admin-form-actions"><button className="button button-primary" disabled={busy || uploading}>{busy ? 'Saving…' : editingId ? 'Save article' : 'Create article'}</button></div>
    </form>
    </AdminDrawer>

    <div className="admin-resource-list blog-post-list">
      <h3>All articles <span>{posts.length}</span></h3>
      {loading ? <p className="admin-empty">Loading articles…</p> : posts.length === 0 && !error
        ? <div className="admin-empty"><strong>No articles yet</strong><p>Your drafts and published posts will appear here.</p></div>
        : <div className="admin-table-wrap"><table className="admin-table admin-crud-table">
          <thead><tr><th>Article</th><th>Slug</th><th>Status</th><th>Updated</th><th>Actions</th></tr></thead>
          <tbody>{posts.map((post) => <tr key={post.id}>
            <td><strong>{post.title}</strong><small>{post.tags.slice(0, 2).join(', ') || 'No tags'}</small></td>
            <td>/{post.slug}</td><td>{statusLabel(post)}</td><td>{new Date(post.updated_at).toLocaleDateString()}</td>
            <td><div className="admin-project-actions">
              {post.is_published && new Date(post.published_at).getTime() <= Date.now() && <Link className="visibility-control" to={`/blog/${post.slug}`} target="_blank">Preview</Link>}
              <button className="visibility-control" type="button" onClick={() => edit(post)}>Edit</button>
              <button className="visibility-control danger-control" type="button" onClick={() => void remove(post)}>Delete</button>
            </div></td>
          </tr>)}</tbody>
        </table></div>}
    </div>
  </section>;
}
