// Shared tracking logic for abhinaykumar.dev
// Posts the hit to the Apps Script webhook, which appends to the tracker sheet.

import crypto from 'crypto';

const HOOK = process.env.TRACK_HOOK_URL;   // Apps Script /exec URL
const SALT = process.env.TRACK_SALT || 'ak-dev';

// Classify who actually loaded this. Most "opens" are not humans.
function classify(ua = '') {
  const u = ua.toLowerCase();
  if (u.includes('googleimageproxy')) return 'gmail-proxy';   // real Gmail open, proxied
  if (u.includes('yahoomailproxy')) return 'yahoo-proxy';
  if (u.includes('bingpreview') || u.includes('skypeuripreview')) return 'ms-preview';
  if (u.includes('proofpoint') || u.includes('barracuda') || u.includes('mimecast')
      || u.includes('symantec') || u.includes('forcepoint')) return 'security-scanner';
  if (u.includes('curl/') || u.includes('python-requests') || u.includes('wget')
      || u.includes('headlesschrome') || u.includes('bot') || u.includes('spider')) return 'bot';
  // Apple Mail Privacy Protection pre-fetches on delivery. It presents a browserless
  // WebKit string with no Safari/Chrome token. Treat as unverified, not as a real open.
  if (/applewebkit/.test(u) && !/(safari|chrome|firefox|edg)\//.test(u)) return 'apple-mpp';
  return 'likely-human';
}

export function hashIp(req) {
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim()
    || req.socket?.remoteAddress || '';
  if (!ip) return '';
  return crypto.createHash('sha256').update(SALT + ip).digest('hex').slice(0, 12);
}

export async function log(type, id, req) {
  if (!HOOK) { console.log('TRACK: no TRACK_HOOK_URL set, skipping', type, id); return; }
  if (!id)   { console.log('TRACK: no id, skipping'); return; }

  const ua  = req.headers['user-agent'] || '';
  const ref = req.headers['referer'] || req.headers['referrer'] || '';
  const body = JSON.stringify({
    type,                                   // 'open' or 'click'
    id,
    ua: ua.slice(0, 300),
    source: classify(ua),
    ipHash: hashIp(req),
    // An image rendered inside a webmail compose window carries that
    // webmail's referer. A genuine recipient open never does, because the
    // mail provider's proxy fetches it server side. This is how we tell
    // the sender looking at their own draft from a real open.
    ref: ref.slice(0, 120),
    ts: new Date().toISOString()
  });

  // Apps Script cold starts routinely take 3 to 6 seconds, so these are
  // generous. A slow image is harmless; a lost event is not.
  const ms  = type === 'click' ? 4000 : 9000;
  const ctl = new AbortController();
  const timeout = setTimeout(() => ctl.abort(), ms);
  const t0 = Date.now();
  try {
    const r = await fetch(HOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // avoids Apps Script CORS preflight
      body,
      redirect: 'follow',
      signal: ctl.signal
    });
    console.log(`TRACK ok ${type} ${id} status=${r.status} ${Date.now() - t0}ms`);
  } catch (err) {
    // Never let a logging failure break the image or the redirect.
    console.log(`TRACK FAIL ${type} ${id} after ${Date.now() - t0}ms: ${err && err.name}: ${err && err.message}`);
  } finally {
    clearTimeout(timeout);
  }
}
