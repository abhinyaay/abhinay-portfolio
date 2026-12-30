/**
 * REPLY SWEEP  ·  deploy this SEPARATELY, once inside EACH of the three
 * sending accounts. It is not part of the tracking web app.
 *
 * Why separate: a script only ever sees the inbox of the account it lives
 * in. Recruiter replies land in the sending accounts, so a copy has to run
 * in each one. Putting it in the tracker account would search the wrong
 * mailbox and find nothing, while asking for full Gmail access for no gain.
 *
 * Install in abhinyaayy@gmail.com, abhinyaayyy@gmail.com and
 * abhinaayykumar@gmail.com:
 *   1. script.google.com  >  New project  >  paste this
 *   2. Set ME below to that account's own address
 *   3. Run sweepReplies once by hand and approve the permission prompt
 *   4. Triggers  >  Add trigger  >  sweepReplies  >  Time driven  >  Hourly
 */

var SHEET_ID = '1DoZXkciCdVASqalDvxSOgtwmSVG-m5_EVQuhNhTjDo4';
var TAB      = 'Email Outreach';
var ME       = '';   // <-- this account's own address, e.g. abhinyaayy@gmail.com

var C = { from: 10, to: 11, replied: 20, repliedAt: 21 };

function sweepReplies() {
  if (!ME) throw new Error('Set ME to this account address first.');

  var sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB);
  var last  = sheet.getLastRow();
  if (last < 2) return;

  var data    = sheet.getRange(2, 1, last - 1, C.repliedAt).getValues();
  var checked = 0, found = 0;

  for (var i = 0; i < data.length; i++) {
    var from = String(data[i][C.from - 1] || '').trim();
    var to   = String(data[i][C.to   - 1] || '').trim();

    // Only rows this account actually sent, and not already answered.
    if (from !== ME) continue;
    if (!to) continue;
    if (String(data[i][C.replied - 1] || '').trim() === 'Yes') continue;

    checked++;
    var threads = GmailApp.search('from:' + to + ' newer_than:60d', 0, 1);
    if (threads.length) {
      sheet.getRange(i + 2, C.replied).setValue('Yes');
      sheet.getRange(i + 2, C.repliedAt).setValue(threads[0].getLastMessageDate());
      found++;
    }
  }
  Logger.log(ME + ': checked ' + checked + ', replies found ' + found);
}
