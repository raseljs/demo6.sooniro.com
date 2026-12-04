'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import Image from 'next/image';
import { API_BASE, imgUrl, taka, telLink, waLink } from '@/lib/format';
import { useCart } from './CartProvider';
import { useCurrentUser } from './HeaderClient';

export default function MobileNav({ menu, contact = {} }) {
  const pathname = usePathname();
  const user = useCurrentUser();
  const { count, subtotal, setOpen: openCart, popKey } = useCart();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [view, setView] = useState('categories'); // or 'brands'
  const [brands, setBrands] = useState(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { if (!open) setView('categories'); }, [open]);

  // brands are fetched the first time "Shop by Brand" is opened (API first, the site's /api as a fallback)
  const openBrands = async () => {
    setView('brands');
    if (brands) return;
    for (const base of API_BASE ? [API_BASE, ''] : ['']) {
      try {
        const res = await fetch(`${base}/api/brands`);
        const raw = await res.text();
        if (res.ok && raw) { setBrands(JSON.parse(raw)); return; }
      } catch { /* try the next way */ }
    }
    setBrands([]);
  };
  // the ☰ button in the header opens this drawer
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener('open-shop-menu', show);
    return () => window.removeEventListener('open-shop-menu', show);
  }, []);

  // product pages have their own bottom bar (price + Add to cart), so the nav steps aside there
  const onProduct = pathname.startsWith('/product/');
  const accountHref = user ? (user.is_staff ? '/admin' : '/dashboard') : '/login';
  const tabs = [
    { href: '/', icon: 'home', label: 'Home', active: pathname === '/' },
    { href: '/shop', icon: 'store', label: 'Shop', active: pathname.startsWith('/shop') },
    { icon: 'grid', label: 'Category', onClick: () => setOpen(true), active: open || pathname.startsWith('/category') },
    // like Ogerio: the cart (with its count) is one thumb-tap away; Track Order moves into the menu
    { icon: 'bag', label: 'Cart', onClick: () => openCart(true), active: pathname === '/cart', badge: count },
    { href: accountHref, icon: 'user', label: 'Account', active: pathname.startsWith('/dashboard') || pathname === '/login' },
  ];

  return (
    <>
      {/* Floating cart summary (desktop; on phones the sticky header has the cart) */}
      {pathname !== '/checkout' && pathname !== '/cart' ? (
        <button
          type="button"
          onClick={() => openCart(true)}
          className="no-print fixed right-0 top-1/2 z-30 hidden -translate-y-1/2 overflow-hidden rounded-l-2xl text-center text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)] lg:block"
          aria-label="Open cart"
        >
          <span data-cart-target="float" className="block bg-gold-deep px-2.5 py-2.5">
            <Icon name="bag" className="mx-auto h-5 w-5 text-white" />
            <span key={popKey} className={`${popKey ? 'cart-badge-pop ' : ''}mt-1 block text-[10px] font-bold tracking-wide`}>{count} ITEMS</span>
          </span>
          <span className="block bg-rose px-2 py-1.5 text-xs font-bold">{taka(subtotal)}</span>
        </button>
      ) : null}

      {onProduct ? null : (
      <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-40 flex items-center gap-1 border-t border-line bg-white/95 px-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_24px_-18px_rgba(0,0,0,0.45)] backdrop-blur lg:hidden">
        {tabs.map((t) => {
          const cls = `flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${t.active ? 'bg-mint text-gold-deep' : 'text-stone-500'}`;
          const body = (
            <>
              <span className="relative">
                <Icon name={t.icon} className="h-5 w-5" />
                {t.badge ? <span key={popKey} className={`${popKey ? 'cart-badge-pop ' : ''}absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose px-1 text-[10px] font-bold leading-none text-white`}>{t.badge > 99 ? '99+' : t.badge}</span> : null}
              </span>
              {t.label}
            </>
          );
          return t.href ? (
            <Link prefetch={false} key={t.label} href={t.href} className={cls} aria-current={t.active ? 'page' : undefined}>{body}</Link>
          ) : (
            <button key={t.label} type="button" onClick={t.onClick} className={cls}>{body}</button>
          );
        })}
      </nav>
      )}

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Categories">
          <div className="absolute inset-0 bg-black/55 animate-fade" onClick={() => setOpen(false)} />
          <aside className="animate-slide-left absolute inset-y-0 left-0 flex w-[84%] max-w-sm flex-col bg-sand">
            <div className="bg-night flex items-center justify-between px-5 py-4 text-white">
              {view === 'brands' ? (
                <button type="button" onClick={() => setView('categories')} className="-ml-1 flex items-center gap-2 text-lg font-bold" aria-label="Back to categories">
                  <Icon name="chevron-left" className="h-5 w-5" /> Brands
                </button>
              ) : <span className="text-lg font-bold">Categories</span>}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="grid h-9 w-9 place-items-center rounded-xl border border-white/20">
                <Icon name="x" className="h-5 w-5" />
              </button>
            </div>
            {view === 'brands' ? (
              <div className="flex-1 overflow-y-auto px-3 py-3">
                {!brands ? <p className="px-3 py-6 text-center text-sm text-stone-500">Loading brands…</p> : null}
                {brands && !brands.length ? <p className="px-3 py-6 text-center text-sm text-stone-500">No brands yet.</p> : null}
                {brands?.length ? (
                  <ul className="grid grid-cols-2 gap-2">
                    {brands.map((b) => (
                      <li key={b.id}>
                        <Link prefetch={false} href={`/shop?brand=${b.slug}`} onClick={() => setOpen(false)}
                          className="flex h-full items-center gap-2 rounded-xl bg-white px-2.5 py-2.5 text-[12.5px] font-semibold text-ink ring-1 ring-line transition active:bg-mint">
                          {b.logo ? (
                            <Image src={imgUrl(b.logo)} alt="" width={28} height={28} className="h-7 w-7 shrink-0 rounded-md object-contain" />
                          ) : (
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-mint text-xs font-bold text-gold-deep">{String(b.name).slice(0, 1)}</span>
                          )}
                          <span className="min-w-0 leading-tight">{b.name}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
            <ul className="flex-1 overflow-y-auto px-3 py-3 text-[15px]">
              <li><Link prefetch={false} href="/shop" className="block rounded-xl px-3 py-3 font-semibold text-ink">All Products</Link></li>
              {menu.map((item, i) => (
                <li key={i} className="mt-1 rounded-xl bg-white">
                  <div className="flex items-center">
                    <Link prefetch={false} href={item.url || '#'} className="flex-1 px-3 py-3 font-semibold text-ink">{item.label}</Link>
                    {item.children?.length ? (
                      <button type="button" className="grid h-11 w-11 place-items-center text-gold-deep" onClick={() => setExpanded(expanded === i ? null : i)} aria-label={`Show ${item.label}`} aria-expanded={expanded === i}>
                        <Icon name="chevron-down" className={`h-4 w-4 transition ${expanded === i ? 'rotate-180' : ''}`} />
                      </button>
                    ) : null}
                  </div>
                  {expanded === i ? (
                    <ul className="border-t border-slate-100 pb-2">
                      {item.children.map((c, j) => (
                        <li key={j}><Link prefetch={false} href={c.url || '#'} className="block px-6 py-2 text-stone-600 hover:text-gold-deep">{c.label}</Link></li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
            )}
            {/* quick links + ways to reach the shop, always at the bottom of the menu */}
            <div className="border-t border-line bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
              <div className="grid grid-cols-2 gap-2 text-[13px] font-semibold">
                {view === 'brands' ? (
                  <button type="button" onClick={() => setView('categories')}
                    className="col-span-2 flex items-center justify-center gap-2 rounded-xl border-2 border-gold-deep bg-white px-3 py-2.5 text-sm text-gold-deep">
                    <Icon name="grid" className="h-4 w-4" /> Shop by Category
                  </button>
                ) : (
                  <button type="button" onClick={openBrands}
                    className="col-span-2 flex items-center justify-center gap-2 rounded-xl border-2 border-gold-deep bg-white px-3 py-2.5 text-sm text-gold-deep">
                    <Icon name="award" className="h-4 w-4" /> Shop by Brand
                  </button>
                )}
                <Link prefetch={false} href="/#flash-sale" className="flex items-center gap-2 rounded-xl bg-rose-soft px-3 py-2.5 text-rose"><Icon name="zap" className="h-4 w-4" /> Flash Sale</Link>
                <Link prefetch={false} href="/shop?sort=latest" className="flex items-center gap-2 rounded-xl bg-mint px-3 py-2.5 text-gold-deep"><Icon name="sparkles" className="h-4 w-4" /> New Arrivals</Link>
                <Link prefetch={false} href="/track-order" className="flex items-center gap-2 rounded-xl bg-sand px-3 py-2.5 text-ink-2"><Icon name="truck" className="h-4 w-4" /> Track Order</Link>
                <Link prefetch={false} href="/faqs" className="flex items-center gap-2 rounded-xl bg-sand px-3 py-2.5 text-ink-2"><Icon name="message" className="h-4 w-4" /> FAQs</Link>
              </div>
              {contact.phone || contact.whatsapp ? (
                <div className="mt-2 flex gap-2">
                  {contact.phone ? (
                    <a href={telLink(contact.phone)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gold-deep py-2.5 text-[13px] font-semibold text-white"><Icon name="phone" className="h-4 w-4" /> Call to order</a>
                  ) : null}
                  {contact.whatsapp ? (
                    <a href={waLink(contact.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#25D366] py-2.5 text-[13px] font-semibold text-white"><Icon name="whatsapp" className="h-4 w-4" /> WhatsApp</a>
                  ) : null}
                </div>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
