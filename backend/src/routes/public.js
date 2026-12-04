// Storefront API (no login needed unless noted)
const express = require('express');
const db = require('../db');
const H = require('../utils/helpers');
const { ah, fail } = H;
const { requireAuth } = require('../middleware/auth');
const { publicSettings } = require('../services/settings');
const { quote, createOrder, getOrder } = require('../services/orders');
const { startPayment } = require('../services/payment');
const C = require('./catalog');
const { activeSale } = require('../services/flash');
const { sendPurchase } = require('../services/fbcapi');

const router = express.Router();

const menuMap = async () => {
  const rows = await db.query('SELECT location, items FROM menus');
  return Object.fromEntries(rows.map((m) => [m.location, H.parseJSON(m.items, [])]));
};

// Everything the shared layout needs (header, footer, menus) in one request
// names the empty search box types out by itself: best sellers in stock first, then the newest
async function searchHints() {
  const rows = await db.query(
    `SELECT p.name FROM products p WHERE p.status = 'published' AND p.qty > 0
     ORDER BY (p.sold_adjust + COALESCE((SELECT SUM(oi.qty - oi.returned_qty) FROM order_items oi JOIN orders o ON o.id = oi.order_id
                                         WHERE oi.product_id = p.id AND o.delivery_status = 'delivered'), 0)) DESC, p.id DESC
     LIMIT 10`);
  // "COSRX Advanced Snail 96 Mucin Power Essence – 100ml" → without the size, and not too long
  return [...new Set(rows.map((r) => String(r.name).split(/\s+[–—-]\s+/)[0].trim()).filter(Boolean))]
    .map((n) => (n.length > 48 ? `${n.slice(0, 46).trim()}…` : n));
}

router.get('/layout', ah(async (req, res) => {
  const [settings, menus, cats, search_hints] = await Promise.all([publicSettings(), menuMap(), C.allCategories(), searchHints()]);
  res.json({ settings, menus, categories: C.buildTree(cats), search_hints });
}));

router.get('/settings', ah(async (req, res) => res.json(await publicSettings())));

router.get('/home', ah(async (req, res) => {
  const sliders = await db.query('SELECT id, type, position, title, link, desktop_media, mobile_media FROM sliders WHERE status = 1 ORDER BY sort_order ASC, id ASC');
  const cats = await C.allCategories();
  const featured = cats.filter((c) => Number(c.featured));
  const homeCats = cats.filter((c) => Number(c.show_on_home));
  const sections = await Promise.all(homeCats.map(async (c) => ({
    category: { id: c.id, name: c.name, slug: c.slug, description: c.description },
    products: (await C.listProducts({ categoryIds: C.descendantIds(cats, c.id), per_page: 10 })).data,
  })));
  const latest = (await C.listProducts({ sort: 'latest', per_page: 10 })).data;
  // live flash sale (if any) with its products
  let flash = null;
  const sale = await activeSale();
  if (sale) {
    const rows = await db.query(
      `SELECT ${C.CARD_COLS} FROM flash_sale_items i JOIN products p ON p.id = i.product_id
       WHERE i.flash_sale_id = ? AND p.status = 'published' ORDER BY i.id`, [sale.id]
    );
    if (rows.length) flash = { id: sale.id, title: sale.title, starts_at: sale.starts_at, ends_at: sale.ends_at, products: rows.map(C.card) };
  }
  res.json({
    flash,
    sliders: sliders.filter((s) => s.position === 'hero'),
    banners: sliders.filter((s) => s.position === 'banner'),
    featured_categories: featured.map(({ id, name, slug, image }) => ({ id, name, slug, image })),
    sections: sections.filter((s) => s.products.length),
    latest,
  });
}));

router.get('/categories', ah(async (req, res) => res.json(C.buildTree(await C.allCategories()))));

router.get('/categories/:slug', ah(async (req, res) => {
  const cats = await C.allCategories();
  const cat = cats.find((c) => c.slug === req.params.slug);
  if (!cat) fail(404, 'Category not found');
  const trail = [];
  for (let c = cat; c; c = cats.find((x) => Number(x.id) === Number(c.parent_id))) trail.unshift({ name: c.name, slug: c.slug });
  res.json({ ...cat, children: cats.filter((c) => Number(c.parent_id) === Number(cat.id)), breadcrumb: trail });
}));

// only brands that have something on sale (empty brands would just lead to empty pages)
router.get('/brands', ah(async (req, res) => {
  res.json(await db.query(
    `SELECT b.id, b.name, b.slug, b.logo FROM brands b
     WHERE EXISTS (SELECT 1 FROM products p WHERE p.brand_id = b.id AND p.status = 'published') ORDER BY b.name ASC`
  ));
}));

