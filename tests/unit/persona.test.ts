import { describe, expect, it } from 'vitest';
import { orderByPinned, resolvePersona } from '../../src/lib/persona';
import type { Persona } from '../../src/types';

const personas: Persona[] = [
  {
    slug: 'engineer',
    label: 'Engineer',
    headline: 'Engineer',
    subheadline: '',
    bio: '',
    pinned_project_slugs: [],
    section_order: [],
    is_published: true,
  },
  {
    slug: 'draft',
    label: 'Draft',
    headline: 'Draft',
    subheadline: '',
    bio: '',
    pinned_project_slugs: [],
    section_order: [],
    is_published: false,
  },
];

describe('resolvePersona', () => {
  it('uses a published requested persona and falls back to the first published persona', () => {
    expect(resolvePersona('engineer', personas)?.slug).toBe('engineer');
    expect(resolvePersona('draft', personas)?.slug).toBe('engineer');
  });

  it('does not resolve a published persona after its expiry', () => {
    const expiredPersona = { ...personas[0], expires_at: '2000-01-01T00:00:00.000Z' };
    expect(resolvePersona('engineer', [expiredPersona, personas[1]])).toBeUndefined();
  });

  it('uses the configured active persona when no published slug was requested', () => {
    const activePersona = { ...personas[0], id: 'active-id' };
    expect(resolvePersona(undefined, [personas[1], activePersona], 'active-id')?.slug)
      .toBe('engineer');
  });
});

describe('orderByPinned', () => {
  it('moves pinned slugs to the front in their configured order without mutating input', () => {
    const projects = [{ slug: 'other' }, { slug: 'second' }, { slug: 'first' }];
    expect(orderByPinned(projects, ['first', 'second']).map((project) => project.slug))
      .toEqual(['first', 'second', 'other']);
    expect(projects.map((project) => project.slug)).toEqual(['other', 'second', 'first']);
  });
});
