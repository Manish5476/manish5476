import { describe, expect, it } from 'vitest';
import {
  extractGitHubUsername,
  extractGitHubUsernames,
  extractLeetCodeUsername,
} from '../../src/lib/developerStats';

describe('developerStats URL parsing', () => {
  it('extracts valid GitHub usernames from URLs and deduplicates multi-account configs', () => {
    expect(extractGitHubUsername('https://github.com/Manish5476')).toBe('Manish5476');
    expect(extractGitHubUsername('https://github.com/WonderLust-dev/')).toBe('WonderLust-dev');
    expect(extractGitHubUsername('https://gitlab.com/someone')).toBeNull();

    expect(
      extractGitHubUsernames({
        github: 'https://github.com/Manish5476',
        custom: [
          { label: 'Labs GitHub', url: 'https://github.com/WonderLust-dev' },
          { label: 'Duplicate', url: 'https://github.com/manish5476' },
          { label: 'LinkedIn', url: 'https://linkedin.com/in/manish' },
        ],
      }),
    ).toEqual(['Manish5476', 'WonderLust-dev']);
  });

  it('extracts LeetCode usernames from dedicated or custom link entries', () => {
    expect(extractLeetCodeUsername({ leetcode: 'https://leetcode.com/u/manish_singh/' })).toBe('manish_singh');
    expect(
      extractLeetCodeUsername({
        custom: [{ label: 'LeetCode', url: 'https://leetcode.com/coder99' }],
      }),
    ).toBe('coder99');
    expect(extractLeetCodeUsername({ github: 'https://github.com/Manish5476' })).toBeNull();
  });
});
