// Europa Drop BETA: stores only encrypted blobs. The key never reaches the server.
const MAX = 10 * 1048576 + 1024;
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');

export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname;
    const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

    if (p === '/api/drop' && req.method === 'POST') {
      const len = +req.headers.get('content-length') || 0;
      if (len > MAX) return J({ e: 'size' }, 413);
      const body = await req.arrayBuffer();
      if (!body.byteLength || body.byteLength > MAX) return J({ e: 'size' }, 413);
      const ttl = Math.min(86400, Math.max(60, +req.headers.get('x-ttl') || 900));
      const id = hex(16);
      const exp = Date.now() + ttl * 1000;
      await env.DROPS.put(id, body, { expirationTtl: ttl });
      await env.DROPS.put(id + ':m', JSON.stringify({ exp, once: req.headers.get('x-once') === '1' }), { expirationTtl: ttl });
      return J({ id, exp });
    }

    const m = p.match(/^\/api\/(meta|blob)\/([a-f0-9]{32})$/);
    if (m) {
      const id = m[2];
      const meta = await env.DROPS.get(id + ':m', 'json');
      if (!meta || meta.exp <= Date.now()) return J({ e: 'gone' }, 404);
      if (m[1] === 'meta') return J(meta); // does not consume the link
      const blob = await env.DROPS.get(id, 'arrayBuffer');
      if (!blob) return J({ e: 'gone' }, 404);
      if (meta.once) await Promise.all([env.DROPS.delete(id), env.DROPS.delete(id + ':m')]);
      return new Response(blob, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } });
    }

    if (p.startsWith('/v/')) return env.ASSETS.fetch(new Request(new URL('/viewer', u), req));
    return env.ASSETS.fetch(req);
  },
};
