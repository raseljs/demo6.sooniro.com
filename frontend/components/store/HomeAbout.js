import Link from 'next/link';
import Image from '@/components/Img';
import Icon from '@/components/Icon';
import { imgUrl, taka } from '@/lib/format';

// Common questions shown under the About text (plain <details>, so no JavaScript is needed)
const FAQ = [
  ['Are all products 100% original?', 'Yes. We only sell authentic products from trusted importers and brand distributors. Every item is checked before it is packed.'],
  ['Can I pay cash on delivery?', 'Yes. Cash on delivery is available all over Bangladesh. You pay when the parcel reaches you.'],
  ['How do I choose the right product for my skin?', 'Tell us your skin type and concern (oily, dry, acne, dark spots…) by phone or WhatsApp, and we will suggest a simple routine that suits you.'],
  ['Can I return a product?', 'If you receive a wrong or damaged item, contact us within the return period and we will replace it. See our refund policy for the details.'],
];

// "About" block on the home page: the shop's story and promises on one side, a live shelf of its own
// products on the other (or the About image from Settings → General), and short answers to common questions.
export default function HomeAbout({ settings: s, products = [], brands = [] }) {
  const tiles = products.filter((p) => p.thumbnail).slice(0, 5);
  const names = brands.map((b) => b.name);
  const facts = [
    names.length ? {
      icon: 'award',
      title: `${names.length}+ trusted brands`,
      text: `${names.slice(0, 4).join(', ')}${names.length > 4 ? ' and more' : ''}`,
    } : null,
    { icon: 'truck', title: 'Cash on delivery all over Bangladesh', text: 'Pay when your order reaches you.' },
    { icon: 'shield', title: '100% authentic, checked by hand', text: 'Original products from trusted importers.' },
  ].filter(Boolean);

  return (
    <section data-reveal suppressHydrationWarning className="container-x py-8 md:py-14">
      {/* minmax(0,…) columns: without them one long unbreakable line (the truncated fact text) widens the
          column past a phone screen and the whole page scrolls sideways. */}
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-deep">Why shop with us</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink md:text-[32px] md:leading-[1.15]">
            {s.about_title || `About ${s.site_title || 'us'}`}
          </h2>
          <p className="mt-4 max-w-[62ch] whitespace-pre-line text-[15px] leading-7 text-stone-600">{s.about_text}</p>

          <ul className="mt-6 max-w-xl space-y-2.5">
            {facts.map((f) => (
              <li key={f.title} className="flex items-center gap-3.5 rounded-2xl border border-line bg-white px-3.5 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mint text-gold-deep">
                  <Icon name={f.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-ink">{f.title}</span>
                  <span className="block truncate text-sm text-stone-500">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>

          <Link prefetch={false} href="/about-us" className="btn btn-green mt-7 rounded-full px-7">More about us <Icon name="arrow-right" className="h-4 w-4" /></Link>
        </div>

        {s.about_image ? (
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-surface">
            <Image src={imgUrl(s.about_image)} alt={s.about_title || ''} fill widths={[480, 640, 768, 1024, 1280]} sizes="(max-width: 1024px) 100vw, 640px" className="object-cover" />
          </div>
        ) : tiles.length ? (
          <div className="grid aspect-[2/1] grid-cols-4 grid-rows-2 gap-2.5 md:gap-3">
            {tiles.map((p, i) => (
              <Link prefetch={false}
                key={p.id}
                href={`/product/${p.slug}`}
                className={`group relative overflow-hidden border border-line bg-white ${i === 0 ? 'col-span-2 row-span-2 rounded-3xl' : 'rounded-2xl'}`}
              >
                <Image
                  src={imgUrl(p.thumbnail)}
                  alt={p.name}
                  fill
                  widths={[128, 200, 256, 320, 480, 640]}
                  sizes={i === 0 ? '(max-width: 1024px) 50vw, 320px' : '(max-width: 1024px) 25vw, 160px'}
                  className="object-contain p-2 transition duration-500 group-hover:scale-105"
                />
                {i === 0 ? (
                  <span className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/90 px-3.5 py-2.5 shadow-sm ring-1 ring-black/5 backdrop-blur">
                    <span className="line-clamp-1 text-xs font-medium text-stone-700 md:text-sm">{p.name}</span>
                    <span className="block text-sm font-bold text-gold-deep md:text-base">{taka(p.price)}</span>
                  </span>
                ) : null}
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-10 grid gap-6 rounded-3xl bg-sand p-5 md:mt-14 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] md:gap-10 md:p-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-deep">Good to know</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-ink md:text-2xl">Frequently asked questions</h2>
          <p className="mt-2 text-sm leading-6 text-stone-500">Can’t find your answer? Call or WhatsApp us — we reply every day.</p>
        </div>
        <div className="space-y-2.5">
          {FAQ.map(([q, a], i) => (
            <details key={q} className="group rounded-2xl border border-line bg-white px-4 open:shadow-sm" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3.5 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {q}
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-mint text-gold-deep transition group-open:rotate-45">
                  <Icon name="plus" className="h-4 w-4" />
                </span>
              </summary>
              <p className="pb-4 text-sm leading-6 text-stone-600">
                {a}{i === 3 ? <> <Link prefetch={false} href="/refund-policy" className="font-semibold text-gold-deep underline-offset-2 hover:underline">Refund policy</Link></> : null}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
