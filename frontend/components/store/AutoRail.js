'use client';
import { useEffect, useRef } from 'react';
import Icon from '@/components/Icon';

/**
 * A row that keeps gliding sideways on its own (left → right) and loops without end.
 * It pauses while the pointer is over it, while it is being touched or dragged, when the tab is hidden
 * and for visitors who asked their device for less motion. It can still be swiped or moved with the arrows.
 * The items are drawn three times side by side; only the first copy is visible to screen readers.
 */
export default function AutoRail({ children, speed = 60, gap = 'gap-x-4 sm:gap-x-6', className = '' }) {
  const scroller = useRef(null);
  const copy = useRef(null);
  const state = useRef({ pos: 0, width: 0, paused: false, resumeAt: 0 });

  useEffect(() => {
    const el = scroller.current;
    const first = copy.current;
    if (!el || !first) return undefined;
    const s = state.current;
    const measure = () => {
      // distance from one copy to the next (copy width + the gap after it)
      const next = first.nextElementSibling;
      s.width = next ? next.offsetLeft - first.offsetLeft : first.offsetWidth;
      if (!s.pos) s.pos = s.width; // start on the middle copy so both directions have room
      el.scrollLeft = s.pos;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(first);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(64, now - last);
      last = now;
      if (s.width > 0) {
        if (!s.paused && !reduce.matches && !document.hidden && now >= s.resumeAt) {
          s.pos -= (speed * dt) / 1000; // content moves to the right
          el.scrollLeft = s.pos;
        } else {
          s.pos = el.scrollLeft; // follow manual swipes / arrow clicks
        }
        // keep inside the middle copy: jump by exactly one copy, which looks identical
        if (s.pos <= 0) { s.pos += s.width; el.scrollLeft = s.pos; }
        if (s.pos >= s.width * 2) { s.pos -= s.width; el.scrollLeft = s.pos; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [speed]);

  const pause = (v) => () => { state.current.paused = v; if (!v) state.current.resumeAt = performance.now() + 1200; };
  const nudge = (dir) => {
    const el = scroller.current;
    if (!el) return;
    state.current.resumeAt = performance.now() + 2500;
    el.scrollBy({ left: dir * Math.max(160, el.clientWidth * 0.6), behavior: 'smooth' });
  };

  return (
    <div className={`group/rail relative ${className}`}>
      <div
        ref={scroller}
        className="no-scrollbar flex overflow-x-auto py-1"
        onPointerEnter={pause(true)}
        onPointerLeave={pause(false)}
        onTouchStart={pause(true)}
        onTouchEnd={pause(false)}
        onFocusCapture={pause(true)}
        onBlurCapture={pause(false)}
      >
        {[0, 1, 2].map((n) => (
          <div
            key={n}
            ref={n === 0 ? copy : undefined}
            className={`flex shrink-0 pr-4 sm:pr-6 ${gap}`}
            aria-hidden={n ? 'true' : undefined}
            inert={n ? true : undefined}
          >
            {children}
          </div>
        ))}
      </div>
      <button type="button" onClick={() => nudge(-1)} aria-label="Scroll left"
        className="absolute left-0 top-[38%] hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-md ring-1 ring-black/5 transition hover:bg-gold-deep hover:text-white md:grid md:opacity-0 md:group-hover/rail:opacity-100">
        <Icon name="chevron-left" className="h-4 w-4" />
      </button>
      <button type="button" onClick={() => nudge(1)} aria-label="Scroll right"
        className="absolute right-0 top-[38%] hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-md ring-1 ring-black/5 transition hover:bg-gold-deep hover:text-white md:grid md:opacity-0 md:group-hover/rail:opacity-100">
        <Icon name="chevron-right" className="h-4 w-4" />
      </button>
    </div>
  );
}
