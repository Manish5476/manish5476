import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { createClient } from '@supabase/supabase-js';

function showHelp() {
  console.log(`
GitHub -> Supabase Portfolio Project & Skills Seeder

Required environment variables (in .env or shell):
  VITE_SUPABASE_URL              Supabase project URL
  VITE_SUPABASE_PUBLISHABLE_KEY  Supabase publishable/anon key
  GITHUB_TOKEN                   GitHub Personal Access Token (repo read scope for private repos)

And either:
  ADMIN_EMAIL + ADMIN_PASSWORD   Your Supabase Admin login (temporary, recommended)
  or SUPABASE_SERVICE_ROLE_KEY   Supabase service role key

Optional flags:
  --dry-run                Fetch & preview projects without writing to Supabase
  --include-forks          Include forked repositories (default: skipped)
  --publish-private        Make all private repos visible immediately (default: drafts)
  --publish-hosted-private Make private repos WITH a live hosted URL visible (keeps repo_url null)
  --keep-private-repo-url  Store GitHub repo_url even on private repos (default: null)
  --exclude-static-html    Keep HTML/CSS-only mini pages as drafts unless highlighted
  --slug-suffix=TAG        Suffix to append when a slug collides with another repo
  --sync-skills            Sync verified skills from repo languages & package.json deps
  --overwrite              Overwrite customized fields on existing slugs
  --only=a,b               Comma-separated repo names or slugs to sync
  --help                   Show this help message
`);
}

const NOISE_LANGUAGES = new Set([
  'nix',
  'batchfile',
  'powershell',
  'routeros script',
  'shell',
  'makefile',
  'procfile',
  'ejs',
  'pug',
]);

const PACKAGE_TECH_MAP = [
  ['@google/genai', 'Gemini AI API', 'AI & LLM'],
  ['@google/generative-ai', 'Gemini AI API', 'AI & LLM'],
  ['openai', 'OpenAI API', 'AI & LLM'],
  ['@anthropic-ai/sdk', 'Claude API', 'AI & LLM'],
  ['ai', 'Vercel AI SDK', 'AI & LLM'],
  ['langchain', 'LangChain', 'AI & LLM'],
  ['@langchain/core', 'LangChain', 'AI & LLM'],
  ['@angular/core', 'Angular', 'Frontend'],
  ['next', 'Next.js', 'Frontend'],
  ['react', 'React', 'Frontend'],
  ['react-native', 'React Native', 'Mobile'],
  ['expo', 'Expo', 'Mobile'],
  ['vite', 'Vite', 'Frontend'],
  ['tailwindcss', 'Tailwind CSS', 'Frontend'],
  ['typescript', 'TypeScript', 'Languages'],
  ['rxjs', 'RxJS', 'Frontend'],
  ['primeng', 'PrimeNG', 'Frontend'],
  ['ag-grid-community', 'AG Grid', 'Frontend'],
  ['chart.js', 'Chart.js', 'Frontend'],
  ['recharts', 'Recharts', 'Frontend'],
  ['electron', 'Electron', 'Desktop & Mobile'],
  ['@supabase/supabase-js', 'Supabase', 'Backend & Databases'],
  ['express', 'Express', 'Backend & APIs'],
  ['mongoose', 'MongoDB', 'Backend & Databases'],
  ['mongodb', 'MongoDB', 'Backend & Databases'],
  ['pg', 'PostgreSQL', 'Backend & Databases'],
  ['prisma', 'Prisma', 'Backend & Databases'],
  ['drizzle-orm', 'Drizzle ORM', 'Backend & Databases'],
  ['redis', 'Redis', 'Backend & Databases'],
  ['ioredis', 'Redis', 'Backend & Databases'],
  ['jsonwebtoken', 'JWT Auth', 'Backend & APIs'],
  ['bcryptjs', 'Auth & Security', 'Backend & APIs'],
  ['socket.io', 'Socket.io', 'Backend & APIs'],
  ['socket.io-client', 'Socket.io', 'Backend & APIs'],
  ['cloudinary', 'Cloudinary', 'Cloud & DevOps'],
  ['nodemailer', 'Nodemailer', 'Backend & APIs'],
  ['firebase', 'Firebase', 'Backend & Databases'],
  ['@tanstack/react-query', 'React Query', 'Frontend'],
  ['three', 'Three.js', 'Frontend'],
  ['zod', 'Zod', 'Languages'],
];

