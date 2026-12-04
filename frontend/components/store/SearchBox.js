'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { API_BASE, discountPct, imgUrl, taka } from '@/lib/format';

const EMPTY = { brands: [], products: [], total: 0 };

// Suggestions come straight from the API server (it allows this site), not through the shop's /api proxy:
// some hosts' proxies now and then hand back an empty reply, and the box then looked dead.
async function fetchSuggestions(q, signal) {
  const path = `/api/search/suggest?q=${encodeURIComponent(q)}`;
  // direct first; if the API refuses this address (e.g. the shop opened on another domain), use the proxy
  const bases = API_BASE ? [API_BASE, ''] : [''];
  for (const base of bases) {
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(base + path, { signal, headers: { Accept: 'application/json' } });
        const text = await res.text();
        if (res.ok && text) return { ...EMPTY, ...JSON.parse(text) };
        if (!res.ok) break;
      }
    } catch (e) {
      if (e.name === 'AbortError') throw e;
    }
  }
  return EMPTY;
}

/** "Simple Kind to Skin" with the typed words in bold */
function Highlight({ text, q }) {
  const words = q.trim().split(/\s+/).filter((w) => w.length > 1).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) return text;
  const parts = String(text).split(new RegExp(`(${words.join('|')})`, 'ig'));
  return parts.map((part, i) => (i % 2 ? <b key={i} className="font-semibold text-gold-deep">{part}</b> : part));
}

