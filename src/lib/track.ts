type TrackEvent = 'view' | 'resume_download' | 'project_open' | 'contact_open';

export async function track(
  event: TrackEvent,
  details: { persona?: string; campaign?: string | null; project?: string } = {},
) {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return;

  try {
    const response = await fetch(`${url}/functions/v1/track`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: key },
      body: JSON.stringify({ event, ...details }),
      keepalive: true,
    });
    if (!response.ok) console.warn(`Portfolio tracking request failed (${response.status}).`);
  } catch (error) {
    console.warn('Portfolio tracking request could not be completed:', error);
  }
}
