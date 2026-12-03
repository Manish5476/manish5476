import type { Json } from './database.types';
import { normalizeCardStyle, type CardStyleId } from './cardLayouts.ts';

export type Palette = {
  bg: string;
  ink: string;
  ink2: string;
  ink3: string;
  accent: string;
  accentInk: string;
  accent2: string;
  surface: string;
  surfaceSolid: string;
  cardBg: string;
  cardBorder: string;
  cardRadius: string;
  cardShadow: string;
  cardShadowHover: string;
  mediaRatio: string;
  mediaOverlay: string;
  tagBg: string;
  tagInk: string;
  crumbInk: string;
  skeletonBase: string;
  skeletonShine: string;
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
  ink2: '#4e535d',
  ink3: '#5a606a',
  accent: '#0f7a6d',
  accentInk: '#ffffff',
  accent2: '#2563eb',
  surface: '#ffffff',
  surfaceSolid: '#ffffff',
  cardBg: '#ffffff',
  cardBorder: '#dcdfe4',
  cardRadius: '20px',
  cardShadow: '0 16px 40px -24px rgba(18, 24, 28, .22), 0 2px 6px rgba(18, 24, 28, .05)',
  cardShadowHover: '0 24px 52px -22px rgba(18, 24, 28, .32), 0 6px 16px rgba(18, 24, 28, .08)',
  mediaRatio: '16 / 10',
  mediaOverlay: 'rgba(14, 18, 24, .68)',
  tagBg: '#e8efed',
  tagInk: '#164d46',
  crumbInk: '#545a64',
  skeletonBase: '#e7e6e0',
  skeletonShine: '#f4f3ee',
};

const darkDefaults: Palette = {
  bg: '#111315',
  ink: '#f2f1ec',
  ink2: '#bcc0c8',
  ink3: '#959ca7',
  accent: '#50c8b7',
  accentInk: '#06120f',
  accent2: '#7ca7f5',
  surface: '#191c21',
  surfaceSolid: '#191c21',
  cardBg: '#191c21',
  cardBorder: '#2c313a',
  cardRadius: '20px',
  cardShadow: '0 18px 46px -20px rgba(0, 0, 0, .68), 0 2px 8px rgba(0, 0, 0, .34)',
  cardShadowHover: '0 26px 56px -18px rgba(0, 0, 0, .82), 0 6px 16px rgba(0, 0, 0, .42)',
  mediaRatio: '16 / 10',
  mediaOverlay: 'rgba(9, 12, 16, .74)',
  tagBg: '#232a32',
  tagInk: '#c5e8e2',
  crumbInk: '#9ba2ad',
  skeletonBase: '#1d2127',
  skeletonShine: '#2a3039',
};

export const HEX_COLOR_FIELDS = new Set<keyof Palette>([
  'bg', 'ink', 'ink2', 'ink3', 'accent', 'accentInk', 'accent2',
  'surface', 'surfaceSolid', 'cardBg', 'cardBorder',
  'tagBg', 'tagInk', 'crumbInk', 'skeletonBase', 'skeletonShine',
]);

const tokenToField = {
  bg: 'bg',
  ink: 'ink',
  'ink-2': 'ink2',
  'ink-3': 'ink3',
  accent: 'accent',
  'accent-ink': 'accentInk',
  'accent-2': 'accent2',
  surface: 'surface',
  'surface-solid': 'surfaceSolid',
  'card-bg': 'cardBg',
  'card-border': 'cardBorder',
  'card-radius': 'cardRadius',
  'card-shadow': 'cardShadow',
  'card-shadow-hover': 'cardShadowHover',
  'media-ratio': 'mediaRatio',
  'media-overlay': 'mediaOverlay',
  'tag-bg': 'tagBg',
  'tag-ink': 'tagInk',
  'crumb-ink': 'crumbInk',
  'skeleton-base': 'skeletonBase',
  'skeleton-shine': 'skeletonShine',
} as const;

export const DEFAULT_LIGHT_PALETTE = lightDefaults;
export const DEFAULT_DARK_PALETTE = darkDefaults;

