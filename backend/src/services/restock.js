// "Notify me" requests: when an out-of-stock product (or one of its variations) has stock again,
// everyone waiting for it gets one SMS with the product link. Runs every couple of minutes from the
// scheduler, and a few seconds after any stock increase, so it works whatever changed the stock.
const db = require('../db');
const config = require('../config');
const { getSettings } = require('./settings');
const { sendSms } = require('./sms');

const fill = (tpl, data) => String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => (data[k] ?? ''));
const MAX_TRIES = 3;

let running = false;
async function sweep() {
  if (running) return;
  running = true;
  try {
    const { sms, general } = await getSettings();
    if (!Number(sms.restock_sms) || !sms.sms_provider || sms.sms_provider === 'none') return; // they stay "waiting" in Admin
    const rows = await db.query(
      `SELECT a.id, a.phone, a.tries, p.name, p.slug, v.name AS variant_name,
              CASE WHEN a.variant_id IS NULL THEN p.qty ELSE v.qty END AS qty
       FROM stock_alerts a JOIN products p ON p.id = a.product_id LEFT JOIN product_variants v ON v.id = a.variant_id
       WHERE a.status = 'waiting' AND p.status = 'published' ORDER BY a.id LIMIT 300`);
    for (const r of rows) {
      if (!(Number(r.qty) > 0)) continue;
      const text = fill(sms.restock_template, {
        product: `${r.name}${r.variant_name ? ` (${r.variant_name})` : ''}`.slice(0, 80),
        shop: general.site_title || '',
        link: `${config.frontendUrl}/product/${r.slug}`,
      });
      const out = await sendSms(r.phone, text);
      if (out.ok) await db.update('stock_alerts', r.id, { status: 'notified', notified_at: db.now(), tries: Number(r.tries) + 1 });
      else if (!out.skipped) await db.update('stock_alerts', r.id, Number(r.tries) + 1 >= MAX_TRIES ? { status: 'failed', tries: Number(r.tries) + 1 } : { tries: Number(r.tries) + 1 });
    }
  } finally {
    running = false;
  }
}

/** called after a stock increase; waits a moment so the change is saved first */
function soon() {
  setTimeout(() => sweep().catch((e) => console.warn('[restock]', e.message)), 4000);
}

module.exports = { sweep, soon };
