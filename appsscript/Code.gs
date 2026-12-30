/**
 * Tracking receiver for Abhinay's email outreach.
 * Deploy: Extensions > Apps Script in the tracker sheet, paste this,
 * then Deploy > New deployment > Web app > Execute as Me > Access: Anyone.
 * Copy the /exec URL into Vercel as TRACK_HOOK_URL.
 */

var SHEET_ID = '1DoZXkciCdVASqalDvxSOgtwmSVG-m5_EVQuhNhTjDo4';
var TAB      = 'Email Outreach';
var EVENTS   = 'Email Events';

// Column numbers on the Email Outreach tab
var C = {
  id: 1, sent: 2, name: 3, title: 4, company: 5, role: 6, jobId: 7, jobUrl: 8,
  variant: 9, from: 10, to: 11, subject: 12,
  opened: 13, firstOpen: 14, openCount: 15, openSource: 16,
  clicked: 17, firstClick: 18, clickCount: 19,
  replied: 20, repliedAt: 21, outcome: 22, followup: 23, notes: 24,
  visitSecs: 25, visitDepth: 26, visitActions: 27
};

// Loads that are machines, not the recipient. These get logged but never
// counted, otherwise the open rate is mostly corporate mail scanners.
var NOT_A_PERSON = ['security-scanner', 'bot', 'ms-preview'];

// IP hashes of machines WE send from. A hit from here is Abhinay looking at
// his own draft or his own Sent folder, never a recipient. Add a hash here
// if the sending machine or its network changes.
var SENDER_IPS = ['133fdd943ca9'];

// A tracked image rendered inside a webmail compose window or Sent view
// carries that webmail's referer. A genuine recipient open never does,
// because the mail provider fetches the image server side. This is the
// single most reliable way to drop our own renders.
var OWN_MAIL_HOSTS = ['mail.google.com', 'outlook.office', 'outlook.live',
                      'mail.yahoo', 'mail.proton'];

function isOwnRender(d) {
  var ref = String(d.ref || '').toLowerCase();
  for (var i = 0; i < OWN_MAIL_HOSTS.length; i++) {
    if (ref.indexOf(OWN_MAIL_HOSTS[i]) !== -1) return 'own-compose';
  }
  if (SENDER_IPS.indexOf(String(d.ipHash || '')) !== -1) return 'own-machine';
  return '';
}

function doGet() {
  return ContentService
    .createTextOutput('ok')
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var d = JSON.parse(e.postData.contents);
    handle(d);
  } catch (err) {
    try { logEvent({ id: 'ERROR', type: String(err).slice(0, 200) }); } catch (_) {}
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
  return ContentService.createTextOutput('ok').setMimeType(ContentService.MimeType.TEXT);
}

function handle(d) {
  var ss    = SpreadsheetApp.openById(SHEET_ID);
  var sheet = ss.getSheetByName(TAB);
  if (!sheet) return;

  var row = findRow(sheet, d.id);
  var now = new Date();
  var gap = '';

  if (row) {
    var sent = sheet.getRange(row, C.sent).getValue();
    if (sent instanceof Date) gap = Math.round((now - sent) / 1000);
  }

  // Engagement on our own portfolio. A human was definitely there, since the
  // beacon only runs for a visitor who arrived on a tracked link.
  if (d.type === 'visit') {
    logEvent({
      id: d.id, type: 'visit ' + (d.event || ''), source: d.actions || '',
      ua: d.ua, gap: d.seconds, row: row || 'not found', ref: d.depth + '%'
    });
    if (!row) return;
    if (SENDER_IPS.indexOf(String(d.ipHash || '')) !== -1) return;
    keepMax(sheet, row, C.visitSecs,  d.seconds);
    keepMax(sheet, row, C.visitDepth, d.depth);
    mergeActions(sheet, row, d.actions);
    return;
  }

  var own = isOwnRender(d);

  logEvent({
    id: d.id, type: d.type, source: own || d.source, ua: d.ua,
    ipHash: d.ipHash, gap: gap, row: row || 'not found', ref: d.ref
  });

  if (!row) return;
  if (own) return;                                   // our own screen, not a recipient
  if (NOT_A_PERSON.indexOf(d.source) !== -1) return;
  if (gap !== '' && gap < 0) return;                 // fired before the row says it was sent

  // A click inside 45 seconds of sending is a link checker, not a human
  // who read the email and decided to look at the portfolio.
  if (d.type === 'click' && gap !== '' && gap < 45 && d.source !== 'gmail-proxy') {
    return;
  }

  if (d.type === 'open') {
    bump(sheet, row, C.openCount);
    if (!sheet.getRange(row, C.firstOpen).getValue()) {
      sheet.getRange(row, C.firstOpen).setValue(now);
    }
    // apple-mpp fires on delivery whether or not anyone looked, so it is
    // recorded as its own value rather than a plain Yes.
    sheet.getRange(row, C.opened).setValue(d.source === 'apple-mpp' ? 'Unverified' : 'Yes');
    sheet.getRange(row, C.openSource).setValue(d.source);
  }

  if (d.type === 'click') {
    bump(sheet, row, C.clickCount);
    if (!sheet.getRange(row, C.firstClick).getValue()) {
      sheet.getRange(row, C.firstClick).setValue(now);
    }
    sheet.getRange(row, C.clicked).setValue('Yes');
    // A click proves a human was there, so it upgrades an unverified open.
    if (sheet.getRange(row, C.opened).getValue() !== 'Yes') {
      sheet.getRange(row, C.opened).setValue('Yes');
    }
  }
}

function findRow(sheet, id) {
  if (!id) return 0;
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var ids = sheet.getRange(2, C.id, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === String(id).trim()) return i + 2;
  }
  return 0;
}

// Keep the highest value seen. A visitor beacons several times as they
// scroll and dwell, and only the best read matters.
function keepMax(sheet, row, col, val) {
  var n = Number(val) || 0;
  var cell = sheet.getRange(row, col);
  if (n > (Number(cell.getValue()) || 0)) cell.setValue(n);
}

// Union of what they clicked on the page, so repeat visits accumulate
// rather than overwrite.
function mergeActions(sheet, row, incoming) {
  if (!incoming) return;
  var cell = sheet.getRange(row, C.visitActions);
  var have = String(cell.getValue() || '').split(',');
  var add  = String(incoming).split(',');
  var seen = {}, out = [];
  have.concat(add).forEach(function (a) {
    a = a.trim();
    if (a && !seen[a]) { seen[a] = 1; out.push(a); }
  });
  cell.setValue(out.join(', '));
}

function bump(sheet, row, col) {
  var cell = sheet.getRange(row, col);
  cell.setValue((Number(cell.getValue()) || 0) + 1);
}

function logEvent(o) {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var s  = ss.getSheetByName(EVENTS);
  if (!s) {
    s = ss.insertSheet(EVENTS);
    s.appendRow(['timestamp', 'email_id', 'type', 'source', 'seconds_since_send',
                 'row', 'ip_hash', 'user_agent', 'referer']);
    s.setFrozenRows(1);
  }
  s.appendRow([new Date(), o.id || '', o.type || '', o.source || '',
               o.gap === undefined ? '' : o.gap, o.row || '',
               o.ipHash || '', o.ua || '', o.ref || '']);
}
