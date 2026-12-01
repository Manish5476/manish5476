import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { contrastRatio, normalizeThemeTokens, themeTokensToJson, type Palette, type Theme, type ThemeTokens } from '../lib/theme';

/* ------------------------------------------------------------------ */
/* Types & constants                                                   */
/* ------------------------------------------------------------------ */

type ThemeDraft = { id: string | null; name: string; slug: string; layout: string; tokens: ThemeTokens };
type PaletteKey = keyof Palette;
type Mode = 'light' | 'dark';

const MODES: Mode[] = ['light', 'dark'];
const MIN_CONTRAST = 4.5;

const paletteFields: Array<{ key: PaletteKey; label: string; help: string }> = [
  { key: 'bg', label: 'Page background', help: 'The color behind everything' },
  { key: 'surface', label: 'Card surface', help: 'Cards and boxes on the page' },
  { key: 'surfaceSolid', label: 'Solid surface', help: 'Menus and panels that must not be see-through' },
  { key: 'ink', label: 'Primary text', help: 'Headings and main paragraphs' },
  { key: 'ink2', label: 'Secondary text', help: 'Subtitles and descriptions' },
  { key: 'ink3', label: 'Muted text', help: 'Small notes, dates and labels' },
  { key: 'accent', label: 'Accent', help: 'Links, highlights and active buttons' },
  { key: 'accentInk', label: 'Accent text', help: 'Text written on top of the accent color' },
];

/**
 * Every color pair that must stay readable.
 * "required" pairs block saving. "autofix" pairs can be repaired by changing the text color.
 */
const CHECKS: Array<{ label: string; fg: PaletteKey; bg: PaletteKey; min: number; required: boolean; autofix: boolean }> = [
  { label: 'Primary text on page background', fg: 'ink', bg: 'bg', min: 4.5, required: true, autofix: true },
  { label: 'Accent text on accent color', fg: 'accentInk', bg: 'accent', min: 4.5, required: true, autofix: true },
  { label: 'Secondary text on page background', fg: 'ink2', bg: 'bg', min: 4.5, required: false, autofix: true },
  { label: 'Muted text on page background', fg: 'ink3', bg: 'bg', min: 4.5, required: false, autofix: true },
  { label: 'Accent links on page background', fg: 'accent', bg: 'bg', min: 3, required: false, autofix: false },
];

/** One-click starting points. Each one becomes full light + dark palettes automatically. */
const PRESETS = [
  { name: 'Teal', brand: '#128d7e' },
  { name: 'Ocean', brand: '#2563eb' },
  { name: 'Forest', brand: '#15803d' },
  { name: 'Sunset', brand: '#ea580c' },
  { name: 'Grape', brand: '#7c3aed' },
  { name: 'Rose', brand: '#e11d48' },
  { name: 'Graphite', brand: '#475569' },
];

/* ------------------------------------------------------------------ */
/* Color helpers                                                       */
/* ------------------------------------------------------------------ */

