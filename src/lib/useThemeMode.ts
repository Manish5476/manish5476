import { useEffect, useState } from 'react';
import { applyTheme, type Theme, type ThemeTokens } from './theme';
import type { Persona, PortfolioContent } from '../types';

function readInitialDarkMode(): boolean {
  try {
    const saved = localStorage.getItem('portfolio-theme');
    if (saved === 'dark' || saved === 'light') return saved === 'dark';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  } catch {
    return false;
  }
}

export function resolveActiveTheme(content: PortfolioContent, persona?: Persona): Theme | undefined {
  return (
    content.themes.find((theme) => theme.id === (persona?.theme_id ?? content.config.active_theme_id)) ??
    content.themes[0]
  );
}

export function useThemeMode(tokens: ThemeTokens | undefined) {
  const [dark, setDark] = useState(readInitialDarkMode);

  useEffect(() => {
    applyTheme(tokens, dark);
    try {
      localStorage.setItem('portfolio-theme', dark ? 'dark' : 'light');
    } catch {
      // Theme preference remains usable when storage is unavailable.
    }
  }, [dark, tokens]);

  return [dark, () => setDark((value) => !value)] as const;
}