const LANGUAGE_CATEGORY_MAP = {
  TypeScript: 'Languages',
  JavaScript: 'Languages',
  Python: 'Languages',
  Kotlin: 'Mobile',
  Swift: 'Mobile',
  Go: 'Languages',
  Ruby: 'Languages',
  PLpgSQL: 'Backend & Databases',
  Dockerfile: 'Cloud & DevOps',
  HTML: 'Frontend',
  CSS: 'Frontend',
  SCSS: 'Frontend',
};

export function slugifyRepoName(value) {
  const slug = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 90);
  return slug || 'project';
}

export function formatRepoTitle(name) {
  const raw = String(name || '').trim();
  if (!raw) return 'Untitled Project';
  const words = raw.split(/[-_]+/).filter(Boolean);
  if (words.length <= 1 && /[A-Z]/.test(raw)) return raw;
  return words
    .map((word) => (/[A-Z]/.test(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

function cleanPgText(value) {
  if (typeof value !== 'string') return null;
  // Strip null bytes and invalid UTF-16 surrogates rejected by PostgreSQL
  let result = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 0) continue;
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        result += value[i] + value[i + 1];
        i += 1;
      }
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) continue;
    result += value[i];
  }
  const normalized = result.replace(/\\u0000/gi, '').trim();
  return normalized || null;
}

