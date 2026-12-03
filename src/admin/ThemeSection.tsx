import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import {
  contrastRatio,
  GALLERY_SLATE_TOKENS,
  HEX_COLOR_FIELDS,
  normalizeThemeTokens,
  themeTokensToJson,
  VAN_GOGH_OCHRE_TOKENS,
  type Palette,
  type Theme,
  type ThemeTokens,
} from '../lib/theme';
import { HERO_LAYOUTS, normalizeHeroLayout } from '../lib/heroLayouts';
import { CARD_LAYOUTS, normalizeCardStyle } from '../lib/cardLayouts';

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
  { key: 'surface', label: 'Panel surface', help: 'Toolbar and glass containers' },
  { key: 'surfaceSolid', label: 'Solid surface', help: 'Drawers and menus that stay opaque' },
  { key: 'ink', label: 'Primary text', help: 'Headings and main copy' },
  { key: 'ink2', label: 'Secondary text', help: 'Subtitles and body paragraphs' },
  { key: 'ink3', label: 'Muted text', help: 'Meta labels and helper text' },
  { key: 'accent', label: 'Primary accent', help: 'Primary links, highlights, and CTAs' },
  { key: 'accentInk', label: 'Accent text', help: 'Text rendered inside accent buttons' },
  { key: 'accent2', label: 'Secondary accent', help: 'Exhibition gold / secondary highlights' },
  { key: 'cardBg', label: 'Card background', help: 'Project and blog card fill (--card-bg)' },
  { key: 'cardBorder', label: 'Card border', help: 'Project and blog card stroke (--card-border)' },
  { key: 'cardRadius', label: 'Card radius', help: 'Corner roundness, e.g. 18px (--card-radius)' },
  { key: 'cardShadow', label: 'Card shadow', help: 'Default elevation shadow (--card-shadow)' },
  { key: 'cardShadowHover', label: 'Card hover shadow', help: 'Hover elevation shadow (--card-shadow-hover)' },
  { key: 'mediaRatio', label: 'Media ratio', help: 'Fixed cover aspect ratio, e.g. 16 / 10 (--media-ratio)' },
  { key: 'mediaOverlay', label: 'Media overlay', help: 'Gradient scrim over covers (--media-overlay)' },
  { key: 'tagBg', label: 'Tag background', help: 'Chip & tag pill fill (--tag-bg)' },
  { key: 'tagInk', label: 'Tag text', help: 'Chip & tag text color (--tag-ink)' },
  { key: 'crumbInk', label: 'Breadcrumb ink', help: 'Breadcrumb trail text (--crumb-ink)' },
  { key: 'skeletonBase', label: 'Skeleton base', help: 'Loading placeholder fill (--skeleton-base)' },
  { key: 'skeletonShine', label: 'Skeleton shine', help: 'Loading shimmer highlight (--skeleton-shine)' },
];

/**
 * Every color pair that must stay readable.
 * "required" pairs block saving. "autofix" pairs can be repaired by changing the text color.
 */
const CHECKS: Array<{ label: string; fg: PaletteKey; bg: PaletteKey; min: number; required: boolean; autofix: boolean }> = [
  { label: 'Primary text on page background', fg: 'ink', bg: 'bg', min: 4.5, required: true, autofix: true },
  { label: 'Accent text on accent color', fg: 'accentInk', bg: 'accent', min: 4.5, required: true, autofix: true },
  { label: 'Tag text on tag background', fg: 'tagInk', bg: 'tagBg', min: 4.5, required: false, autofix: true },
  { label: 'Secondary text on page background', fg: 'ink2', bg: 'bg', min: 4.5, required: false, autofix: true },
  { label: 'Muted text on page background', fg: 'ink3', bg: 'bg', min: 4.5, required: false, autofix: true },
  { label: 'Accent links on page background', fg: 'accent', bg: 'bg', min: 3, required: false, autofix: false },
];

/** Complete curated theme presets (Gallery Slate & Van Gogh Ochre + quick swatches). */
const EXHIBITION_PRESETS: Array<{ name: string; layout: string; tokens: ThemeTokens }> = [
  { name: 'Gallery Slate', layout: 'orbital', tokens: GALLERY_SLATE_TOKENS },
  { name: 'Van Gogh Ochre', layout: 'split-card', tokens: VAN_GOGH_OCHRE_TOKENS },
];

