import { describe, expect, it, vi } from 'vitest';
import {
  applyTheme,
  contrastRatio,
  GALLERY_SLATE_TOKENS,
  normalizeThemeTokens,
  themeTokensToJson,
  VAN_GOGH_OCHRE_TOKENS,
} from '../../src/lib/theme';
import { HERO_LAYOUTS, normalizeHeroLayout } from '../../src/lib/heroLayouts';
import { CARD_LAYOUTS, normalizeCardStyle } from '../../src/lib/cardLayouts';

describe('theme tokens', () => {
  it('normalizes legacy flat rows and rejects unsafe color values', () => {
    const tokens = normalizeThemeTokens({
      mode: 'dark',
      bg: '#101112',
      ink: 'url(javascript:alert(1))',
      accent: '#aabbcc',
    });
    expect(tokens.dark.bg).toBe('#101112');
    expect(tokens.dark.ink).toBe('#f2f1ec');
    expect(tokens.dark.accent).toBe('#aabbcc');
    expect(tokens.light.bg).toBe('#f4f3ee');
  });

  it('meets WCAG AA 4.5:1 contrast on default light and dark palettes', () => {
    const defaults = normalizeThemeTokens({});
    for (const mode of ['light', 'dark'] as const) {
      const p = defaults[mode];
      expect(contrastRatio(p.ink, p.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p.ink2, p.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p.ink3, p.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p.accentInk, p.accent)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('round-trips both palette variants and calculates WCAG contrast', () => {
    const tokens = normalizeThemeTokens({
      light: { bg: '#ffffff', ink: '#000000', accent: '#008060', 'accent-ink': '#000000', surface: '#ffffff' },
      dark: { bg: '#000000', ink: '#ffffff', accent: '#00aa88', 'accent-ink': '#ffffff', surface: '#111111' },
    });
    const serialized = themeTokensToJson(tokens);
    expect(normalizeThemeTokens(serialized)).toEqual(tokens);
    expect(contrastRatio(tokens.light.ink, tokens.light.bg)).toBe(21);
    expect(contrastRatio(tokens.dark.ink, tokens.dark.bg)).toBe(21);
  });

  it('applies the selected palette as CSS variables when switching modes', () => {
    const tokens = normalizeThemeTokens({
      light: { bg: '#ffffff', ink: '#000000', accent: '#008060', 'accent-ink': '#000000', surface: '#ffffff' },
      dark: { bg: '#000000', ink: '#ffffff', accent: '#00aa88', 'accent-ink': '#ffffff', surface: '#111111' },
    });
    const properties = new Map<string, string>();
    const root = {
      dataset: {} as DOMStringMap,
      style: {
        setProperty: (name: string, value: string) => properties.set(name, value),
        removeProperty: (name: string) => properties.delete(name),
        color: '',
        backgroundColor: '',
      },
    };
    vi.stubGlobal('document', { documentElement: root });
    try {
      applyTheme(tokens, true);
      expect(root.dataset.mode).toBe('dark');
      expect(properties.get('--bg')).toBe('#000000');
      expect(properties.get('--ink')).toBe('#ffffff');
      expect(properties.get('--card-bg')).toBe('#191c21');
      expect(properties.get('--skeleton-base')).toBe('#1d2127');
      applyTheme(tokens, false);
      expect(root.dataset.mode).toBe('light');
      expect(properties.get('--bg')).toBe('#ffffff');
      expect(properties.get('--ink')).toBe('#000000');
      expect(properties.get('--card-radius')).toBe('20px');
      expect(properties.get('--media-ratio')).toBe('16 / 10');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('normalizes hero template ids and falls back to spatial', () => {
    for (const layout of HERO_LAYOUTS) {
      expect(normalizeHeroLayout(layout.id)).toBe(layout.id);
    }
    expect(HERO_LAYOUTS.map((item) => item.id)).toEqual(['spatial', 'telemetry', 'orbital', 'agency', 'bento', 'split-card']);
    expect(normalizeHeroLayout(undefined)).toBe('spatial');
    expect(normalizeHeroLayout('unknown-layout')).toBe('spatial');
  });

  it('round-trips cardStyle tokens and falls back to editorial', () => {
    for (const style of CARD_LAYOUTS) {
      expect(normalizeCardStyle(style.id)).toBe(style.id);
      const tokens = normalizeThemeTokens({ cardStyle: style.id });
      const roundTrip = normalizeThemeTokens(themeTokensToJson(tokens));
      expect(roundTrip.cardStyle).toBe(style.id);
    }
    expect(CARD_LAYOUTS.map((item) => item.id)).toEqual(['editorial', 'overlay', 'bento-pill', 'spotlight']);
    expect(normalizeCardStyle(undefined)).toBe('editorial');
    expect(normalizeCardStyle('unknown-card')).toBe('editorial');
  });

  it('meets WCAG AA contrast on Gallery Slate and Van Gogh Ochre presets', () => {
    for (const preset of [GALLERY_SLATE_TOKENS, VAN_GOGH_OCHRE_TOKENS]) {
      for (const mode of ['light', 'dark'] as const) {
        const p = preset[mode];
        expect(contrastRatio(p.ink, p.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.ink2, p.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.ink3, p.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.accentInk, p.accent)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.tagInk, p.tagBg)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
