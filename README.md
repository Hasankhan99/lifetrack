# LifeTrack — habits, expenses, savings & sleep

A small personal tracker that runs in your browser. Use it offline on your PC, or put it online for free to install it on your phone with reminder notifications. **Your tracking data stays on your device.**

- No frameworks, no build step: one HTML file plus a tiny optional server.
- Works offline, installs like an app (PWA), light and dark themes, fully customizable.
- Optional free Cloudflare server for phone reminder notifications.

## What it tracks

| Section | What you record | Graphs |
|---|---|---|
| ✅ Habits | Good habits to build and bad habits to quit, done once or several times a day | Overall % on track, a count chart per habit, history grid, streaks |
| 💸 Expenses | Date, amount, category, note | Daily spending (with budget line), spending by category |
| 🏦 Savings | Deposits / withdrawals, optional goals | Balance over time, progress bar per goal |
| 😴 Sleep | Tap **Going to sleep** / **I woke up**, or type bedtime and wake time; quality (1–5) | Hours per night vs. your goal, sleep quality |

### 😴 Sleep timer

- At bedtime, open **Sleep** and tap **😴 Going to sleep**. The page shows how long you've been asleep. You can close the app; the timer keeps running.
- In the morning, tap **☀️ I woke up**. LifeTrack saves your bedtime, wake time and hours slept, then asks *How did you sleep?*
- Forgot to tap? Use **Or log it by hand** to type the times, just like before. **Cancel** stops the timer without saving.

### Good and bad habits

| Type | Example | "Times per day" means | On track when… |
|---|---|---|---|
| ✅ **Build** (good) | Prayer — 5 | how many times you want to do it | you reach the goal |
| ✅ **Build** (good) | Exercise — 1 | once a day = a simple tick box | it's ticked |
| 🚫 **Quit** (bad) | Smoking — 0 | the most you allow per day (0 = quit completely) | you stay at or under the limit |
| 🚫 **Quit** (bad) | Coffee — 3 | cut down to at most 3 a day | you stay at or under the limit |

- Habits done once a day are a simple tick box.
- Habits you count (Prayer, Smoking…) have **− / +** buttons for today. Tap any day's box to type the exact number.
- Red means a bad habit went over its limit; a green ✓ means a clean day.
- In **Progress chart**, pick one habit to see its count per day with the goal or limit line, e.g. cigarettes going down.
- Click ✎ on a habit to change its name, emoji, type or times per day.

### ⏰ Reminders (e.g. "Read a book at 7 PM")

On the Habits page, click ✎ on the habit (or add a new one). Set **⏰ Remind at** to `7:00 PM`, choose *Every day / Mon–Fri / Weekends*, and click **Save**. Your reminders are listed in the **⏰ Reminders** box at the bottom of the Habits page.

- **On your phone (app closed too):** put LifeTrack online once; see *Phone notifications* below. Then tap **📱 Turn on notifications on this device**. LifeTrack sends each reminder at its time, just like Google Calendar does, and skips it if you've already done the habit that day.
- **On this PC (`start.bat`):** **Turn on notifications** gives pop-ups while the app is open.
- **Optional:** *Also add to a calendar* gives a Google Calendar link or an `.ics` file if you'd like the reminder in your calendar too.

The **Dashboard** shows everything together. Switch between **7 / 30 / 90 days** at the top of any page, and hover (or tap) a bar or line to see the exact numbers.

## Get the code

```powershell
git clone https://github.com/Hasankhan99/lifetrack.git
cd lifetrack
```

