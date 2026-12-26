# Connect EditorialHQ to Google (one time, about 15 minutes)

EditorialHQ talks to Gmail through **your own private Google Cloud project**. It's free. You do this
once, and then every Gmail account you connect uses it.

You need: a computer, and one Gmail account to own the project. Pick an account you'll keep forever.
It doesn't have to be one of your sending accounts.

> Google renames buttons now and then. If a name below doesn't match exactly, look for the closest
> one. The important settings are in **bold**.

---

## 1. Create the project

1. Go to **console.cloud.google.com** and sign in with the owner Gmail account. Accept the terms if asked.
2. At the top, click the project picker (it may say "Select a project"), then **New project**.
3. Name: `EditorialHQ Outreach`. Click **Create**. Wait a few seconds, then make sure the new project
   is selected in the top bar.

## 2. Turn on the Gmail API

1. In the search bar at the top, type **Gmail API** and open it.
2. Click **Enable**.

(Later phases will also need the Google Sheets API. Not needed yet.)

## 3. Set up the consent screen

1. Search for **Google Auth Platform** (older name: "OAuth consent screen") and open it.
   Click **Get started** if you see it.
2. **App name:** `EditorialHQ Outreach`. **User support email:** your email.
3. **Audience: External.** (Internal is only for Google Workspace. Your accounts are free Gmail.)
4. **Contact email:** your email. Agree to the policy and click **Create**.
5. Open **Data access** → **Add or remove scopes**. Find **`.../auth/gmail.modify`** ("Read, compose,
   and send emails from your Gmail account"), tick it, click **Update**, then **Save**.

## 4. Publish the app (important)

Google only lets you publish once the **Branding** page has an app name, support email, **home page** and **privacy policy** link. Ours are on a small GitHub page:

- Application home page: `https://talhamahmoodseo.github.io/`
- Privacy policy: `https://talhamahmoodseo.github.io/outreach-privacy/`
- Authorized domains: `talhamahmoodseo.github.io`

(Source: repo `talhamahmoodseo/talhamahmoodseo.github.io`. It must be **public** with GitHub Pages on.)


1. Open **Audience**.
2. Under Publishing status, click **Publish app**, then confirm. It should now say **In production**.

**Never leave it in "Testing".** In Testing, Google signs every account out after 7 days.

Google may say your app "needs verification". **Don't submit it for verification.** A private app
used by fewer than 100 accounts works without it. Your accounts will see a warning screen once when
connecting (step 6). That's expected.

## 5. Create the login keys (OAuth client)

1. Open **Clients** (older name: "Credentials") → **Create client**.
2. **Application type: Web application.** Name: `EditorialHQ`.
3. Open the EditorialHQ app (step 2 of its setup, or Settings). It shows two values with **Copy** buttons:
   - **Authorised JavaScript origins** → click Add URI → paste the first value
     (on your PC: `http://localhost:3000`).
   - **Authorised redirect URIs** → click Add URI → paste the second value
     (on your PC: `http://localhost:3000/api/oauth/google/callback`). It must match exactly.
4. Click **Create**.
5. Google shows a **Client ID** and a **Client secret**. **Copy both right away.** Google may only
   show the secret once. Keep them somewhere safe (a password manager), and never post them anywhere.

When you go live on Hostinger, come back to this same client and **add** your live address too
(see `DEPLOY-HOSTINGER.md`). Keep the localhost ones.

## 6. Paste the keys into EditorialHQ

1. In the app, paste the **Client ID** and **Client secret** and click **Save Google connection**.
2. Click **Connect a Gmail account**.
3. Pick the Gmail account. Google shows **"Google hasn't verified this app"**:
   click **Advanced**, then **Go to EditorialHQ Outreach (unsafe)**. ("Unsafe" just means Google
   hasn't reviewed it. It's your own app.)
4. **Tick every box** Google shows, then click **Continue**.
5. You're back in EditorialHQ and the account shows **Healthy**.

Repeat step 6.2 onwards for each Gmail account.

---

## If something goes wrong

| What you see | What to do |
| --- | --- |
| "redirect_uri_mismatch" or "Google refused the sign-in" | The redirect URI in Google Cloud doesn't match the app's. Copy it again from the app and paste it exactly. |
| "Gmail access wasn't allowed" in the app | You didn't tick the Gmail box on Google's screen. Connect again and tick every box. |
| "This app is blocked" (no Advanced link) | Stop and tell your developer. This means Google blocks this setup for your accounts, and we switch to the fallback plan. |
| "Access blocked: app has not completed verification" | The app is still in **Testing** with no test users. Do step 4 (Publish app). |
| An account shows **Reconnect needed** later | Click **Reconnect** on that account and sign in again. If it happens to every account after 7 days, the app is still in Testing (step 4). |