export function normalizeHttpUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.includes('.')) return null;
    if (parsed.hostname.toLowerCase() === 'github.com' && parsed.pathname.split('/').filter(Boolean).length <= 1) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function extractReadmeTagline(readmeMd) {
  if (typeof readmeMd !== 'string' || !readmeMd.trim()) return null;
  const lines = readmeMd.split(/\r?\n/);
  const buffer = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (buffer.length > 0) break;
      continue;
    }
    if (/^(#|!\[|<img|<p\s|<div|<a\s+href=|\[!\[|```|---+|===+)/i.test(trimmed)) continue;
    const cleaned = trimmed
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[`*_~]/g, '')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (cleaned.length >= 18) buffer.push(cleaned);
    if (buffer.join(' ').length >= 220) break;
  }
  const summary = buffer.join(' ').replace(/\s+/g, ' ').trim();
  if (!summary) return null;
  return summary.length > 260 ? `${summary.slice(0, 257).trimEnd()}...` : summary;
}

async function githubFetch(path, token, raw = false) {
  return fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'CareerEnginePortfolioSeeder/1.0',
    },
  });
}

async function fetchAllOwnedRepos(token) {
  const repos = [];
  for (let page = 1; page <= 10; page += 1) {
    const res = await githubFetch(
      `/user/repos?visibility=all&affiliation=owner&sort=updated&direction=desc&per_page=100&page=${page}`,
      token,
    );
    if (!res.ok) {
      throw new Error(`GitHub API /user/repos failed with HTTP ${res.status}`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch)) throw new Error('Unexpected GitHub /user/repos payload.');
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

function detectDepsFromPackageJson(pkgText) {
  try {
    const pkg = JSON.parse(pkgText);
    const deps = {
      ...(pkg?.dependencies && typeof pkg.dependencies === 'object' ? pkg.dependencies : {}),
      ...(pkg?.devDependencies && typeof pkg.devDependencies === 'object' ? pkg.devDependencies : {}),
    };
    const depNames = new Set(Object.keys(deps));
    const detected = [];
    for (const [pkgName, label, category] of PACKAGE_TECH_MAP) {
      if (depNames.has(pkgName)) detected.push({ label, category });
    }
    return detected;
  } catch {
    return [];
  }
}

async function fetchRepoDetails(repo, token, skillMap) {
  const [languagesRes, readmeRes, pkgRes, pagesRes, deploymentsRes] = await Promise.all([
    githubFetch(`/repos/${repo.full_name}/languages`, token),
    githubFetch(`/repos/${repo.full_name}/readme`, token, true),
    githubFetch(`/repos/${repo.full_name}/contents/package.json`, token, true),
    repo.has_pages ? githubFetch(`/repos/${repo.full_name}/pages`, token) : Promise.resolve(null),
    githubFetch(`/repos/${repo.full_name}/deployments?per_page=5`, token),
  ]);

  let languages = [];
  if (languagesRes.ok) {
    const langObj = await languagesRes.json();
    if (langObj && typeof langObj === 'object') {
      languages = Object.keys(langObj).filter((lang) => !NOISE_LANGUAGES.has(lang.toLowerCase()));
    }
  }

  for (const lang of languages) {
    const cleanName = lang === 'Dockerfile' ? 'Docker' : lang === 'PLpgSQL' ? 'PostgreSQL' : lang;
    const category = LANGUAGE_CATEGORY_MAP[lang] ?? 'Languages & Tools';
    if (!skillMap.has(cleanName.toLowerCase())) {
      skillMap.set(cleanName.toLowerCase(), { name: cleanName, category, count: 1 });
    } else {
      skillMap.get(cleanName.toLowerCase()).count += 1;
    }
  }

  const pkgDetected = [];
  if (pkgRes.ok) {
    const pkgText = await pkgRes.text();
    for (const item of detectDepsFromPackageJson(pkgText)) {
      pkgDetected.push(item.label);
      const key = item.label.toLowerCase();
      if (!skillMap.has(key)) {
        skillMap.set(key, { name: item.label, category: item.category, count: 1 });
      } else {
        skillMap.get(key).count += 1;
      }
    }
  }

  let readmeMd = null;
  if (readmeRes.ok) {
    const text = await readmeRes.text();
    if (text && text.trim()) readmeMd = text.trim();
  }

  let liveUrl = normalizeHttpUrl(repo.homepage);
  if (!liveUrl && pagesRes && pagesRes.ok) {
    const pagesData = await pagesRes.json();
    liveUrl = normalizeHttpUrl(pagesData?.html_url);
  }
  if (!liveUrl && deploymentsRes.ok) {
    const deployments = await deploymentsRes.json();
    if (Array.isArray(deployments)) {
      for (const deployment of deployments) {
        const statusRes = await githubFetch(`/repos/${repo.full_name}/deployments/${deployment.id}/statuses?per_page=3`, token);
        if (!statusRes.ok) continue;
        const statuses = await statusRes.json();
        const active = Array.isArray(statuses)
          ? statuses.find((s) => s?.state === 'success' && normalizeHttpUrl(s?.environment_url))
          : null;
        if (active) {
          liveUrl = normalizeHttpUrl(active.environment_url);
          break;
        }
      }
    }
  }

  const topics = Array.isArray(repo.topics)
    ? repo.topics.filter((t) => typeof t === 'string' && t.trim())
    : [];
  const techStack = [...new Set([...pkgDetected, ...languages, ...topics].filter(Boolean))].slice(0, 12);
  const tagline = (repo.description && repo.description.trim()) || extractReadmeTagline(readmeMd) || null;
  const createdYear = repo.created_at ? new Date(repo.created_at).getUTCFullYear() : null;
  const updatedYear = repo.pushed_at ? new Date(repo.pushed_at).getUTCFullYear() : null;
  const primaryTech = pkgDetected[0] ?? languages[0] ?? topics[0] ?? 'Software';
  const isEmptyRepo = !liveUrl && !readmeMd && techStack.length === 0;

  const metrics = [];
  if (repo.stargazers_count > 0) {
    metrics.push({ label: 'GitHub Stars', value: String(repo.stargazers_count) });
  }
  if (techStack.length > 0) {
    metrics.push({ label: 'Stack', value: `${techStack.length} tools` });
  }
  if (updatedYear) {
    metrics.push({ label: 'Updated', value: String(updatedYear) });
  }

  const caseStudyMd = readmeMd || (techStack.length || liveUrl
    ? [
        '## Overview',
        tagline ? tagline : `${formatRepoTitle(repo.name)} built with ${primaryTech}.`,
        techStack.length ? `\n## Stack\n\n${techStack.map((t) => `- ${t}`).join('\n')}` : '',
        liveUrl ? `\n## Deployment\n\nLive deployment verified at ${liveUrl}.` : '',
      ].filter(Boolean).join('\n\n')
    : null);

  return {
    baseSlug: slugifyRepoName(repo.name),
    title: cleanPgText(formatRepoTitle(repo.name)) ?? 'Untitled Project',
    tagline: cleanPgText(tagline && tagline.length > 300 ? `${tagline.slice(0, 297)}...` : tagline),
    kind: 'project',
    tier: liveUrl ? (repo.private || repo.stargazers_count > 0 || techStack.length >= 4 ? 'flagship' : 'shipped') : 'lab',
    status: repo.archived ? 'archived' : liveUrl ? 'live' : 'in_development',
    role: 'Creator & Full-Stack Engineer',
    category: cleanPgText(formatRepoTitle(primaryTech)) ?? 'Software',
    year: Number.isFinite(createdYear) ? createdYear : null,
    tech_stack: techStack.map((item) => cleanPgText(item)).filter(Boolean),
    metrics,
    case_study_md: cleanPgText(caseStudyMd),
    live_url: liveUrl,
    repo_url: repo.html_url,
    is_private: repo.private === true,
    is_empty: isEmptyRepo,
  };
}

