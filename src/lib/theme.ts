import type { Json } from './database.types';
import { normalizeCardStyle, type CardStyleId } from './cardLayouts.ts';

export type Palette = {
  bg: string;
  ink: string;
  ink2: string;
  ink3: string;
  accent: string;
  accentInk: string;
  surface: string;
  surfaceSolid: string;
};

export type ThemeTokens = { light: Palette; dark: Palette; cardStyle?: CardStyleId };

export type Theme = {
  id: string;
  name: string;
  slug: string;
  layout: string;
  tokens: ThemeTokens;
};

const lightDefaults: Palette = {
  bg: '#f4f3ee',
  ink: '#181a20',
  ink2: '#535862',
  ink3: '#5d626b',
  accent: '#0f7a6d',
  accentInk: '#ffffff',
  surface: '#ffffff',
  surfaceSolid: '#ffffff',
};

const darkDefaults: Palette = {
  bg: '#111315',
  ink: '#f2f1ec',
  ink2: '#b4b8c0',
  ink3: '#9096a1',
  accent: '#50c8b7',
  accentInk: '#06120f',
  surface: '#191c21',
  surfaceSolid: '#191c21',
};

const tokenToField = {
  bg: 'bg',
  ink: 'ink',
  'ink-2': 'ink2',
  'ink-3': 'ink3',
  accent: 'accent',
  'accent-ink': 'accentInk',
  surface: 'surface',
  'surface-solid': 'surfaceSolid',
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function parsePalette(value: unknown, fallback: Palette): Palette {
  if (!isRecord(value)) return fallback;
  const palette = { ...fallback };
  for (const [key, field] of Object.entries(tokenToField) as Array<[keyof typeof tokenToField, keyof Palette]>) {
    const color = value[key] ?? value[field];
    if (typeof color === 'string' && /^#[\da-f]{6}$/i.test(color)) palette[field] = color.toLowerCase();
  }
  return palette;
}

export function normalizeThemeTokens(value: unknown): ThemeTokens {
  if (!isRecord(value)) return { light: lightDefaults, dark: darkDefaults, cardStyle: 'editorial' };
  const cardStyle = normalizeCardStyle(typeof value.cardStyle === 'string' ? value.cardStyle : undefined);
  if (isRecord(value.light) || isRecord(value.dark)) {
    return {
      light: parsePalette(value.light, lightDefaults),
      dark: parsePalette(value.dark, darkDefaults),
      cardStyle,
    };
  }

  const palette = parsePalette(value, value.mode === 'dark' ? darkDefaults : lightDefaults);
  return value.mode === 'dark'
    ? { light: lightDefaults, dark: palette, cardStyle }
    : { light: palette, dark: darkDefaults, cardStyle };
}

export function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string) => {
    const channels = hex.slice(1).match(/.{2}/g);
    if (!channels) return 0;
    const [red, green, blue] = channels.map((channel) => {
      const value = Number.parseInt(channel, 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

function rgba(hex: string, opacity: number): string {
  const channels = hex.slice(1).match(/.{2}/g)?.map((channel) => Number.parseInt(channel, 16)) ?? [0, 0, 0];
  return `rgba(${channels[0]}, ${channels[1]}, ${channels[2]}, ${opacity})`;
}

export function applyTheme(tokens: ThemeTokens | undefined, dark: boolean): void {
  const root = document.documentElement;
  root.dataset.mode = dark ? 'dark' : 'light';
  if (!tokens) {
    for (const property of [
      '--bg', '--ink', '--ink-2', '--ink-3', '--accent', '--surface', '--surface-solid',
      '--accent-ink', '--line', '--dot', '--accent-soft',
    ]) root.style.removeProperty(property);
    root.style.removeProperty('color');
    root.style.removeProperty('background-color');
    return;
  }

  const palette = dark ? tokens.dark : tokens.light;
  root.style.setProperty('--bg', palette.bg);
  root.style.setProperty('--ink', palette.ink);
  root.style.setProperty('--ink-2', palette.ink2);
  root.style.setProperty('--ink-3', palette.ink3);
  root.style.setProperty('--accent', palette.accent);
  root.style.setProperty('--accent-ink', palette.accentInk);
  root.style.setProperty('--surface', rgba(palette.surface, 0.88));
  root.style.setProperty('--surface-solid', palette.surfaceSolid);
  root.style.setProperty('--line', rgba(palette.ink, dark ? 0.15 : 0.12));
  root.style.setProperty('--dot', rgba(palette.ink, 0.075));
  root.style.setProperty('--accent-soft', rgba(palette.accent, dark ? 0.2 : 0.14));
  root.style.color = palette.ink;
  root.style.backgroundColor = palette.bg;
}

export function themeTokensToJson(tokens: ThemeTokens): Json {
  const serialize = (palette: Palette) => ({
    bg: palette.bg,
    ink: palette.ink,
    'ink-2': palette.ink2,
    'ink-3': palette.ink3,
    accent: palette.accent,
    'accent-ink': palette.accentInk,
    surface: palette.surface,
    'surface-solid': palette.surfaceSolid,
  });
  return {
    light: serialize(tokens.light),
    dark: serialize(tokens.dark),
    cardStyle: normalizeCardStyle(tokens.cardStyle),
  };
}
