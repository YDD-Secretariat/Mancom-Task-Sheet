/* Runs on GitHub on Wednesday, Thursday and Friday mornings (see .github/workflows/weekly-email.yml).
   Opens the app, checks that the minutes are new this week, then emails everyone their own page. */
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const KEY = process.env.MAILER_KEY;
const EXTRA = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };

(async () => {
  if (!KEY) throw new Error('The MAILER_KEY secret is missing. See the README.');
  const browser = await chromium.launch(EXTRA);
  try {
    const page = await (await browser.newContext({ timezoneId: 'Africa/Lagos' })).newPage();
    await page.goto('file://' + path.join(__dirname, '..', 'index.html'));
    await page.waitForFunction(() => window.weeklyEmail && window.weeklyEmail.state().live, null, { timeout: 90000 })
      .catch(() => { throw new Error('The live sheet did not load.'); });

    const s = await page.evaluate(() => window.weeklyEmail.state());
    if (!s.fresh) { console.log('Minutes are not updated yet. Latest meeting: ' + (s.meeting || 'no date in the title') + '. Nothing sent.'); return; }

    const results = await page.evaluate((key) => window.weeklyEmail.sendAll(key), KEY);
    const count = (f) => results.filter(f).length;
    // no names or addresses here, because the log of a public repository can be read by anyone
    console.log('Meeting ' + s.meeting + ': sent ' + count((r) => r.ok && !r.skipped) + ', already sent ' + count((r) => r.skipped) + ', failed ' + count((r) => !r.ok) + '.');
    if (results.some((r) => r.practice)) console.log('Practice mode is on, so the emails went only to the owner of the mailer.');
    else if (results.some((r) => r.ok)) fs.writeFileSync(path.join(__dirname, 'last-sent.txt'), 'Last meeting emailed: ' + s.meeting + '\n');
    if (results.some((r) => !r.ok)) {
      results.forEach((r, i) => { if (!r.ok) console.log('Member ' + (i + 1) + ' on the Members tab: ' + (/not valid/.test(r.error) ? 'email address is not valid' : /passcode/i.test(r.error) ? 'wrong passcode' : 'could not be sent')); });
      process.exitCode = 1;
    }
  } finally { await browser.close(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
