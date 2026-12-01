import { describe, expect, it } from 'vitest';
import { isValidProjectSlug, slugifyProjectTitle } from '../../src/admin/project-form';

describe('project form slug helpers', () => {
  it('creates a lowercase hyphenated slug from a project title', () => {
    expect(slugifyProjectTitle('Apex Infinity')).toBe('apex-infinity');
    expect(slugifyProjectTitle('React & 3D Studio!')).toBe('react-3d-studio');
  });

  it('accepts URL-safe slugs and rejects a full website URL', () => {
    expect(isValidProjectSlug('apex-infinity')).toBe(true);
    expect(isValidProjectSlug('https://apex-infinity.example')).toBe(false);
  });
});
