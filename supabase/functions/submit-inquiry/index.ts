import { createClient } from 'jsr:@supabase/supabase-js@2';

const origin = Deno.env.get('SITE_ORIGIN')?.trim() || 'https://manish5476.github.io';
const corsHeaders = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
};

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'content-type': 'application/json' },
  });
}

async function hash(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return respond({ error: 'method_not_allowed' }, 405);
  if (!origin || request.headers.get('origin') !== origin) return respond({ error: 'origin_not_allowed' }, 403);

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > 12_000) {
    return respond({ error: 'request_too_large' }, 413);
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return respond({ error: 'invalid_body' }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return respond({ error: 'invalid_json' }, 400);
  }

  if (typeof body.website === 'string' && body.website.length > 0) return respond({ ok: true });

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (name.length < 2 || name.length > 100) return respond({ error: 'invalid_name' }, 400);
  if (email.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return respond({ error: 'invalid_email' }, 400);
  }
  if (message.length < 10 || message.length > 4000) return respond({ error: 'invalid_message' }, 400);

  const projectUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const salt = Deno.env.get('IP_SALT');
  if (!projectUrl || !serviceKey || !salt) {
    console.error('Inquiry function is missing required Supabase or IP_SALT configuration.');
    return respond({ error: 'service_unavailable' }, 503);
  }

  const client = createClient(projectUrl, serviceKey);
  const forwardedIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (!forwardedIp) {
    console.error('Inquiry request did not include a gateway client IP for rate limiting.');
    return respond({ error: 'service_unavailable' }, 503);
  }
  const ipHash = await hash(`${salt}:${forwardedIp}`);
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await client
    .from('inquiries')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', ipHash)
    .gte('created_at', since);
  if (countError) {
    console.error('Inquiry rate-limit query failed:', countError.message);
    return respond({ error: 'service_unavailable' }, 503);
  }
  if ((count ?? 0) >= 5) return respond({ error: 'rate_limited' }, 429);

  const persona = typeof body.persona === 'string' ? body.persona.slice(0, 80) : null;
  const campaign = typeof body.campaign === 'string' ? body.campaign.slice(0, 120) : null;
  const { error: insertError } = await client.from('inquiries').insert({
    name,
    email,
    message,
    persona_slug: persona,
    campaign,
    ip_hash: ipHash,
  });
  if (insertError) {
    console.error('Inquiry storage failed:', insertError.message);
    return respond({ error: 'store_failed' }, 500);
  }

  const resendKey = Deno.env.get('RESEND_API_KEY');
  const mailFrom = Deno.env.get('MAIL_FROM');
  const mailTo = Deno.env.get('MAIL_TO');
  if (resendKey && mailFrom && mailTo) {
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: mailFrom,
        to: mailTo,
        subject: 'New portfolio inquiry',
        text: `${name} <${email}>\n\n${message}`,
      }),
    });
    if (!emailResponse.ok) {
      console.error('Inquiry notification failed:', emailResponse.status, await emailResponse.text());
    }
  } else if (resendKey) {
    console.error('Inquiry notification is disabled because MAIL_FROM or MAIL_TO is missing.');
  }

  return respond({ ok: true });
});
