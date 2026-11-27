// LifeTrack reminder server (Cloudflare Worker).
//
// - Serves the app from /public (static assets).
// - /api/* lets a phone register its push subscription + reminder times.
// - A cron trigger runs every minute, finds reminders that are due in each
//   phone's own time zone, and sends a Web Push to that phone. The push has no
//   payload; the phone's service worker then calls /api/due to fetch the text.
//
// Only what is needed for reminders is stored: the push endpoint, time zone,
// reminder titles/times, and which reminder habits are already done today.

const MAX_SUBS = 20;          // a personal app: a few phones/browsers at most
const WINDOW_MIN = 15;        // send within 15 min after the reminder time (survives a skipped cron run)

let schemaReady = false;
async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS subs (
    id TEXT PRIMARY KEY,
    endpoint TEXT NOT NULL,
    origin TEXT NOT NULL,
    tz TEXT NOT NULL,
    reminders TEXT NOT NULL DEFAULT '[]',
    done_date TEXT,
    done_ids TEXT NOT NULL DEFAULT '[]',
    sent TEXT NOT NULL DEFAULT '{}',
    pending TEXT NOT NULL DEFAULT '[]',
    updated INTEGER
  )`).run();
  schemaReady = true;
}

/* ---------- helpers ---------- */
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
});
const b64u = (data) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
async function sha(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const validTz = (tz) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch { return 'UTC'; } };
function localNow(tz, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short',
  }).formatToParts(now);
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    mins: (+p.hour % 24) * 60 + +p.minute,
    dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday),
  };
}
function cleanReminders(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 50).filter((r) => r && typeof r.id === 'string' && /^\d\d:\d\d$/.test(r.time)).map((r) => ({
    id: r.id.slice(0, 40),
    title: String(r.title || 'LifeTrack').slice(0, 120),
    body: String(r.body || '').slice(0, 200),
    time: r.time,
    days: (Array.isArray(r.days) ? r.days : [0, 1, 2, 3, 4, 5, 6]).map(Number).filter((d) => d >= 0 && d <= 6),
  }));
}

/* ---------- Web Push (VAPID, RFC 8292) ---------- */
let signingKey;
async function sendPush(env, endpoint, origin) {
  signingKey ||= await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK),
    { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const header = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: origin }));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signingKey, new TextEncoder().encode(`${header}.${claims}`));
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `vapid t=${header}.${claims}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`, TTL: '3600', Urgency: 'high' },
    body: new Uint8Array(0),
  });
  if (res.status >= 300) console.log('push failed', res.status, await res.text().catch(() => ''));
  return res.status;
}

/* ---------- HTTP API ---------- */
async function api(req, env, url) {
  if (url.pathname === '/api/vapid') return json({ key: env.VAPID_PUBLIC || null });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE_JWK) return json({ error: 'server keys not set' }, 503);

  const body = await req.json().catch(() => ({}));
  const endpoint = body.endpoint || (body.subscription && body.subscription.endpoint);
  if (typeof endpoint !== 'string' || !endpoint.startsWith('https://') || endpoint.length > 1000) return json({ error: 'bad endpoint' }, 400);
  const id = await sha(endpoint);
  const db = env.DB;

  switch (url.pathname) {
    case '/api/sync': {
      const exists = await db.prepare('SELECT 1 FROM subs WHERE id = ?').bind(id).first();
      if (!exists) {
        const { n } = await db.prepare('SELECT COUNT(*) AS n FROM subs').first();
        if (n >= MAX_SUBS) return json({ error: 'too many devices' }, 429);
      }
      const doneIds = Array.isArray(body.done) ? body.done.slice(0, 50).map(String) : [];
      await db.prepare(`INSERT INTO subs (id, endpoint, origin, tz, reminders, done_date, done_ids, updated)
          VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
          ON CONFLICT(id) DO UPDATE SET endpoint = ?2, origin = ?3, tz = ?4, reminders = ?5, done_date = ?6, done_ids = ?7, updated = ?8`)
        .bind(id, endpoint, url.origin, validTz(body.tz), JSON.stringify(cleanReminders(body.reminders)),
          String(body.date || '').slice(0, 10), JSON.stringify(doneIds), Date.now()).run();
      return json({ ok: true });
    }
    case '/api/unsync':
      await db.prepare('DELETE FROM subs WHERE id = ?').bind(id).run();
      return json({ ok: true });
    case '/api/due': {   // called by the phone's service worker when a push arrives
      const row = await db.prepare('SELECT pending FROM subs WHERE id = ?').bind(id).first();
      if (!row) return json({ messages: [] });
      await db.prepare(`UPDATE subs SET pending = '[]' WHERE id = ?`).bind(id).run();
      return json({ messages: JSON.parse(row.pending) });
    }
    case '/api/test': {
      const row = await db.prepare('SELECT origin, pending FROM subs WHERE id = ?').bind(id).first();
      if (!row) return json({ error: 'not registered' }, 404);
      const pending = JSON.parse(row.pending);
      pending.push({ title: '🔔 LifeTrack test', body: 'Notifications work! Your habit reminders will arrive like this.', tag: 'test', at: Date.now() });
      await db.prepare('UPDATE subs SET pending = ? WHERE id = ?').bind(JSON.stringify(pending.slice(-10)), id).run();
      const status = await sendPush(env, endpoint, row.origin);
      return json({ ok: status < 300, status });
    }
  }
  return json({ error: 'not found' }, 404);
}

/* ---------- every minute: send due reminders ---------- */
async function runReminders(env, now = new Date()) {
  if (!env.VAPID_PRIVATE_JWK) return;
  const { results } = await env.DB.prepare('SELECT * FROM subs').all();
  for (const s of results) {
    const L = localNow(s.tz, now);
    const reminders = JSON.parse(s.reminders);
    const sent = JSON.parse(s.sent);
    const done = s.done_date === L.date ? JSON.parse(s.done_ids) : [];
    let pending = JSON.parse(s.pending);
    let changed = false;
    for (const r of reminders) {
      const t = toMin(r.time);
      if (!r.days.includes(L.dow) || L.mins < t || L.mins >= t + WINDOW_MIN || sent[r.id] === L.date) continue;
      sent[r.id] = L.date; changed = true;
      if (done.includes(r.id)) continue;               // already done today: stay quiet
      pending.push({ title: r.title, body: r.body, tag: `habit-${r.id}`, at: now.getTime() });
    }
    if (!changed) continue;
    pending = pending.filter((m) => now.getTime() - m.at < 3600e3).slice(-10);
    const keep = Object.fromEntries(Object.entries(sent).filter(([k]) => reminders.some((r) => r.id === k)));
    await env.DB.prepare('UPDATE subs SET sent = ?, pending = ? WHERE id = ?').bind(JSON.stringify(keep), JSON.stringify(pending), s.id).run();
    if (!pending.length) continue;
    const status = await sendPush(env, s.endpoint, s.origin);
    if (status === 404 || status === 410) {             // phone unsubscribed / app uninstalled
      await env.DB.prepare('DELETE FROM subs WHERE id = ?').bind(s.id).run();
    }
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    await ensureSchema(env);
    try { return await api(req, env, url); } catch (e) { console.log('api error', e); return json({ error: 'server error' }, 500); }
  },
  async scheduled(event, env, ctx) {
    await ensureSchema(env);
    ctx.waitUntil(runReminders(env, new Date(event.scheduledTime)));
  },
};