router.get('/products', ah(async (req, res) => {
  const q = req.query;
  let categoryIds = null;
  if (q.category) {
    const cats = await C.allCategories();
    const ids = String(q.category).split(',').map((s) => cats.find((c) => c.slug === s)).filter(Boolean).flatMap((c) => C.descendantIds(cats, c.id));
    categoryIds = ids.length ? ids : [0];
  }
  let brandIds = null;
  if (q.brand) {
    const rows = await db.query('SELECT id FROM brands WHERE slug IN (?)', [String(q.brand).split(',')]);
    brandIds = rows.length ? rows.map((r) => r.id) : [0];
  }
  res.json(await C.listProducts({
    categoryIds, brandIds, min: q.min, max: q.max, q: q.q || q.query, sort: q.sort, page: q.page, per_page: q.per_page || 16,
  }));
}));

router.get('/products/:slug', ah(async (req, res) => {
  const p = await db.one('SELECT * FROM products WHERE slug = ? AND status = ?', [req.params.slug, 'published']);
  if (!p) fail(404, 'Product not found');
  delete p.purchase_price;
  p.images = H.parseJSON(p.images, []);
  p.attributes = H.parseJSON(p.attributes, []);
  p.price = H.priceOf(p);
  const [variants, categories, brand, sizeChart, reviews] = await Promise.all([
    db.query('SELECT id, name, attrs, sku, qty, regular_price, sale_price, image FROM product_variants WHERE product_id = ? ORDER BY id', [p.id]),
    db.query('SELECT c.id, c.name, c.slug FROM categories c JOIN product_categories pc ON pc.category_id = c.id WHERE pc.product_id = ? ORDER BY c.parent_id IS NULL DESC, c.id', [p.id]),
    p.brand_id ? db.one('SELECT id, name, slug FROM brands WHERE id = ?', [p.brand_id]) : null,
    p.size_chart_id ? db.one('SELECT id, name, image FROM size_charts WHERE id = ?', [p.size_chart_id]) : null,
    // name: the customer's account, or the name the admin typed for a review given outside the website (+ where it came from);
    // verified: a website customer who received this product
    db.query(`SELECT r.id, r.rating, r.comment, r.created_at, r.source,
                     CASE WHEN r.user_id IS NULL THEN r.author_name ELSE u.name END AS user_name,
                     CASE WHEN r.user_id IS NOT NULL AND EXISTS (SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id = o.id
                       WHERE o.user_id = r.user_id AND oi.product_id = r.product_id AND o.delivery_status = 'delivered') THEN 1 ELSE 0 END AS verified
              FROM reviews r LEFT JOIN users u ON u.id = r.user_id
              WHERE r.product_id = ? AND r.status = 'approved' ORDER BY r.id DESC LIMIT 50`, [p.id]),
  ]);
  p.variants = variants.map((v) => ({ ...v, attrs: H.parseJSON(v.attrs, {}), price: H.priceOf(v) }));
  p.categories = categories;
  p.brand = brand;
  p.size_chart = sizeChart;
  p.reviews = reviews;
  // rating and review count from all approved reviews (the list above shows the latest 50); units sold
  const stats = await C.productStats(p.id);
  p.rating = stats.rating;
  p.review_count = stats.reviews;
  p.sold = stats.sold;
  delete p.sold_adjust;
  const sale = await activeSale();
  p.flash = sale && (await db.one('SELECT id FROM flash_sale_items WHERE flash_sale_id = ? AND product_id = ? LIMIT 1', [sale.id, p.id]))
    ? { title: sale.title, ends_at: sale.ends_at } : null;
  let related = [];
  if (categories.length) {
    related = (await C.listProducts({ categoryIds: categories.map((c) => c.id), excludeId: p.id, per_page: 8 })).data;
  }
  if (related.length < 4) {
    const more = (await C.listProducts({ excludeId: p.id, sort: 'latest', per_page: 8 })).data;
    related = [...related, ...more.filter((m) => !related.find((r) => r.id === m.id))].slice(0, 8);
  }
  p.related = related;
  res.json(p);
}));

router.get('/search', ah(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  res.json((await C.listProducts({ q, per_page: 8 })).data);
}));

// Search by photo: the shop's page reads the words printed on the pack (in the visitor's browser) and sends
// them here. Each product is scored by how many of those words appear in its name or brand; rare words
// (a brand, "snail", "92") count for more than common ones ("cream", "ml"). One wrong letter is forgiven,
// because label reading often misses a letter.
const words = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ')
  .filter((w) => (w.length >= 3 || /^\d{2,}$/.test(w)));
