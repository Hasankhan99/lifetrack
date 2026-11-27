// Puts LifeTrack online on your free Cloudflare account, with phone reminders.
// Run it with deploy.bat (or: node server/deploy.mjs). Safe to run again to update.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WRANGLER = 'npx --yes wrangler@4';
const DB_NAME = 'lifetrack';
const KEYS_FILE = join(ROOT, '.vapid.json');   // keep this file: phones are registered against these keys

const sh = (cmd, opts = {}) => spawnSync(cmd, { shell: true, cwd: ROOT, ...opts });
const run = (cmd, opts = {}) => {
  const r = sh(cmd, { stdio: 'inherit', ...opts });
  if (r.status !== 0) { console.error(`\n✗ This step failed: ${cmd}`); process.exit(1); }
};
const capture = (cmd) => { const r = sh(cmd, { encoding: 'utf8', stdio: ['inherit', 'pipe', 'pipe'] }); return { ok: r.status === 0, text: `${r.stdout || ''}${r.stderr || ''}`, out: r.stdout || '' }; };

console.log('\n=== LifeTrack: put the app online with phone reminders ===\n');

// 1. Log in to Cloudflare (opens your browser the first time).
console.log('1/5  Checking your Cloudflare login…');
if (!/You are logged in/i.test(capture(`${WRANGLER} whoami`).text)) {
  console.log('     Your browser will open — log in to Cloudflare and click "Allow".');
  run(`${WRANGLER} login`);
}

// 2. Database for reminder times (Cloudflare D1, free tier).
console.log('2/5  Setting up the reminders database…');
const findDb = () => {
  const r = capture(`${WRANGLER} d1 list --json`);
  try { return JSON.parse(r.out.slice(r.out.indexOf('['))).find((d) => d.name === DB_NAME); } catch { return null; }
};
let db = findDb();
if (!db) { run(`${WRANGLER} d1 create ${DB_NAME}`, { stdio: ['inherit', 'ignore', 'inherit'] }); db = findDb(); }
if (!db) { console.error('✗ Could not create or find the database.'); process.exit(1); }

// 3. Push keys (VAPID). Generated once, stored in .vapid.json.
console.log('3/5  Preparing notification keys…');
let keys;
if (existsSync(KEYS_FILE)) keys = JSON.parse(readFileSync(KEYS_FILE, 'utf8'));
else {
  const kp = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  keys = {
    publicKey: Buffer.from(await webcrypto.subtle.exportKey('raw', kp.publicKey)).toString('base64url'),
    privateJwk: await webcrypto.subtle.exportKey('jwk', kp.privateKey),
  };
  writeFileSync(KEYS_FILE, JSON.stringify(keys, null, 2));
}

// 4. Config + deploy.
console.log('4/5  Uploading the app…');
writeFileSync(join(ROOT, 'wrangler.jsonc'), `// Written by server/deploy.mjs
{
  "name": "lifetrack",
  "main": "server/worker.js",
  "compatibility_date": "2025-09-01",
  "assets": { "directory": "./public", "binding": "ASSETS" },
  "triggers": { "crons": ["* * * * *"] },
  "d1_databases": [{ "binding": "DB", "database_name": "${DB_NAME}", "database_id": "${db.uuid}" }],
  "vars": { "VAPID_PUBLIC": "${keys.publicKey}" },
  "observability": { "enabled": true }
}
`);
run(`${WRANGLER} deploy`);

// 5. Private key as an encrypted secret (never stored in the code).
console.log('5/5  Saving the private notification key as a secret…');
run(`${WRANGLER} secret put VAPID_PRIVATE_JWK`, { input: JSON.stringify(keys.privateJwk), stdio: ['pipe', 'inherit', 'inherit'] });

console.log(`
✓ Done! Your app is online at the https://lifetrack.….workers.dev address shown above.

On your Android phone:
  1. Open that address in Chrome.
  2. Tap ⋮ → "Add to Home screen" / "Install app".
  3. Open LifeTrack → Habits → ⏰ Reminders → "Turn on notifications on this device" → Allow.
  4. Tap "Send a test" to check it works.

Keep the .vapid.json file — if it's deleted, turn notifications off and on again on your phone after redeploying.
`);
