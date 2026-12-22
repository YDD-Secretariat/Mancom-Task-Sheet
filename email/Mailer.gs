/* MANCOM MAILER
   Receives one person's picture from the app and emails it to that person, shown inside the email.
   Setup steps are in the README. Nothing here needs editing. */

var FEED = 'https://script.google.com/macros/s/AKfycbytS8yzg1hRdGi5YhXLe0DKGi7SJlfOFjE_tETmAN6wq6d2b29yqd4eb1FZomli1dIgew/exec';

/* ---- run these from the editor ---- */

// Step 1. Asks for permission, makes the passcode and starts in practice mode.
function setUp() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('KEY')) p.setProperty('KEY', Utilities.getUuid());
  if (!p.getProperty('MODE')) p.setProperty('MODE', 'practice');
  p.setProperty('OWNER', Session.getEffectiveUser().getEmail());
  Logger.log('Passcode: ' + p.getProperty('KEY'));
  Logger.log('Mode: ' + p.getProperty('MODE') + '. Practice emails go to ' + p.getProperty('OWNER'));
  Logger.log('Emails left today: ' + MailApp.getRemainingDailyQuota());
  members_().forEach(function (m) { if (!validEmail_(m.email)) Logger.log('CHECK the email address of ' + m.name + ': ' + m.email); });
}
// Every email goes to the members.
function goLive() { PropertiesService.getScriptProperties().setProperty('MODE', 'live'); Logger.log('Live: emails now go to the members.'); }
// Every email goes only to the owner of this script.
function backToPractice() { PropertiesService.getScriptProperties().setProperty('MODE', 'practice'); Logger.log('Practice: emails now come only to you.'); }

/* ---- the rest runs by itself ---- */

function doPost(e) {
  var out;
  try { out = handle_(JSON.parse(e.postData.contents)); }
  catch (err) { out = { ok: false, error: String(err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/* r = { key, name, meeting: '2026-12-19', meetingText, week, image: base64 PNG, again: true to resend } */
function handle_(r) {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('KEY') || r.key !== p.getProperty('KEY')) return { ok: false, error: 'Wrong passcode' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.meeting) || !r.image) return { ok: false, error: 'Picture or meeting date missing' };
  var member = members_().filter(function (m) { return m.name === r.name; })[0];
  if (!member) return { ok: false, error: r.name + ' is not on the Members tab' };
  if (!validEmail_(member.email)) return { ok: false, error: 'Email address of ' + member.name + ' is not valid' };

  var live = p.getProperty('MODE') === 'live';
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);   // so the timer and the app button cannot send the same email twice
  try {
    var sentKey = 'SENT ' + member.email;
    if (live && !r.again && p.getProperty(sentKey) === r.meeting) return { ok: true, skipped: true };
    var hour = Number(Utilities.formatDate(new Date(), 'Africa/Lagos', 'H'));
    var hello = 'Good ' + (hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening') + ', ' + clean_(member.name) + '.';
    var line = 'Here is a snapshot of your tasks for week ' + Number(r.week) + ', from the ' + r.meetingText + ' meeting.';
    MailApp.sendEmail({
      to: live ? member.email : p.getProperty('OWNER'),
      subject: (live ? '' : '[Practice for ' + clean_(member.name) + '] ') + 'Your Mancom tasks for week ' + Number(r.week),
      name: 'YDD Secretariat',
      body: hello + '\n\n' + line + '\n\nYDD Secretariat',
      htmlBody: '<div style="max-width:720px;margin:0 auto;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#14183A">' +
        '<p style="margin:16px 12px 4px"><b>' + html_(hello) + '</b></p><p style="margin:0 12px 16px">' + html_(line) + '</p>' +
        '<img src="cid:page" alt="Your tasks for the week" width="720" style="display:block;width:100%;max-width:720px;height:auto;border:0">' +
        '<p style="margin:16px 12px;color:#575E78;font-size:14px">YDD Secretariat</p></div>',
      inlineImages: { page: Utilities.newBlob(Utilities.base64Decode(r.image), 'image/png', 'Mancom tasks.png') }
    });
    if (live) p.setProperty(sentKey, r.meeting);
    return { ok: true, practice: !live };
  } finally { lock.releaseLock(); }
}

function members_() {
  var rows = JSON.parse(UrlFetchApp.fetch(FEED).getContentText()).members || [];
  var head = (rows[0] || []).map(function (h) { return String(h).toLowerCase().trim(); });
  var n = head.indexOf('name'), e = head.indexOf('email');
  if (n < 0 || e < 0) throw new Error('The Members tab needs Name and Email columns');
  return rows.slice(1).filter(function (r) { return r[n]; }).map(function (r) {
    return { name: String(r[n]).trim(), email: String(r[e] || '').trim() };
  });
}
function validEmail_(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); }
function clean_(s) { return s.replace(/^(\s*(bro|sis)\.?\s+)+/i, ''); }
function html_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
