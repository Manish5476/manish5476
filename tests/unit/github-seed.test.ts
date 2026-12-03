import { describe, expect, it } from 'vitest';
import {
  extractReadmeTagline,
  formatRepoTitle,
  normalizeHttpUrl,
  slugifyRepoName,
} from '../../scripts/seed-github-projects.mjs';

describe('github project seeder helpers', () => {
  it('normalizes repository names into valid slugs and readable titles', () => {
    expect(slugifyRepoName('TripSplit_App.v2')).toBe('tripsplit-app-v2');
    expect(slugifyRepoName('---')).toBe('project');
    expect(formatRepoTitle('apex-infinity')).toBe('Apex Infinity');
    expect(formatRepoTitle('TripSplit')).toBe('TripSplit');
  });

  it('validates HTTP(S) URLs and extracts concise README taglines', () => {
    expect(normalizeHttpUrl('example.com/demo')).toBe('https://example.com/demo');
    expect(normalizeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(
      extractReadmeTagline('# My App\n\n[![CI](https://badge)]\n\nSplit travel expenses with **[friends](https://example.com)** seamlessly.\n\n## Features'),
    ).toBe('Split travel expenses with friends seamlessly.');
  });
});
