import 'dotenv/config';

const owner = process.env.SEED_GITHUB_OWNER?.trim() || 'Manish5476';
const limit = Math.max(1, Number.parseInt(process.env.SEED_GITHUB_LIMIT || '12', 10));
const write = process.argv.includes('--write');

const supabaseUrl = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SUPABASE_SECRET_KEY?.trim();
const githubToken = process.env.GITHUB_TOKEN?.trim() || process.env.GH_REPOSITORIES_TOKEN?.trim();

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function titleFromRepo(repoName) {
  return repoName
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .trim();
}

function plainTextMarkdown(markdown) {
  return markdown
    .replace(/```[^]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_~`>#|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanReadme(readme) {
  if (!readme) return '';
  const text = plainTextMarkdown(readme);
  return text.split(/(?<=[.!?])\s+/).slice(0, 3).join(' ').slice(0, 320);
}

async function githubJson(url) {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'ManishPortfolioSeeder',
      ...(githubToken ? { Authorization: `Bearer ${githubToken}` } : {}),
    },
  });
  if (!response.ok) throw new Error(`GitHub request failed (${response.status}): ${await response.text()}`);
  return response.json();
}

async function loadRepositories() {
  const repos = await githubJson(`https://api.github.com/users/${encodeURIComponent(owner)}/repos?sort=pushed&direction=desc&per_page=100&type=owner`);

  return repos
    .filter((repo) => !repo.fork && !repo.archived && !repo.private)
    .filter((repo) => !['manish5476', `${owner.toLowerCase()}.github.io`].includes(repo.name.toLowerCase()))
    .sort((a, b) => new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime())
    .slice(0, limit);
}

async function loadReadme(repo) {
  try {
    const data = await githubJson(`https://api.github.com/repos/${owner}/${repo.name}/readme`);
    if (typeof data.content !== 'string') return '';
    const encoded = data.content.replace(/\n/g, '');
    const bytes = Buffer.from(encoded, 'base64');
    return cleanReadme(bytes.toString('utf8'));
  } catch {
    return '';
  }
}

async function buildProject(repo, index) {
  const readme = await loadReadme(repo);
  const year = Number(repo.pushed_at?.slice(0, 4)) || null;
  const topics = Array.isArray(repo.topics) ? repo.topics : [];
  const techStack = [...new Set([
    repo.language,
    ...topics.slice(0, 6),
  ].filter((item) => typeof item === 'string' && item.trim()))];
  const tier = index < 3 ? 'flagship' : index < 8 ? 'shipped' : 'lab';
  const tagline = repo.description?.trim() || readme || `A ${repo.language || 'software'} project built and maintained by ${owner}.`;

  return {
    slug: slugify(repo.name),
    title: titleFromRepo(repo.name),
    tagline: tagline.slice(0, 280),
    kind: 'project',
    tier,
    status: repo.homepage ? 'live' : 'in_development',
    role: 'Developer',
    category: repo.language || 'Software',
    year,
    team_size: null,
    users_count: null,
    tech_stack: techStack,
    metrics: [],
    cover_url: null,
    gallery_urls: [],
    case_study_md: readme ? `## Overview\n\n${readme}\n\n## Repository\n\nSource code and implementation details: ${repo.html_url}` : `## Repository\n\n${repo.html_url}`,
    architecture_md: null,
    retrospective_md: null,
    live_url: repo.homepage?.startsWith('http') ? repo.homepage : null,
    repo_url: repo.html_url,
    is_visible: true,
    sort_order: index,
  };
}

async function supabaseRequest(path, options = {}) {
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!response.ok) throw new Error(`Supabase request failed (${response.status}): ${await response.text()}`);
  return response;
}

async function loadExistingSlugs() {
  const response = await supabaseRequest('projects?select=slug');
  const rows = await response.json();
  return new Set(rows.map((row) => row.slug));
}

const repositories = await loadRepositories();
const projects = [];
for (let index = 0; index < repositories.length; index += 1) {
  projects.push(await buildProject(repositories[index], index));
}

console.log(`Found ${repositories.length} GitHub repositories for ${owner}.`);
for (const project of projects) {
  console.log(`- ${project.title} (${project.slug}) — ${project.tech_stack.join(', ') || 'No language listed'}`);
}

if (!write) {
  console.log('\nDry run complete. Re-run with --write to insert missing projects.');
  process.exit(0);
}

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) to seed Supabase.');
}

const existing = await loadExistingSlugs();
const missing = projects.filter((project) => !existing.has(project.slug));
if (!missing.length) {
  console.log('\nNo missing projects to insert.');
  process.exit(0);
}

await supabaseRequest('projects', {
  method: 'POST',
  headers: { Prefer: 'return=minimal' },
  body: JSON.stringify(missing),
});

console.log(`\nInserted ${missing.length} new project(s); existing slugs were left unchanged.`);
