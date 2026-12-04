// Shared catalog queries (storefront + admin)
const db = require('../db');
const H = require('../utils/helpers');

const PRICE = '(CASE WHEN p.sale_price > 0 THEN p.sale_price ELSE p.regular_price END)';
// Units sold: delivered orders minus returned items, plus the admin's own correction (products.sold_adjust)
const SOLD = `(COALESCE((SELECT SUM(oi.qty - oi.returned_qty) FROM order_items oi JOIN orders o ON o.id = oi.order_id
  WHERE oi.product_id = p.id AND o.delivery_status = 'delivered'), 0) + p.sold_adjust)`;
// Approved reviews only (Admin → Product Reviews can hide or delete fake ones)
const RATING = "(SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved')";
const REVIEWS = "(SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved')";
// brand_name: shown as a small chip on the product cards; rating / reviews / sold: the line under the price
const CARD_COLS = `p.id, p.name, p.slug, p.thumbnail, p.images, p.regular_price, p.sale_price, p.qty, p.type, p.sku,
  (SELECT b.name FROM brands b WHERE b.id = p.brand_id) AS brand_name,
  ${RATING} AS rating_avg, ${REVIEWS} AS review_count, ${SOLD} AS sold_count`;

/** Rating, review count and units sold for one product (the product page) */
async function productStats(id) {
  const row = await db.one(`SELECT ${RATING} AS rating_avg, ${REVIEWS} AS review_count, ${SOLD} AS sold_count FROM products p WHERE p.id = ?`, [id]);
  return stats(row || {});
}

const stats = (p) => ({
  rating: Math.round(H.num(p.rating_avg) * 10) / 10,
  reviews: H.int(p.review_count),
  sold: Math.max(0, H.int(p.sold_count)),
});

async function allCategories() {
  return db.query('SELECT id, name, slug, parent_id, image, featured, show_on_home, sort_order, description FROM categories ORDER BY sort_order ASC, id ASC');
}

function buildTree(rows) {
  const map = new Map(rows.map((r) => [Number(r.id), { ...r, children: [] }]));
  const roots = [];
  for (const node of map.values()) {
    const parent = node.parent_id ? map.get(Number(node.parent_id)) : null;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

/** id of a category plus all of its descendants */
function descendantIds(rows, id) {
  const ids = [Number(id)];
  for (let i = 0; i < ids.length; i++) {
    for (const r of rows) if (Number(r.parent_id) === ids[i] && !ids.includes(Number(r.id))) ids.push(Number(r.id));
  }
  return ids;
}

const card = (p) => {
  const images = H.parseJSON(p.images, []);
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    thumbnail: p.thumbnail || images[0] || null,
    hover_image: images.find((i) => i !== p.thumbnail) || null,
    regular_price: H.num(p.regular_price),
    sale_price: H.num(p.sale_price),
    price: H.priceOf(p),
    in_stock: H.int(p.qty) > 0,
    type: p.type,
    brand: p.brand_name || null,
    ...stats(p),
  };
};

/**
 * Product listing with filters.
 * opts: { categoryIds, brandIds, min, max, q, sort, page, per_page, excludeId, includeDraft }
 */
/** Search words: split on spaces, trim stray punctuation, at most 8 */
function searchTerms(q) {
  const terms = String(q).split(/\s+/).map((t) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%+]+$/gu, '')).filter(Boolean).slice(0, 8);
  return terms.length ? terms : [String(q).trim()];
}

async function listProducts(opts = {}) {
  const where = [];
  const params = [];
  if (!opts.includeDraft) { where.push('p.status = ?'); params.push('published'); }
  if (opts.categoryIds && opts.categoryIds.length) {
    where.push('p.id IN (SELECT product_id FROM product_categories WHERE category_id IN (?))');
    params.push(opts.categoryIds);
  }
  if (opts.brandIds && opts.brandIds.length) { where.push('p.brand_id IN (?)'); params.push(opts.brandIds); }
  if (H.num(opts.min) > 0) { where.push(`${PRICE} >= ?`); params.push(H.num(opts.min)); }
  if (H.num(opts.max) > 0) { where.push(`${PRICE} <= ?`); params.push(H.num(opts.max)); }
  const q = String(opts.q || '').trim();
  if (q) {
    // every word must appear somewhere (name, SKU or brand), so "cosrx snail" finds "COSRX Advanced Snail 96…"
    const terms = searchTerms(q);
    for (const t of terms) {
      where.push('(p.name LIKE ? OR p.sku LIKE ? OR p.brand_id IN (SELECT b.id FROM brands b WHERE b.name LIKE ?))');
      params.push(`%${t}%`, `%${t}%`, `%${t}%`);
    }
  }
  if (opts.excludeId) { where.push('p.id <> ?'); params.push(opts.excludeId); }
  const order = {
    latest: 'p.id DESC',
    price_asc: `${PRICE} ASC, p.id DESC`,
    price_desc: `${PRICE} DESC, p.id DESC`,
    name_asc: 'p.name ASC',
  }[opts.sort] || (q ? 'CASE WHEN p.name LIKE ? THEN 0 WHEN p.name LIKE ? THEN 1 ELSE 2 END, p.sort_order DESC, p.id DESC' : 'p.sort_order DESC, p.id DESC');
  // with a search and no chosen sort: names starting with the words first, then names holding the whole phrase
  const orderParams = q && !['latest', 'price_asc', 'price_desc', 'name_asc'].includes(opts.sort) ? [`${q}%`, `%${q}%`] : [];
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const page = Math.max(1, H.int(opts.page, 1));
  const per_page = Math.min(100, Math.max(1, H.int(opts.per_page, 16)));
  const totalRow = await db.one(`SELECT COUNT(*) AS c FROM products p ${w}`, params);
  const rows = await db.query(
    `SELECT ${CARD_COLS} FROM products p ${w} ORDER BY ${order} LIMIT ? OFFSET ?`,
    [...params, ...orderParams, per_page, (page - 1) * per_page]
  );
  return H.paged(rows.map(card), totalRow.c, { page, per_page });
}

module.exports = { PRICE, CARD_COLS, allCategories, buildTree, descendantIds, card, listProducts, productStats, searchTerms };
