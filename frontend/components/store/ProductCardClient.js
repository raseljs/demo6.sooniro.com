'use client';
import Link from 'next/link';
import { getImageProps } from 'next/image';
import { compactCount, discountPct, imgUrl, taka } from '@/lib/format';
import { trimSrcSet } from '@/components/Img';
import CardCartButton, { CardQuickActions } from './CardActions';

// A product card. It is a client component on purpose: the page then sends each card as a few fields
// of data (name, price, photo…) instead of its whole HTML layout a second time, which keeps the page
// much lighter for phones. It has no state or effects, so it costs almost nothing to start.

// cards are at most ~240px wide, so these photo sizes cover every screen (incl. high-density phones)
const CARD_WIDTHS = [200, 320, 360, 480, 640];

// Each brand gets one soft colour for its chip (same brand → same colour on every page)
const CHIP = [
  'bg-mint text-gold-deep',
  'bg-rose-soft text-rose',
  'bg-sky text-[#6e4d8e]',
  'bg-champagne-soft text-champagne-deep',
  'bg-[#fbf1ed] text-[#a5564a]',
  'bg-stone-100 text-stone-700',
];
const chipFor = (name) => CHIP[[...String(name)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % CHIP.length];

export default function ProductCard({ product: p, priority = false, index = 0, isNew = false }) {
  const off = discountPct(p.regular_price, p.sale_price);
  const label = !p.in_stock ? null : off >= 40 ? 'HOT' : isNew ? 'NEW' : null;
  const href = `/product/${p.slug}`;
  // A plain <img> with the same optimised sizes as next/image, but nothing to start up in the browser
  // (a page has dozens of cards, so this keeps phones quick when the page first loads).
  const { props: photo } = getImageProps({
    src: imgUrl(p.thumbnail),
    alt: p.name,
    fill: true,
    priority,
    sizes: '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px',
    className: 'object-contain transition duration-500 group-hover:scale-[1.04]',
  });
  photo.srcSet = trimSrcSet(photo.srcSet, CARD_WIDTHS);
  return (
    <div
      data-product-card
      data-preview={JSON.stringify({ name: p.name, price: p.price, regular: p.regular_price, sale: p.sale_price })}
      data-reveal
      suppressHydrationWarning
      style={{ '--reveal-delay': `${(index % 6) * 60}ms` }}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition duration-300 hover:border-gold-line hover:shadow-[0_18px_34px_-22px_rgba(74,25,66,0.45)]"
    >
      {/* photo */}
      <div className="relative p-2 sm:p-2.5">
        <Link prefetch={false} href={href} className="relative block aspect-square overflow-hidden rounded-xl bg-white" tabIndex={-1} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img {...photo} fetchPriority={priority ? 'high' : undefined} />
        </Link>
        {off > 0 ? (
          <span className="absolute left-3.5 top-3.5 rounded-md bg-gold-deep px-1.5 py-0.5 text-[11px] font-bold text-white sm:left-4 sm:top-4 sm:text-xs">−{off}%</span>
        ) : null}
        <div className="absolute right-3.5 top-3.5 sm:right-4 sm:top-4"><CardQuickActions product={p} /></div>
        {label ? (
          <span className={`absolute bottom-3 right-3.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white sm:right-4 sm:text-[11px] ${label === 'HOT' ? 'bg-rose' : 'bg-gold'}`}>{label}</span>
        ) : null}
      </div>

      {/* details */}
      <div className="flex flex-1 flex-col px-2.5 pb-2.5 sm:px-3 sm:pb-3">
        <div className="flex min-h-5 items-center">
          {p.brand ? <span className={`brand-chip ${chipFor(p.brand)}`}>{p.brand}</span> : null}
        </div>
        <Link prefetch={false} href={href} className="mt-1.5">
          <h3 className="line-clamp-2 min-h-[2.7em] text-[13px] font-medium leading-[1.35] text-ink transition group-hover:text-gold-deep sm:text-sm">{p.name}</h3>
        </Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-2 gap-y-0.5">
          <div className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-base font-bold text-gold-deep sm:text-lg">{taka(p.price)}</span>
            {off > 0 ? <span className="text-xs text-stone-400 line-through">{taka(p.regular_price)}</span> : null}
          </div>
          <span className={`text-[11px] font-semibold sm:text-xs ${p.in_stock ? 'text-instock' : 'text-rose'}`}>{p.in_stock ? 'In stock' : 'Out of stock'}</span>
        </div>
        {/* ★ rating (reviews) · units sold — only what the product actually has */}
        {p.reviews > 0 || p.sold > 0 ? (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-stone-500 sm:text-xs">
            {p.reviews > 0 ? (
              <span className="inline-flex items-center gap-1">
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 fill-amber-400"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" /></svg>
                <span className="font-medium text-stone-600">{Number(p.rating).toFixed(1)}</span> ({p.reviews})
              </span>
            ) : null}
            {p.sold > 0 ? <span>{compactCount(p.sold)} sold</span> : null}
          </p>
        ) : null}
        <div className="mt-auto pt-3"><CardCartButton product={p} /></div>
      </div>
    </div>
  );
}