async function run() {
  const args = new Set(process.argv.slice(2));
  if (args.has('--help') || args.has('-h')) {
    showHelp();
    return;
  }

  const dryRun = args.has('--dry-run');
  const includeForks = args.has('--include-forks');
  const publishPrivate = args.has('--publish-private');
  const publishHostedPrivate = args.has('--publish-hosted-private');
  const keepPrivateRepoUrl = args.has('--keep-private-repo-url');
  const excludeStaticHtml = args.has('--exclude-static-html');
  const syncSkills = args.has('--sync-skills');
  const overwrite = args.has('--overwrite');
  const suffixArg = [...args].find((arg) => arg.startsWith('--slug-suffix='));
  const slugSuffix = suffixArg ? slugifyRepoName(suffixArg.slice('--slug-suffix='.length)) : '';
  const onlyArg = [...args].find((arg) => arg.startsWith('--only='));
  const onlyFilter = onlyArg
    ? new Set(onlyArg.slice('--only='.length).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))
    : null;

  const supabaseUrl = process.env.VITE_SUPABASE_URL?.trim();
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const adminEmail = process.env.ADMIN_EMAIL?.trim();
  const adminPassword = process.env.ADMIN_PASSWORD?.trim();
  const githubToken = process.env.GITHUB_TOKEN?.trim();

  if (!githubToken) {
    throw new Error('Missing GITHUB_TOKEN in environment / .env.');
  }
  if (!dryRun && !supabaseUrl) {
    throw new Error('Missing VITE_SUPABASE_URL in environment / .env.');
  }
  if (!dryRun && !serviceRoleKey && (!publishableKey || !adminEmail || !adminPassword)) {
    throw new Error('Provide ADMIN_EMAIL + ADMIN_PASSWORD (and VITE_SUPABASE_PUBLISHABLE_KEY) or SUPABASE_SERVICE_ROLE_KEY.');
  }

  console.log('Fetching repositories from GitHub...');
  const rawRepos = await fetchAllOwnedRepos(githubToken);
  const filteredRepos = rawRepos.filter((repo) => {
    if (!includeForks && repo.fork) return false;
    if (onlyFilter) {
      const slug = slugifyRepoName(repo.name);
      return onlyFilter.has(repo.name.toLowerCase()) || onlyFilter.has(slug);
    }
    return true;
  });

  console.log(`Found ${rawRepos.length} owned repositories; inspecting ${filteredRepos.length} matching repos...`);

  const skillMap = new Map();
  const detailsList = [];
  for (let i = 0; i < filteredRepos.length; i += 6) {
    const slice = filteredRepos.slice(i, i + 6);
    const enriched = await Promise.all(slice.map((repo) => fetchRepoDetails(repo, githubToken, skillMap)));
    detailsList.push(...enriched);
  }

  const usedSlugs = new Set();
  const preparedRows = detailsList.map((item, idx) => {
    let slug = item.baseSlug;
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      slug = `${item.baseSlug.slice(0, 82)}-${suffix}`;
      suffix += 1;
    }
    usedSlugs.add(slug);

    const isHtmlNoteOnly = item.tech_stack.length > 0
      && item.tech_stack.every((t) => t === 'HTML' || t === 'CSS' || t === 'JavaScript')
      && item.tech_stack.length <= 2
      && !/prompts-engineering|screeneerin|manish/i.test(item.baseSlug);
    const visible = item.is_empty || (excludeStaticHtml && isHtmlNoteOnly)
      ? false
      : item.is_private
        ? publishPrivate || (publishHostedPrivate && Boolean(item.live_url))
        : true;
    const isBackendSlug = /backend/i.test(slug);
    const tierScore = item.tier === 'flagship' ? 0 : item.tier === 'shipped' ? 1 : 2;
    const rank = (visible ? 0 : 1000) + tierScore * 200 + (isBackendSlug ? 80 : 0) + idx;

    return {
      slug,
      title: item.title,
      tagline: item.tagline,
      kind: item.kind,
      tier: isBackendSlug && item.tier === 'flagship' ? 'shipped' : item.tier,
      status: item.status,
      role: item.role,
      category: item.category,
      year: item.year,
      tech_stack: item.tech_stack,
      metrics: item.metrics,
      case_study_md: item.case_study_md,
      live_url: item.live_url,
      repo_url: item.is_private && !keepPrivateRepoUrl ? null : item.repo_url,
      is_visible: visible,
      sort_order: rank,
      _isPrivate: item.is_private,
      _sourceRepoUrl: item.repo_url,
    };
  });

  const sortedSkills = [...skillMap.values()]
    .filter((entry) => !NOISE_LANGUAGES.has(entry.name.toLowerCase()))
    .sort((a, b) => b.count - a.count)
    .slice(0, 24);

  const publicCount = preparedRows.filter((row) => !row._isPrivate).length;
  const privateCount = preparedRows.filter((row) => row._isPrivate).length;
  const liveCount = preparedRows.filter((row) => Boolean(row.live_url)).length;
  const visibleCount = preparedRows.filter((row) => row.is_visible).length;

  if (dryRun) {
    console.log(`\nDRY RUN summary: ${preparedRows.length} projects (${publicCount} public, ${privateCount} private, ${liveCount} hosted, ${visibleCount} visible):`);
    for (const row of preparedRows) {
      console.log(`  - [${row._isPrivate ? 'private' : 'public'}/${row.is_visible ? 'visible' : 'draft'}][${row.tier}] ${row.slug} | ${row.title} | stack: ${row.tech_stack.slice(0, 5).join(', ') || 'none'}${row.live_url ? ` | live: ${row.live_url}` : ''}`);
    }
    if (syncSkills) {
      console.log(`\nDetected top skills (${sortedSkills.length}): ${sortedSkills.map((s) => `${s.name} (${s.category})`).join(', ')}`);
    }
    return;
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey || publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let signedIn = false;
  try {
    if (!serviceRoleKey) {
      console.log('Signing into Supabase as admin...');
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: adminEmail,
        password: adminPassword,
      });
      if (authError || !authData.user) {
        throw new Error(`Supabase admin sign-in failed: ${authError?.message ?? 'no user session'}`);
      }
      signedIn = true;
    }

    const { data: existingRows, error: fetchExistingError } = await supabase
      .from('projects')
      .select('slug,repo_url,live_url,tier,status,role,category,cover_url,gallery_urls,is_visible,sort_order');
    if (fetchExistingError) {
      throw new Error(`Unable to read existing projects: ${fetchExistingError.message}`);
    }

    const existingBySlug = new Map((existingRows ?? []).map((row) => [row.slug, row]));
    const takenSlugs = new Set(existingBySlug.keys());
    const payloads = preparedRows.map(({ _isPrivate: _unused, _sourceRepoUrl: sourceRepoUrl, ...row }) => {
      let targetSlug = row.slug;
      let existing = existingBySlug.get(targetSlug);
      const samePublicRepo = existing?.repo_url && sourceRepoUrl
        && existing.repo_url.toLowerCase() === sourceRepoUrl.toLowerCase();
      const sameLiveSite = existing?.live_url && row.live_url
        && existing.live_url.toLowerCase() === row.live_url.toLowerCase();
      const differentExplicitRepo = Boolean(
        existing && existing.repo_url && sourceRepoUrl
        && existing.repo_url.toLowerCase() !== sourceRepoUrl.toLowerCase(),
      );
      const ambiguousPrivateCollision = Boolean(
        existing && slugSuffix && !samePublicRepo && !sameLiveSite,
      );
      if (differentExplicitRepo || ambiguousPrivateCollision) {
        const suffixTag = slugSuffix || 'v2';
        let candidate = `${row.slug.slice(0, 82)}-${suffixTag}`;
        let n = 2;
        while (takenSlugs.has(candidate)) {
          const existingCandidate = existingBySlug.get(candidate);
          const candidateSameLive = existingCandidate?.live_url && row.live_url
            && existingCandidate.live_url.toLowerCase() === row.live_url.toLowerCase();
          if (candidateSameLive) break;
          candidate = `${row.slug.slice(0, 78)}-${suffixTag}-${n++}`;
        }
        targetSlug = candidate;
        existing = existingBySlug.get(targetSlug);
      }
      takenSlugs.add(targetSlug);
      const finalRow = { ...row, slug: targetSlug };
      if (!existing || overwrite) return finalRow;
      return {
        ...finalRow,
        tier: existing.tier || finalRow.tier,
        status: existing.status || finalRow.status,
        role: existing.role || finalRow.role,
        category: existing.category || finalRow.category,
        cover_url: existing.cover_url ?? null,
        gallery_urls: existing.gallery_urls ?? [],
        is_visible: existing.is_visible,
        sort_order: existing.sort_order ?? finalRow.sort_order,
      };
    });

    for (let i = 0; i < payloads.length; i += 10) {
      const chunk = payloads.slice(i, i + 10);
      const { error: upsertError } = await supabase
        .from('projects')
        .upsert(chunk, { onConflict: 'slug' });
      if (upsertError) {
        // Fallback row-by-row if a single README still contains an invalid escape/character
        for (const row of chunk) {
          const { error: singleError } = await supabase.from('projects').upsert(row, { onConflict: 'slug' });
          if (singleError) {
            throw new Error(`Project upsert failed on "${row.slug}": ${singleError.message}`);
          }
        }
      }
    }

    console.log(`Synced ${payloads.length} projects into Supabase (${visibleCount} visible, ${liveCount} hosted URLs).`);

    if (syncSkills && sortedSkills.length > 0) {
      const { data: existingSkills, error: skillsReadError } = await supabase
        .from('skills')
        .select('name,sort_order');
      if (skillsReadError) {
        throw new Error(`Unable to read existing skills: ${skillsReadError.message}`);
      }
      const existingNames = new Set((existingSkills ?? []).map((s) => s.name.trim().toLowerCase()));
      let nextOrder = (existingSkills ?? []).reduce((max, s) => Math.max(max, s.sort_order ?? 0), -1) + 1;
      const newSkills = sortedSkills
        .filter((item) => !existingNames.has(item.name.toLowerCase()))
        .map((item) => ({
          name: item.name,
          category: item.category,
          is_visible: true,
          sort_order: nextOrder++,
        }));
      if (newSkills.length > 0) {
        const { error: skillsInsertError } = await supabase.from('skills').insert(newSkills);
        if (skillsInsertError) {
          throw new Error(`Skills insert failed: ${skillsInsertError.message}`);
        }
        console.log(`Inserted ${newSkills.length} verified skills into Supabase.`);
      } else {
        console.log('All detected skills already exist in Supabase.');
      }
    }
  } finally {
    if (signedIn) {
      await supabase.auth.signOut().catch(() => {});
    }
  }
}

const isEntrypoint = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntrypoint) {
  run().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
