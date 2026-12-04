'use client';
import { useState } from 'react';
import { ProductRail } from './ProductCard';
import { SectionTitle } from './Bits';
import { apiFetch } from '@/lib/client';

/** "Shop by Brand": brand tiles; picking one shows that brand's products underneath. */
export default function HomeBrands({ brands, initial }) {
  const [active, setActive] = useState(brands[0]?.slug);
  const [lists, setLists] = useState({ [brands[0]?.slug]: initial });
  const [loading, setLoading] = useState(false);

  const pick = async (slug) => {
    setActive(slug);
    if (lists[slug]) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/products?brand=${encodeURIComponent(slug)}&per_page=10`);
      const data = res.ok ? await res.json() : null;
      setLists((l) => ({ ...l, [slug]: data?.data || [] }));
    } catch {
      setLists((l) => ({ ...l, [slug]: [] }));
    } finally {
      setLoading(false);
    }
  };

  const products = lists[active];
  return (
    <section data-reveal suppressHydrationWarning className="container-x py-5 md:py-8">
      <SectionTitle bar="mint" icon="award" eyebrow="Top brands" title="Shop by brand" href={`/shop?brand=${active}`} />
      <div className="no-scrollbar -mx-3.5 flex gap-2 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:px-0 md:gap-2.5" role="tablist" aria-label="Brands">
        {brands.map((b) => {
          const on = b.slug === active;
          return (
            <button
              key={b.slug}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => pick(b.slug)}
              className={`grid h-14 min-w-[104px] shrink-0 place-items-center rounded-xl border px-4 transition md:h-16 md:min-w-[128px] ${on ? 'border-gold-deep bg-mint' : 'border-line bg-white hover:border-gold-line hover:bg-mint/50'}`}
            >
              <span className={`truncate text-sm font-extrabold uppercase tracking-wide md:text-base ${on ? 'text-gold-deep' : 'text-ink-2'}`}>{b.name}</span>
            </button>
          );
        })}
      </div>
      <div className={`mt-4 transition-opacity md:mt-5 ${loading ? 'opacity-50' : ''}`} aria-busy={loading}>
        {products?.length ? (
          <ProductRail products={products} />
        ) : products ? (
          <p className="rounded-2xl border border-line bg-white px-4 py-10 text-center text-sm text-stone-500">No products from this brand yet.</p>
        ) : (
          <div className="h-80 animate-pulse rounded-2xl bg-surface" />
        )}
      </div>
    </section>
  );
}