/** Accepts "#abc", "abc", "#aabbcc"; returns "#aabbcc" or null. */
function expandHex(value: string): string | null {
  let hex = value.trim().toLowerCase();
  if (!hex.startsWith('#')) hex = `#${hex}`;
  if (/^#[0-9a-f]{3}$/.test(hex)) hex = `#${[...hex.slice(1)].map((c) => c + c).join('')}`;
  return /^#[0-9a-f]{6}$/.test(hex) ? hex : null;
}

function hexToHsl(hex: string): [number, number, number] {
  const clean = expandHex(hex) ?? '#000000';
  const r = parseInt(clean.slice(1, 3), 16) / 255;
  const g = parseInt(clean.slice(3, 5), 16) / 255;
  const b = parseInt(clean.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const a = sat * Math.min(lig, 1 - lig);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = lig - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** Black or white, whichever is easier to read on this background. */
function bestInk(bg: string): string {
  return contrastRatio('#000000', bg) >= contrastRatio('#ffffff', bg) ? '#000000' : '#ffffff';
}

/** Nudges a text color lighter or darker (keeping its hue) until it is readable on the background. */
function fixContrast(fg: string, bg: string, min: number): string {
  if (contrastRatio(fg, bg) >= min) return fg;
  const [h, s, l] = hexToHsl(fg);
  const goLighter = contrastRatio('#ffffff', bg) >= contrastRatio('#000000', bg);
  for (let step = 1; step <= 50; step += 1) {
    const next = hslToHex(h, s, goLighter ? l + step * 2 : l - step * 2);
    if (contrastRatio(next, bg) >= min) return next;
  }
  return bestInk(bg);
}

function runChecks(palette: Palette) {
  return CHECKS.map((check) => {
    const ratio = contrastRatio(palette[check.fg], palette[check.bg]);
    return { ...check, ratio, ok: ratio >= check.min };
  });
}

function isValid(palette: Palette) {
  return runChecks(palette).every((check) => check.ok || !check.required);
}

function fixPalette(palette: Palette): Palette {
  const next = { ...palette };
  CHECKS.forEach((check) => {
    if (check.autofix && contrastRatio(next[check.fg], next[check.bg]) < check.min) {
      next[check.fg] = fixContrast(next[check.fg], next[check.bg], check.min);
    }
  });
  return next;
}

function ratingLabel(ratio: number, ok: boolean) {
  if (ratio >= 7) return 'Excellent';
  if (ratio >= MIN_CONTRAST) return 'Easy to read';
  if (ok) return 'Fine for links and large text';
  if (ratio >= 3) return 'Hard to read';
  return 'Very hard to read';
}

/** Builds a complete, readable light + dark palette from one brand color. */
function generateTokens(brand: string): ThemeTokens {
  const base = normalizeThemeTokens({});
  const [h, s, l] = hexToHsl(brand);
  const tint = Math.min(s, 25);
  const darkAccent = l < 55 ? hslToHex(h, s, 62) : brand;
  const light = fixPalette({
    ...base.light,
    bg: hslToHex(h, tint, 97),
    surface: hslToHex(h, tint, 99),
    surfaceSolid: hslToHex(h, tint, 100),
    ink: hslToHex(h, Math.min(s, 30), 10),
    ink2: hslToHex(h, Math.min(s, 15), 30),
    ink3: hslToHex(h, Math.min(s, 10), 40),
    accent: brand,
    accentInk: bestInk(brand),
  });
  const dark = fixPalette({
    ...base.dark,
    bg: hslToHex(h, tint, 8),
    surface: hslToHex(h, tint, 12),
    surfaceSolid: hslToHex(h, tint, 12),
    ink: hslToHex(h, Math.min(s, 20), 94),
    ink2: hslToHex(h, Math.min(s, 12), 74),
    ink3: hslToHex(h, Math.min(s, 10), 62),
    accent: darkAccent,
    accentInk: bestInk(darkAccent),
  });
  return { ...base, light, dark };
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/* ------------------------------------------------------------------ */
/* Draft helpers                                                       */
/* ------------------------------------------------------------------ */

const newTheme = (): ThemeDraft => ({
  id: null,
  name: '',
  slug: '',
  layout: 'spatial',
  tokens: normalizeThemeTokens({}),
});

const snapshot = (draft: ThemeDraft) =>
  JSON.stringify({ n: draft.name, s: draft.slug, l: draft.layout, t: draft.tokens });

function withNormalizedTokens(value: Theme): Theme {
  return { ...value, tokens: normalizeThemeTokens(value.tokens) };
}

/* ------------------------------------------------------------------ */
/* Small components                                                    */
/* ------------------------------------------------------------------ */

function ColorField({ label, help, value, onChange }: {
  label: string;
  help: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return <div className="theme-field">
    <input
      className="theme-swatch"
      type="color"
      aria-label={label}
      value={expandHex(value) ?? '#000000'}
      onChange={(event) => onChange(event.target.value)}
    />
    <div className="theme-field-text">
      <span className="theme-field-name">{label}</span>
      <span className="theme-field-help">{help}</span>
    </div>
    <input
      className="theme-hex"
      type="text"
      aria-label={`${label} hex code`}
      value={text}
      maxLength={7}
      spellCheck={false}
      onChange={(event) => {
        setText(event.target.value);
        const hex = expandHex(event.target.value);
        if (hex) onChange(hex);
      }}
      onBlur={() => setText(value)}
    />
  </div>;
}

function Preview({ palette }: { palette: Palette }) {
  return <div className="theme-preview" style={{ background: palette.bg, color: palette.ink }} aria-label="Live preview">
    <div className="theme-preview-card" style={{ background: palette.surface }}>
      <h4 style={{ color: palette.ink }}>Your portfolio headline</h4>
      <p style={{ color: palette.ink2 }}>This is how secondary text looks on a card.</p>
      <small style={{ color: palette.ink3 }}>Muted note · 2 min read</small>
      <div className="theme-preview-actions">
        <span className="theme-preview-button" style={{ background: palette.accent, color: palette.accentInk }}>View project</span>
        <span className="theme-preview-link" style={{ color: palette.accent }}>Read case study</span>
        <span className="theme-preview-chip" style={{ background: palette.surfaceSolid, color: palette.ink }}>React</span>
      </div>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export function ThemeSection() {
  const [themes, setThemes] = useState<Theme[]>([]);
  const [activeId, setActiveId] = useState('');
  const [draft, setDraft] = useState<ThemeDraft>(newTheme);
  const [savedJson, setSavedJson] = useState(() => snapshot(newTheme()));
  const [mode, setMode] = useState<Mode>('light');
  const [slugTouched, setSlugTouched] = useState(false);
  const [showSlug, setShowSlug] = useState(false);
  const [brand, setBrand] = useState('#128d7e');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const firstLoad = useRef(true);

  const dirty = useMemo(() => snapshot(draft) !== savedJson, [draft, savedJson]);
  const validity = { light: isValid(draft.tokens.light), dark: isValid(draft.tokens.dark) };
  const allValid = validity.light && validity.dark;
  const checks = runChecks(draft.tokens[mode]);
  const allChecks = MODES.flatMap((m) => runChecks(draft.tokens[m]));
  const requiredProblems = allChecks.filter((check) => check.required && !check.ok).length;
  const softProblems = allChecks.filter((check) => !check.required && !check.ok);
  const softFixable = softProblems.some((check) => check.autofix);
  const nameMissing = !draft.name.trim();
  const slugValid = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug);

  const refresh = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }
    setLoading(true);
    const [themeResult, configResult] = await Promise.all([
      supabase.from('themes').select('*').order('name'),
      supabase.from('site_config').select('active_theme_id').eq('id', 1).maybeSingle(),
    ]);
    if (themeResult.error || configResult.error) {
      setError(themeResult.error?.message ?? configResult.error?.message ?? 'Unable to load theme settings.');
      setLoading(false);
      return;
    }
    const loaded = (themeResult.data ?? []).map((row) => withNormalizedTokens({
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
      const initial = { ...selected };
      setDraft(initial);
      setSavedJson(snapshot(initial));
      setSlugTouched(true);
      firstLoad.current = false;
    }
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  function confirmDiscard() {
    return !dirty || window.confirm('You have unsaved changes. Discard them?');
  }

  function openTheme(theme: Theme, asCopy = false) {
    if (!confirmDiscard()) return;
    const next: ThemeDraft = asCopy
      ? { ...theme, id: null, name: `${theme.name} copy`, slug: `${theme.slug}-copy`, tokens: normalizeThemeTokens(theme.tokens) }
      : { ...theme, tokens: normalizeThemeTokens(theme.tokens) };
    setDraft(next);
    setSavedJson(asCopy ? snapshot(newTheme()) : snapshot(next));
    setSlugTouched(true);
    setShowSlug(false);
    setError('');
    setMessage(asCopy ? 'Copy created. Give it a new name, then press Save theme.' : '');
  }

  function startNew() {
    if (!confirmDiscard()) return;
    const fresh = newTheme();
    setDraft(fresh);
    setSavedJson(snapshot(fresh));
    setSlugTouched(false);
    setShowSlug(false);
    setError('');
    setMessage('');
  }

  function discardChanges() {
    const original = themes.find((theme) => theme.id === draft.id);
    if (original) openTheme(original);
    else startNew();
  }

  function updateName(name: string) {
    setDraft((current) => ({
      ...current,
      name,
      slug: !current.id && !slugTouched ? slugify(name) : current.slug,
    }));
    setMessage('');
  }

  function updatePalette(key: PaletteKey, value: string) {
    setDraft((current) => ({
      ...current,
      tokens: { ...current.tokens, [mode]: { ...current.tokens[mode], [key]: value } },
    }));
    setMessage('');
    setError('');
  }

  function applyBrand(color: string) {
    setDraft((current) => ({ ...current, tokens: generateTokens(color) }));
    setMessage('Colors created from your brand color. Fine-tune anything below.');
    setError('');
  }

  function fixAll() {
    setDraft((current) => ({
      ...current,
      tokens: { ...current.tokens, light: fixPalette(current.tokens.light), dark: fixPalette(current.tokens.dark) },
    }));
    setMessage('Text colors adjusted so they are easy to read in both light and dark mode.');
    setError('');
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const slug = draft.slug.trim().toLowerCase();
    if (!draft.name.trim()) {
      setError('Give your theme a name first.');
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      setError('The web address can only use lowercase letters, numbers and hyphens (for example: ocean-blue).');
      return;
    }
    const problems = MODES.flatMap((m) => runChecks(draft.tokens[m])
      .filter((check) => check.required && !check.ok)
      .map((check) => `${m === 'light' ? 'Light' : 'Dark'} mode: ${check.label.toLowerCase()} is ${check.ratio.toFixed(1)}:1 (needs ${check.min}:1).`));
    if (problems.length) {
      setError(problems.join(' '));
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

    let savedId = draft.id;
    let saveError: { message: string; code?: string } | null = null;
    if (draft.id) {
      const result = await supabase.from('themes').update(payload).eq('id', draft.id);
      saveError = result.error;
    } else {
      const result = await supabase.from('themes').insert(payload).select('id').single();
      saveError = result.error;
      savedId = result.data?.id ?? null;
    }
    setBusy(false);

    if (saveError) {
      setError(saveError.code === '23505'
        ? 'Another theme already uses this web address. Change it and try again.'
        : saveError.message);
      return;
    }
    const saved = { ...draft, id: savedId, slug, name: payload.name };
    setDraft(saved);
    setSavedJson(snapshot(saved));
    setMessage('Theme saved. Reload the public site to see the updated colors.');
    await refresh();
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
      ? 'Default theme updated. The active persona has its own theme, so its look is unchanged. Choose “Use default theme” in Personas to apply this one. Reload the public site afterwards.'
      : 'Default theme updated. Reload the public site to see it.');
  }

  return <section className="admin-operations theme-admin">
    <div className="admin-section-intro">
      <p className="eyebrow">DESIGN SYSTEM</p>
      <h2>Themes</h2>
      <p>A theme is the set of colors your site uses in light and dark mode. Pick a ready-made look or build your own, and we will keep the text easy to read.</p>
    </div>

    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="admin-success" role="status">{message}</p>}

    {/* ---------- Existing themes ---------- */}
    <div className="admin-resource-list" aria-busy={loading}>
      {loading && <p className="admin-empty">Loading themes…</p>}
      {!loading && themes.map((theme) => {
        const isDefault = activeId === theme.id;
        const isEditing = draft.id === theme.id;
        return <article className={`admin-resource-item theme-row${isEditing ? ' is-editing' : ''}`} key={theme.id}>
          <div className="theme-row-main">
            <div className="theme-dots" aria-hidden="true">
              <span style={{ background: theme.tokens.light.bg }} />
              <span style={{ background: theme.tokens.light.accent }} />
              <span style={{ background: theme.tokens.dark.bg }} />
              <span style={{ background: theme.tokens.dark.accent }} />
            </div>
            <div>
              <strong>{theme.name}</strong>
              <p>/{theme.slug} · {theme.layout}</p>
            </div>
            {isDefault && <span className="admin-status-pill status-live"><i />Default</span>}
            {isEditing && <span className="admin-status-pill"><i />Editing</span>}
          </div>
          <div className="admin-project-actions">
            <button className="visibility-control" type="button" onClick={() => openTheme(theme)}>Edit</button>
            <button className="visibility-control" type="button" onClick={() => openTheme(theme, true)}>Duplicate</button>
            {!isDefault && <button className="visibility-control" type="button" disabled={busy} onClick={() => void activate(theme.id)}>Make default</button>}
          </div>
        </article>;
      })}
      {!loading && themes.length === 0 && <div className="admin-empty">
        <strong>No themes yet</strong>
        <p>Create your first one below, or run the portfolio schema migration to add the starter themes.</p>
      </div>}
    </div>

    {/* ---------- Editor ---------- */}
    <form className="admin-section-form theme-editor" onSubmit={(event) => void save(event)} noValidate>
      <div className="admin-section-heading">
        <div>
          <p className="eyebrow">{draft.id ? 'EDIT THEME' : 'NEW THEME'}</p>
          <h3>{draft.id ? draft.name || 'Untitled theme' : 'Create a new theme'}</h3>
        </div>
        {dirty && <span className="admin-status-pill"><i />Unsaved changes</span>}
      </div>

      {/* Step 1 */}
      <fieldset className="admin-fieldset">
        <legend><span className="theme-step-number">1</span>Name your theme</legend>
        <div className="admin-profile-grid">
          <label className="theme-label">Theme name
            <input required maxLength={60} placeholder="For example: Ocean Blue" value={draft.name} onChange={(event) => updateName(event.target.value)} />
          </label>
          <label className="theme-label">Layout
            <select value={draft.layout} onChange={(event) => setDraft((current) => ({ ...current, layout: event.target.value }))}>
              <option value="spatial">Spatial studio</option>
            </select>
          </label>
        </div>
        <p className="admin-help">
          Web address: <code>/{draft.slug || 'your-theme-name'}</code>{' '}
          <button className="theme-link" type="button" onClick={() => setShowSlug((open) => !open)}>{showSlug ? 'Hide' : 'Change'}</button>
        </p>
        {showSlug && <label className="theme-label">Web address (slug)
          <input
            value={draft.slug}
            aria-invalid={!slugValid}
            onChange={(event) => {
              setSlugTouched(true);
              setDraft((current) => ({ ...current, slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') }));
            }}
          />
          <span className="admin-help">Lowercase letters, numbers and hyphens only.</span>
        </label>}
      </fieldset>

      {/* Step 2 */}
      <fieldset className="admin-fieldset">
        <legend><span className="theme-step-number">2</span>Start from a ready-made look <span className="admin-label-note">optional</span></legend>
        <p className="admin-help">One click builds matching light and dark colors. You can still change every color afterwards.</p>
        <div className="theme-presets">
          {PRESETS.map((preset) => {
            const t = generateTokens(preset.brand);
            return <button className="theme-preset" type="button" key={preset.name} onClick={() => applyBrand(preset.brand)}>
              <span className="theme-preset-dots" aria-hidden="true">
                <span style={{ background: t.light.bg }} />
                <span style={{ background: t.light.accent }} />
                <span style={{ background: t.dark.bg }} />
              </span>
              {preset.name}
            </button>;
          })}
        </div>
        <div className="theme-brand">
          <label className="theme-brand-label">
            <input className="theme-swatch" type="color" value={brand} onChange={(event) => setBrand(event.target.value)} aria-label="Your brand color" />
            <span>Or pick your own brand color</span>
          </label>
          <button className="button button-quiet" type="button" onClick={() => applyBrand(brand)}>Create colors from it</button>
        </div>
      </fieldset>

      {/* Step 3 */}
      <fieldset className="admin-fieldset">
        <legend><span className="theme-step-number">3</span>Fine-tune the colors</legend>
        <div className="admin-project-filters theme-tabs" role="tablist" aria-label="Color mode">
          {MODES.map((m) => <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            className={mode === m ? 'is-active' : ''}
            onClick={() => setMode(m)}
          >
            {m === 'light' ? 'Light mode' : 'Dark mode'}
            {!validity[m] && <span className="theme-tab-warn" aria-label="needs attention">!</span>}
          </button>)}
        </div>

        <div className="theme-workbench">
          <div className="theme-fields">
            {paletteFields.map(({ key, label, help }) => <ColorField
              key={`${mode}-${key}`}
              label={label}
              help={help}
              value={draft.tokens[mode][key]}
              onChange={(value) => updatePalette(key, value)}
            />)}
          </div>

          <aside className="theme-side">
            <Preview palette={draft.tokens[mode]} />
            <ul className="theme-checks" aria-label="Readability checks">
              {checks.map((check) => <li key={check.label} className={check.ok ? 'is-ok' : check.required ? 'is-bad' : 'is-warn'}>
                <span className="theme-check-icon" aria-hidden="true">{check.ok ? '✓' : check.required ? '✕' : '!'}</span>
                <span className="theme-check-text">
                  {check.label}
                  <small>
                    {ratingLabel(check.ratio, check.ok)} · {check.ratio.toFixed(1)}:1
                    {!check.required && !check.ok ? (check.autofix ? ' · recommended' : ' · try a darker or lighter accent') : ''}
                  </small>
                </span>
              </li>)}
            </ul>
          </aside>
        </div>
      </fieldset>

      {/* Footer */}
      <div className="theme-footer">
        <div className="theme-status" role="status">
          {nameMissing && <p>Add a theme name to save.</p>}
          {!nameMissing && !allValid && <>
            <p><strong>{requiredProblems} {requiredProblems === 1 ? 'color pair is' : 'color pairs are'} too hard to read.</strong> Text needs at least {MIN_CONTRAST}:1 contrast.</p>
            <button className="button button-quiet" type="button" onClick={fixAll}>Fix automatically</button>
          </>}
          {!nameMissing && allValid && softProblems.length === 0 && <p className="theme-good">✓ Easy to read in light and dark mode.</p>}
          {!nameMissing && allValid && softProblems.length > 0 && <>
            <p>Readable enough to save. {softProblems.length === 1 ? 'One color pair' : `${softProblems.length} color pairs`} could be clearer.</p>
            {softFixable && <button className="button button-quiet" type="button" onClick={fixAll}>Improve automatically</button>}
          </>}
        </div>
        <div className="admin-form-actions">
          {dirty && <button className="button button-quiet" type="button" onClick={discardChanges}>Discard changes</button>}
          <button className="button button-quiet" type="button" onClick={startNew}>New theme</button>
          <button className="button button-primary" disabled={busy || nameMissing || !allValid || !slugValid}>{busy ? 'Saving…' : 'Save theme'}</button>
        </div>
      </div>
    </form>
  </section>;
}
// import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
// import { supabase } from '../lib/supabase';
// import { contrastRatio, normalizeThemeTokens, themeTokensToJson, type Palette, type Theme, type ThemeTokens } from '../lib/theme';
// import { AdminDrawer } from './AdminDrawer';

// type ThemeDraft = { id: string | null; name: string; slug: string; layout: string; tokens: ThemeTokens };
// type PaletteKey = keyof Palette;

// const paletteFields: Array<{ key: PaletteKey; label: string }> = [
//   { key: 'bg', label: 'Page background' },
//   { key: 'ink', label: 'Primary text' },
//   { key: 'ink2', label: 'Secondary text' },
//   { key: 'ink3', label: 'Muted text' },
//   { key: 'accent', label: 'Accent' },
//   { key: 'accentInk', label: 'Accent text' },
//   { key: 'surface', label: 'Card surface' },
//   { key: 'surfaceSolid', label: 'Solid surface' },
// ];

// const newTheme = (): ThemeDraft => ({
//   id: null,
//   name: '',
//   slug: '',
//   layout: 'spatial',
//   tokens: normalizeThemeTokens({}),
// });

// function isTheme(value: Theme): Theme {
//   return { ...value, tokens: normalizeThemeTokens(value.tokens) };
// }

// function contrastSummary(palette: Palette) {
//   const textContrast = contrastRatio(palette.ink, palette.bg);
//   const accentContrast = contrastRatio(palette.accentInk, palette.surface);
//   return { textContrast, accentContrast, valid: textContrast >= 4.5 && accentContrast >= 4.5 };
// }

// export function ThemeSection() {
//   const [themes, setThemes] = useState<Theme[]>([]);
//   const [activeId, setActiveId] = useState('');
//   const [draft, setDraft] = useState<ThemeDraft>(newTheme);
//   const [editorOpen, setEditorOpen] = useState(false);
//   const [loading, setLoading] = useState(true);
//   const [busy, setBusy] = useState(false);
//   const [error, setError] = useState('');
//   const [message, setMessage] = useState('');
//   const firstLoad = useRef(true);

//   const refresh = useCallback(async () => {
//     if (!supabase) {
//       setError('Supabase is not configured.');
//       setLoading(false);
//       return;
//     }
//     setLoading(true);
//     setError('');
//     const [themeResult, configResult] = await Promise.all([
//       supabase.from('themes').select('*').order('name'),
//       supabase.from('site_config').select('active_theme_id').eq('id', 1).maybeSingle(),
//     ]);
//     if (themeResult.error || configResult.error) {
//       setError(themeResult.error?.message ?? configResult.error?.message ?? 'Unable to load theme settings.');
//       setLoading(false);
//       return;
//     }
//     const loaded = (themeResult.data ?? []).map((row) => isTheme({
//       id: row.id,
//       name: row.name,
//       slug: row.slug,
//       layout: row.layout,
//       tokens: normalizeThemeTokens(row.tokens),
//     }));
//     setThemes(loaded);
//     setActiveId(configResult.data?.active_theme_id ?? '');
//     if (firstLoad.current && loaded.length) {
//       const selected = loaded.find((theme) => theme.id === configResult.data?.active_theme_id) ?? loaded[0];
//       setDraft({ ...selected });
//       firstLoad.current = false;
//     }
//     setLoading(false);
//   }, []);

//   useEffect(() => { void refresh(); }, [refresh]);

//   function edit(theme: Theme) {
//     setDraft({ ...theme, tokens: normalizeThemeTokens(theme.tokens) });
//     setError('');
//     setMessage('');
//     setEditorOpen(true);
//   }

//   function startNew() {
//     setDraft(newTheme());
//     setError('');
//     setMessage('');
//     setEditorOpen(true);
//   }

//   async function save(event: FormEvent<HTMLFormElement>) {
//     event.preventDefault();
//     if (!supabase) return;
//     const slug = draft.slug.trim().toLowerCase();
//     if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
//       setError('Theme slug must use lowercase letters, numbers, and hyphens.');
//       return;
//     }
//     const checks = [contrastSummary(draft.tokens.light), contrastSummary(draft.tokens.dark)];
//     if (checks.some((check) => !check.valid)) {
//       setError('Both light and dark palettes need 4.5:1 contrast for primary text and accent text.');
//       return;
//     }
//     setBusy(true);
//     setError('');
//     setMessage('');
//     const payload = {
//       name: draft.name.trim(),
//       slug,
//       layout: draft.layout,
//       tokens: themeTokensToJson(draft.tokens),
//     };
//     const result = draft.id
//       ? await supabase.from('themes').update(payload).eq('id', draft.id)
//       : await supabase.from('themes').insert(payload);
//     setBusy(false);
//     if (result.error) {
//       setError(result.error.message);
//       return;
//     }
//     setMessage('Theme saved. Reload the public site to see the updated palette.');
//     await refresh();
//     setEditorOpen(false);
//   }

//   async function activate(themeId: string) {
//     if (!supabase) return;
//     setBusy(true);
//     setError('');
//     setMessage('');
//     const { data: config, error: configError } = await supabase
//       .from('site_config')
//       .select('active_theme_id,active_persona_id')
//       .eq('id', 1)
//       .maybeSingle();
//     if (configError || !config) {
//       setBusy(false);
//       setError(configError?.message ?? 'Site settings are missing; the default theme could not be changed.');
//       return;
//     }

//     let activePersonaMatchesDefault = false;
//     let activePersonaHasOverride = false;
//     if (config.active_persona_id) {
//       const { data: persona, error: personaError } = await supabase
//         .from('personas')
//         .select('theme_id')
//         .eq('id', config.active_persona_id)
//         .maybeSingle();
//       if (personaError) {
//         setBusy(false);
//         setError(personaError.message);
//         return;
//       }
//       activePersonaMatchesDefault = Boolean(config.active_theme_id && persona?.theme_id === config.active_theme_id);
//       activePersonaHasOverride = Boolean(persona?.theme_id && persona.theme_id !== config.active_theme_id);
//     }

//     const { data: updatedConfig, error: updateError } = await supabase
//       .from('site_config')
//       .update({ active_theme_id: themeId })
//       .eq('id', 1)
//       .select('id')
//       .maybeSingle();
//     if (updateError || !updatedConfig) {
//       setBusy(false);
//       setError(updateError?.message ?? 'Site settings were not updated; the default theme could not be changed.');
//       return;
//     }

//     if (activePersonaMatchesDefault && config.active_persona_id) {
//       const { error: personaUpdateError } = await supabase
//         .from('personas')
//         .update({ theme_id: null })
//         .eq('id', config.active_persona_id);
//       if (personaUpdateError) {
//         setBusy(false);
//         setActiveId(themeId);
//         setError(`Default theme updated, but the active persona still overrides it: ${personaUpdateError.message}`);
//         return;
//       }
//     }
//     setBusy(false);
//     setActiveId(themeId);
//     setMessage(activePersonaHasOverride
//       ? 'Default theme updated. The active persona has its own theme override, so its appearance is unchanged; choose “Use default theme” in Personas to apply this theme. Reload the public site after changing it.'
//       : 'Default theme updated. The active persona now inherits it; personas with distinct overrides keep theirs. Reload the public site to see it.');
//   }

//   function updatePalette(mode: keyof ThemeTokens, key: PaletteKey, value: string) {
//     setDraft((current) => ({
//       ...current,
//       tokens: { ...current.tokens, [mode]: { ...current.tokens[mode], [key]: value } },
//     }));
//     setMessage('');
//     setError('');
//   }

//   return <section className="admin-operations">
//     <div className="admin-section-heading">
//       <div><p className="eyebrow">DESIGN SYSTEM</p><h2>Themes</h2><p className="admin-section-note">Edit accessible light and dark token palettes.</p></div>
//       <button className="button button-primary" type="button" onClick={startNew}>New theme</button>
//     </div>
//     {error && !editorOpen && <p className="form-error" role="alert">{error}</p>}
//     {message && <p className="admin-success" role="status">{message}</p>}
//     {loading ? <p className="admin-empty">Loading themes…</p> : themes.length === 0
//       ? <div className="admin-empty"><strong>No themes found</strong><p>Run the portfolio schema migration to create the starter themes.</p></div>
//       : <div className="admin-table-wrap"><table className="admin-table admin-crud-table">
//         <thead><tr><th>Theme</th><th>Slug</th><th>Layout</th><th>State</th><th>Actions</th></tr></thead>
//         <tbody>{themes.map((theme) => <tr key={theme.id}>
//           <td><strong>{theme.name}</strong></td><td>/{theme.slug}</td><td>{theme.layout}</td><td>{activeId === theme.id ? 'Default' : 'Available'}</td>
//           <td><div className="admin-project-actions">
//             <button className="visibility-control" type="button" onClick={() => edit(theme)}>Edit</button>
//             {activeId !== theme.id && <button className="visibility-control" type="button" disabled={busy} onClick={() => void activate(theme.id)}>Make default</button>}
//           </div></td>
//         </tr>)}</tbody>
//       </table></div>}
//     <AdminDrawer open={editorOpen} title={draft.id ? 'Edit theme' : 'New theme'} description="Tune both palettes and verify contrast before saving." onClose={() => setEditorOpen(false)} wide>
//     <form className="admin-section-form" onSubmit={(event) => void save(event)}>
//       <p className="eyebrow">{draft.id ? 'EDIT THEME' : 'NEW THEME'}</p>
//       <div className="admin-profile-grid">
//         <label>Theme name<input required maxLength={60} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} /></label>
//         <label>Slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={draft.slug} onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value }))} /></label>
//         <label>Layout<select value={draft.layout} onChange={(event) => setDraft((current) => ({ ...current, layout: event.target.value }))}><option value="spatial">Spatial studio</option></select></label>
//       </div>
//       {(['light', 'dark'] as const).map((mode) => {
//         const checks = contrastSummary(draft.tokens[mode]);
//         return <fieldset className="admin-fieldset" key={mode}>
//           <legend>{mode === 'light' ? 'Light palette' : 'Dark palette'} · text contrast {checks.textContrast.toFixed(1)}:1 · accent contrast {checks.accentContrast.toFixed(1)}:1</legend>
//           <div className="admin-theme-grid">{paletteFields.map(({ key, label }) => <label key={key}>{label}<input type="color" value={draft.tokens[mode][key]} onChange={(event) => updatePalette(mode, key, event.target.value)} /></label>)}</div>
//         </fieldset>;
//       })}
//       {error && <p className="form-error" role="alert">{error}</p>}
//       <div className="admin-form-actions">
//         <button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Save theme'}</button>
//         <button className="button button-quiet" type="button" onClick={() => setEditorOpen(false)}>Cancel</button>
//       </div>
//     </form>
//     </AdminDrawer>
//   </section>;
// }
