import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { contrastRatio, normalizeThemeTokens, themeTokensToJson, type Palette, type Theme, type ThemeTokens } from '../lib/theme';
import { AdminDrawer } from './AdminDrawer';

type ThemeDraft = { id: string | null; name: string; slug: string; layout: string; tokens: ThemeTokens };
type PaletteKey = keyof Palette;

const paletteFields: Array<{ key: PaletteKey; label: string }> = [
  { key: 'bg', label: 'Page background' },
  { key: 'ink', label: 'Primary text' },
  { key: 'ink2', label: 'Secondary text' },
  { key: 'ink3', label: 'Muted text' },
  { key: 'accent', label: 'Accent' },
  { key: 'accentInk', label: 'Accent text' },
  { key: 'surface', label: 'Card surface' },
  { key: 'surfaceSolid', label: 'Solid surface' },
];

const newTheme = (): ThemeDraft => ({
  id: null,
  name: '',
  slug: '',
  layout: 'spatial',
  tokens: normalizeThemeTokens({}),
});

function isTheme(value: Theme): Theme {
  return { ...value, tokens: normalizeThemeTokens(value.tokens) };
}

function contrastSummary(palette: Palette) {
  const textContrast = contrastRatio(palette.ink, palette.bg);
  const accentContrast = contrastRatio(palette.accentInk, palette.surface);
  return { textContrast, accentContrast, valid: textContrast >= 4.5 && accentContrast >= 4.5 };
}