/** Palette extracted from Reference Image 4 (Exhibition Paper + Ochre Gold & Slate Blue). */
export const GALLERY_SLATE_TOKENS: ThemeTokens = {
  cardStyle: 'editorial',
  light: {
    bg: '#f2efe8',
    ink: '#16181d',
    ink2: '#434852',
    ink3: '#575d68',
    accent: '#3e5d84',
    accentInk: '#ffffff',
    accent2: '#9a6d1f',
    surface: '#fbfaf6',
    surfaceSolid: '#fbfaf6',
    cardBg: '#fbfaf6',
    cardBorder: '#d8d2c5',
    cardRadius: '18px',
    cardShadow: '0 14px 36px -22px rgba(22, 24, 29, .22), 0 2px 6px rgba(22, 24, 29, .04)',
    cardShadowHover: '0 22px 48px -20px rgba(22, 24, 29, .30), 0 6px 14px rgba(22, 24, 29, .07)',
    mediaRatio: '16 / 10',
    mediaOverlay: 'rgba(18, 21, 28, .66)',
    tagBg: '#e5eaf2',
    tagInk: '#284162',
    crumbInk: '#4e545f',
    skeletonBase: '#e6e1d6',
    skeletonShine: '#f4f1ea',
  },
  dark: {
    bg: '#141518',
    ink: '#f5f3ec',
    ink2: '#c2c6d0',
    ink3: '#9aa0ac',
    accent: '#85a7cf',
    accentInk: '#0f141c',
    accent2: '#d7b46a',
    surface: '#1d2026',
    surfaceSolid: '#1d2026',
    cardBg: '#1d2026',
    cardBorder: '#2d323c',
    cardRadius: '18px',
    cardShadow: '0 18px 44px -20px rgba(0, 0, 0, .72), 0 2px 8px rgba(0, 0, 0, .36)',
    cardShadowHover: '0 26px 56px -18px rgba(0, 0, 0, .86), 0 6px 16px rgba(0, 0, 0, .44)',
    mediaRatio: '16 / 10',
    mediaOverlay: 'rgba(10, 12, 16, .74)',
    tagBg: '#26303d',
    tagInk: '#c8d9ee',
    crumbInk: '#9aa0ac',
    skeletonBase: '#20242b',
    skeletonShine: '#2d333d',
  },
};

