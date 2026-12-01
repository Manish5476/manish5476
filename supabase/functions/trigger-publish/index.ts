import { createClient } from 'jsr:@supabase/supabase-js@2';

const origin = Deno.env.get('SITE_ORIGIN') ?? '';
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return new Response('method_not_allowed', { status: 405, headers });
  if (!origin || request.headers.get('origin') !== origin) {
    return new Response('origin_not_allowed', { status: 403, headers });
  }

  const authorization = request.headers.get('Authorization');
  const projectUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  const adminUid = Deno.env.get('ADMIN_UID');
  const githubToken = Deno.env.get('GH_TOKEN');
  const repository = Deno.env.get('GH_REPOSITORY');
  if (!authorization || !projectUrl || !publishableKey || !adminUid || !githubToken || !repository) {
    return new Response('forbidden', { status: 403, headers });
  }
  const [owner, repo, extra] = repository.split('/');
  if (!owner || !repo || extra) {
    console.error('GH_REPOSITORY must use owner/repository format.');
    return new Response('publish_configuration_error', { status: 500, headers });
  }

  const client = createClient(projectUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user || user.id !== adminUid) {
    return new Response('forbidden', { status: 403, headers });
  }

  const response = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/deploy.yml/dispatches`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ref: 'main' }),
    },
  );
  if (response.status !== 204) {
    console.error('GitHub workflow dispatch failed:', response.status, await response.text());
    return new Response('publish_failed', { status: 502, headers });
  }
  return new Response(JSON.stringify({ ok: true }), {
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
});
