import type {
  DeveloperStatsSnapshot,
  GitHubAccountSummary,
  GitHubLanguageShare,
  GitHubRepoSummary,
  LeetCodeSummary,
  SiteConfig,
} from '../types';

const CACHE_KEY = 'career_engine_dev_stats_v1';
const CACHE_TTL_MS = 30 * 60 * 1000;

/** Extracts a GitHub username from a `https://github.com/<user>` profile URL. */
export function extractGitHubUsername(rawUrl: string | undefined): string | null {
  if (!rawUrl?.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (!/(^|\.)github\.com$/i.test(parsed.hostname)) return null;
    const segments = parsed.pathname.split('/').filter(Boolean);
    const candidate = segments[0];
    if (!candidate || !/^[a-zA-Z0-9-]{1,39}$/.test(candidate)) return null;
    return candidate;
  } catch {
    const plain = rawUrl.trim().replace(/^@/, '');
    return /^[a-zA-Z0-9-]{1,39}$/.test(plain) ? plain : null;
  }
}

/** Collects all unique GitHub usernames configured in `site_config.links` (`github` + custom GitHub URLs). */
export function extractGitHubUsernames(links: SiteConfig['links']): string[] {
  const urls = [
    links.github,
    ...(links.custom ?? []).map((item) => item.url),
  ];
  const seen = new Set<string>();
  const usernames: string[] = [];
  for (const url of urls) {
    const user = extractGitHubUsername(url);
    if (!user) continue;
    const key = user.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      usernames.push(user);
    }
  }
  return usernames;
}

/** Extracts a LeetCode username from `https://leetcode.com/u/<user>` or `/<user>` or custom links. */
export function extractLeetCodeUsername(links: SiteConfig['links']): string | null {
  const candidates = [
    links.leetcode,
    ...(links.custom ?? [])
      .filter((item) => /leetcode/i.test(item.label) || /leetcode\.com/i.test(item.url))
      .map((item) => item.url),
  ];

  for (const raw of candidates) {
    if (!raw?.trim()) continue;
    try {
      const parsed = new URL(raw.trim());
      if (!/(^|\.)leetcode\.com$/i.test(parsed.hostname)) continue;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const user = parts[0] === 'u' || parts[0] === 'profile' ? parts[1] : parts[0];
      if (user && /^[a-zA-Z0-9_-]{1,50}$/.test(user)) return user;
    } catch {
      const plain = raw.trim().replace(/^@/, '');
      if (/^[a-zA-Z0-9_-]{1,50}$/.test(plain)) return plain;
    }
  }
  return null;
}

type RawGitHubUser = {
  login: string;
  name?: string | null;
  avatar_url?: string | null;
  html_url?: string;
  public_repos?: number;
  followers?: number;
  following?: number;
};

type RawGitHubRepo = {
  name: string;
  full_name: string;
  description?: string | null;
  language?: string | null;
  stargazers_count?: number;
  forks_count?: number;
  updated_at: string;
  pushed_at?: string;
  html_url: string;
  homepage?: string | null;
  fork?: boolean;
};

