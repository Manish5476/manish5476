import { createClient } from 'jsr:@supabase/supabase-js@2';

type GitHubRepository = {
  full_name: string;
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  language: string | null;
  topics: string[];
  private: boolean;
  default_branch: string;
  updated_at: string;
};

const origin = Deno.env.get('SITE_ORIGIN') ?? '';
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  Vary: 'Origin',
};

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

function parseRepository(value: unknown): GitHubRepository | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.full_name !== 'string' ||
    typeof record.name !== 'string' ||
    typeof record.html_url !== 'string' ||
    typeof record.default_branch !== 'string' ||
    typeof record.updated_at !== 'string'
  ) return null;

  return {
    full_name: record.full_name,
    name: record.name,
    description: typeof record.description === 'string' ? record.description : null,
    html_url: record.html_url,
    homepage: typeof record.homepage === 'string' ? record.homepage : null,
    language: typeof record.language === 'string' ? record.language : null,
    topics: Array.isArray(record.topics)
      ? record.topics.filter((topic): topic is string => typeof topic === 'string')
      : [],
    private: record.private === true,
    default_branch: record.default_branch,
    updated_at: record.updated_at,
  };
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return respond({ error: 'method_not_allowed' }, 405);
  if (!origin || request.headers.get('origin') !== origin) {
    return respond({ error: 'origin_not_allowed' }, 403);
  }

  const authorization = request.headers.get('Authorization');
  const projectUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  const adminUid = Deno.env.get('ADMIN_UID');
  const githubToken = Deno.env.get('GH_REPOSITORIES_TOKEN');
  if (!authorization || !projectUrl || !publishableKey || !adminUid || !githubToken) {
    console.error('GitHub repository picker is missing required server configuration.');
    return respond({ error: 'repository_picker_not_configured' }, 503);
  }

  const client = createClient(projectUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user || user.id !== adminUid) {
    return respond({ error: 'forbidden' }, 403);
  }

  const repositories: GitHubRepository[] = [];
  for (let page = 1; page <= 10; page += 1) {
    let response: Response;
    try {
      response = await fetch(
        `https://api.github.com/user/repos?visibility=all&affiliation=owner,collaborator,organization_member&sort=updated&direction=desc&per_page=100&page=${page}`,
        {
          headers: {
            Authorization: `Bearer ${githubToken}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'ManishPortfolioAdmin',
          },
        },
      );
    } catch (error) {
      console.error('GitHub repository request failed:', error);
      return respond({ error: 'github_unavailable' }, 502);
    }

    if (!response.ok) {
      console.error('GitHub repository request returned:', response.status);
      return respond({
        error: response.status === 401 || response.status === 403
          ? 'github_token_invalid_or_missing_access'
          : 'github_request_failed',
      }, 502);
    }

    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) {
      console.error('GitHub repository response had an unexpected shape.');
      return respond({ error: 'github_response_invalid' }, 502);
    }

    const pageRepositories = payload.map(parseRepository).filter(
      (repository): repository is GitHubRepository => repository !== null,
    );
    repositories.push(...pageRepositories);
    if (payload.length < 100) break;
  }

  return respond({ repositories, truncated: repositories.length >= 1000 });
});
