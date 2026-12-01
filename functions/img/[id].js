// Cloudflare Pages Function：/img/<照片編號>
// 第一次從 Firestore 讀照片，之後由 Cloudflare 暫存，顧客直接從 Cloudflare 取得。
// 每次上傳都會產生新的照片編號，所以內容永遠不變，可以長期快取。
const PROJECT_ID = 'shiba-flower';
const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

export async function onRequestGet({ params, request, waitUntil }) {
  const id = String(params.id || '');
  if (!ID_RE.test(id)) return new Response('Bad request', { status: 400 });

  const cache = caches.default;
  const key = new Request(new URL(`/img/${id}`, request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;

  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/images/${id}?mask.fieldPaths=data`;
  const r = await fetch(url);
  if (r.status === 404) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'public, max-age=60' } });
  if (!r.ok) return new Response('Upstream error', { status: 502 });

  const doc = await r.json();
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(doc?.fields?.data?.stringValue || '');
  if (!m) return new Response('Not found', { status: 404 });

  const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  const res = new Response(bin, {
    headers: {
      'Content-Type': m[1],
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
  waitUntil(cache.put(key, res.clone()));
  return res;
}
