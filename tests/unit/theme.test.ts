import { describe, expect, it } from 'vitest';
import { contrastRatio, normalizeThemeTokens, themeTokensToJson } from '../../src/lib/theme';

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
});
