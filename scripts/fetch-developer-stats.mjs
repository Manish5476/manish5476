import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

function parseGitHubUser(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (!/(^|\.)github\.com$/i.test(parsed.hostname)) return null;
    const user = parsed.pathname.split('/').filter(Boolean)[0];
    return user && /^[a-zA-Z0-9-]{1,39}$/.test(user) ? user : null;
  } catch {
    return null;
  }
}

function parseLeetCodeUser(links) {
  if (!links || typeof links !== 'object') return null;
  const candidates = [
    links.leetcode,
    ...(Array.isArray(links.custom)
      ? links.custom
        .filter((item) => /leetcode/i.test(String(item?.label ?? '')) || /leetcode\.com/i.test(String(item?.url ?? '')))
        .map((item) => item?.url)
      : []),
  ];
  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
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

async function fetchGitHubSnapshot(links) {
  const rawUrls = [
    links?.github,
    ...(Array.isArray(links?.custom) ? links.custom.map((c) => c?.url) : []),
  ];
  const seen = new Set();
  const usernames = [];
  for (const u of rawUrls) {
    const user = parseGitHubUser(u);
    if (user && !seen.has(user.toLowerCase())) {
      seen.add(user.toLowerCase());
      usernames.push(user);
    }
  }
  if (usernames.length === 0) return null;

  const accounts = [];
  const allRepos = [];
  const langCounts = new Map();

  for (const username of usernames) {
    try {
      const [userRes, reposRes] = await Promise.all([
        fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
          headers: { 'User-Agent': 'career-engine-snapshot' },
          signal: AbortSignal.timeout(7000),
        }),
        fetch(
          `https://api.github.com/users/${encodeURIComponent(username)}/repos?type=owner&sort=pushed&per_page=100`,
          {
            headers: { 'User-Agent': 'career-engine-snapshot' },
            signal: AbortSignal.timeout(7000),
          },
        ),
      ]);
      if (!userRes.ok) continue;
      const user = await userRes.json();
      const rawRepos = reposRes.ok ? await reposRes.json() : [];
      const ownedRepos = Array.isArray(rawRepos) ? rawRepos.filter((r) => !r.fork) : [];
      let stars = 0;
      for (const repo of ownedRepos) {
        stars += repo.stargazers_count ?? 0;
        if (repo.language) langCounts.set(repo.language, (langCounts.get(repo.language) ?? 0) + 1);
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
        stars,
      });
    } catch (error) {
      console.warn(`GitHub snapshot skipped for ${username}:`, error instanceof Error ? error.message : String(error));
    }
  }

  if (accounts.length === 0) return null;
  const totalLangs = [...langCounts.values()].reduce((sum, n) => sum + n, 0) || 1;
  const topLanguages = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({
      name,
      count,
      percent: Math.max(1, Math.round((count / totalLangs) * 100)),
    }));
  const recentRepos = allRepos
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 6);

  return {
    accounts,
    totalRepos: accounts.reduce((sum, a) => sum + a.publicRepos, 0),
    totalStars: accounts.reduce((sum, a) => sum + a.stars, 0),
    totalFollowers: accounts.reduce((sum, a) => sum + a.followers, 0),
    topLanguages,
    recentRepos,
  };
}

async function fetchLeetCodeSnapshot(links) {
  const username = parseLeetCodeUser(links);
  if (!username) return null;
  try {
    const response = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Referer: 'https://leetcode.com',
        'User-Agent': 'Mozilla/5.0',
      },
      body: JSON.stringify({
        query: `query($username: String!) {
          allQuestionsCount { difficulty count }
          matchedUser(username: $username) {
            username
            profile { ranking }
            submitStatsGlobal { acSubmissionNum { difficulty count } }
          }
        }`,
        variables: { username },
      }),
      signal: AbortSignal.timeout(7500),
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const user = payload?.data?.matchedUser;
    if (!user) return null;
    const solvedList = user.submitStatsGlobal?.acSubmissionNum ?? [];
    const totalList = payload?.data?.allQuestionsCount ?? [];
    const countFor = (arr, diff) => arr.find((item) => item.difficulty === diff)?.count ?? 0;
    return {
      username: user.username,
      profileUrl: `https://leetcode.com/u/${encodeURIComponent(user.username)}/`,
      ranking: typeof user.profile?.ranking === 'number' ? user.profile.ranking : null,
      totalSolved: countFor(solvedList, 'All'),
      easySolved: countFor(solvedList, 'Easy'),
      mediumSolved: countFor(solvedList, 'Medium'),
      hardSolved: countFor(solvedList, 'Hard'),
      totalQuestions: countFor(totalList, 'All'),
    };
  } catch (error) {
    console.warn(`LeetCode snapshot skipped for ${username}:`, error instanceof Error ? error.message : String(error));
    return null;
  }
}

export async function generateDeveloperStatsSnapshot(links, outputPath = path.join('public', 'developer-stats.json')) {
  const [github, leetcode] = await Promise.all([
    fetchGitHubSnapshot(links),
    fetchLeetCodeSnapshot(links),
  ]);
  const snapshot = {
    generatedAt: new Date().toISOString(),
    source: 'snapshot',
    github,
    leetcode,
  };
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(snapshot, null, 2));
  return snapshot;
}
