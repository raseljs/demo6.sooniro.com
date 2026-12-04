import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLayout, getProduct } from '@/lib/api';
import { compactCount, discountPct, imgUrl, socialLinks, stripHtml, taka } from '@/lib/format';
import { splitSpecs } from '@/lib/specs';
import { Breadcrumb } from '@/components/store/Bits';
import { ProductRail } from '@/components/store/ProductCard';
import ProductGallery from '@/components/store/ProductGallery';
import ProductActions from '@/components/store/ProductActions';
import ProductTabs from '@/components/store/ProductTabs';
import ShareButtons from '@/components/store/ShareButtons';
import Icon from '@/components/Icon';

export const revalidate = 600;
export async function generateStaticParams() { return []; } // build on first visit, then cached

const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = await getProduct(decode(slug));
  if (!p) return { title: 'Product not found' };
  return {
    title: p.meta_title || p.name,
    description: p.meta_description || stripHtml(p.short_des || p.long_des) || p.name,
    openGraph: { title: p.name, images: p.thumbnail ? [imgUrl(p.thumbnail)] : undefined, type: 'website' },
    alternates: { canonical: `/product/${p.slug}` },
  };
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const [p, { settings }] = await Promise.all([getProduct(decode(slug)), getLayout()]);
  if (!p) notFound();

  const images = [...new Set([p.thumbnail, ...(p.images || [])].filter(Boolean))];
  const cat = p.categories?.[p.categories.length - 1] || p.categories?.[0];
  const ship = settings.shipping || {};
  const reviewCount = Number(p.review_count) || p.reviews?.length || 0;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    image: images.map(imgUrl),
    sku: p.sku || undefined,
    description: stripHtml(p.short_des || p.long_des, 300),
    brand: p.brand ? { '@type': 'Brand', name: p.brand.name } : undefined,
    offers: { '@type': 'Offer', priceCurrency: 'BDT', price: p.price, availability: p.qty > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' },
    aggregateRating: reviewCount > 0 ? { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount } : undefined,
  };

  const { groups: specs, rest: description } = splitSpecs(p.long_des);
  const fee = (own, dflt) => (p.free_shipping ? 'Free' : taka(Number(own) > 0 ? own : dflt));
  const delivery = {
    insideLabel: ship.inside_label, insideTime: ship.inside_time, inside: fee(p.shipping_inside, ship.shipping_inside_dhaka),
    outsideLabel: ship.outside_label, outsideTime: ship.outside_time, outside: fee(p.shipping_outside, ship.shipping_outside_dhaka),
  };
  // Messenger chat with the shop's Facebook page (when one is set in Admin → Settings)
  // (a facebook.com/share/… link has no page name in it, so it gives no Messenger button)
  const fbPage = String(settings.fb_link || '').match(/facebook\.com\/(?:profile\.php\?id=)?(?!share\b|sharer|people\b|pages\b)([^/?#&]+)/i)?.[1];
  const messenger = fbPage ? `https://m.me/${fbPage}` : null;
  // badges on the big photo, same rules as the product cards
  const off = discountPct(p.regular_price, p.sale_price);
  const badges = [
    off > 0 ? { label: `${off}% OFF`, className: 'bg-gold-deep' } : null,
    Number(p.qty) <= 0 ? { label: 'OUT OF STOCK', className: 'bg-stone-700' } : off >= 40 ? { label: 'HOT', className: 'bg-rose' } : null,
  ].filter(Boolean);

  return (
    <div className="container-x py-4 md:py-6">
      <Breadcrumb items={[{ name: 'Home', href: '/' }, cat ? { name: cat.name, href: `/category/${cat.slug}` } : null, { name: p.name }]} />

      <div className="mt-4 grid gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="min-w-0 rounded-2xl bg-white p-3 shadow-sm lg:sticky lg:top-6 lg:col-span-5 lg:self-start">
          <ProductGallery images={images} name={p.name} badges={badges} />
        </div>

        <div className="min-w-0 lg:col-span-7">
          <h1 className="text-xl font-bold leading-snug text-ink-2 sm:text-2xl md:text-[28px]">{p.name}</h1>
          {/* ★ 4.4 · 15 reviews   1.3k+ sold — only what the product actually has */}
          {reviewCount > 0 || p.sold > 0 ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
              {reviewCount > 0 ? (
                <a href="#reviews" className="inline-flex items-center gap-1.5 hover:text-gold-deep">
                  <Icon name="star-fill" className="h-4 w-4 text-amber-400" />
                  <span><b className="font-semibold text-ink-2">{Number(p.rating).toFixed(1)}</b> · {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}</span>
                </a>
              ) : null}
              {p.sold > 0 ? <span>{compactCount(p.sold)} sold</span> : null}
            </div>
          ) : null}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1.5">
            {p.brand ? <span className="text-slate-500">By: <Link prefetch={false} href={`/shop?brand=${p.brand.slug}`} className="font-semibold text-gold-deep hover:underline">{p.brand.name}</Link></span> : null}
            {p.sku ? <span className="text-sm text-slate-500">SKU: <b className="font-semibold text-ink-2">{p.sku}</b></span> : null}
          </div>

          <ProductActions
            product={{
              id: p.id, name: p.name, slug: p.slug, type: p.type, thumbnail: p.thumbnail, qty: p.qty,
              regular_price: p.regular_price, sale_price: p.sale_price, price: p.price,
              attributes: p.attributes, variants: p.variants, size_chart: p.size_chart, flash: p.flash || null,
            }}
            contact={{ phone: settings.phone, whatsapp: settings.whatsapp, messenger }}
            delivery={delivery}
          />

          <ShareButtons follow={socialLinks(settings)} />
        </div>
      </div>

      <ProductTabs specs={specs} description={description} video={p.video} reviews={p.reviews} productId={p.id} rating={p.rating} />

      {p.related?.length ? (
        <section className="mt-8 md:mt-10">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-800">Related Products</h2>
            <Link prefetch={false} href={cat ? `/category/${cat.slug}` : '/shop'} className="pill-link">See All</Link>
          </div>
          <ProductRail products={p.related} />
        </section>
      ) : null}

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </div>
  );
}
