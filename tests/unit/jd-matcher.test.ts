import { describe, expect, it } from 'vitest';
import { matchJobDescription } from '../../src/lib/jd-matcher';

const skills = [
  { id: 'react-id', name: 'React' },
  { id: 'typescript-id', name: 'TypeScript' },
];
const projects = [
  { id: 'one', slug: 'app-one', title: 'Project One', tagline: 'A web product', tech_stack: ['React', 'TypeScript', 'PostgreSQL'] },
  { id: 'two', slug: 'app-two', title: 'Project Two', tagline: 'Mobile app', tech_stack: ['React Native'] },
];
const experiences = [{ role: 'Developer', company: 'Studio', tags: ['AWS'], bullets: ['Built React applications'] }];

describe('matchJobDescription', () => {
  it('normalizes common aliases and reports matched skills and honest gaps', () => {
    const report = matchJobDescription('ReactJS and TS; PostgreSQL, Kubernetes, and Node.js required.', skills, projects, experiences);
    expect(report.matchedKeywords).toContain('react');
    expect(report.matchedKeywords).toContain('typescript');
    expect(report.matchedKeywords).toContain('postgresql');
    expect(report.gaps).toContain('kubernetes');
    expect(report.gaps).toContain('nodejs');
    expect(report.suggestedSkillIds).toEqual(['react-id', 'typescript-id']);
    expect(report.score).toBe(60);
  });

  it('ranks projects only from matching recorded technologies', () => {
    const report = matchJobDescription('React Native and TypeScript', skills, projects, experiences);
    expect(report.topProjects.map(({ project }) => project.slug)).toEqual(['app-one', 'app-two']);
    expect(report.topProjects[0].matchingKeywords).toEqual(['react', 'typescript']);
  });

  it('does not assign a positive score when the description has no recognized skills', () => {
    const report = matchJobDescription('A highly motivated team player.', skills, projects, experiences);
    expect(report.jobKeywords).toEqual([]);
    expect(report.score).toBe(0);
    expect(report.suggestedSkillIds).toEqual([]);
  });
});
