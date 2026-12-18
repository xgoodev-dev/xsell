import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const encoder = new TextEncoder();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function encodeBase64(value: Uint8Array): string {
  let binary = '';
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function encryptToken(token: string, keyBase64: string) {
  const rawKey = decodeBase64(keyBase64);
  if (rawKey.length !== 32) throw new Error('SOCIAL_TOKEN_ENCRYPTION_KEY must decode to 32 bytes');
  const key = await crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(token));
  return { token_ciphertext: encodeBase64(new Uint8Array(ciphertext)), token_iv: encodeBase64(iv) };
}

async function readJson(response: Response) {
  try { return await response.json(); } catch { return {}; }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const appId = Deno.env.get('META_APP_ID');
  const appSecret = Deno.env.get('META_APP_SECRET');
  const encryptionKey = Deno.env.get('SOCIAL_TOKEN_ENCRYPTION_KEY');
  const graphVersion = Deno.env.get('META_GRAPH_VERSION') ?? 'v27.0';
  const authorization = request.headers.get('authorization');
  const callbackSecret = Deno.env.get('META_OAUTH_CALLBACK_SECRET');
  const isTrustedCallback = Boolean(callbackSecret && request.headers.get('x-meta-callback-secret') === callbackSecret);
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: 'Supabase function secrets are not configured' }, 503);
  if (!appId || !appSecret || !encryptionKey) return json({ error: 'Meta token exchange is not configured for this XSell environment' }, 503);
  if (!isTrustedCallback && !authorization?.startsWith('Bearer ')) return json({ error: 'Sign in to XSell first' }, 401);

  let input: { code?: string; state?: string };
  try { input = await request.json(); } catch { return json({ error: 'Invalid request body' }, 400); }
  if (!input.code || !input.state || input.code.length > 4096 || input.state.length > 256) return json({ error: 'Authorization response is incomplete' }, 400);

  let userId: string | null = null;
  if (!isTrustedCallback) {
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization! } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return json({ error: 'Your XSell session is invalid or expired' }, 401);
    userId = authData.user.id;
  }
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const stateHash = await sha256(input.state);
  let stateQuery = admin.from('meta_oauth_states').select('*').eq('state_hash', stateHash).eq('provider', 'instagram').is('consumed_at', null).gt('expires_at', new Date().toISOString());
  if (userId) stateQuery = stateQuery.eq('user_id', userId);
  const { data: stateRecord } = await stateQuery.maybeSingle();
  if (!stateRecord) return json({ error: 'This authorization has expired or was already used. Start again from Connected Accounts.' }, 400);

  const { data: claimed } = await admin.from('meta_oauth_states').update({ consumed_at: new Date().toISOString() }).eq('state_hash', stateHash).is('consumed_at', null).select('state_hash').maybeSingle();
  if (!claimed) return json({ error: 'This authorization response was already used' }, 409);

  try {
    const form = new URLSearchParams({
      client_id: appId,
      client_secret: appSecret,
      grant_type: 'authorization_code',
      redirect_uri: stateRecord.redirect_uri,
      code: input.code,
    });
    const shortResponse = await fetch('https://api.instagram.com/oauth/access_token', {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form,
    });
    const shortToken = await readJson(shortResponse);
    if (!shortResponse.ok || typeof shortToken.access_token !== 'string') return json({ error: 'Meta could not complete Instagram authorization. Please reconnect and try again.' }, 502);

    const longUrl = new URL('https://graph.instagram.com/access_token');
    longUrl.search = new URLSearchParams({ grant_type: 'ig_exchange', client_secret: appSecret, access_token: shortToken.access_token }).toString();
    const longResponse = await fetch(longUrl);
    const longToken = await readJson(longResponse);
    const accessToken = longResponse.ok && typeof longToken.access_token === 'string' ? longToken.access_token : shortToken.access_token;
    const expiresIn = Number(longToken.expires_in ?? shortToken.expires_in ?? 0);

    const profileUrl = new URL('https://graph.instagram.com/me');
    profileUrl.search = new URLSearchParams({ fields: 'user_id,username', access_token: accessToken }).toString();
    const profileResponse = await fetch(profileUrl);
    const profile = await readJson(profileResponse);
    if (!profileResponse.ok || typeof profile.user_id !== 'string' || typeof profile.username !== 'string') return json({ error: 'Instagram authorization succeeded, but XSell could not read the professional account profile.' }, 502);

    const encrypted = await encryptToken(accessToken, encryptionKey);
    const { error: saveError } = await admin.from('social_accounts').upsert({
      business_id: stateRecord.business_id,
      provider: 'instagram',
      external_account_id: profile.user_id,
      display_name: profile.username,
      username: profile.username,
      ...encrypted,
      granted_scopes: Array.isArray(shortToken.permissions) ? shortToken.permissions : [],
      token_expires_at: expiresIn > 0 ? new Date(Date.now() + expiresIn * 1000).toISOString() : null,
      status: 'connected',
      metadata: { login_method: 'instagram_login' },
      updated_at: new Date().toISOString(),
    }, { onConflict: 'business_id,provider,external_account_id' });
    if (saveError) {
      console.error('meta_account_store_failed', saveError.code);
      return json({ error: 'Instagram connected, but XSell could not save the account. Please contact support.' }, 500);
    }

    return json({ connected: true, provider: 'instagram', account: { id: profile.user_id, username: profile.username }, tokenExpiresAt: expiresIn > 0 ? new Date(Date.now() + expiresIn * 1000).toISOString() : null });
  } catch (error) {
    console.error('meta_oauth_exchange_failed', error instanceof Error ? error.name : 'unknown');
    return json({ error: 'Instagram authorization could not be completed. Please try again.' }, 502);
  }
});
