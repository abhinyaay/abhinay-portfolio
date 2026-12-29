// GET /b/<id>.png  ->  logs an open, then 302s to the static banner.
// Redirecting rather than serving the bytes keeps the image out of the
// function bundle, and the unique id means every email still gets its own hit.
import { log } from './track.mjs';

const IMG = '/assets/sig.png';

export default async function handler(req, res) {
  const id = String(req.query.e || '').replace(/\.png$/i, '').slice(0, 64);

  if (id) await log('open', id, req);

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private, max-age=0');
  res.writeHead(302, { Location: IMG });
  res.end();
}
