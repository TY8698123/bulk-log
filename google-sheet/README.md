# Link the app to a Google Sheet

Optional. The app sends daily totals, targets and weigh-ins to a sheet in your own Google account. Individual foods stay on the phone.

Do steps 1 to 6 on a computer.

1. Make a blank sheet at [sheets.new](https://sheets.new) and name it `Bulk log`.
2. Choose Extensions, Apps Script. Delete what is there, paste all of [`Code.gs`](Code.gs), and save.
3. Choose Deploy, New deployment. Click the gear next to "Select type" and pick Web app.
4. Set "Execute as" to Me and "Who has access" to Anyone. Click Deploy.
5. Click Authorize access and pick your account. Google warns that the app is not verified because the script is your own: choose Advanced, then "Go to Untitled project". It asks only for access to this one spreadsheet.
6. Copy the Web app URL. It ends in `/exec`.
7. In the app on your phone: Settings, Google Sheet, paste the link, Connect.

## If it doesn't connect

Open the Web app URL in a private browser window. It should show `Bulk log link is working`.

- A Google sign-in or "You need access" page: "Who has access" isn't Anyone.
- "Script function not found": the code wasn't pasted or saved before deploying.

After any change choose Deploy, Manage deployments, the pencil, Version: New version, Deploy. The link stays the same.

## Keep it private

Keep the link to yourself. Someone who has it could write numbers into the sheet, though not read it. To cut it off, choose Deploy, Manage deployments, Archive.
