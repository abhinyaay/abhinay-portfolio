// GET /i/<id>.gif  ->  1x1 transparent GIF, logs an open.
import { log } from './track.mjs';

const GIF = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'
);

export default async function handler(req, res) {
  const id = String(req.query.e || '').replace(/\.gif$/i, '').slice(0, 64);

  // Cache busting matters: Gmail caches proxied images, so without this a
  // second open from the same reader never reaches us at all.
  res.setHeader('Content-Type', 'image/gif');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Content-Length', String(GIF.length));

  if (id) await log('open', id, req);

  res.status(200).end(GIF);
}
