# Run EditorialHQ on your Windows PC

## First time

1. **Install Node.js.** Go to **nodejs.org**, download the **LTS** version (22 or newer), and install it
   with the default options.
2. **Get the app.** On the GitHub page of this repository, make sure the branch is **main**, then
   click **Code → Download ZIP**.
   - Before extracting: right-click the ZIP → **Properties** → tick **Unblock** (if you see it) → OK.
     This stops Windows asking about every file.
   - Extract it somewhere simple, for example `C:\EditorialHQ`.
3. **Double-click `start.bat`.**
   - If Windows says "Windows protected your PC", click **More info → Run anyway**.
   - The first start installs the app's parts. It needs internet and takes a few minutes.
   - When it's ready, your browser opens **http://localhost:3000** by itself.
4. Follow the setup screens: create your login, connect to Google (guide: `SETUP-GOOGLE.md`),
   connect your first Gmail account.

## Every day after that

- Double-click **`start.bat`**. It starts in a few seconds and opens the browser.
- **Keep the black window open** while you use the app. Closing it stops the app.
- While the window is open, the background engine runs every minute by itself.

## Try it without real Gmail (demo mode)

Double-click **`start-demo.bat`**. It opens **http://localhost:3001** with a simulated Gmail:
nothing is really sent, and demo data is kept in a separate `demo-data` folder. Good for clicking
around safely. Use `start.bat` for your real accounts.

## Your data

- Everything is stored in the **`data`** folder next to `start.bat`:
  - `editorialhq.db`: the database.
  - `app-secret.key`: the key that protects your Gmail sign-ins.
- **Back up the `data` folder.** Never share it or upload it anywhere: it gives access to your
  connected Gmail accounts.
- If `app-secret.key` is lost, the app still works, but every Gmail account has to be reconnected.

## Updating to a new version

1. Download the new ZIP and extract it to a **new** folder.
2. Copy your old **`data`** folder into the new folder.
3. Double-click `start.bat` in the new folder. It installs any new parts by itself.

## Problems

| Message | What to do |
| --- | --- |
| "Node.js is not installed" | Install the LTS version from nodejs.org, then try again. |
| "Your Node.js is too old" | Install the newest LTS version from nodejs.org. |
| "Port 3000 is already in use" | The app is already open in another black window. Use that one, or close it first. |
| Install fails | Check your internet. Some antivirus tools block installs: try again, or pause the antivirus for a minute. |
| Anything else | Take a screenshot of the black window and send it to your developer. |