export function ThemeSection() {
  const [themes, setThemes] = useState<Theme[]>([]);
  const [activeId, setActiveId] = useState('');
  const [draft, setDraft] = useState<ThemeDraft>(newTheme);
  const [editorOpen, setEditorOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const firstLoad = useRef(true);

  const refresh = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const [themeResult, configResult] = await Promise.all([
      supabase.from('themes').select('*').order('name'),
      supabase.from('site_config').select('active_theme_id').eq('id', 1).maybeSingle(),
    ]);
    if (themeResult.error || configResult.error) {
      setError(themeResult.error?.message ?? configResult.error?.message ?? 'Unable to load theme settings.');
      setLoading(false);
      return;
    }
    const loaded = (themeResult.data ?? []).map((row) => isTheme({
      id: row.id,
      name: row.name,
      slug: row.slug,
      layout: row.layout,
      tokens: normalizeThemeTokens(row.tokens),
    }));
    setThemes(loaded);
    setActiveId(configResult.data?.active_theme_id ?? '');
    if (firstLoad.current && loaded.length) {
      const selected = loaded.find((theme) => theme.id === configResult.data?.active_theme_id) ?? loaded[0];
      setDraft({ ...selected });
      firstLoad.current = false;
    }
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  function edit(theme: Theme) {
    setDraft({ ...theme, tokens: normalizeThemeTokens(theme.tokens) });
    setError('');
    setMessage('');
    setEditorOpen(true);
  }

  function startNew() {
    setDraft(newTheme());
    setError('');
    setMessage('');
    setEditorOpen(true);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const slug = draft.slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      setError('Theme slug must use lowercase letters, numbers, and hyphens.');
      return;
    }
    const checks = [contrastSummary(draft.tokens.light), contrastSummary(draft.tokens.dark)];
    if (checks.some((check) => !check.valid)) {
      setError('Both light and dark palettes need 4.5:1 contrast for primary text and accent text.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    const payload = {
      name: draft.name.trim(),
      slug,
      layout: draft.layout,
      tokens: themeTokensToJson(draft.tokens),
    };
    const result = draft.id
      ? await supabase.from('themes').update(payload).eq('id', draft.id)
      : await supabase.from('themes').insert(payload);
    setBusy(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setMessage('Theme saved. Reload the public site to see the updated palette.');
    await refresh();
    setEditorOpen(false);
  }

  async function activate(themeId: string) {
    if (!supabase) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { data: config, error: configError } = await supabase
      .from('site_config')
      .select('active_theme_id,active_persona_id')
      .eq('id', 1)
      .maybeSingle();
    if (configError || !config) {
      setBusy(false);
      setError(configError?.message ?? 'Site settings are missing; the default theme could not be changed.');
      return;
    }

    let activePersonaMatchesDefault = false;
    let activePersonaHasOverride = false;
    if (config.active_persona_id) {
      const { data: persona, error: personaError } = await supabase
        .from('personas')
        .select('theme_id')
        .eq('id', config.active_persona_id)
        .maybeSingle();
      if (personaError) {
        setBusy(false);
        setError(personaError.message);
        return;
      }
      activePersonaMatchesDefault = Boolean(config.active_theme_id && persona?.theme_id === config.active_theme_id);
      activePersonaHasOverride = Boolean(persona?.theme_id && persona.theme_id !== config.active_theme_id);
    }

    const { data: updatedConfig, error: updateError } = await supabase
      .from('site_config')
      .update({ active_theme_id: themeId })
      .eq('id', 1)
      .select('id')
      .maybeSingle();
    if (updateError || !updatedConfig) {
      setBusy(false);
      setError(updateError?.message ?? 'Site settings were not updated; the default theme could not be changed.');
      return;
    }

    if (activePersonaMatchesDefault && config.active_persona_id) {
      const { error: personaUpdateError } = await supabase
        .from('personas')
        .update({ theme_id: null })
        .eq('id', config.active_persona_id);
      if (personaUpdateError) {
        setBusy(false);
        setActiveId(themeId);
        setError(`Default theme updated, but the active persona still overrides it: ${personaUpdateError.message}`);
        return;
      }
    }
    setBusy(false);
    setActiveId(themeId);
    setMessage(activePersonaHasOverride
      ? 'Default theme updated. The active persona has its own theme override, so its appearance is unchanged; choose “Use default theme” in Personas to apply this theme. Reload the public site after changing it.'
      : 'Default theme updated. The active persona now inherits it; personas with distinct overrides keep theirs. Reload the public site to see it.');
  }

  function updatePalette(mode: keyof ThemeTokens, key: PaletteKey, value: string) {
    setDraft((current) => ({
      ...current,
      tokens: { ...current.tokens, [mode]: { ...current.tokens[mode], [key]: value } },
    }));
    setMessage('');
    setError('');
  }

  return <section className="admin-operations">
    <div className="admin-section-heading">
      <div><p className="eyebrow">DESIGN SYSTEM</p><h2>Themes</h2><p className="admin-section-note">Edit accessible light and dark token palettes.</p></div>
      <button className="button button-primary" type="button" onClick={startNew}>New theme</button>
    </div>
    {error && !editorOpen && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="admin-success" role="status">{message}</p>}
    {loading ? <p className="admin-empty">Loading themes…</p> : themes.length === 0
      ? <div className="admin-empty"><strong>No themes found</strong><p>Run the portfolio schema migration to create the starter themes.</p></div>
      : <div className="admin-table-wrap"><table className="admin-table admin-crud-table">
        <thead><tr><th>Theme</th><th>Slug</th><th>Layout</th><th>State</th><th>Actions</th></tr></thead>
        <tbody>{themes.map((theme) => <tr key={theme.id}>
          <td><strong>{theme.name}</strong></td><td>/{theme.slug}</td><td>{theme.layout}</td><td>{activeId === theme.id ? 'Default' : 'Available'}</td>
          <td><div className="admin-project-actions">
            <button className="visibility-control" type="button" onClick={() => edit(theme)}>Edit</button>
            {activeId !== theme.id && <button className="visibility-control" type="button" disabled={busy} onClick={() => void activate(theme.id)}>Make default</button>}
          </div></td>
        </tr>)}</tbody>
      </table></div>}
    <AdminDrawer open={editorOpen} title={draft.id ? 'Edit theme' : 'New theme'} description="Tune both palettes and verify contrast before saving." onClose={() => setEditorOpen(false)} wide>
    <form className="admin-section-form" onSubmit={(event) => void save(event)}>
      <p className="eyebrow">{draft.id ? 'EDIT THEME' : 'NEW THEME'}</p>
      <div className="admin-profile-grid">
        <label>Theme name<input required maxLength={60} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} /></label>
        <label>Slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={draft.slug} onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value }))} /></label>
        <label>Layout<select value={draft.layout} onChange={(event) => setDraft((current) => ({ ...current, layout: event.target.value }))}><option value="spatial">Spatial studio</option></select></label>
      </div>
      {(['light', 'dark'] as const).map((mode) => {
        const checks = contrastSummary(draft.tokens[mode]);
        return <fieldset className="admin-fieldset" key={mode}>
          <legend>{mode === 'light' ? 'Light palette' : 'Dark palette'} · text contrast {checks.textContrast.toFixed(1)}:1 · accent contrast {checks.accentContrast.toFixed(1)}:1</legend>
          <div className="admin-theme-grid">{paletteFields.map(({ key, label }) => <label key={key}>{label}<input type="color" value={draft.tokens[mode][key]} onChange={(event) => updatePalette(mode, key, event.target.value)} /></label>)}</div>
        </fieldset>;
      })}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="admin-form-actions">
        <button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Save theme'}</button>
        <button className="button button-quiet" type="button" onClick={() => setEditorOpen(false)}>Cancel</button>
      </div>
    </form>
    </AdminDrawer>
  </section>;
}
