export type HeroLayoutId = 'spatial' | 'orbital' | 'agency' | 'bento' | 'split-card';

export const HERO_LAYOUTS: Array<{ id: HeroLayoutId; name: string; summary: string }> = [
  { id: 'spatial', name: 'Spatial Studio', summary: 'Split hero with interactive 3D tilt & flip identity card' },
  { id: 'orbital', name: 'Editorial Orbital', summary: 'Centered editorial headline with floating highlight cards' },
  { id: 'agency', name: 'Bold Spotlight', summary: 'High-impact split hero with portfolio stats and focus pills' },
  { id: 'bento', name: 'Bento Grid', summary: 'Modular tile mosaic with live clock, status, and quick links' },
  { id: 'split-card', name: 'Split Showcase', summary: 'Featured project stack alongside a calm editorial panel' },
];

/** Normalizes any stored `themes.layout` value to a supported hero template ID. */
export function normalizeHeroLayout(layout: string | undefined): HeroLayoutId {
  return HERO_LAYOUTS.some((item) => item.id === layout) ? (layout as HeroLayoutId) : 'spatial';
}