**Requirements:** a modern browser (Chrome or Edge). [Python](https://www.python.org) is needed for `start.bat`, and [Node.js](https://nodejs.org) only for `deploy.bat` (putting it online).

## Start it

**Option 1 — one click (recommended):** double-click **`start.bat`**. It opens the app at `http://localhost:8765`. Keep the black window open while you use it.

**Option 2 — no setup at all:** double-click **`public/index.html`**. Everything works, but the "Install app" button won't appear.

## Install it as an app (Windows, Android, iPhone)

1. Open it with `start.bat` in **Chrome** or **Edge**.
2. Click **⬇ Install app** at the bottom of the sidebar (or the install icon in the address bar).
3. It now has its own icon in the Start menu / taskbar and works offline.

On a phone, see *Phone notifications* below. That puts the app online so you can install it on your phone.

## 📱 Phone notifications (Android)

To send notifications to a phone while the app is closed, LifeTrack needs to be online with a tiny server that checks every minute for due reminders. It runs free on **Cloudflare**, on your own account.

**One-time setup on this PC:**
1. Create a free account at **cloudflare.com** (sign up and verify your email).
2. Double-click **`deploy.bat`**. The first time, your browser opens so you can log in to Cloudflare and click **Allow**. If it asks to register a *workers.dev subdomain*, pick any name, e.g. your nickname.
3. When it finishes, it shows your app's address, like `https://lifetrack.yourname.workers.dev`.

**On your Android phone:**
1. Open that address in **Chrome**, then tap **⋮ → Install app** (or *Add to Home screen*).
2. Open LifeTrack → **Habits** → **⏰ Reminders** → **📱 Turn on notifications on this device** → **Allow**.
3. Tap **Send a test**. A notification should arrive within a few seconds.
4. If notifications are late or missing, go to Android **Settings → Apps → Chrome (or LifeTrack) → Battery → Unrestricted**. Some phones (Xiaomi, Oppo, Vivo…) delay notifications to save battery.

**Good to know**
- The phone app keeps its **own data**, separate from the PC. To move your data, use **Settings → Backup** on the PC, then **Restore backup** on the phone.
- The server stores only what reminders need: your phone's notification address, time zone, reminder names and times, and which reminder habits you've done today. Everything else stays on your phone.
- Keep the **`.vapid.json`** file that `deploy.bat` creates. If it's lost, run `deploy.bat` again, then turn notifications off and on in the app.
- To update the online app after changes, just run `deploy.bat` again.
- Free plan limits are far above what one person uses.

## Make it yours (Settings)

- Your name, the app's name, and your currency symbol (`$`, `€`, `Rs `, `₹` …)
- Light / dark / match-system theme and any accent color
- Sleep goal (hours) and monthly budget
- Turn whole sections on or off
- Add or remove expense categories
- Add, rename, reorder (↑) or delete habits right on the Habits page; edit savings goals on the Savings page

## Your data

- Saved automatically in the browser's local storage.
- **Settings → Backup (JSON)** downloads everything; **Restore backup** loads it back (also how you move to another PC or browser).
- **Export CSV** gives you a spreadsheet of all entries.
- **Load demo data** fills in 4 months of sample data so you can see the graphs — back up first, it replaces your data.

> ⚠ Opening via `start.bat` (`localhost`) and opening `index.html` directly keep **separate** data. Pick one, or use Backup/Restore to move between them. Clearing your browser's site data also clears the app's data, so back up now and then.

## Troubleshooting

| Problem | Fix |
|---|---|
| `deploy.bat` crashes with **"Out of memory"** | Windows has run out of *virtual* memory, often because no page file is set up. Close big apps (many Chrome tabs, code editors) and run it again. For a permanent fix: **Start → "View advanced system settings" → Performance Settings → Advanced → Virtual memory → Change → tick "Automatically manage paging file size" → OK**, then restart. |
| The phone shows no notifications | In the app tap **Send a test**. Then check Android **Settings → Apps → Chrome → Notifications** (allowed) and **Battery → Unrestricted**. |
| "Notifications are blocked" | In Chrome on the phone: **⋮ → Settings → Site settings → Notifications** → allow your LifeTrack address. |
| Phone and PC show different data | Each device keeps its own data. Use **Settings → Backup** on one and **Restore backup** on the other. |

## Files

| File | Purpose |
|---|---|
| `public/index.html` | The whole app (HTML + CSS + JS, no dependencies) |
| `public/sw.js`, `public/manifest.webmanifest` | Makes it installable, work offline, and receive notifications |
| `public/icon*.png`, `public/icon.svg` | App icons |
| `start.bat` | Runs the app on this PC |
| `deploy.bat`, `server/deploy.mjs` | Puts the app online on Cloudflare (for phone notifications) |
| `server/worker.js` | The small reminder server: serves the app and sends due reminders every minute |
| `.vapid.json` *(created by deploy)* | Your notification keys. Keep it private and don't delete it |
