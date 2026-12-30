// GET /go/<id>  ->  logs a click, then sends them to the portfolio carrying
// their id, so the engagement beacon on the page can attribute the visit.
import { log } from './track.mjs';

const DEST = process.env.PORTFOLIO_URL || 'https://abhinaykumar.dev/';

export default async function handler(req, res) {
  const id = String(req.query.e || '').slice(0, 64);

  if (id) await log('click', id, req);

  // The id rides in as ?v=, and visit.js strips it from the address bar on
  // arrival so it is never visible to the recipient or shareable by accident.
  const dest = id ? DEST + (DEST.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(id) : DEST;

  // 302 not 301. A 301 gets cached by the browser and by corporate proxies,
  // so repeat visits would never come back to us.
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private, max-age=0');
  res.writeHead(302, { Location: dest });
  res.end();
}
