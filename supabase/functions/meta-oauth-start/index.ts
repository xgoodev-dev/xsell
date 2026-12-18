import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const encoder = new TextEncoder();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const appId = Deno.env.get('META_APP_ID');
  const redirectUri = Deno.env.get('META_IG_REDIRECT_URI');
  const authorization = request.headers.get('authorization');
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: 'Supabase function secrets are not configured' }, 503);
  if (!appId || !redirectUri) return json({ error: 'Instagram sign-in is not configured for this XSell environment' }, 503);
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Sign in to XSell first' }, 401);

  let input: { businessId?: string; provider?: string };
  try { input = await request.json(); } catch { return json({ error: 'Invalid request body' }, 400); }
  if (input.provider !== 'instagram' || !input.businessId) {
    return json({ error: 'This endpoint currently starts Instagram Login. Facebook and WhatsApp use Embedded Signup v4.' }, 400);
  }

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: 'Your XSell session is invalid or expired' }, 401);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: membership } = await admin.from('business_members').select('business_id').eq('business_id', input.businessId).eq('user_id', authData.user.id).maybeSingle();
  if (!membership) return json({ error: 'You do not have access to this business' }, 403);

  const state = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const stateHash = await sha256(state);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { error: stateError } = await admin.from('meta_oauth_states').insert({
    state_hash: stateHash,
    user_id: authData.user.id,
    business_id: input.businessId,
    provider: 'instagram',
    redirect_uri: redirectUri,
    expires_at: expiresAt,
  });
  if (stateError) return json({ error: 'Could not start secure account authorization' }, 500);

  const url = new URL('https://www.instagram.com/oauth/authorize');
  url.search = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'instagram_business_basic,instagram_business_manage_messages,instagram_business_manage_comments',
    state,
  }).toString();
  return json({ authorizationUrl: url.toString(), expiresAt });
});
