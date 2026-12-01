export type CardStyleId = 'editorial' | 'overlay' | 'bento-pill' | 'spotlight';

export const CARD_LAYOUTS: Array<{ id: CardStyleId; name: string; summary: string }> = [
  { id: 'editorial', name: 'Editorial Showcase', summary: 'Framed cover image, title, summary, metrics, and pill CTA' },
  { id: 'overlay', name: 'Immersive Overlay', summary: 'Full-bleed artwork with frosted glass CTA and bottom stats' },
  { id: 'bento-pill', name: 'Bento Capsule', summary: 'Top tag pill, rounded hero visual, and capsule footer bar' },
  { id: 'spotlight', name: 'Modular Spotlight', summary: 'Tag pill with accent thumbnail, display panel, and hero stat' },
];

/** Normalizes any stored theme cardStyle value to a supported card template ID. */
export function normalizeCardStyle(style: string | undefined): CardStyleId {
  return CARD_LAYOUTS.some((item) => item.id === style) ? (style as CardStyleId) : 'editorial';
}
