# Pulse — Setup Guide

This guide walks you through setting up Pulse from scratch. No developer experience needed beyond copy-pasting.

---

## What you need to set up

1. Supabase (database)
2. Telegram bot
3. Vercel (hosting)
4. Environment variables
5. Telegram webhook

---

## Step 1 — Supabase

### Create a project
1. Go to https://supabase.com and sign in
2. Click **New project**
3. Choose your organization, pick a name (e.g. `pulse-tracker`), set a password, choose a region close to you (US East is fine)
4. Click **Create new project** — it takes about 1 minute

### Get your keys
1. In your project, click **Settings** (gear icon, left sidebar) → **API**
2. Under **Project URL** — copy that URL. This is `NEXT_PUBLIC_SUPABASE_URL`
3. Under **Project API keys**:
   - Copy the `anon` / `public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Copy the `service_role` / `secret` key → `SUPABASE_SERVICE_ROLE_KEY`
   ⚠️ The service_role key is a secret. Never commit it or share it.

### Run the schema
1. In your Supabase project, click **SQL Editor** (left sidebar)
2. Click **New query**
3. Open the file `supabase/migrations/001_initial_schema.sql` from this project
4. Copy the entire contents and paste into the SQL Editor
5. Click **Run** (or Ctrl+Enter)
6. You should see "Success. No rows returned." — your database is ready

---

## Step 2 — Telegram bot

### Create the bot
1. Open Telegram and search for **@BotFather**
2. Send: `/newbot`
3. BotFather asks for a name — type something like `Pulse Tracker`
4. BotFather asks for a username — type something like `mypulsetracker_bot` (must end in `bot`, must be unique)
5. BotFather replies with your **bot token** — it looks like `123456789:ABCdefGhIjKlmNopQrsTuvWxYz`
6. Copy that token → this is `TELEGRAM_BOT_TOKEN`

### Get your Telegram chat ID
Option A (easiest):
1. Open Telegram and search for **@userinfobot**
2. Send any message to it
3. It replies with your User ID — that number is `TELEGRAM_CHAT_ID`

Option B (after deploy):
1. After deploying (Step 3), message your bot with `/start`
2. The bot will reply with your chat ID since `TELEGRAM_CHAT_ID` isn't set yet
3. Copy that ID and add it to your Vercel env vars (then redeploy)

### Generate secrets
Run these two commands in a terminal to generate your secrets:
```bash
openssl rand -hex 32   # for TELEGRAM_WEBHOOK_SECRET
openssl rand -hex 32   # for INGEST_SECRET  
openssl rand -hex 32   # for SESSION_SECRET
```

---

## Step 3 — Deploy to Vercel

### First deploy
1. Push this repo to GitHub (or fork it)
2. Go to https://vercel.com and sign in
3. Click **Add New → Project**
4. Import your GitHub repo
5. Framework preset: **Next.js** (auto-detected)
6. Click **Environment Variables** and add all the variables below
7. Click **Deploy**

### Environment variables to add in Vercel

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | From Supabase Step 1 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | From Supabase Step 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | From Supabase Step 1 |
| `NEXT_PUBLIC_APP_URL` | Your Vercel URL, e.g. `https://pulse-tracker-abc123.vercel.app` |
| `TELEGRAM_BOT_TOKEN` | From Step 2 |
| `TELEGRAM_CHAT_ID` | From Step 2 (your user ID number) |
| `TELEGRAM_WEBHOOK_SECRET` | 64-char hex string from openssl |
| `INGEST_SECRET` | 64-char hex string from openssl |
| `SESSION_SECRET` | 64-char hex string from openssl |
| `ANTHROPIC_API_KEY` | From console.anthropic.com |
| `AI_MODEL_FAST` | `claude-haiku-5-5` |
| `AI_MODEL_SMART` | `claude-sonnet-5-5` |

After adding env vars, Vercel redeploys automatically. Wait for it to finish.

Your app URL is shown at the top of the Vercel project page — something like:
`https://pulse-tracker-abc123.vercel.app`

---

## Step 4 — Set the Telegram webhook

This tells Telegram where to send messages to your bot.

Replace the placeholders and open this URL in your browser (or run it with curl):

```
https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook?url=https://<YOUR_VERCEL_URL>/api/telegram&secret_token=<YOUR_WEBHOOK_SECRET>
```

Example:
```
https://api.telegram.org/bot123456789:ABCdef.../setWebhook?url=https://pulse-tracker-abc123.vercel.app/api/telegram&secret_token=abc123...
```

You should get: `{"ok":true,"result":true,"description":"Webhook was set"}`

---

## Step 5 — First login

1. Open Telegram and find your Pulse bot (search for the username you chose)
2. Send: `/login`
3. The bot replies with a magic link — tap it
4. Your browser opens and you're logged in to Pulse!
5. You'll be prompted to set up Face ID — tap **Set up Face ID / Touch ID** and follow the prompts on your iPhone
6. After that, you can log in instantly with Face ID from your iPhone home screen

### Add to iPhone home screen (PWA)
1. Open your Vercel URL in Safari on your iPhone
2. Tap the **Share** button (box with arrow pointing up)
3. Scroll down and tap **Add to Home Screen**
4. Tap **Add**
5. Pulse now lives on your home screen and launches full-screen like a native app

---

## Step 6 — Generate PWA icons

You need icon images in `public/icons/`. Create three PNG files:
- `icon-192.png` — 192×192 pixels
- `icon-512.png` — 512×512 pixels  
- `icon-180.png` — 180×180 pixels (for iOS)

A simple option: use https://favicon.io/favicon-generator/ — type "P", choose a lime green background (`#C6F432`), dark text, and download. Rename the files and put them in `public/icons/`.

---

## Step 7 — Monthly goal setup

1. Log in to Pulse
2. Tap the gear icon (top right on any page) → **Settings**
3. Under **Stores & Goals**, update each store's monthly goal (default is $2,000)
4. Tap **Save changes** for each store

---

## Troubleshooting

**Bot doesn't respond:**
- Double-check your webhook is set (Step 4)
- Verify `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` in Vercel env vars match what you set
- Vercel logs: open your project → **Functions** tab → find `/api/telegram`

**Magic link says expired:**
- Links expire in 10 minutes. Send `/login` again.
- Check your server clock is correct (should be automatic on Vercel)

**Login page shows but Face ID doesn't work:**
- Face ID only works on the actual deployed HTTPS URL, not `localhost`
- Make sure `NEXT_PUBLIC_APP_URL` matches your exact Vercel URL (no trailing slash)

**Supabase errors:**
- In Supabase SQL editor, check that all tables were created: run `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';`
- If the schema run failed partway through, run it again (the unique constraint on stores.id prevents duplicate inserts)

---

## Phase 2 prep — Gmail setup (do this after Phase 2 is built)

For Phase 2, you'll add a Google Apps Script to each of your 3 Gmail accounts. You'll need:
- The Google Apps Script file (provided in `google-apps-script/pulse-ingest.gs`)
- Your `NEXT_PUBLIC_APP_URL` (the Vercel URL)
- Your `INGEST_SECRET`

Instructions will be in the Phase 2 release.