/** Palette extracted from Reference Image 5 (Van Gogh Saffron Gold & Gallery Ivory on Obsidian). */
export const VAN_GOGH_OCHRE_TOKENS: ThemeTokens = {
  cardStyle: 'editorial',
  light: {
    bg: '#f7f4eb',
    ink: '#191610',
    ink2: '#494235',
    ink3: '#5d5444',
    accent: '#8b6209',
    accentInk: '#ffffff',
    accent2: '#2a4a82',
    surface: '#fffdf8',
    surfaceSolid: '#fffdf8',
    cardBg: '#fffdf8',
    cardBorder: '#dfd6bf',
    cardRadius: '16px',
    cardShadow: '0 14px 36px -22px rgba(25, 22, 16, .20), 0 2px 6px rgba(25, 22, 16, .04)',
    cardShadowHover: '0 22px 48px -20px rgba(25, 22, 16, .30), 0 6px 16px rgba(25, 22, 16, .08)',
    mediaRatio: '16 / 10',
    mediaOverlay: 'rgba(20, 17, 11, .68)',
    tagBg: '#efe5cb',
    tagInk: '#543c08',
    crumbInk: '#5d5444',
    skeletonBase: '#ebe4d2',
    skeletonShine: '#f9f6ee',
  },
  dark: {
    bg: '#141310',
    ink: '#f6f3ea',
    ink2: '#cac3b3',
    ink3: '#a39b89',
    accent: '#d8ab3e',
    accentInk: '#17130a',
    accent2: '#7ca0e0',
    surface: '#1e1c16',
    surfaceSolid: '#1e1c16',
    cardBg: '#1e1c16',
    cardBorder: '#342f24',
    cardRadius: '16px',
    cardShadow: '0 18px 46px -20px rgba(0, 0, 0, .74), 0 2px 8px rgba(0, 0, 0, .38)',
    cardShadowHover: '0 26px 56px -18px rgba(0, 0, 0, .88), 0 6px 16px rgba(0, 0, 0, .46)',
    mediaRatio: '16 / 10',
    mediaOverlay: 'rgba(12, 10, 6, .76)',
    tagBg: '#2c261a',
    tagInk: '#efd48b',
    crumbInk: '#a39b89',
    skeletonBase: '#232018',
    skeletonShine: '#312d22',
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isSafeCssValue(value: unknown, field: keyof Palette): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 140) return false;
  if (/[;{}\\<>]|url\(|expression\(|javascript:/i.test(trimmed)) return false;
  if (HEX_COLOR_FIELDS.has(field)) return /^#[\da-f]{6}$/i.test(trimmed);
  if (field === 'cardRadius') return /^\d+(?:\.\d+)?(px|rem|em)$/.test(trimmed);
  if (field === 'mediaRatio') return /^\d+(?:\s*\/\s*\d+)?$|^\d+(?:\.\d+)?$/.test(trimmed);
  return true;
}

function parsePalette(value: unknown, fallback: Palette): Palette {
  if (!isRecord(value)) return fallback;
  const palette = { ...fallback };
  for (const [key, field] of Object.entries(tokenToField) as Array<[keyof typeof tokenToField, keyof Palette]>) {
    const raw = value[key] ?? value[field];
    if (isSafeCssValue(raw, field)) {
      palette[field] = HEX_COLOR_FIELDS.has(field) ? raw.trim().toLowerCase() : raw.trim();
    }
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
  const props = [
    '--bg', '--ink', '--ink-2', '--ink-3', '--accent', '--accent-ink', '--accent-2',
    '--surface', '--surface-solid', '--card-bg', '--card-border', '--card-radius',
    '--card-shadow', '--card-shadow-hover', '--media-ratio', '--media-overlay',
    '--tag-bg', '--tag-ink', '--crumb-ink', '--skeleton-base', '--skeleton-shine',
    '--line', '--dot', '--accent-soft',
  ];
  if (!tokens) {
    for (const property of props) root.style.removeProperty(property);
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
  root.style.setProperty('--accent-2', palette.accent2);
  root.style.setProperty('--surface', rgba(palette.surface, 0.88));
  root.style.setProperty('--surface-solid', palette.surfaceSolid);
  root.style.setProperty('--card-bg', palette.cardBg);
  root.style.setProperty('--card-border', palette.cardBorder);
  root.style.setProperty('--card-radius', palette.cardRadius);
  root.style.setProperty('--card-shadow', palette.cardShadow);
  root.style.setProperty('--card-shadow-hover', palette.cardShadowHover);
  root.style.setProperty('--media-ratio', palette.mediaRatio);
  root.style.setProperty('--media-overlay', palette.mediaOverlay);
  root.style.setProperty('--tag-bg', palette.tagBg);
  root.style.setProperty('--tag-ink', palette.tagInk);
  root.style.setProperty('--crumb-ink', palette.crumbInk);
  root.style.setProperty('--skeleton-base', palette.skeletonBase);
  root.style.setProperty('--skeleton-shine', palette.skeletonShine);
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
    'accent-2': palette.accent2,
    surface: palette.surface,
    'surface-solid': palette.surfaceSolid,
    'card-bg': palette.cardBg,
    'card-border': palette.cardBorder,
    'card-radius': palette.cardRadius,
    'card-shadow': palette.cardShadow,
    'card-shadow-hover': palette.cardShadowHover,
    'media-ratio': palette.mediaRatio,
    'media-overlay': palette.mediaOverlay,
    'tag-bg': palette.tagBg,
    'tag-ink': palette.tagInk,
    'crumb-ink': palette.crumbInk,
    'skeleton-base': palette.skeletonBase,
    'skeleton-shine': palette.skeletonShine,
  });
  return {
    light: serialize(tokens.light),
    dark: serialize(tokens.dark),
    cardStyle: normalizeCardStyle(tokens.cardStyle),
  };
}
