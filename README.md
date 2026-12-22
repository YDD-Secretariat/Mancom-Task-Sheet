# Mancom-Task-Sheet

Weekly cards, passports, strategic agenda and directory for Mancom, read live from the Google Sheet.

## The one-page picture
1. Open the app and press **Team page**.
2. Leave it on **Whole team**, or pick a name for that person's own page.
3. Press **Save PNG** (or **Share** on a phone) and post it.

The countdowns and late tasks are worked out from today's date each time, so make a fresh picture for every post.

Keep these files side by side: `index.html`, `team-page.js`, `programmes-data.js`, `ydd-logo.js`, `mailer-address.js`.

## The weekly email
Every Wednesday at about 7:15 am (Lagos), GitHub checks the date in the title of the Now tab.
If that meeting was within the last seven days, each member is emailed their own page, shown inside the email.
If not, it checks again on Thursday and on Friday, then waits for the next Wednesday. Nobody gets the same week twice.

### Set it up once (about 10 minutes)
1. **Make the mailer.** Sign in to the Gmail account the emails should come from. At script.google.com, press New project,
   delete what is there, paste in everything from `email/Mailer.gs`, and save it as "Mancom Mailer".
2. **Run `setUp`.** Pick `setUp` at the top, press Run and allow the permissions. Google may warn that the app is not verified,
   because it is your own; choose Advanced, then continue. Copy the **passcode** from the log, and correct any email address it lists.
3. **Publish it.** Deploy > New deployment > Web app. Execute as: **Me**. Who has access: **Anyone**. Copy the address ending in `/exec`.
4. **Add the address.** On GitHub, open `mailer-address.js`, paste the address between the quotes and commit.
5. **Add the passcode.** On GitHub: Settings > Secrets and variables > Actions > New repository secret.
   Name: `MAILER_KEY`. Value: the passcode. Never put the passcode in a file.
6. **Practise.** On GitHub: Actions > Weekly task email > Run workflow. All the emails come to you only.
7. **Go live.** In the mailer script, run `goLive`. From then on the emails go to the members. `backToPractice` undoes it.

`.github` is a hidden folder. If it does not upload, use Add file > Create new file on GitHub, type the name
`.github/workflows/weekly-email.yml`, and paste in the contents.

### Send from the app
Press **Team page**, then **Email**, and type the passcode. With **Whole team** chosen, everyone who has not yet had this week's email gets it.
With one name chosen, only that person gets it, even if they had it before.

If an email fails, GitHub marks that run with a red cross and tries that person again on the next check day.

## The Programmes tab
Tab name: `Programmes`. Until the live sheet sends it, the app uses the copy in `programmes-data.js`.
To send it, open the sheet's Apps Script and add this function at the bottom:

```js
function programmesRows() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Programmes');
  return sh ? sh.getDataRange().getDisplayValues() : [];
}
```

In `doGet`, next to the line that sends `strategy`, add `programmes: programmesRows(),`.
Then Deploy > Manage deployments > Edit > New version > Deploy (this keeps the same web address).

| Column | What it does |
|---|---|
| Type | `Programme`, `IYC Step` or `IYC Meeting` |
| Start Date / End Date | Leave blank if not fixed; say when in Timing Note |
| Status | `Closed` takes it off the picture |
| Show | `No` keeps it off the picture |
| Confirm | `Yes` adds "To confirm" on the upcoming lists |
| Task Words | Words that link weekly tasks to this programme, separated by commas |

## How the numbers are counted
- **Weekly tasks closed**: the Now tab, leaving out Info, Noted and Decided lines.
- **Strategic agenda closed**: closed lines over live lines plus closed lines in the archive. Superseded lines are left out.
- **Front burner**: programmes in the next 100 days that have open weekly tasks.
