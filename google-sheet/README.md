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

## Add AI food lookup

Optional. Type a meal in your own words and Claude, Anthropic's AI, estimates the portion and nutrition. Finish the steps above first, then do this on a computer.

1. In the [Claude Console](https://platform.claude.com), open Billing and add credit. The minimum is $5. Leave auto-reload off, so it can never spend more than you added.
2. In the Console, open API keys, create a key and copy it.
3. In your sheet, choose Extensions, Apps Script. Replace all of the code with the current [`Code.gs`](Code.gs), and save.
4. Click the gear (Project Settings) on the left. Under Script Properties add a property called `CLAUDE_KEY`, paste the key as its value, and save.
5. Go back to the Editor. In the toolbar, pick `testAI` in the function list and click Run. Allow the new permission, "Connect to an external service". The log should show two foods with their numbers.
6. Choose Deploy, Manage deployments, the pencil, Version: New version, Deploy. The link stays the same, so the app needs no change.

The key stays in your script. The app never sees it, and only the food you typed is sent to Claude. Anthropic keeps requests to this model for 30 days. The script stops at 40 lookups a day.

To save money, change `MODEL` at the top of the script to `claude-haiku-5-5`, which costs far less but may know fewer brands and dishes. Then repeat step 6.

## Keep it private

Keep the link to yourself. Someone who has it could write numbers into the sheet and use up your daily AI lookups, though not read the sheet. To cut it off, choose Deploy, Manage deployments, Archive.
