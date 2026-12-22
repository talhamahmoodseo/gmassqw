# Put EditorialHQ live on Hostinger

This runs the app on your **Hostinger Unlimited** plan, so it works when your PC is off.

> **Not yet tried on your account.** The app itself is tested on the same kind of database Hostinger
> uses (MariaDB), but these hPanel steps come from Hostinger's help pages, not from a real deploy.
> Button names may differ slightly. Steps marked ⚠️ are the ones most likely to need adjusting.
> Do the Phase 0 test on your PC first (`PHASE-0-CHECKLIST.md`).

## What you'll set up

| Piece | Where in hPanel |
| --- | --- |
| A domain or subdomain for the app (e.g. `outreach.yourdomain.com`) | Domains |
| A MySQL database | Databases → Management |
| The Node.js app | Websites → Add website → Node.js app ⚠️ |
| A cron job that runs the engine every minute | Advanced → Cron Jobs |

## 1. Create the database

1. hPanel → **Databases → Management**.
2. Create a database, a user and a password. Use a **long password with only letters and numbers**
   (symbols need extra encoding in the next step).
3. Write down the database name, user name and password. Hostinger adds a prefix like `u123456789_`
   to the names: write down the full names.

Your database address is:

```
mysql://USER:PASSWORD@localhost:3306/DATABASE
```

for example `mysql://u123456789_ehq:LongPassword123@localhost:3306/u123456789_ehq`.
⚠️ If the app can't connect with `localhost`, use the MySQL host name shown in hPanel instead.

## 2. Make an app secret

On your PC, open Command Prompt and run:

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Copy the result. **Save it in a password manager.** If it's ever lost, every Gmail account has to be
reconnected.

## 3. Create the Node.js app ⚠️

1. hPanel → **Websites → Add website → Node.js app** (or "Node.js Apps").
2. Choose **Import from GitHub** and pick this repository, branch **main**.
   (Or upload the project as a ZIP, without `node_modules`, `data` or `demo-data`.)
3. Build settings:

   | Setting | Value |
   | --- | --- |
   | Node.js version | **22.x** (or newer) |
   | Build command | `npm run build` |
   | Start command / entry file | `npm start` (or entry file `dist/server/index.js`) |

4. **Environment variables:**

   | Name | Value |
   | --- | --- |
   | `APP_URL` | `https://outreach.yourdomain.com` (your app's address, no slash at the end) |
   | `APP_SECRET` | the secret from step 2 |
   | `DATABASE_URL` | the database address from step 1 |

   Never put these in a file in the repository.
5. Attach your domain or subdomain and deploy.
6. Open `https://outreach.yourdomain.com`. You should see the EditorialHQ setup screen.

The app creates its database tables by itself on first start.

## 4. Tell Google about the live address

In Google Cloud → **Clients** → your EditorialHQ client, **add** (keep the localhost ones):

- Authorised JavaScript origins: `https://outreach.yourdomain.com`
- Authorised redirect URIs: `https://outreach.yourdomain.com/api/oauth/google/callback`

Save. Then in the live app, go through setup and paste the same Client ID and Client secret.

Gmail accounts connected on your PC don't carry over. Connect them again on the live app
(one click each).

## 5. Turn on the engine (cron job)

1. In the live app, open **Settings → Background engine** and click **Copy** next to the cron command.
   It looks like:

   ```
   curl -fsS "https://outreach.yourdomain.com/api/cron/tick?key=…" > /dev/null
   ```

   The key in it is private. Don't share it.
2. hPanel → **Advanced → Cron Jobs** → **Custom** → paste the command → schedule **every minute**
   (`* * * * *`) → Save.
3. Wait two minutes. **Settings → Background engine** should show **Running**, "by the cron job".

## Checks after going live

- Today page: the engine shows **Running**.
- Accounts: every account **Healthy**.
- Send one test email from one account.

## If something goes wrong

| What you see | Likely cause |
| --- | --- |
| The site shows an error page | Open the app's logs in hPanel. "could not start" lines are in plain English. |
| "DATABASE_URL must start with mysql://" | The database address is mistyped. |
| Can't connect to the database | Wrong password or user, or try the hPanel MySQL host instead of `localhost`. |
| Engine shows **Late** or **Stopped** | The cron job isn't running. Check its command and schedule in hPanel. |
| Google says redirect_uri_mismatch | Step 4: the live redirect URI is missing or mistyped. |