function oneEditApart(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; let j = 0; let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
router.post('/search/photo', ah(async (req, res) => {
  const seen = [...new Set(words(String(req.body?.text || '').slice(0, 4000)))].slice(0, 200);
  if (!seen.length) return res.json({ matched: [], brands: [], products: [] });
  const rows = await db.query(`SELECT p.id, p.name, b.name AS brand FROM products p LEFT JOIN brands b ON b.id = p.brand_id
                               WHERE p.status = 'published'`);
  const items = rows.map((r) => ({ id: r.id, name: new Set(words(r.name)), brand: new Set(words(r.brand)), brandName: r.brand }));
  const df = new Map();
  for (const it of items) for (const w of new Set([...it.name, ...it.brand])) df.set(w, (df.get(w) || 0) + 1);
  const idf = (w) => Math.log(1 + items.length / (df.get(w) || items.length));
  const scored = items.map((it) => {
    let score = 0;
    const hits = new Set();
    for (const t of seen) {
      let best = 0;
      let bestWord = null;
      const fuzzyOk = t.length >= 5 && !/\d/.test(t); // sizes and numbers ("100ml", "92") must match exactly
      for (const w of new Set([...it.name, ...it.brand])) {
        const weight = idf(w) * (it.brand.has(w) ? 2 : 1);
        let s = 0;
        if (t === w) s = weight;
        else if (fuzzyOk && w.length >= 5 && !/\d/.test(w) && oneEditApart(t, w)) s = weight * 0.7;
        else if (fuzzyOk && w.length >= 5 && (w.startsWith(t) || t.startsWith(w))) s = weight * 0.5;
        if (s > best) { best = s; bestWord = w; }
      }
      if (bestWord) hits.add(bestWord);
      score += best;
    }
    return { id: it.id, score, hits, brand: [...it.brand].some((w) => hits.has(w)) ? it.brandName : null };
  }).filter((x) => x.score >= 1.2).sort((a, b) => b.score - a.score);
  // drop the weak tail when there is a clear winner, keep at most 15
  const top = scored.length ? scored[0].score : 0;
  const kept = scored.filter((x) => x.score >= top * 0.3).slice(0, 15);
  const matched = new Set(kept.slice(0, 3).flatMap((x) => [...x.hits]));
  const brands = new Set(kept.map((x) => x.brand).filter(Boolean));
  if (!kept.length) return res.json({ matched: [], brands: [], products: [] });
  const ids = kept.map((x) => x.id);
  const cards = await db.query(`SELECT ${C.CARD_COLS} FROM products p WHERE p.id IN (${ids.map(() => '?').join(',')})`, ids);
  const byId = new Map(cards.map((r) => [r.id, C.card(r)]));
  res.json({
    matched: [...matched].slice(0, 12),
    brands: [...brands].filter(Boolean).slice(0, 4),
    products: ids.map((id) => byId.get(id)).filter(Boolean),
  });
}));

// Live suggestions for the header search box: matching brands + products (name, SKU or brand name)
router.get('/search/suggest', ah(async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 80);
  if (q.length < 2) return res.json({ brands: [], products: [], total: 0 });
  const words = C.searchTerms(q);
  const brandWords = words.length > 1 ? words.filter((t) => t.length >= 3) : [];
  const [brands, list] = await Promise.all([
    // a brand shows if it holds the whole text, or starts with one of the words ("cosrx snail" → COSRX)
    db.query(`SELECT b.name, b.slug FROM brands b WHERE (b.name LIKE ?${brandWords.map(() => ' OR b.name LIKE ?').join('')})
              AND EXISTS (SELECT 1 FROM products p WHERE p.brand_id = b.id AND p.status = 'published')
              ORDER BY (b.name LIKE ?) DESC, b.name ASC LIMIT 4`, [`%${q}%`, ...brandWords.map((t) => `${t}%`), `${q}%`]),
    C.listProducts({ q, per_page: 8 }),
  ]);
  res.json({ brands, products: list.data, total: list.total });
}));

router.get('/pages/:slug', ah(async (req, res) => {
  const page = await db.one('SELECT id, title, slug, content FROM pages WHERE slug = ? AND status = 1', [req.params.slug]);
  if (!page) fail(404, 'Page not found');
  res.json(page);
}));