/** One-click starting points. Each one becomes full light + dark palettes automatically. */
const PRESETS = [
  { name: 'Teal', brand: '#0f7a6d' },
  { name: 'Ocean', brand: '#2563eb' },
  { name: 'Forest', brand: '#15803d' },
  { name: 'Sunset', brand: '#c2410c' },
  { name: 'Grape', brand: '#6d28d9' },
  { name: 'Rose', brand: '#be123c' },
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
  const complementaryHue = (h + 34) % 360;
  const light = fixPalette({
    ...base.light,
    bg: hslToHex(h, tint, 96),
    surface: hslToHex(h, tint, 99),
    surfaceSolid: hslToHex(h, tint, 100),
    cardBg: hslToHex(h, tint, 100),
    cardBorder: hslToHex(h, Math.min(s, 18), 84),
    ink: hslToHex(h, Math.min(s, 30), 10),
    ink2: hslToHex(h, Math.min(s, 15), 29),
    ink3: hslToHex(h, Math.min(s, 12), 38),
    accent: brand,
    accentInk: bestInk(brand),
    accent2: hslToHex(complementaryHue, Math.max(35, Math.min(s, 72)), 42),
    tagBg: hslToHex(h, Math.min(s, 30), 91),
    tagInk: hslToHex(h, Math.min(s, 45), 22),
    crumbInk: hslToHex(h, Math.min(s, 12), 36),
    skeletonBase: hslToHex(h, tint, 90),
    skeletonShine: hslToHex(h, tint, 96),
  });
  const dark = fixPalette({
    ...base.dark,
    bg: hslToHex(h, tint, 8),
    surface: hslToHex(h, tint, 12),
    surfaceSolid: hslToHex(h, tint, 12),
    cardBg: hslToHex(h, tint, 12),
    cardBorder: hslToHex(h, Math.min(s, 16), 21),
    ink: hslToHex(h, Math.min(s, 20), 94),
    ink2: hslToHex(h, Math.min(s, 12), 76),
    ink3: hslToHex(h, Math.min(s, 10), 63),
    accent: darkAccent,
    accentInk: bestInk(darkAccent),
    accent2: hslToHex(complementaryHue, Math.max(40, Math.min(s, 75)), 66),
    tagBg: hslToHex(h, Math.min(s, 22), 18),
    tagInk: hslToHex(h, Math.min(s, 42), 82),
    crumbInk: hslToHex(h, Math.min(s, 10), 64),
    skeletonBase: hslToHex(h, tint, 14),
    skeletonShine: hslToHex(h, tint, 20),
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

function TokenTextField({ label, help, value, onChange }: {
  label: string;
  help: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return <label className="theme-field theme-text-field">
    <div className="theme-field-text">
      <span className="theme-field-name">{label}</span>
      <span className="theme-field-help">{help}</span>
    </div>
    <input
      className="theme-token-input"
      type="text"
      aria-label={label}
      value={value}
      maxLength={140}
      spellCheck={false}
      onChange={(event) => onChange(event.target.value)}
    />
  </label>;
}

function Preview({ palette }: { palette: Palette }) {
  return <div className="theme-preview" style={{ background: palette.bg, color: palette.ink }} aria-label="Live preview">
    <div
      className="theme-preview-card"
      style={{
        background: palette.cardBg,
        border: `1px solid ${palette.cardBorder}`,
        borderRadius: palette.cardRadius,
        boxShadow: palette.cardShadow,
      }}
    >
      <small style={{ color: palette.crumbInk }}>Home / Work / Preview</small>
      <h4 style={{ color: palette.ink }}>Your portfolio headline</h4>
      <p style={{ color: palette.ink2 }}>This is how secondary text and cards render.</p>
      <small style={{ color: palette.accent2 }}>Secondary accent highlight · 2 min read</small>
      <div className="theme-preview-actions">
        <span className="theme-preview-button" style={{ background: palette.accent, color: palette.accentInk }}>View project</span>
        <span className="theme-preview-link" style={{ color: palette.accent }}>Read case study</span>
        <span className="theme-preview-chip" style={{ background: palette.tagBg, color: palette.tagInk }}>React</span>
      </div>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export function ThemeSection({ themes: initialThemes, activeId: initialActiveId, onThemesChange }: {
  themes?: Theme[];
  activeId?: string;
  onThemesChange?: (themes: Theme[], activeId: string) => void;
}) {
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
  const refreshInFlight = useRef(false);
  const onThemesChangeRef = useRef(onThemesChange);
  useEffect(() => {
    onThemesChangeRef.current = onThemesChange;
  }, [onThemesChange]);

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
    if (refreshInFlight.current) return;

    refreshInFlight.current = true;
    setLoading(true);
    try {
      const [themeResult, configResult] = await Promise.all([
        supabase.from('themes').select('*').order('name'),
        supabase.from('site_config').select('active_theme_id').eq('id', 1).maybeSingle(),
      ]);
      if (themeResult.error || configResult.error) {
        setError(themeResult.error?.message ?? configResult.error?.message ?? 'Unable to load theme settings.');
        return;
      }
      const loaded = (themeResult.data ?? []).map((row) => withNormalizedTokens({
        id: row.id,
        name: row.name,
        slug: row.slug,
        layout: row.layout,
        tokens: normalizeThemeTokens(row.tokens),
      }));
      const nextActiveId = configResult.data?.active_theme_id ?? '';
      setThemes(loaded);
      setActiveId(nextActiveId);
      onThemesChangeRef.current?.(loaded, nextActiveId);
      if (firstLoad.current && loaded.length) {
        const selected = loaded.find((theme) => theme.id === nextActiveId) ?? loaded[0];
        const initial = { ...selected };
        setDraft(initial);
        setSavedJson(snapshot(initial));
        setSlugTouched(true);
        firstLoad.current = false;
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load theme settings.');
    } finally {
      refreshInFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialThemes === undefined) {
      void refresh();
      return;
    }
    const loaded = initialThemes.map(withNormalizedTokens);
    setThemes(loaded);
    setActiveId(initialActiveId ?? '');
    if (firstLoad.current && loaded.length) {
      const selected = loaded.find((theme) => theme.id === initialActiveId) ?? loaded[0];
      const initial = { ...selected };
      setDraft(initial);
      setSavedJson(snapshot(initial));
      setSlugTouched(true);
      firstLoad.current = false;
    }
    setLoading(false);
  }, [initialThemes, initialActiveId, refresh]);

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
    setDraft((current) => ({
      ...current,
      tokens: { ...generateTokens(color), cardStyle: current.tokens.cardStyle },
    }));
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
    if (!savedId) {
      setError('Theme was saved, but its database ID could not be confirmed. Reload this page before editing it again.');
      return;
    }
    const saved: ThemeDraft = { ...draft, id: savedId, slug, name: payload.name };
    const savedTheme: Theme = {
      id: savedId,
      name: saved.name,
      slug: saved.slug,
      layout: saved.layout,
      tokens: saved.tokens,
    };
    const nextThemes = savedId && savedId !== draft.id
      ? [...themes, savedTheme]
      : themes.map((theme) => theme.id === savedId ? savedTheme : theme);

    setThemes(nextThemes);
    onThemesChangeRef.current?.(nextThemes, activeId);
    setDraft(saved);
    setSavedJson(snapshot(saved));
    setMessage('Theme saved. Reload the public site to see the updated colors.');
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
    onThemesChange?.(themes, themeId);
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
        <legend><span className="theme-step-number">1</span>Name your theme &amp; homepage template</legend>
        <div className="admin-profile-grid">
          <label className="theme-label admin-span-all">Theme name
            <input required maxLength={60} placeholder="For example: Ocean Blue" value={draft.name} onChange={(event) => updateName(event.target.value)} />
          </label>
        </div>
        <div className="theme-layout-picker" role="radiogroup" aria-label="Homepage hero template">
          {HERO_LAYOUTS.map((option) => {
            const active = normalizeHeroLayout(draft.layout) === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`theme-layout-card${active ? ' is-active' : ''}`}
                onClick={() => {
                  setDraft((current) => ({ ...current, layout: option.id }));
                  setMessage('');
                }}
              >
                <span className={`theme-layout-wireframe is-${option.id}`} aria-hidden="true">
                  <i /><i /><i />
                </span>
                <strong>{option.name}</strong>
                <small>{option.summary}</small>
              </button>
            );
          })}
        </div>
        <p className="admin-help theme-sub-label">Card design for projects &amp; writing</p>
        <div className="theme-layout-picker theme-card-picker" role="radiogroup" aria-label="Project and blog card style">
          {CARD_LAYOUTS.map((option) => {
            const active = normalizeCardStyle(draft.tokens.cardStyle) === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`theme-layout-card${active ? ' is-active' : ''}`}
                onClick={() => {
                  setDraft((current) => ({ ...current, tokens: { ...current.tokens, cardStyle: option.id } }));
                  setMessage('');
                }}
              >
                <span className={`theme-card-wireframe is-${option.id}`} aria-hidden="true">
                  <i /><i /><i />
                </span>
                <strong>{option.name}</strong>
                <small>{option.summary}</small>
              </button>
            );
          })}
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
        <p className="admin-help">One click loads full exhibition palettes or generates light and dark colors from a single brand shade.</p>
        <div className="theme-presets">
          {EXHIBITION_PRESETS.map((preset) => (
            <button
              className="theme-preset"
              type="button"
              key={preset.name}
              onClick={() => {
                setDraft((current) => ({
                  ...current,
                  layout: preset.layout,
                  tokens: { ...preset.tokens, cardStyle: current.tokens.cardStyle },
                }));
                setMessage(`${preset.name} exhibition palette loaded. Save when ready.`);
                setError('');
              }}
            >
              <span className="theme-preset-dots" aria-hidden="true">
                <span style={{ background: preset.tokens.light.bg }} />
                <span style={{ background: preset.tokens.light.accent }} />
                <span style={{ background: preset.tokens.dark.accent }} />
              </span>
              {preset.name}
            </button>
          ))}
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
            {paletteFields.map(({ key, label, help }) => (
              HEX_COLOR_FIELDS.has(key) ? (
                <ColorField
                  key={`${mode}-${key}`}
                  label={label}
                  help={help}
                  value={draft.tokens[mode][key]}
                  onChange={(value) => updatePalette(key, value)}
                />
              ) : (
                <TokenTextField
                  key={`${mode}-${key}`}
                  label={label}
                  help={help}
                  value={draft.tokens[mode][key]}
                  onChange={(value) => updatePalette(key, value)}
                />
              )
            ))}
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
