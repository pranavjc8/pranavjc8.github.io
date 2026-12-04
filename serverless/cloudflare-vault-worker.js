/**
 * JC AEROSPACE — Free-Tier Cloudflare Worker + R2 Private Vault Gatekeeper
 * =========================================================================
 * Replaces client-side vault gating so confidential schematics NEVER sit in a
 * public GitHub repository or public URL.
 *
 * Setup (Cloudflare Free Tier):
 *   1. Create a private R2 bucket named `jc-aerospace-vault` and upload your
 *      high-resolution schematics (architecture.webp, compressor.webp, etc.).
 *   2. Bind the bucket as `VAULT_BUCKET` in wrangler.toml.
 *   3. Set secret: `wrangler secret put VAULT_CLEARANCE_CODE`
 *   4. Deploy: `wrangler deploy` and paste your Worker URL into
 *      `window.JC_CONFIG.API_BASE_URL` in `assets/js/media-config.js`.
 */

const ALLOWED_ORIGIN = 'https://jcaerospace.in';

const SCHEMATIC_KEYS = [
  'architecture.webp',
  'compressor.webp',
  'pa1-dcfps.webp',
  'propeller.webp',
  'morphing-wings.webp',
  'energy-core.webp',
];

function corsHeaders(origin) {
  const allow = origin === ALLOWED_ORIGIN || origin?.startsWith('http://127.0.0.1:') ? origin : ALLOWED_ORIGIN;
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Clearance-Code',
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    // POST /api/vault/unlock — validates partner clearance code server-side
    if (request.method === 'POST' && url.pathname === '/api/vault/unlock') {
      const body = await request.json().catch(() => ({}));
      const code = String(body.code || '').trim().toUpperCase();
      const expected = String(env.VAULT_CLEARANCE_CODE || '').trim().toUpperCase();

      if (!expected || code !== expected) {
        return Response.json({ ok: false, error: 'INVALID_CLEARANCE_CODE' }, { status: 401, headers });
      }

      // Return short-lived HMAC-signed URLs valid for 15 minutes
      const exp = Math.floor(Date.now() / 1000) + 900;
      const assets = {};
      for (const key of SCHEMATIC_KEYS) {
        const sig = await signAsset(env.VAULT_CLEARANCE_CODE, key, exp);
        assets[key] = `${url.origin}/api/vault/asset/${key}?exp=${exp}&sig=${sig}`;
      }
      return Response.json({ ok: true, expiresAt: exp, assets }, { headers });
    }

    // GET /api/vault/asset/<key>?exp=...&sig=... — streams private R2 file only if signature is valid
    if (request.method === 'GET' && url.pathname.startsWith('/api/vault/asset/')) {
      const key = url.pathname.replace('/api/vault/asset/', '');
      const exp = Number(url.searchParams.get('exp') || 0);
      const sig = url.searchParams.get('sig') || '';
      if (!SCHEMATIC_KEYS.includes(key) || Date.now() / 1000 > exp) {
        return new Response('Expired or invalid asset', { status: 403, headers });
      }
      const expectedSig = await signAsset(env.VAULT_CLEARANCE_CODE, key, exp);
      if (sig !== expectedSig) {
        return new Response('Unauthorized', { status: 403, headers });
      }
      const obj = await env.VAULT_BUCKET.get(key);
      if (!obj) return new Response('Not found', { status: 404, headers });

      return new Response(obj.body, {
        headers: {
          ...headers,
          'Content-Type': 'image/webp',
          'Cache-Control': 'private, max-age=300',
        },
      });
    }

    return new Response('Not Found', { status: 404, headers });
  },
};

async function signAsset(secret, key, exp) {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(`${key}:${exp}`));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
