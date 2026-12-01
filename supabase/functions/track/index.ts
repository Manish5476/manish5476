import { createClient } from 'jsr:@supabase/supabase-js@2';

const origin = Deno.env.get('SITE_ORIGIN')?.trim() || 'https://manish5476.github.io';
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
};
const allowedEvents = new Set(['view', 'resume_download', 'project_open', 'contact_open']);
const rateLimits = new Map<string, { startedAt: number; count: number }>();

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return new Response('method_not_allowed', { status: 405, headers });
  if (!origin || request.headers.get('origin') !== origin) {
    return new Response('origin_not_allowed', { status: 403, headers });
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 4_000) {
      return new Response('request_too_large', { status: 413, headers });
    }
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return new Response('invalid_body', { status: 400, headers });
    }
    body = value as Record<string, unknown>;
  } catch {
    return new Response('invalid_json', { status: 400, headers });
  }

  if (typeof body.event !== 'string' || !allowedEvents.has(body.event)) {
    return new Response('invalid_event', { status: 400, headers });
  }
  const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (!clientIp) {
    console.error('Tracking request did not include a gateway client IP for rate limiting.');
    return new Response('service_unavailable', { status: 503, headers });
  }
  const now = Date.now();
  const bucket = rateLimits.get(clientIp);
  if (!bucket && rateLimits.size >= 5_000) {
    for (const [ip, entry] of rateLimits) {
      if (now - entry.startedAt >= 60_000) rateLimits.delete(ip);
    }
    if (rateLimits.size >= 5_000) return new Response('rate_limited', { status: 429, headers });
  }
  if (!bucket || now - bucket.startedAt >= 60_000) {
    rateLimits.set(clientIp, { startedAt: now, count: 1 });
  } else if (bucket.count >= 60) {
    return new Response('rate_limited', { status: 429, headers });
  } else {
    bucket.count += 1;
  }
  if (rateLimits.size > 5_000) {
    for (const [ip, entry] of rateLimits) {
      if (now - entry.startedAt >= 60_000) rateLimits.delete(ip);
    }
  }
  const projectUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!projectUrl || !serviceKey) {
    console.error('Tracking function is missing Supabase service configuration.');
    return new Response('service_unavailable', { status: 503, headers });
  }

  const client = createClient(projectUrl, serviceKey);
  const { error } = await client.from('link_visits').insert({
    event: body.event,
    persona_slug: typeof body.persona === 'string' ? body.persona.slice(0, 80) : null,
    campaign: typeof body.campaign === 'string' ? body.campaign.slice(0, 120) : null,
    project_slug: typeof body.project === 'string' ? body.project.slice(0, 100) : null,
  });
  if (error) {
    console.error('Tracking insert failed:', error.message);
    return new Response('tracking_failed', { status: 500, headers });
  }
  return new Response('ok', { headers });
});
