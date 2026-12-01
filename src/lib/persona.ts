import type { Persona } from '../types';

export function resolvePersona(
  requestedSlug: string | undefined,
  personas: Persona[],
  activePersonaId?: string | null,
): Persona | undefined {
  const live = (persona: Persona) =>
    persona.is_published &&
    (!persona.expires_at || Date.parse(persona.expires_at) > Date.now());
  const available = personas.filter(live);
  return (
    available.find((persona) => persona.slug === requestedSlug) ??
    available.find((persona) => persona.id === activePersonaId) ??
    available[0]
  );
}

export function orderByPinned<T extends { slug: string }>(items: T[], pinned: string[]): T[] {
  const rank = new Map(pinned.map((slug, index) => [slug, index]));
  return [...items].sort(
    (left, right) => (rank.get(left.slug) ?? Number.MAX_SAFE_INTEGER) -
      (rank.get(right.slug) ?? Number.MAX_SAFE_INTEGER),
  );
}
