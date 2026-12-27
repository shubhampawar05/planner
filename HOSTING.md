# Hosting the planner for phone sync

Recommended: **Railway's free plan**. No card, so nothing to be billed. Details were checked on 27 December 2026.

## Free options compared

| | Card? | If you pass the free limit | Good to know |
|---|---|---|---|
| **Railway Free** | No | It stops until next month | Sleeps when idle, so the first visit can be slow; 500 MB of storage |
| Your Mac + Tailscale | Not confirmed | No usage limit | Syncs only while the Mac is awake; Tailscale needed on the phone |
| Fly.io | Yes | You are billed for the whole month | $5 of free usage a month |
| No sync | No | – | Move the planner by hand with a backup file |

Railway includes $5 of usage a month. At its listed rates this planner's memory costs about $1 a month even if it never sleeps, so it should fit easily.

**The main risk:** Railway's pages disagree on how long it keeps stored data once free credit has run out; one says 30 days. Your devices each hold a full copy, so you would lose the sync server, not your planner. If the server is ever reset, open **Settings → Sync** on a device that has your planner and press **Put my planner back**. The code stays the same. If `ALLOW_NEW_SPACES` is `false`, set it to `true` and deploy first.

## 1. Back up

In the planner, use **Settings → Backup → Download backup**.

## 2. Put the code on GitHub

Railway reads the code from https://github.com/shubhampawar05/planner. Your planner entries are not part of it. To send later changes:

```bash
git add -A
```
```bash
git commit -m "Describe the change"
```
```bash
git push
```

## 3. Set up Railway (website only)

1. Sign up at https://railway.com with **GitHub**. That also helps verify the account.
2. Click **New Project → GitHub repo**. When GitHub asks, give Railway access to the `planner` repository only, then pick it.
3. Choose **Add variables**, not "Deploy Now". In the **Variables** tab add:

   | Name | Value |
   |---|---|
   | `PORT` | `8787` |
   | `MAX_SPACE_MB` | `200` |

4. Press **⌘K** (or right-click the empty canvas), create a **Volume**, connect it to the planner service and set its mount path to `/data`. Don't skip this: without it, synced data is lost at every restart.
5. Click **Deploy** at the top of the canvas and wait for it to finish.
6. Open the service's **Settings → Networking → Public Networking → Generate Domain**. If it asks for a port, enter `8787`.
7. Open your new address with `/api/health` on the end. It should say `{"ok":true}`. After a quiet spell the first try can show an error; reload once.

**After 30 days:** new accounts start on a trial. When it ends, or its $5 runs out, the server stops. Go to https://railway.com/workspace/plans, choose **Free**, then redeploy. Do this promptly: Railway deletes trial storage 30 days after the credit expires.

## 4. Connect your devices

1. **Where your planner is now:** Settings → Sync → open **Server address**, enter `https://YOUR-ADDRESS`, then press **Turn on sync**. Copy the pairing code into a password manager.
2. **Phone:** open `https://YOUR-ADDRESS`. On an iPhone, first use Share → **Add to Home Screen** and open it from the new icon, because the icon and Safari keep separate data. Choose **I already have a planner** and enter the code.
3. **Laptop:** do the same at `https://YOUR-ADDRESS` in your everyday browser. From then on you don't need `npm start`.
4. **Check it:** tick a habit on the phone, then press **Sync now** on the laptop.

## 5. Lock it

Once sync is on, stop strangers from storing their planners on your server. Devices with your code can still join.

In Railway's **Variables** tab add `ALLOW_NEW_SPACES` with the value `false`, then click **Deploy**.

If you ever press **Delete synced copy** and want to start again, set it back to `true` and deploy first.

## Later

- **Update the app:** run `npm run check`, commit and `git push`, then redeploy in Railway if it doesn't start by itself.
- **Backups:** download one from Settings now and then. Don't rely on the free server as your only copy.
- **Shut it down:** delete the project in Railway's dashboard. Your devices keep their copies.

- **"No synced planner was found for this code" on every device:** the server lost its data, most often because no Volume is mounted at `/data`. Fix that first (step 3.4), or the next deploy loses it again. Then put the planner back as described at the top.

## What the host can see

Your planner is encrypted before it leaves your device. The host sees sizes, times and network addresses, not what you wrote.

## Alternative: Fly.io

Needs a card and has no spending cap. Settings are in `fly.toml`. Your address is `https://NAME.fly.dev`.

```bash
brew install flyctl
```
```bash
fly auth login
```
```bash
fly apps create NAME
```
```bash
fly volumes create planner_data --app NAME --region bom --size 1
```
```bash
fly deploy --app NAME --ha=false
```
```bash
fly secrets set ALLOW_NEW_SPACES=false --app NAME
```

Run the last one only after sync is on.

Sources: [Railway free plan](https://docs.railway.com/reference/pricing/free-trial), [Railway prices](https://railway.com/pricing), [Railway volumes](https://docs.railway.com/reference/volumes), [Fly.io free plan](https://docs.fly.io/about/free-plan), [Tailscale](https://tailscale.com/pricing)
