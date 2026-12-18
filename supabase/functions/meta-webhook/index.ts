import { createClient } from 'npm:@supabase/supabase-js@2';

const encoder = new TextEncoder();

function hex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function sha256(value: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

async function isValidSignature(body: string, signature: string, appSecret: string): Promise<boolean> {
  const match = /^sha256=([a-f0-9]{64})$/i.exec(signature);
  if (!match) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(appSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = hex(await crypto.subtle.sign('HMAC', key, encoder.encode(body)));
  const received = match[1].toLowerCase();
  let difference = expected.length ^ received.length;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ (received.charCodeAt(i) || 0);
  return difference === 0;
}

Deno.serve(async (request) => {
  const url = new URL(request.url);

  if (request.method === 'GET') {
    const verifyToken = Deno.env.get('META_WEBHOOK_VERIFY_TOKEN');
    const challenge = url.searchParams.get('hub.challenge');
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    if (mode === 'subscribe' && token && verifyToken && token === verifyToken && challenge) {
      return new Response(challenge, { status: 200, headers: { 'content-type': 'text/plain' } });
    }
    return new Response('Forbidden', { status: 403 });
  }

  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const appSecret = Deno.env.get('META_APP_SECRET');
  const signature = request.headers.get('x-hub-signature-256') ?? '';
  if (!appSecret) return new Response('Webhook is not configured', { status: 503 });

  const rawBody = await request.text();
  if (rawBody.length > 1_000_000) return new Response('Payload too large', { status: 413 });
  if (!await isValidSignature(rawBody, signature, appSecret)) return new Response('Invalid signature', { status: 401 });

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const providerObject = typeof payload.object === 'string' ? payload.object : 'unknown';
  const dedupeKey = await sha256(`${providerObject}\n${rawBody}`);
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) return new Response('Storage is not configured', { status: 503 });

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await supabase.from('meta_webhook_events').upsert(
    { dedupe_key: dedupeKey, provider_object: providerObject, payload },
    { onConflict: 'dedupe_key', ignoreDuplicates: true },
  );
  if (error) {
    console.error('meta_webhook_store_failed', error.code);
    return new Response('Webhook could not be queued', { status: 500 });
  }

  return new Response('EVENT_RECEIVED', { status: 200 });
});
