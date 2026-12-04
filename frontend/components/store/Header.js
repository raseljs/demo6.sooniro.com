import Link from 'next/link';
import Image from '@/components/Img';
import { imgUrl, telLink } from '@/lib/format';
import Icon from '@/components/Icon';
import SearchBox from './SearchBox';
import { AccountButton, HeaderCart, MenuButton } from './HeaderClient';
import HoverMenu from './HoverMenu';

/** The header is white, so it shows the colour logo (Settings → "Logo for light backgrounds").
 *  `variant="dark"` is for dark backgrounds (the footer). */
export function Logo({ settings, className = 'h-9 md:h-10', variant = 'light' }) {
  const src = variant === 'light' ? settings.logo_light || settings.logo : settings.logo || settings.logo_light;
  if (src) {
    return (
      <Image
        src={imgUrl(src)}
        alt={settings.site_title || 'Logo'}
        width={180}
        height={45}
        loading="eager"
        className={`${className} w-auto object-contain`}
      />
    );
  }
  return <span className="text-xl font-extrabold tracking-tight text-gold-deep md:text-2xl">{settings.site_title}</span>;
}

export default function Header({ settings, menu, categories = [], searchHints = [] }) {
  return (
    <>
      <header className="no-print sticky top-0 z-40 bg-white lg:static">
        {/* ── Desktop ─────────────────────────────── */}
        <div className="hidden lg:block">
          <TopStrip settings={settings} />
          <div className="container-x">
            <div className="flex h-[84px] items-center gap-8">
              <Link prefetch={false} href="/" className="shrink-0" aria-label="Home">
                <Logo settings={settings} className="h-11" />
              </Link>
              <div className="min-w-0 flex-1"><div className="mx-auto max-w-[680px]"><SearchBox hints={searchHints} /></div></div>
              <div className="flex shrink-0 items-center gap-1">
                <AccountButton />
                <HeaderCart />
              </div>
            </div>
          </div>
          <div className="border-y border-line">
            <div className="container-x flex h-[50px] items-center">
              <ExploreAll categories={categories} />
              <CategoryBar menu={menu} />
            </div>
          </div>
        </div>

        {/* ── Phone / tablet ──────────────────────── */}
        <div className="border-b border-line px-3.5 pb-3 pt-2.5 shadow-[0_6px_18px_-16px_rgba(0,0,0,0.5)] lg:hidden">
          {/* menu on the left, logo exactly in the middle, account + cart on the right */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex items-center justify-self-start">
              <MenuButton />
            </div>
            <Link prefetch={false} href="/" aria-label="Home" className="justify-self-center">
              <Logo settings={settings} className="h-8" />
            </Link>
            <div className="flex shrink-0 items-center justify-self-end">
              <AccountButton compact />
              <HeaderCart compact />
            </div>
          </div>
          <div className="mt-2.5"><SearchBox compact hints={searchHints} /></div>
        </div>
      </header>
      <Announcements settings={settings} />
    </>
  );
}

function TopStrip({ settings: s }) {
  return (
    <div className="bg-aubergine text-[13px] text-white/90">
      <div className="container-x flex h-9 items-center justify-between gap-6">
        <p className="truncate font-medium">{s.tagline || 'Your beauty. Your choice.'}</p>
        <div className="flex shrink-0 items-center gap-5">
          {s.phone ? (
            <a href={telLink(s.phone)} className="flex items-center gap-1.5 transition hover:text-white">
              <Icon name="phone" className="h-3.5 w-3.5" /> {s.phone}
            </a>
          ) : null}
          <span className="h-3.5 w-px bg-white/25" />
          <Link prefetch={false} href="/track-order" className="flex items-center gap-1.5 transition hover:text-white">
            <Icon name="truck" className="h-3.5 w-3.5" /> Track order
          </Link>
          <span className="h-3.5 w-px bg-white/25" />
          <Link prefetch={false} href="/faqs" className="transition hover:text-white">FAQs</Link>
        </div>
      </div>
    </div>
  );
}

/** "Shop by category": every category and its sub-categories in one panel. */
function ExploreAll({ categories }) {
  if (!categories.length) return null;
  const panel = (
    <div className="invisible absolute left-0 top-full z-50 pt-2 opacity-0 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
      <div className="grid w-[min(900px,85vw)] grid-cols-4 gap-x-6 gap-y-5 rounded-2xl bg-white p-6 text-ink shadow-2xl ring-1 ring-black/5">
        {categories.map((c) => (
          <div key={c.id} className="min-w-0">
            <Link prefetch={false} href={`/category/${c.slug}`} className="flex items-center gap-2.5 text-sm font-bold text-ink hover:text-gold-deep">
              {c.image ? (
                <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-surface ring-1 ring-black/5">
                  <Image src={imgUrl(c.image)} alt="" fill widths={[64, 96]} sizes="36px" className="object-cover" />
                </span>
              ) : null}
              <span className="truncate">{c.name}</span>
            </Link>
            {c.children?.length ? (
              <ul className="mt-2.5 space-y-1.5 pl-[46px]">
                {c.children.map((ch) => (
                  <li key={ch.id}>
                    <Link prefetch={false} href={`/category/${ch.slug}`} className="text-[13px] text-stone-600 transition hover:text-gold-deep">{ch.name}</Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <HoverMenu className="group relative shrink-0 border-r border-line pr-4" panel={panel}>
      <Link prefetch={false} href="/shop" className="flex h-[50px] items-center gap-2.5 text-sm font-semibold text-ink transition hover:text-gold-deep">
        <Icon name="menu" className="h-[18px] w-[18px]" /> Shop by category
        <Icon name="chevron-down" className="h-4 w-4 text-stone-400 transition group-hover:rotate-180" />
      </Link>
    </HoverMenu>
  );
}

function CategoryBar({ menu }) {
  const item = 'flex h-[50px] items-center gap-1 whitespace-nowrap px-2.5 text-sm font-medium transition hover:text-gold-deep xl:px-3';
  return (
    <nav aria-label="Categories" className="min-w-0 flex-1 pl-3">
      <ul className="flex min-w-0 items-center text-ink-2">
        <li className="hidden xl:block"><Link prefetch={false} href="/" className={`${item} text-gold-deep`}>Home</Link></li>
        {menu.map((m, i) => (
          <HoverMenu
            key={i}
            as="li"
            className="group relative"
            panel={m.children?.length ? (
              <div className="invisible absolute left-0 top-full z-50 pt-1 opacity-0 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                <ul className="min-w-56 rounded-xl bg-white py-2 shadow-xl ring-1 ring-black/5">
                  {m.children.map((c, j) => (
                    <li key={j}>
                      <Link prefetch={false} href={c.url || '#'} className="block px-4 py-2 text-sm text-stone-700 transition hover:bg-mint hover:text-gold-deep">{c.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          >
            <Link prefetch={false} href={m.url || '#'} className={item}>
              {m.label}
              {m.children?.length ? <Icon name="chevron-down" className="h-3.5 w-3.5 text-stone-400 transition group-hover:rotate-180" /> : null}
            </Link>
          </HoverMenu>
        ))}
        <li><Link prefetch={false} href="/#flash-sale" className={`${item} text-rose`}><Icon name="zap" className="h-4 w-4" /> Flash Sale</Link></li>
        <li className="hidden xl:block"><Link prefetch={false} href="/shop?sort=latest" className={item}>New Arrivals</Link></li>
      </ul>
    </nav>
  );
}

// used until the admin saves their own messages
const DEFAULT_ANNOUNCEMENTS = '✅ ১০০% অরিজিনাল প্রোডাক্ট\n🚚 সারা দেশে হোম ডেলিভারি\n💵 ক্যাশ অন ডেলিভারি সুবিধা\n🌿 স্কিন টাইপ অনুযায়ী পরামর্শ\n🔁 সহজ রিটার্ন ও এক্সচেঞ্জ\n📞 অর্ডার করতে কল করুন {phone}';

/** Scrolling strip of shop promises under the header (16px text on computers, 15px on phones).
 *  Messages come from Admin → Settings → General → Announcement bar, one per line;
 *  {phone} / {whatsapp} = the Contact numbers (a line is skipped while its number is empty). */
function Announcements({ settings: s }) {
  if (s.announce_on !== undefined && !Number(s.announce_on)) return null;
  const items = String(s.announce_items ?? DEFAULT_ANNOUNCEMENTS).split(/\r?\n/).map((t) => t.trim()).filter(Boolean)
    .map((t) => t.replace(/\{(phone|whatsapp)\}/g, (_, k) => s[k] || '\u0000'))
    .filter((t) => !t.includes('\u0000'))
    .filter(Boolean);
  if (!items.length) return null;
  const row = (hidden) => (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {items.map((t, i) => (
        <li key={i} className="flex items-center whitespace-nowrap px-2 text-[15px] font-medium leading-relaxed text-gold-deep sm:px-3 sm:text-base">
          {t}<span className="ml-4 h-1 w-1 rounded-full bg-champagne sm:ml-6" />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="no-print marquee font-bn overflow-hidden border-y border-champagne-line/70 bg-champagne-soft py-2 sm:py-2.5">
      {/* same reading speed however many messages there are (about 6.75s per message) */}
      <div className="marquee-track flex w-max" style={{ animationDuration: `${Math.max(30, items.length * 6.75)}s` }}>{row(false)}{row(true)}</div>
    </div>
  );
}
