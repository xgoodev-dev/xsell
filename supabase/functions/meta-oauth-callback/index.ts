const html = (title: string, message: string, status = 200) => {
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${escape(title)} · XSell</title><body style="margin:0;background:#F6F3F1;font:16px -apple-system,BlinkMacSystemFont,sans-serif;color:#351508"><main style="max-width:420px;margin:18vh auto;padding:28px;background:white;border-radius:18px"><div style="color:#FF4B0B;font-weight:800;letter-spacing:.04em">XSELL BY XGOO</div><h1 style="font-size:24px">${escape(title)}</h1><p style="line-height:1.5;color:#81746F">${escape(message)}</p><p style="font-size:13px;color:#81746F">Return to XSell to continue.</p></main></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
};

Deno.serve(async (request) => {
  if (request.method !== 'GET') return html('Request not supported', 'Restart the account connection from XSell.', 405);
  const url = new URL(request.url);
  const metaError = url.searchParams.get('error');
  if (metaError) return html('Connection cancelled', 'Meta did not authorize the account. You can return to XSell and try again.', 400);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state) return html('Connection incomplete', 'Meta did not return the information needed to connect this account.', 400);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const callbackSecret = Deno.env.get('META_OAUTH_CALLBACK_SECRET');
  if (!supabaseUrl || !anonKey || !callbackSecret) return html('Connection unavailable', 'XSell account setup is incomplete. Please try again later.', 503);

  try {
    const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/functions/v1/meta-oauth-complete`, {
      method: 'POST',
      headers: { apikey: anonKey, 'content-type': 'application/json', 'x-meta-callback-secret': callbackSecret },
      body: JSON.stringify({ code, state }),
    });
    if (!response.ok) return html('Could not finish connecting', 'Return to XSell and try connecting your Instagram account again.', 502);
    return html('Instagram connected', 'Your Instagram account is now linked to your XSell business.');
  } catch {
    return html('Could not finish connecting', 'Return to XSell and try connecting your Instagram account again.', 502);
  }
});