export default function SearchBox({ compact = false, hints = [] }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [data, setData] = useState(EMPTY);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1); // keyboard-highlighted product
  const input = useRef(null);
  const box = useRef(null);
  const term = q.trim();
  const [focused, setFocused] = useState(false);
  const [hint, setHint] = useState(''); // product name being typed into the empty box

  // Like Shajgoj: while the box is empty and not in use, it types a product name, pauses, erases it, types the next.
  // Only the box that is on screen animates (the header has one for computers and one for phones).
  const hintKey = hints.join('|');
  useEffect(() => {
    const list = hints.filter(Boolean);
    if (!list.length || focused || q) { setHint(''); return undefined; }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let i = 0;
    let n = 0;
    let erasing = false;
    let t;
    const tick = () => {
      if (!box.current || box.current.offsetParent === null || document.hidden) { t = setTimeout(tick, 1000); return; }
      const word = list[i % list.length];
      if (!erasing) {
        n += 1;
        setHint(word.slice(0, n));
        if (n >= word.length) { erasing = true; t = setTimeout(tick, 1800); return; }
        t = setTimeout(tick, 70);
      } else {
        n -= 1;
        setHint(word.slice(0, n));
        if (n <= 0) { erasing = false; i += 1; t = setTimeout(tick, 400); return; }
        t = setTimeout(tick, 30);
      }
    };
    t = setTimeout(tick, 900);
    return () => clearTimeout(t);
  }, [hintKey, focused, q]); // eslint-disable-line react-hooks/exhaustive-deps

  // Results appear while typing (like Ogerio): a short pause after the last key, then one request
  useEffect(() => {
    if (term.length < 2) { setData(EMPTY); setLoading(false); setActive(-1); return undefined; }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const next = await fetchSuggestions(term, ctrl.signal);
        setData(next);
        setActive(-1);
        setOpen(true);
      } catch (e) {
        if (e.name !== 'AbortError') setData(EMPTY);
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 220);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [term]);

  // close when clicking anywhere else
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const goSearch = () => {
    setOpen(false);
    input.current?.blur();
    router.push(`/shop?q=${encodeURIComponent(term)}`);
  };
  const submit = (e) => {
    e.preventDefault();
    if (active >= 0 && data.products[active]) {
      setOpen(false);
      router.push(`/product/${data.products[active].slug}`);
    } else if (term) goSearch();
  };
  // ✕ empties the box and puts the page back as it was
  const clear = () => {
    setQ('');
    setData(EMPTY);
    setOpen(false);
    input.current?.focus();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { if (open) setOpen(false); else if (q) clear(); }
    if (!open || !data.products.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % data.products.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i <= 0 ? data.products.length - 1 : i - 1)); }
  };

  const show = open && term.length >= 2;
  return (
    <form ref={box} onSubmit={submit} className="relative w-full" role="search">
      <div className={`flex items-center overflow-hidden rounded-full border-2 border-gold/55 bg-white transition hover:border-gold/80 focus-within:border-gold-deep focus-within:ring-4 focus-within:ring-gold-soft ${compact ? 'h-11' : 'h-12'}`}>
        <span className="grid h-full w-11 shrink-0 place-items-center pl-1 text-stone-500" aria-hidden="true">
          {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-stone-300 border-t-gold-deep" /> : <Icon name="search" className="h-[18px] w-[18px]" />}
        </span>
        <input
          ref={input}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          value={q}
          onChange={(e) => { setQ(e.target.value); if (e.target.value.trim().length >= 2) setOpen(true); }}
          onFocus={() => { setFocused(true); if (term.length >= 2) setOpen(true); }}
          onBlur={() => setFocused(false)}
          onKeyDown={onKey}
          placeholder={hint || 'Search products or brands…'}
          className="h-full min-w-0 flex-1 bg-transparent pr-1 text-[15px] text-ink outline-none placeholder:text-stone-400"
          aria-label="Search products or brands"
          aria-expanded={show}
          aria-controls="search-suggestions"
          role="combobox"
          aria-autocomplete="list"
        />
        {q ? (
          <button type="button" onClick={clear} aria-label="Clear search"
            className="mr-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full text-stone-400 transition hover:bg-stone-200/70 hover:text-ink">
            <Icon name="x" className="h-4 w-4" />
          </button>
        ) : null}
        {/* search by photo (reads the words printed on the pack) */}
        <Link prefetch={false} href="/image-search" aria-label="Search by photo" title="Search by photo"
          className="mr-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full text-champagne-deep transition hover:bg-champagne-soft hover:text-gold-deep">
          <Icon name="camera" className="h-[19px] w-[19px]" />
        </Link>
        <button type="submit" className={`mr-1 shrink-0 rounded-full font-semibold transition ${compact ? 'h-9 px-3.5 text-[13px] bg-gold-deep text-white' : 'h-10 px-5 text-sm text-gold-deep hover:bg-gold-soft'}`}>
          Search
        </button>
      </div>

      {show ? (
        <div id="search-suggestions" className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto overscroll-contain rounded-2xl bg-white text-ink shadow-2xl ring-1 ring-black/5">
          {data.brands.length ? (
            <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 px-3 py-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">Brands</span>
              {data.brands.map((b) => (
                <Link prefetch={false} key={b.slug} href={`/shop?brand=${b.slug}`} onClick={() => setOpen(false)}
                  className="rounded-full bg-mint px-3 py-1 text-xs font-semibold text-gold-deep transition hover:bg-gold-deep hover:text-white">
                  {b.name}
                </Link>
              ))}
            </div>
          ) : null}

          {data.products.length ? (
            <>
              <ul role="listbox" className="py-1">
                {data.products.map((p, i) => {
                  const off = discountPct(p.regular_price, p.sale_price);
                  return (
                    <li key={p.id} role="option" aria-selected={i === active}>
                      <Link prefetch={false} href={`/product/${p.slug}`} onClick={() => setOpen(false)} onMouseEnter={() => setActive(i)}
                        className={`flex items-center gap-3 px-3 py-2 transition ${i === active ? 'bg-mint' : 'hover:bg-mint'}`}>
                        <Image src={imgUrl(p.thumbnail)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-lg bg-white object-contain ring-1 ring-black/5" />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-[13px] leading-snug text-ink-2 sm:text-sm"><Highlight text={p.name} q={term} /></span>
                          {p.brand ? <span className="mt-0.5 block text-[11px] text-stone-400">{p.brand}</span> : null}
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-sm font-bold text-gold-deep">{taka(p.price)}</span>
                          {off > 0 ? <span className="block text-[11px] text-stone-400 line-through">{taka(p.regular_price)}</span> : null}
                          {!p.in_stock ? <span className="block text-[11px] font-semibold text-rose">Out of stock</span> : null}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <button type="button" onClick={goSearch} className="block w-full border-t border-stone-100 px-3 py-2.5 text-center text-sm font-semibold text-gold-deep transition hover:bg-mint">
                See all {data.total > data.products.length ? `${data.total} ` : ''}results for “{term}”
              </button>
            </>
          ) : loading ? (
            <p className="px-4 py-3 text-sm text-slate-500">Searching…</p>
          ) : (
            <p className="px-4 py-3 text-sm text-slate-500">No products found for “{term}”</p>
          )}
        </div>
      ) : null}
    </form>
  );
}
