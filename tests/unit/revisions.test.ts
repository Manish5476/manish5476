import { describe, expect, it } from 'vitest';
import { buildRestorePayload } from '../../src/lib/revisions';
import type { Json } from '../../src/lib/database.types';

describe('buildRestorePayload', () => {
  it('keeps only whitelisted content columns from a valid revision snapshot', () => {
    const snapshot: Json = {
      id: 'project-id',
      slug: 'project-one',
      title: 'Project One',
      created_at: '2026-01-01T00:00:00Z',
      unexpected: 'discarded',
    };
    expect(buildRestorePayload('projects', 'project-id', snapshot)).toEqual({
      id: 'project-id',
      slug: 'project-one',
      title: 'Project One',
    });
  });

  it('supports blog_posts revisions and strips non-content columns', () => {
    const snapshot: Json = {
      id: 'post-1',
      slug: 'notes-on-systems',
      title: 'Notes on Systems',
      excerpt: 'Short note',
      body_md: '## Hello',
      is_published: true,
      created_at: '2026-01-01T00:00:00Z',
    };
    expect(buildRestorePayload('blog_posts', 'post-1', snapshot)).toEqual({
      id: 'post-1',
      slug: 'notes-on-systems',
      title: 'Notes on Systems',
      excerpt: 'Short note',
      body_md: '## Hello',
      is_published: true,
    });
  });

  it('rejects unsupported tables, mismatched IDs, and missing required fields', () => {
    const snapshot: Json = { id: 'row-1', slug: 'role-one' };
    expect(buildRestorePayload('inquiries', 'row-1', snapshot)).toBeNull();
    expect(buildRestorePayload('personas', 'other-id', snapshot)).toBeNull();
    expect(buildRestorePayload('personas', 'row-1', snapshot)).toBeNull();
  });
});
