// GET /go/<id>  ->  302 to the portfolio, logs a click.
import { log } from './track.mjs';

const DEST = process.env.PORTFOLIO_URL || 'https://abhinaykumar.dev/';

export default async function handler(req, res) {
  const id = String(req.query.e || '').slice(0, 64);

  if (id) await log('click', id, req);

  // 302 not 301. A 301 gets cached by the browser and by corporate proxies,
  // so repeat visits would never come back to us.
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private, max-age=0');
  res.writeHead(302, { Location: DEST });
  res.end();
}
