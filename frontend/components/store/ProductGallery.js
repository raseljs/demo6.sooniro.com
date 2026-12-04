'use client';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { imgUrl } from '@/lib/format';

const AUTO_MS = 3500; // time each photo stays when they change by themselves
const AFTER_TOUCH_MS = 10000; // after the customer picks or swipes, wait this long before changing again

/** badges: [{ label, className }] shown in the top-left corner of the big photo (e.g. "40% OFF", "HOT")
 *  With 2+ photos the big photo moves to the next one by itself; touching, swiping, hovering or
 *  picking a thumbnail pauses it, and it waits while the gallery is off screen or the tab is hidden. */
export default function ProductGallery({ images, name, badges = [] }) {
  const list = images.length ? images : [null];
  const [active, setActive] = useState(list[0]);
  const [zoom, setZoom] = useState(null);
  const [hold, setHold] = useState(false);
  // photos drawn so far (plus the next one, loaded early so the change is a smooth fade)
  const [drawn, setDrawn] = useState(() => list.slice(0, 2));
  const pauseUntil = useRef(0);
  const onScreen = useRef(true);
  const box = useRef(null);
  const touchX = useRef(null);
  const strip = useRef(null);
  const thumbs = useRef([]);

  const index = Math.max(0, list.indexOf(active));
  const show = useCallback((src, byHand = true) => {
    if (byHand) pauseUntil.current = Date.now() + AFTER_TOUCH_MS;
    setActive(src);
  }, []);
  const step = (dir) => show(list[(index + dir + list.length) % list.length]);

  // keep the shown photo and the one after it drawn
  useEffect(() => {
    const next = list[(index + 1) % list.length];
    setDrawn((d) => [...new Set([...d, active, next])]);
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  // variant pickers broadcast their image
  useEffect(() => {
    const onVariant = (e) => e.detail && show(e.detail);
    window.addEventListener('variant-image', onVariant);
    return () => window.removeEventListener('variant-image', onVariant);
  }, [show]);

  // only run while the gallery can be seen
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => { onScreen.current = e.isIntersecting; }, { threshold: 0.3 });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);

  // the automatic change
  useEffect(() => {
    if (list.length < 2) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => {
      if (hold || document.hidden || !onScreen.current || Date.now() < pauseUntil.current) return;
      setActive((a) => list[(Math.max(0, list.indexOf(a)) + 1) % list.length]);
    }, AUTO_MS);
    return () => clearInterval(t);
  }, [hold, images]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep the highlighted thumbnail in view inside its strip (without scrolling the page)
  useEffect(() => {
    const el = thumbs.current[index];
    const s = strip.current;
    if (el && s && s.scrollWidth > s.clientWidth) s.scrollTo({ left: el.offsetLeft - s.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [index]);

  const layers = drawn.includes(active) ? drawn : [...drawn, active];

  return (
    <div>
      <div
        ref={box}
        data-product-gallery
        className="relative aspect-square cursor-zoom-in overflow-hidden rounded-2xl bg-white"
        onMouseEnter={() => setHold(true)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseLeave={() => { setZoom(null); setHold(false); }}
        onTouchStart={(e) => { setHold(true); touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          setHold(false);
          const dx = touchX.current === null ? 0 : e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          pauseUntil.current = Date.now() + AFTER_TOUCH_MS;
          if (list.length > 1 && Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
        }}
      >
        {layers.map((src) => {
          const on = src === active;
          return (
            <Image
              key={src || 'none'}
              src={imgUrl(src)}
              alt={on ? name : ''}
              aria-hidden={on ? undefined : true}
              fill
              priority={src === list[0]}
              fetchPriority={src === list[0] ? 'high' : 'auto'}
              sizes="(max-width: 768px) 100vw, 560px"
              className={`object-contain p-3 transition-[opacity,transform] duration-500 md:p-6 ${on ? 'opacity-100' : 'opacity-0'}`}
              style={on && zoom ? { transform: 'scale(1.8)', transformOrigin: `${zoom.x}% ${zoom.y}%`, transitionDuration: '200ms' } : undefined}
            />
          );
        })}
        {badges.length ? (
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap gap-1.5 md:left-4 md:top-4">
            {badges.map((b) => (
              <span key={b.label} className={`rounded-md px-2 py-1 text-xs font-bold tracking-wide text-white shadow-sm md:text-[13px] ${b.className}`}>{b.label}</span>
            ))}
          </div>
        ) : null}
        {list.length > 1 ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-10 flex justify-center gap-1.5 md:hidden" aria-hidden="true">
            {list.map((src, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === index ? 'w-4 bg-gold-deep' : 'w-1.5 bg-stone-300'}`} />)}
          </div>
        ) : null}
      </div>
      {list.length > 1 ? (
        <div className="relative mt-3">
          <div ref={strip} className="no-scrollbar flex gap-2.5 overflow-x-auto p-0.5 pr-10">
            {list.map((src, i) => (
              <button
                key={i}
                ref={(el) => { thumbs.current[i] = el; }}
                type="button"
                onClick={() => show(src)}
                className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white transition md:h-[72px] md:w-[72px] ${active === src ? 'border-2 border-gold-deep' : 'border border-slate-200 hover:border-gold'}`}
                aria-label={`Image ${i + 1}`}
                aria-current={active === src ? 'true' : undefined}
              >
                <Image src={imgUrl(src)} alt="" fill sizes="72px" className="object-contain p-1.5" />
              </button>
            ))}
          </div>
          {list.length > 5 ? (
            <button type="button" onClick={() => strip.current?.scrollBy({ left: 240, behavior: 'smooth' })} aria-label="More images"
              className="absolute right-0 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white text-slate-700 shadow-md ring-1 ring-black/5 hover:text-ink">
              <Icon name="chevron-right" className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
