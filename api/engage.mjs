// POST /e  ->  visitor engagement beacon from the portfolio.
// Separate from the open and click endpoints because this one carries a
// payload the page produced, so it is validated before being forwarded.
const HOOK = process.env.TRACK_HOOK_URL;

export const config = { api: { bodyParser: false } };

function readBody(req) {
  return new Promise(resolve => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > 4000) req.destroy(); });
    req.on('end', () => resolve(s));
    req.on('error', () => resolve(''));
  });
}

export default async function handler(req, res) {
  // sendBeacon always POSTs. Anything else is noise.
  if (req.method !== 'POST') { res.status(405).end(); return; }

  let d = {};
  try { d = JSON.parse(await readBody(req)); } catch (_) {}

  const id = String(d.id || '').slice(0, 64);
  if (!id || !HOOK) { res.status(204).end(); return; }

  const clamp = (n, hi) => Math.max(0, Math.min(hi, Number(n) || 0));
  const body = JSON.stringify({
    type: 'visit',
    id,
    event:   String(d.event || '').slice(0, 20),
    seconds: clamp(d.seconds, 7200),     // cap, a tab left open all day is not engagement
    depth:   clamp(d.depth, 100),
    actions: String(d.actions || '').slice(0, 80),
    ua:      (req.headers['user-agent'] || '').slice(0, 300),
    ts:      new Date().toISOString()
  });

  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(HOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body,
      signal: ctl.signal
    });
    console.log(`VISIT ok ${id} ${d.event} ${d.seconds}s d${d.depth} status=${r.status}`);
  } catch (err) {
    console.log(`VISIT FAIL ${id}: ${err && err.name}`);
  } finally {
    clearTimeout(t);
  }

  res.status(204).end();
}
