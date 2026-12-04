// The card buttons are plain HTML: they carry what they need in data-* attributes and one shared
// listener (CardActionsHub, mounted once in the shop layout) handles every click. A page full of
// product cards then has nothing to start up per card, which keeps phones quick on first load.

const cartItem = (p) => ({
  product_id: p.id, variant_id: null, name: p.name, variant_name: null, slug: p.slug, image: p.thumbnail,
  price: p.price, regular_price: p.regular_price, stock: p.in_stock ? 9999 : 0,
});

/** "Add to Cart" at the bottom of a product card */
export default function CardCartButton({ product: p }) {
  if (!p.in_stock) {
    // "Notify me": the shared listener opens a small form for the customer's number (SMS when it is back)
    return (
      <button type="button" data-card-notify={JSON.stringify({ id: p.id, name: p.name, thumbnail: p.thumbnail })}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border-2 border-gold-deep bg-white px-1 text-[13px] font-semibold leading-none text-gold-deep transition hover:bg-mint active:scale-95 sm:text-sm">
        <span aria-hidden="true" className="i-mask i-bell h-4 w-4" />
        Notify me
      </button>
    );
  }
  const variable = p.type === 'variable';
  return (
    <button
      type="button"
      data-card-cart={variable ? undefined : JSON.stringify(cartItem(p))}
      data-card-go={variable ? `/product/${p.slug}` : undefined}
      className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gold-deep px-1 text-[13px] font-semibold leading-none text-white transition hover:bg-bronze active:scale-95 sm:text-sm"
    >
      <span aria-hidden="true" className="i-mask i-bag h-4 w-4" />
      {variable ? 'Choose options' : 'Add to cart'}
    </button>
  );
}

/** The round "buy now" button on the card photo */
export function CardQuickActions({ product: p }) {
  if (!p.in_stock) return null;
  const href = p.type === 'variable' ? `/product/${p.slug}` : `/checkout?buy=${p.id}&qty=1`;
  return (
    <button
      type="button"
      data-card-go={href}
      aria-label={`Buy ${p.name} now`}
      title="Buy now"
      className="grid h-8 w-8 place-items-center rounded-full bg-white text-stone-500 shadow-[0_2px_8px_rgba(0,0,0,0.12)] ring-1 ring-black/5 transition hover:bg-gold-deep hover:text-white sm:h-9 sm:w-9"
    >
      <span aria-hidden="true" className="i-mask i-zap h-4 w-4" />
    </button>
  );
}
