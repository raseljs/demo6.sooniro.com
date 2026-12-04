import { Suspense } from 'react';
import Link from 'next/link';
import Image from '@/components/Img';
import { getBrands, getHome, getLayout, getProducts } from '@/lib/api';
import { discountPct, imgUrl } from '@/lib/format';
import HeroSlider from '@/components/store/HeroSlider';
import { ProductGrid, ProductRail, slimProduct as slim } from '@/components/store/ProductCard';
import { SectionTitle, EmptyState, TrustBar } from '@/components/store/Bits';
import AutoRail from '@/components/store/AutoRail';
import HomeTabs from '@/components/store/HomeTabs';
import HomeBrands from '@/components/store/HomeBrands';
import HomeAbout from '@/components/store/HomeAbout';
import HomeTrack from '@/components/store/HomeTrack';
import { FlashSaleBand } from '@/components/store/FlashCountdown';

export const revalidate = 600;

// Everything below the banner and categories is wrapped in its own Suspense boundary. Nothing here waits for
// data (the HTML still arrives complete), but React then wakes up each part of the page in small
// pieces after the top of the page is ready, instead of in one long block. That long block is what
// made phones (and Lighthouse's slow-phone test) report a high "Total Blocking Time".
const Later = ({ children }) => <Suspense fallback={null}>{children}</Suspense>;