/** Fetches public GitHub user & repository telemetry in parallel without requiring auth tokens. */
export async function fetchLiveGitHubStats(
  usernames: string[],
  options?: { forceRefresh?: boolean },
): Promise<DeveloperStatsSnapshot['github']> {
  if (usernames.length === 0) return null;
  const cacheSignature = usernames.map((u) => u.toLowerCase()).join(',');

  if (!options?.forceRefresh && typeof window !== 'undefined') {
    try {
      const cachedRaw = window.localStorage.getItem(CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as {
          signature: string;
          expiresAt: number;
          data: DeveloperStatsSnapshot['github'];
        };
        if (cached.signature === cacheSignature && cached.expiresAt > Date.now() && cached.data) {
          return cached.data;
        }
      }
    } catch {
      // Ignore storage read errors in restricted contexts.
    }
  }

  const accounts: GitHubAccountSummary[] = [];
  const allRepos: GitHubRepoSummary[] = [];
  const langCounts = new Map<string, number>();

  await Promise.all(
    usernames.map(async (username) => {
      const [userRes, reposRes] = await Promise.all([
        fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
          signal: AbortSignal.timeout(6500),
        }),
        fetch(
          `https://api.github.com/users/${encodeURIComponent(username)}/repos?type=owner&sort=pushed&per_page=100`,
          { signal: AbortSignal.timeout(6500) },
        ),
      ]);

      if (!userRes.ok) return;
      const user = (await userRes.json()) as RawGitHubUser;
      const rawRepos = reposRes.ok ? ((await reposRes.json()) as RawGitHubRepo[]) : [];
      const ownedRepos = rawRepos.filter((repo) => !repo.fork);

      let accountStars = 0;
      for (const repo of ownedRepos) {
        accountStars += repo.stargazers_count ?? 0;
        if (repo.language) {
          langCounts.set(repo.language, (langCounts.get(repo.language) ?? 0) + 1);
        }
        allRepos.push({
          name: repo.name,
          fullName: repo.full_name,
          description: repo.description ?? null,
          language: repo.language ?? null,
          stars: repo.stargazers_count ?? 0,
          forks: repo.forks_count ?? 0,
          updatedAt: repo.pushed_at ?? repo.updated_at,
          url: repo.html_url,
          homepage: repo.homepage?.trim() ? repo.homepage.trim() : null,
        });
      }

      accounts.push({
        username: user.login,
        name: user.name?.trim() || user.login,
        avatarUrl: user.avatar_url ?? null,
        profileUrl: user.html_url ?? `https://github.com/${user.login}`,
        publicRepos: user.public_repos ?? ownedRepos.length,
        followers: user.followers ?? 0,
        following: user.following ?? 0,
        stars: accountStars,
      });
    }),
  );

  if (accounts.length === 0) return null;

  accounts.sort((a, b) => {
    const aIdx = usernames.findIndex((u) => u.toLowerCase() === a.username.toLowerCase());
    const bIdx = usernames.findIndex((u) => u.toLowerCase() === b.username.toLowerCase());
    return aIdx - bIdx;
  });

  const totalLangRepos = [...langCounts.values()].reduce((sum, count) => sum + count, 0) || 1;
  const topLanguages: GitHubLanguageShare[] = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({
      name,
      count,
      percent: Math.max(1, Math.round((count / totalLangRepos) * 100)),
    }));

  const recentRepos = [...allRepos]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 6);

  const summary: DeveloperStatsSnapshot['github'] = {
    accounts,
    totalRepos: accounts.reduce((sum, acc) => sum + acc.publicRepos, 0),
    totalStars: accounts.reduce((sum, acc) => sum + acc.stars, 0),
    totalFollowers: accounts.reduce((sum, acc) => sum + acc.followers, 0),
    topLanguages,
    recentRepos,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          signature: cacheSignature,
          expiresAt: Date.now() + CACHE_TTL_MS,
          data: summary,
        }),
      );
    } catch {
      // Ignore quota errors cleanly.
    }
  }

  return summary;
}

/** Loads the build-time developer stats snapshot (`public/developer-stats.json`) when present. */
export async function loadDeveloperStatsSnapshot(): Promise<DeveloperStatsSnapshot | null> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}developer-stats.json`);
    if (!response.ok) return null;
    const data = (await response.json()) as DeveloperStatsSnapshot;
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

/** Loads snapshot stats and refreshes live GitHub telemetry when available. */
export async function loadDeveloperPulse(
  links: SiteConfig['links'],
  options?: { forceRefresh?: boolean },
): Promise<DeveloperStatsSnapshot | null> {
  const snapshot = await loadDeveloperStatsSnapshot();
  const usernames = extractGitHubUsernames(links);
  const liveGitHub = usernames.length > 0 ? await fetchLiveGitHubStats(usernames, options).catch(() => null) : null;
  const leetcode: LeetCodeSummary | null = snapshot?.leetcode ?? null;

  if (!liveGitHub && !snapshot) return null;
  return {
    generatedAt: liveGitHub ? new Date().toISOString() : (snapshot?.generatedAt ?? new Date().toISOString()),
    source: liveGitHub ? 'live' : (snapshot?.source ?? 'snapshot'),
    github: liveGitHub ?? snapshot?.github ?? null,
    leetcode,
  };
}