router.get('/campaigns/:slug', ah(async (req, res) => {
  const c = await db.one('SELECT * FROM campaigns WHERE slug = ? AND status = 1', [req.params.slug]);
  if (!c) fail(404, 'Campaign not found');
  c.content = H.parseJSON(c.content, {});
  c.carousel = H.parseJSON(c.carousel, []);
  c.reviews = H.parseJSON(c.reviews, []);
  if (c.product_id) {
    const p = await db.one('SELECT id, name, slug, thumbnail, regular_price, sale_price, qty, type, attributes FROM products WHERE id = ?', [c.product_id]);
    if (p) {
      p.attributes = H.parseJSON(p.attributes, []);
      p.price = H.priceOf(p);
      p.variants = (await db.query('SELECT id, name, attrs, qty, regular_price, sale_price, image FROM product_variants WHERE product_id = ?', [p.id]))
        .map((v) => ({ ...v, attrs: H.parseJSON(v.attrs, {}), price: H.priceOf(v) }));
    }
    c.product = p;
  }
  res.json(c);
}));

// Sitemap data
router.get('/sitemap', ah(async (req, res) => {
  const [products, categories, pages] = await Promise.all([
    db.query("SELECT slug, updated_at FROM products WHERE status = 'published' ORDER BY id DESC LIMIT 5000"),
    db.query('SELECT slug FROM categories'),
    db.query('SELECT slug FROM pages WHERE status = 1'),
  ]);
  res.json({ products, categories, pages });
}));

// ---------- Cart / checkout ----------
const publicLines = (lines) => lines.map(({ purchase_price, vat, vat_type, ...l }) => l); // eslint-disable-line no-unused-vars

router.post('/checkout/quote', ah(async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items.slice(0, 100) : [];
  if (!items.length) return res.json({ lines: [], subtotal: 0, shipping: 0, tax: 0, discount: 0, total: 0 });
  const q = await quote({ items, area: req.body.area, coupon: req.body.coupon });
  res.json({ ...q, lines: publicLines(q.lines) });
}));

const publicOrder = (o) => ({
  id: o.id, order_no: o.order_no, name: o.name, phone: o.phone, address: o.address, city: o.city, area: o.area, note: o.note,
  subtotal: o.subtotal, shipping: o.shipping, discount: o.discount, tax: o.tax, total: o.total, paid_amount: o.paid_amount,
  payment_method: o.payment_method, payment_status: o.payment_status, delivery_status: o.delivery_status,
  courier: o.courier, courier_tracking: o.courier_tracking, created_at: o.created_at,
  items: (o.items || []).map((i) => ({ id: i.id, product_id: i.product_id, name: i.name, variant_name: i.variant_name, image: i.image, qty: i.qty, price: i.price })),
});

router.post('/orders', ah(async (req, res) => {
  const source = req.body.source === 'landing' ? 'landing' : 'web';
  const order = await createOrder(req.body, { user: req.user, source });
  sendPurchase(order, req); // Facebook Conversions API (runs in the background)
  let payment_url = null;
  let payment_error = null;
  try {
    payment_url = await startPayment(order);
  } catch (e) {
    payment_error = e.message;
  }
  res.status(201).json({ order: publicOrder(order), key: order.access_key, payment_url, payment_error });
}));

router.get('/orders/view/:orderNo', ah(async (req, res) => {
  const order = await getOrder(String(req.params.orderNo));
  const owner = req.user && Number(order?.user_id) === Number(req.user.id);
  if (!order || (!owner && order.access_key !== req.query.key)) fail(404, 'Order not found');
  res.json(publicOrder(order));
}));

// Track by order number or phone number
router.get('/orders/track', ah(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) fail(422, 'Enter your order number or phone number');
  const phone = H.normalizePhone(q);
  const rows = phone
    ? await db.query('SELECT order_no, created_at, total, delivery_status, payment_status, courier, courier_tracking FROM orders WHERE phone = ? ORDER BY id DESC LIMIT 10', [phone])
    : await db.query('SELECT order_no, created_at, total, delivery_status, payment_status, courier, courier_tracking FROM orders WHERE order_no = ? LIMIT 1', [q.replace(/^#/, '')]);
  if (!rows.length) fail(404, 'No order found. Please check the number and try again.');
  res.json(rows);
}));

// Abandoned-checkout capture ("Incomplete orders" in admin)
router.post('/incomplete', ah(async (req, res) => {
  const b = req.body || {};
  const phone = H.normalizePhone(b.phone);
  const token = String(b.token || '').slice(0, 64);
  if (!token || !phone) return res.json({ ok: false });
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 50).map((i) => ({
    product_id: H.int(i.product_id), variant_id: H.int(i.variant_id) || null, name: String(i.name || '').slice(0, 255),
    variant_name: i.variant_name ? String(i.variant_name).slice(0, 255) : null, qty: H.int(i.qty, 1), price: H.num(i.price),
  }));
  const data = {
    name: String(b.name || '').slice(0, 150) || null, phone, email: b.email ? String(b.email).slice(0, 150) : null,
    address: String(b.address || '').slice(0, 500) || null, items: JSON.stringify(items), total: H.money(b.total), updated_at: db.now(),
  };
  const row = await db.one('SELECT id FROM incomplete_orders WHERE token = ?', [token]);
  if (row) await db.update('incomplete_orders', row.id, data);
  else await db.insert('incomplete_orders', { ...data, token, created_at: db.now() });
  res.json({ ok: true });
}));

