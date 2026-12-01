export type MatchSkill = { id: string; name: string };
export type MatchProject = { id: string; slug: string; title: string; tagline: string | null; tech_stack: string[] };
export type MatchExperience = { role: string; company: string; tags: string[]; bullets: string[] };

export type JobMatchReport = {
  score: number;
  jobKeywords: string[];
  matchedKeywords: string[];
  gaps: string[];
  suggestedSkillIds: string[];
  topProjects: Array<{ project: MatchProject; matchingKeywords: string[] }>;
};

const vocabulary = [
  'accessibility', 'agile', 'ai', 'android', 'angular', 'api', 'aws', 'azure', 'bash',
  'ci/cd', 'cloud', 'css', 'database', 'docker', 'dotnet', 'express', 'firebase', 'gcp',
  'git', 'github actions', 'go', 'graphql', 'html', 'java', 'javascript', 'jest', 'kotlin',
  'kubernetes', 'linux', 'machine learning', 'microservices', 'mongodb', 'mysql', 'nextjs',
  'nodejs', 'oracle cloud', 'postgresql', 'product management', 'project management',
  'python', 'react', 'react native', 'redis', 'rest', 'rust', 'scrum', 'security',
  'sql', 'supabase', 'swift', 'tailwindcss', 'testing', 'typescript', 'ui/ux', 'vite',
  'vue', 'web performance',
];

const aliases: Record<string, string> = {
  'amazon web services': 'aws',
  'continuous integration': 'ci/cd',
  'continuous deployment': 'ci/cd',
  'c sharp': 'dotnet',
  'dot net': 'dotnet',
  'github actions': 'github actions',
  'google cloud': 'gcp',
  'google cloud platform': 'gcp',
  'js': 'javascript',
  'machine-learning': 'machine learning',
  'next.js': 'nextjs',
  'node.js': 'nodejs',
  'node js': 'nodejs',
  'postgres': 'postgresql',
  'postgresql': 'postgresql',
  'react.js': 'react',
  'reactjs': 'react',
  'react-native': 'react native',
  'reactnative': 'react native',
  'ts': 'typescript',
  'typescript': 'typescript',
};

function normalizeText(value: string): string {
  let normalized = value.toLowerCase();
  for (const [alias, canonical] of Object.entries(aliases).sort(([left], [right]) => right.length - left.length)) {
    const aliasPattern = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\ /g, '\\s+');
    normalized = normalized.replace(new RegExp(`(^|[^a-z0-9])${aliasPattern}(?=$|[^a-z0-9])`, 'g'), `$1${canonical}`);
  }
  return ` ${normalized.replace(/[^a-z0-9]+/g, ' ').trim()} `;
}

function canonicalize(value: string): string {
  const normalized = value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return aliases[normalized] ?? normalized;
}

function present(text: string, term: string): boolean {
  return text.includes(` ${normalizeText(term).trim()} `);
}

export function matchJobDescription(
  description: string,
  skills: MatchSkill[],
  projects: MatchProject[],
  experiences: MatchExperience[],
): JobMatchReport {
  const jobText = normalizeText(description);
  const portfolioText = normalizeText([
    ...skills.map((skill) => skill.name),
    ...projects.flatMap((project) => [project.title, project.tagline ?? '', ...project.tech_stack]),
    ...experiences.flatMap((experience) => [experience.role, experience.company, ...experience.tags, ...experience.bullets]),
  ].join(' '));
  const candidateTerms = new Map<string, string>();
  for (const term of [...vocabulary, ...skills.map((skill) => skill.name), ...projects.flatMap((project) => project.tech_stack), ...experiences.flatMap((experience) => experience.tags)]) {
    const canonical = canonicalize(term);
    if (canonical && present(jobText, term)) candidateTerms.set(canonical, canonical);
  }
  const jobKeywords = [...candidateTerms.keys()].sort();
  const matchedKeywords = jobKeywords.filter((term) => present(portfolioText, term));
  const gaps = jobKeywords.filter((term) => !present(portfolioText, term));
  const suggestedSkillIds = skills
    .filter((skill) => jobKeywords.includes(canonicalize(skill.name)))
    .map((skill) => skill.id);
  const topProjects = projects
    .map((project) => {
      const source = normalizeText([project.title, project.tagline ?? '', ...project.tech_stack].join(' '));
      const matchingKeywords = jobKeywords.filter((term) => present(source, term));
      return { project, matchingKeywords };
    })
    .filter((item) => item.matchingKeywords.length > 0)
    .sort((left, right) => right.matchingKeywords.length - left.matchingKeywords.length || left.project.title.localeCompare(right.project.title))
    .slice(0, 5);

  return {
    score: jobKeywords.length ? Math.round((matchedKeywords.length / jobKeywords.length) * 100) : 0,
    jobKeywords,
    matchedKeywords,
    gaps,
    suggestedSkillIds,
    topProjects,
  };
}
