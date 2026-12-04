// Makes the upload packages for Hostinger hPanel (Websites → Add Website → Node.js web app → Upload your files):
//   deploy/hostinger/backend.tar.gz    — the API (Express) code, no node_modules
//   deploy/hostinger/photos-N.tar.gz   — the photos the live shop uses (unpack into the API's UPLOADS_DIR)
//   deploy/hostinger/frontend.tar.gz   — the shop (Next.js) source: Hostinger builds it for you
//   deploy/hostinger/shop-database.sql — all shop data for MySQL (hPanel → Databases → phpMyAdmin → Import)
//   deploy/hostinger/SETTINGS.txt      — the Environment variables to paste into each app, with new secret keys
//
// Usage (in the backend folder):
//   npm run prepare-hostinger                                   (demo70.dreamspaceit.com + api-demo70.dreamspaceit.com)
//   npm run prepare-hostinger -- https://yourshop.com https://api.yourshop.com
// It also runs once by itself when the backend starts and scripts/hostinger.pending exists (progress in
// scripts/prepare-hostinger.log). deploy/ holds passwords and customer data: it never goes to GitHub.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const BACKEND = path.join(__dirname, '..');
const ROOT = path.join(BACKEND, '..');
const FRONTEND = path.join(ROOT, 'frontend');
const OUT = path.join(ROOT, 'deploy', 'hostinger');
const LOG = path.join(__dirname, 'prepare-hostinger.log');
const PENDING = path.join(__dirname, 'hostinger.pending');

// Demo 6 lives at demo70.dreamspaceit.com (DNS in the DreamSpaceIT cPanel, hosting in the client's hPanel)
const strip = (u) => String(u || '').trim().replace(/\/+$/, '');
const cli = require.main === module ? process.argv.slice(2) : [];
// the two addresses may also be written in scripts/hostinger.pending: "https://shop.com https://api.shop.com"
const fromPending = (() => { try { return fs.readFileSync(PENDING, 'utf8').trim().split(/\s+/).filter(Boolean); } catch { return []; } })();
const SITE = strip(cli[0] || process.env.DEPLOY_SITE_URL || fromPending[0] || 'https://demo70.dreamspaceit.com');
const API = strip(cli[1] || process.env.DEPLOY_API_URL || fromPending[1] || 'https://api-demo70.dreamspaceit.com');
// live data = published products only (set DEPLOY_ALL_PRODUCTS=1 to also take the drafts and all photos)
const LIVE_ONLY_PUBLISHED = !process.env.DEPLOY_ALL_PRODUCTS;

function log(...parts) {
  const line = parts.join(' ');
  console.log('[hostinger package]', line);
  try { fs.appendFileSync(LOG, `[${new Date().toISOString()}] ${line}\n`); } catch { /* ignore */ }
}