export default async function HomePage() {
  const [home, { settings: s }, brands, latestPage, budgetPage] = await Promise.all([
    getHome(), getLayout(), getBrands(), getProducts({ sort: 'latest', per_page: 10 }), getProducts({ max: 500, sort: 'price_desc', per_page: 12 }),
  ]);
  if (!home) {
    return (
      <div className="container-x py-16">
        <EmptyState title="Shop is getting ready" text="We could not load products right now. Please refresh in a moment." />
      </div>
    );
  }
  const sections = home.sections;
  const latest = latestPage?.data?.length ? latestPage.data : home.latest;
  const budget = budgetPage?.data || [];
  const everything = [...new Map([...sections.flatMap((sec) => sec.products), ...latest, ...budget].map((p) => [p.id, p])).values()];
  // one product from each home section shows the range of the shop in the About block
  const shelf = [...new Map([...sections.map((sec) => sec.products[0]), ...latest].filter(Boolean).map((p) => [p.id, p])).values()];
  // brands with the most products on the home page come first
  const rankedBrands = (brands || [])
    .map((b) => ({ ...b, n: everything.filter((p) => (p.brand || '').toLowerCase() === b.name.toLowerCase()).length }))
    .sort((a, b) => b.n - a.n);
  const brandTabs = rankedBrands.filter((b) => b.n > 0).slice(0, 12);
  const firstBrandProducts = brandTabs.length > 1 ? (await getProducts({ brand: brandTabs[0].slug, per_page: 12 }))?.data || [] : [];
  // biggest discounts across the shop
  const deals = everything
    .filter((p) => p.in_stock && discountPct(p.regular_price, p.sale_price) > 0)
    .sort((a, b) => discountPct(b.regular_price, b.sale_price) - discountPct(a.regular_price, a.sale_price))
    .slice(0, 10);

  // Admin "home sections" (Categories → Show on home) become the tabs of "Shop by need"
  const needTabs = sections.map((sec, i) => ({
    key: sec.category.slug || String(i),
    label: sec.category.name,
    href: `/category/${sec.category.slug}`,
    ...(i === 0 ? { content: <ProductRail products={sec.products} /> } : { products: sec.products.map(slim), view: 'rail' }),
  }));
  const banners = home.banners || [];
  const flashOn = Boolean(home.flash?.products?.length);

  const bannerRow = (list, key) => (list.length ? (
    <section key={key} data-reveal suppressHydrationWarning className="container-x grid grid-cols-1 gap-3 py-4 sm:grid-cols-2 md:gap-4 md:py-6">
      {list.map((b) => (
        <Link prefetch={false} key={b.id} href={b.link || '#'} className="group relative block aspect-[2/1] overflow-hidden rounded-2xl bg-surface">
          <Image src={imgUrl(b.desktop_media)} alt={b.title || 'Offer'} fill widths={[480, 640, 768, 1024, 1280]} sizes="(max-width: 640px) 100vw, 640px" className="object-cover transition duration-500 group-hover:scale-[1.03]" />
        </Link>
      ))}
    </section>
  ) : null);

  return (
    <>
      {home.sliders.length ? <HeroSlider slides={home.sliders} /> : null}

      {home.featured_categories.length ? (
        <section data-reveal suppressHydrationWarning className="container-x py-5 md:py-8">
          <SectionTitle title="Shop by category" href="/shop" linkLabel="Explore all" />
          {/* keeps gliding from left to right on its own; stops while the visitor points at it or swipes */}
          <AutoRail>
            {home.featured_categories.map((c) => (
              <Link prefetch={false} key={c.id} href={`/category/${c.slug}`} className="group flex w-[84px] shrink-0 flex-col items-center gap-2 text-center sm:w-[104px] lg:w-[120px]">
                <span className="relative block aspect-square w-full overflow-hidden rounded-full bg-gradient-to-b from-mint to-white ring-1 ring-gold-line transition duration-300 group-hover:ring-2 group-hover:ring-gold-deep">
                  <Image src={imgUrl(c.image)} alt="" fill widths={[128, 200, 256]} sizes="(max-width: 640px) 84px, 120px" className="object-contain p-2.5 mix-blend-multiply transition duration-500 group-hover:scale-110" />
                </span>
                <span className="line-clamp-2 text-xs font-medium leading-tight text-ink-2 transition group-hover:text-gold-deep md:text-sm">{c.name}</span>
              </Link>
            ))}
          </AutoRail>
        </section>
      ) : null}

      <Later>{flashOn ? (
        <FlashSaleBand title={home.flash.title} endsAt={home.flash.ends_at}>
          <ProductRail products={home.flash.products} />
        </FlashSaleBand>
      ) : null}</Later>

      <Later><TrustBar /></Later>

      <Later>{latest.length ? (
        <section className="container-x py-5 md:py-8">
          <SectionTitle reveal bar="mint" icon="sparkles" eyebrow="New arrivals" title="Just landed" href="/shop?sort=latest" />
          <ProductGrid products={latest.slice(0, 10)} isNew />
        </section>
      ) : null}</Later>

      <Later>{bannerRow(banners.slice(0, 2), 'b1')}</Later>

      <Later>{needTabs.length ? (
        <section className="container-x py-5 md:py-8">
          <SectionTitle reveal bar="sky" icon="leaf" eyebrow="Shop by need" title="Find what your skin needs" href={needTabs[0].href} />
          {needTabs.length > 1 ? <HomeTabs tabs={needTabs} /> : needTabs[0].content}
        </section>
      ) : null}</Later>

      <Later>{bannerRow(banners.slice(2, 4), 'b2')}</Later>

      <Later>{deals.length >= 4 ? (
        <section className="container-x py-5 md:py-8">
          <SectionTitle reveal bar="rose" icon="flame" eyebrow="Best sellers" title="Hot sale" href="/shop" />
          <ProductGrid products={deals} />
        </section>
      ) : null}</Later>

      <Later>{brandTabs.length > 1 ? <HomeBrands brands={brandTabs.map(({ name, slug }) => ({ name, slug }))} initial={firstBrandProducts.map(slim)} /> : null}</Later>

      <Later>{budget.length >= 4 ? (
        <section className="container-x py-5 md:py-8">
          <SectionTitle reveal bar="violet" icon="gift" eyebrow="Budget picks" title="Beauty under ৳500" href="/shop?max=500" />
          <ProductRail products={budget} />
        </section>
      ) : null}</Later>

      <Later>{s.about_text ? <HomeAbout settings={s} products={shelf} brands={rankedBrands.filter((b) => b.n > 0)} /> : null}</Later>

      <Later><HomeTrack /></Later>
    </>
  );
}