router.post('/reviews', requireAuth, ah(async (req, res) => {
  const product_id = H.int(req.body.product_id);
  const rating = Math.min(5, Math.max(1, H.int(req.body.rating, 5)));
  const comment = String(req.body.comment || '').trim().slice(0, 2000);
  if (!product_id) fail(422, 'Product missing');
  if (!comment) fail(422, 'Please write a short review');
  // reviews are the customers' word: the shop's own admin and staff accounts can't post them
  if (req.user.is_staff) fail(403, 'Reviews are for customers. Admin and staff accounts cannot post reviews.');
  // a second try before approval updates the waiting review instead of adding a copy
  const waiting = await db.one("SELECT id FROM reviews WHERE product_id = ? AND user_id = ? AND status = 'pending'", [product_id, req.user.id]);
  if (waiting) await db.update('reviews', waiting.id, { rating, comment, created_at: db.now() });
  else await db.insert('reviews', { product_id, user_id: req.user.id, rating, comment, status: 'pending', created_at: db.now() });
  res.status(201).json({ message: 'Thank you! Your review will appear after approval.' });
}));

// "Notify me" on an out-of-stock product (or one variation): an SMS goes out when it is back
router.post('/stock-alerts', ah(async (req, res) => {
  const product_id = H.int(req.body.product_id);
  const variant_id = H.int(req.body.variant_id) || null;
  const phone = H.normalizePhone(req.body.phone);
  if (!phone) fail(422, 'Please enter a valid 11-digit mobile number (01XXXXXXXXX).');
  const p = await db.one("SELECT id, qty, type FROM products WHERE id = ? AND status = 'published'", [product_id]);
  if (!p) fail(404, 'Product not found');
  const v = variant_id ? await db.one('SELECT id, qty FROM product_variants WHERE id = ? AND product_id = ?', [variant_id, p.id]) : null;
  if (variant_id && !v) fail(404, 'Option not found');
  if (Number((v || p).qty) > 0) fail(422, 'Good news: this is in stock now, you can order it.');
  const waiting = await db.one(`SELECT id FROM stock_alerts WHERE product_id = ? AND phone = ? AND status = 'waiting' AND ${variant_id ? 'variant_id = ?' : 'variant_id IS NULL'}`,
    variant_id ? [p.id, phone, variant_id] : [p.id, phone]);
  if (!waiting) {
    const many = await db.one("SELECT COUNT(*) AS c FROM stock_alerts WHERE phone = ? AND status = 'waiting'", [phone]);
    if (Number(many.c) >= 30) fail(429, 'You are already waiting for many products. We will message you as they come back.');
    await db.insert('stock_alerts', { product_id: p.id, variant_id, phone, user_id: req.user?.id || null, status: 'waiting', tries: 0, created_at: db.now() });
  }
  res.status(201).json({ message: `Done! We will let you know on ${phone} as soon as it is back in stock.` });
}));

// ---------- Customer area ----------
router.get('/my/orders', requireAuth, ah(async (req, res) => {
  const rows = await db.query(
    `SELECT id, order_no, created_at, total, delivery_status, payment_status,
            (SELECT COUNT(*) FROM order_items i WHERE i.order_id = orders.id) AS items_count
     FROM orders WHERE user_id = ? OR phone = ? ORDER BY id DESC LIMIT 200`,
    [req.user.id, req.user.phone || '-']
  );
  const count = (s) => rows.filter((r) => r.delivery_status === s).length;
  res.json({ orders: rows, stats: { total: rows.length, pending: count('pending') + count('confirmed') + count('on_the_way'), delivered: count('delivered') } });
}));

router.get('/my/orders/:orderNo', requireAuth, ah(async (req, res) => {
  const order = await getOrder(String(req.params.orderNo));
  if (!order || (Number(order.user_id) !== Number(req.user.id) && order.phone !== req.user.phone)) fail(404, 'Order not found');
  res.json(publicOrder(order));
}));

module.exports = router;
