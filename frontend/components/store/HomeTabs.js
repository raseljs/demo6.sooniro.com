'use client';
import { useState } from 'react';
import { ProductGrid, ProductRail } from './ProductCard';

/**
 * Pill tabs above a product row (e.g. Newest / Best Deals). The first tab comes ready-made from the
 * server; the others only carry their product list and are drawn when tapped, which keeps the page
 * small and quick to start on phones.
 */
export default function HomeTabs({ tabs, tone = 'light' }) {
  const [active, setActive] = useState(tabs[0]?.key);
  const current = tabs.find((t) => t.key === active) || tabs[0];
  const dark = tone === 'dark';
  return (
    <>
      <div role="tablist" className="no-scrollbar -mx-3.5 mb-4 flex gap-2 overflow-x-auto px-3.5 sm:mx-0 sm:flex-wrap sm:px-0 md:mb-5">
        {tabs.map((t) => {
          const on = t.key === current.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setActive(t.key)}
              className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${on
                ? 'bg-gold-deep text-white shadow-sm'
                : dark ? 'bg-white text-ink hover:bg-gold-soft' : 'bg-white text-ink-2 ring-1 ring-line hover:bg-mint hover:text-gold-deep'}`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel">
        {current.content ?? (current.view === 'grid'
          ? <ProductGrid products={current.products || []} />
          : <ProductRail products={current.products || []} tone={current.tone || 'light'} isNew={current.isNew} />)}
      </div>
    </>
  );
}
