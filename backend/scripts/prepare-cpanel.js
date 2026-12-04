// Makes the two upload packages for cPanel (shop: demo4.dreamspaceit.com · API: api-demo4.sarkerfabrics.com):
//   1. database/shop-for-cpanel.sql  — all shop data for MySQL (made by export-for-cpanel.js)
//   2. a production build of the storefront for the live addresses (built into frontend/.next-cpanel,
//      so the `npm run dev` window keeps working)
//   3. deploy/backend.tar.gz and deploy/frontend.tar.gz — no node_modules (cPanel installs them)
// Runs once by itself when the backend starts and scripts/cpanel.pending exists, or: node scripts/prepare-cpanel.js
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const BACKEND = path.join(__dirname, '..');
const ROOT = path.join(BACKEND, '..');
const FRONTEND = path.join(ROOT, 'frontend');
const OUT = path.join(ROOT, 'deploy');
const SERVE = path.join(BACKEND, 'uploads', '_deploy'); // so the cPanel upload page can pick the files up
const LOG = path.join(__dirname, 'prepare-cpanel.log');
const PENDING = path.join(__dirname, 'cpanel.pending');
const BUILD_DIR = '.next-cpanel';

const SITE = process.env.DEPLOY_SITE_URL || 'https://demo4.dreamspaceit.com';
const API = process.env.DEPLOY_API_URL || 'https://api-demo4.sarkerfabrics.com';

function log(...parts) {
  const line = `[${new Date().toISOString()}] ${parts.join(' ')}`;
  console.log('[cpanel package]', parts.join(' '));
  try { fs.appendFileSync(LOG, line + '\n'); } catch { /* ignore */ }
}

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    log('$', cmd, args.join(' '));
    // `node --watch` (npm run dev) gives its child WATCH_REPORT_DEPENDENCIES; passed on, it makes Next's build
    // workers send extra messages and the build stops with "Unexpected response from worker"
    const env = { ...(opts.env || process.env) };
    delete env.WATCH_REPORT_DEPENDENCIES;
    const child = spawn(cmd, args, { ...opts, env, windowsHide: true });
    const out = (d) => { try { fs.appendFileSync(LOG, d); } catch { /* ignore */ } };
    child.stdout && child.stdout.on('data', out);
    child.stderr && child.stderr.on('data', out);
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} ${args.join(' ')} stopped with code ${code}`))));
  });
}

const rel = (base, p) => path.relative(base, p).split(path.sep).join('/');
const mb = (file) => `${(fs.statSync(file).size / 1048576).toFixed(1)} MB`;

function copy(src, dest, skip) {
  fs.cpSync(src, dest, { recursive: true, filter: (s) => { const r = rel(src, s); return r === '' || !skip(r); } });
}

async function prepare() {
  try { fs.writeFileSync(LOG, ''); } catch { /* ignore */ }
  const started = Date.now();
  log(`Making cPanel packages for ${SITE} (API ${API})`);
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.rmSync(SERVE, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(SERVE, { recursive: true });

  // 1. data
  await run(process.execPath, ['scripts/export-for-cpanel.js'], { cwd: BACKEND });

  // 2. storefront build for the live addresses (data comes from this computer's backend while building)
  fs.rmSync(path.join(FRONTEND, BUILD_DIR), { recursive: true, force: true });
  await run('npm', ['run', 'build'], {
    cwd: FRONTEND,
    shell: true,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      NEXT_DIST_DIR: BUILD_DIR,
      API_URL: `http://localhost:${process.env.PORT || 5000}`,
      NEXT_PUBLIC_API_URL: API,
      NEXT_PUBLIC_SITE_URL: SITE,
    },
  });
  log('Storefront build finished');

  // 3a. backend package: code + all uploaded photos + the data file
  const be = path.join(OUT, 'backend');
  copy(BACKEND, be, (r) => (
    r.startsWith('node_modules') || r.startsWith('backups') || r.startsWith('database/local.sqlite') || r === '.env'
    || r.startsWith('uploads/_deploy')
    || /^scripts\/.*\.(pending|log)$/.test(r) || r.startsWith('.claude')
  ));
  fs.copyFileSync(path.join(BACKEND, 'backups', 'shop-for-cpanel.sql'), path.join(be, 'database', 'shop-for-cpanel.sql'));

  // 3b. frontend package: code + the new build as .next
  const fe = path.join(OUT, 'frontend');
  copy(FRONTEND, fe, (r) => (
    r.startsWith('node_modules') || r === '.next' || r.startsWith('.next/') || r.startsWith(BUILD_DIR)
    || /\.log$/.test(r) || /^\.env(\.local|\.development.*)?$/.test(r)
  ));
  copy(path.join(FRONTEND, BUILD_DIR), path.join(fe, '.next'), (r) => r === 'cache' || r.startsWith('cache/') || r === 'trace');

  // 4. archives
  for (const name of ['backend', 'frontend']) {
    const file = path.join(OUT, `${name}.tar.gz`);
    await run('tar', ['-czf', `${name}.tar.gz`, '-C', name, '.'], { cwd: OUT }); // relative paths: no drive letters for tar
    fs.copyFileSync(file, path.join(SERVE, `${name}.tar.gz`));
    log(`${name}.tar.gz ready (${mb(file)})`);
  }
  try { if (fs.existsSync(PENDING)) fs.unlinkSync(PENDING); } catch { /* ignore */ }
  log(`PACKAGES READY in ${Math.round((Date.now() - started) / 1000)}s → ${OUT}`);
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