const rel = (base, p) => path.relative(base, p).split(path.sep).join('/');
const mb = (file) => `${(fs.statSync(file).size / 1048576).toFixed(1)} MB`;

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    log('$', cmd, args.join(' '));
    const env = { ...(opts.env || process.env) };
    delete env.WATCH_REPORT_DEPENDENCIES; // set by `node --watch`; not meant for child processes
    const child = spawn(cmd, args, { ...opts, env, windowsHide: true });
    const out = (d) => { try { fs.appendFileSync(LOG, d); } catch { /* ignore */ } };
    child.stdout.on('data', out);
    child.stderr.on('data', out);
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} stopped with code ${code}`))));
  });
}

function copy(src, dest, skip) {
  fs.cpSync(src, dest, { recursive: true, filter: (s) => { const r = rel(src, s); return r === '' || !skip(r); } });
}

async function prepare() {
  try { fs.writeFileSync(LOG, ''); } catch { /* ignore */ }
  log(`Hostinger packages for the shop ${SITE} and the API ${API}`);
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  // 1. data: a copy of the local shop for the live site → one MySQL file. The copy leaves out draft
  //    products (the old demo items), brands with nothing left and the local admin activity log, so
  //    the live shop starts clean and only the photos it really uses have to be uploaded.
  const snapshot = path.join(OUT, 'live.sqlite');
  {
    const { DatabaseSync } = require('node:sqlite');
    const local = new DatabaseSync(require('../src/config').sqliteFile);
    local.exec(`VACUUM INTO '${snapshot.replace(/'/g, "''")}'`); // consistent copy, even while the shop is running
    local.close();
    if (LIVE_ONLY_PUBLISHED) {
      const live = new DatabaseSync(snapshot);
      const drafts = live.prepare("SELECT COUNT(*) AS n FROM products WHERE status <> 'published'").get().n;
      live.exec(`
        DELETE FROM products WHERE status <> 'published';
        DELETE FROM product_categories WHERE product_id NOT IN (SELECT id FROM products);
        DELETE FROM product_variants WHERE product_id NOT IN (SELECT id FROM products);
        DELETE FROM reviews WHERE product_id NOT IN (SELECT id FROM products);
        DELETE FROM stock_movements WHERE product_id NOT IN (SELECT id FROM products);
        DELETE FROM flash_sale_items WHERE product_id NOT IN (SELECT id FROM products);
        DELETE FROM brands WHERE id NOT IN (SELECT brand_id FROM products WHERE brand_id IS NOT NULL);
        DELETE FROM activity_logs;
      `);
      live.close();
      log(`Live copy: left out ${drafts} draft products and the local activity log`);
    }
  }
  await run(process.execPath, ['scripts/export-for-cpanel.js'], { cwd: BACKEND, env: { ...process.env, SQLITE_FILE: snapshot } });
  fs.copyFileSync(path.join(BACKEND, 'backups', 'shop-for-cpanel.sql'), path.join(OUT, 'shop-database.sql'));
  fs.rmSync(snapshot, { force: true });

  // 2. API package: code only (no dependencies, local database, backups or photos)
  const be = path.join(OUT, 'backend');
  copy(BACKEND, be, (r) => (
    r.startsWith('node_modules') || r.startsWith('backups') || r.startsWith('database/local.sqlite') || /^\.env/.test(r)
    || r.startsWith('uploads/') || /^scripts\/.*\.(pending|log)$/.test(r) || r.startsWith('.claude')
  ));

  // 2b. photos the live data uses, in parts of at most ~3.4 MB (small enough for any upload form).
  //     They are unpacked into the API's UPLOADS_DIR folder, which every deploy leaves alone.
  const sql = fs.readFileSync(path.join(OUT, 'shop-database.sql'), 'utf8');
  const used = [...new Set((sql.match(/\/uploads\/[^\s'"\\),]+/g) || []).map((u) => decodeURIComponent(u.slice('/uploads/'.length))))]
    .filter((f) => !f.includes('..') && fs.existsSync(path.join(BACKEND, 'uploads', f)) && fs.statSync(path.join(BACKEND, 'uploads', f)).isFile())
    .sort();
  const PART = 3.4 * 1048576;
  const parts = [[]];
  let size = 0;
  for (const f of used) {
    const n = fs.statSync(path.join(BACKEND, 'uploads', f)).size;
    if (size + n > PART && parts[parts.length - 1].length) { parts.push([]); size = 0; }
    parts[parts.length - 1].push(f);
    size += n;
  }
  for (const [i, list] of parts.entries()) {
    const dir = path.join(OUT, `photos-${i + 1}`);
    for (const f of list) {
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.copyFileSync(path.join(BACKEND, 'uploads', f), path.join(dir, f));
    }
  }
  log(`Photos: ${used.length} files in ${parts.length} part(s)`);

  // 3. shop package: source only (Hostinger runs `npm run build` itself)
  const fe = path.join(OUT, 'frontend');
  copy(FRONTEND, fe, (r) => (
    r.startsWith('node_modules') || r.startsWith('.next') || /\.log$/.test(r) || /^\.env(?!\.example)/.test(r)
    || r === 'rebuild-and-start.cmd' || r === 'vercel.json'
  ));

  // 4. archives (relative paths, so no drive letters end up inside)
  for (const name of ['backend', 'frontend', ...parts.map((_, i) => `photos-${i + 1}`)]) {
    await run('tar', ['-czf', `${name}.tar.gz`, '-C', name, '.'], { cwd: OUT });
    fs.rmSync(path.join(OUT, name), { recursive: true, force: true });
    log(`${name}.tar.gz ready (${mb(path.join(OUT, `${name}.tar.gz`))})`);
  }

  // 5. settings to paste into hPanel
  const jwt = crypto.randomBytes(32).toString('hex');
  const revalidate = crypto.randomBytes(24).toString('hex');
  const apiHost = new URL(API).hostname;
  fs.writeFileSync(path.join(OUT, 'SETTINGS.txt'), `Hostinger settings for ${SITE}
=====================================================================
Keep this file private: it contains the secret keys of your shop.

1) API app  (domain: ${apiHost})  — upload backend.tar.gz
   Framework: Express · Entry file: server.js · Node.js 22 (or 20/24)
   Environment variables:
NODE_ENV=production
DB_CLIENT=mysql
DB_HOST=localhost
DB_PORT=3306
DB_USER=<MySQL user from hPanel>
DB_PASSWORD=<MySQL password>
DB_NAME=<MySQL database name>
JWT_SECRET=${jwt}
REVALIDATE_SECRET=${revalidate}
TZ_OFFSET_HOURS=6
BACKEND_URL=${API}
FRONTEND_URL=${SITE}
UPLOADS_DIR=/home/<your hPanel user>/domains/${apiHost}/uploads
BACKUPS_DIR=/home/<your hPanel user>/domains/${apiHost}/backups
   Photos: File Manager → domains/${apiHost}/uploads → upload photos-*.tar.gz there and Extract each one.

2) Shop app  (domain: ${new URL(SITE).hostname})  — upload frontend.tar.gz AFTER the API answers at ${API}/api/health
   Framework: Next.js · Build script: build · Output directory: .next
   Environment variables:
NODE_ENV=production
API_URL=${API}
NEXT_PUBLIC_API_URL=${API}
NEXT_PUBLIC_SITE_URL=${SITE}
REVALIDATE_SECRET=${revalidate}
`);
  try { if (fs.existsSync(PENDING)) fs.unlinkSync(PENDING); } catch { /* ignore */ }
  log(`PACKAGES READY → ${OUT} (open SETTINGS.txt for the values to paste into hPanel)`);
}

async function main() {
  try {
    await prepare();
  } catch (e) {
    log('PACKAGING FAILED:', e.stack || e.message);
    throw e;
  }
}

module.exports = main;
module.exports.PENDING = PENDING;

if (require.main === module) main().catch(() => process.exit(1));
