import Link from 'next/link';
import Image from 'next/image';
import Icon from '@/components/Icon';
import { imgUrl, socialLinks, telLink, waLink } from '@/lib/format';
import { Logo } from './Header';

// Developer credit: opens a WhatsApp chat with DreamSpaceIT with this message already typed
const DEVELOPER_WHATSAPP = waLink(
  '8801317768213',
  'আপনাদের তৈরি করা ওয়েবসাইটটি দেখলাম, খুব ভালো লেগেছে। আমি ওয়েবসাইট তৈরি করা বিষয়ে কথা বলতে চাই।',
);

const heading = 'mb-5 border-b border-gold-line pb-3 text-base font-semibold text-gold-deep';
const linkCls = 'transition hover:text-gold-deep';

/**
 * Copyright line from Admin → Settings. {year} becomes the current year and [text](link) a coloured link,
 * e.g. "Copyright © {year} [SooNrio.com](/). All Rights Reserved".
 */
function Copyright({ text, siteTitle }) {
  const src = (text || `Copyright © {year} [${siteTitle || 'Our shop'}](/). All Rights Reserved`).replace(/\{year\}/g, String(new Date().getFullYear()));
  const parts = src.split(/\[([^\]]+)\]\(([^)\s]+)\)/g);
  return (
    <p>
      {parts.map((part, i) => {
        if (i % 3 === 0) return part;
        if (i % 3 === 2) return null;
        const href = parts[i + 1];
        const cls = 'font-semibold text-rose transition hover:underline';
        return href.startsWith('/')
          ? <Link key={i} prefetch={false} href={href} className={cls}>{part}</Link>
          : <a key={i} href={href} target="_blank" rel="noopener noreferrer" className={cls}>{part}</a>;
      })}
    </p>
  );
}

export default function Footer({ settings: s, menus, categories = [] }) {
  const socials = socialLinks(s);
  // the address as typed in Admin → Settings → Contact, without a leading "Address -" (the footer adds its own label)
  const address = String(s.address || '').replace(/^\s*address\b\s*[-–—:]?\s*/i, '').trim();
  const columns = [
    ['Company', menus.footer_1 || []],
    ['Help Center', menus.footer_2 || []],
    ['Categories', categories.slice(0, 9).map((c) => ({ label: c.name, url: `/category/${c.slug}` }))],
  ].filter(([, items]) => items.length);
  const help = s.phone || s.whatsapp;

  return (
    <footer className="no-print relative mt-12 md:mt-16">
      {help ? (
        <div className="relative z-10 px-3.5">
          <div className="mx-auto max-w-4xl rounded-3xl bg-white px-4 py-6 text-center shadow-[0_24px_50px_-28px_rgba(42,14,38,0.5)] ring-1 ring-line sm:px-6 sm:py-8 md:px-10">
            <h2 className="text-base font-bold tracking-tight text-ink sm:text-2xl">Need help choosing the right product?</h2>
            <p className="mt-1.5 text-xs text-stone-500 sm:text-sm">Call or WhatsApp us for skin advice, price, stock and delivery. We reply every day.</p>
            <div className="mx-auto mt-4 flex max-w-2xl items-center overflow-hidden rounded-full border border-line bg-sand sm:mt-6">
              <span className="flex min-w-0 flex-1 items-center gap-2.5 px-3 text-sm text-slate-500 sm:px-4">
                <Icon name="phone" className="h-4 w-4 shrink-0" />
                {s.phone ? <a href={telLink(s.phone)} className="truncate font-medium text-ink-2">{s.phone}</a> : <span className="truncate">WhatsApp us any time</span>}
              </span>
              {s.whatsapp ? (
                <a href={waLink(s.whatsapp)} target="_blank" rel="noopener noreferrer"
                  className="m-1 shrink-0 rounded-full bg-[#25D366] px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90 sm:px-6 sm:py-3 sm:text-sm">
                  WhatsApp
                </a>
              ) : null}
              {s.phone ? (
                <a href={telLink(s.phone)} className="m-1 shrink-0 rounded-full bg-gold-deep px-3 py-2 text-xs font-semibold text-white transition hover:bg-bronze sm:px-6 sm:py-3 sm:text-sm">
                  Call now
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* light blush footer: the colour logo sits on it directly, no white box needed */}
      <div className={`relative overflow-hidden rounded-t-[32px] bg-[#fbf5f7] px-4 text-ink-2 ring-1 ring-gold-line/60 sm:px-6 md:px-10 lg:px-16 ${help ? '-mt-20 pt-28 sm:-mt-28 sm:pt-40' : 'pt-14'}`}>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[70%] bg-[radial-gradient(ellipse_60%_70%_at_50%_0%,rgba(214,51,108,0.07),transparent_70%)]" />

        <div className="relative z-10 mx-auto grid max-w-[1290px] gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,3fr)] lg:gap-12">
          <div>
            <Link prefetch={false} href="/" className="inline-block"><Logo settings={s} className="h-10 md:h-11" /></Link>
            {s.tagline ? <p className="mt-5 max-w-xs text-sm font-medium leading-6 text-ink-2">{s.tagline}</p> : null}
            {address ? (
              <p className="mt-2 flex max-w-xs gap-2 text-sm leading-6 text-stone-500">
                <Icon name="map-pin" className="mt-1 h-4 w-4 shrink-0 text-gold-deep" /> <span>{address}</span>
              </p>
            ) : null}
            {socials.length ? (
              <div className="mt-6 flex gap-3">
                {socials.map((it) => (
                  <a key={it.icon} href={it.url} target="_blank" rel="noopener noreferrer" aria-label={it.label} title={it.label}
                    className="grid h-11 w-11 place-items-center rounded-full bg-white text-gold-deep shadow-sm ring-1 ring-gold-line transition hover:-translate-y-0.5 hover:bg-gold-deep hover:text-white">
                    <Icon name={it.icon} className="h-[18px] w-[18px]" />
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-6 sm:gap-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-10">
            {columns.map(([title, items]) => (
              <div key={title}>
                <h3 className={heading}>{title}</h3>
                <ul className="space-y-3.5 text-sm text-stone-600">
                  {items.map((it, i) => (
                    <li key={i}><Link prefetch={false} href={it.url || '#'} className={linkCls}>{it.label}</Link></li>
                  ))}
                </ul>
              </div>
            ))}

            <div className="col-span-2 md:col-span-1">
              <h3 className={heading}>Contact</h3>
              <ul className="space-y-3.5 text-sm leading-6 text-stone-600">
                {address ? <li><b className="font-semibold text-ink-2">Address:</b> {address}</li> : null}
                {s.phone ? <li><b className="font-semibold text-ink-2">Hotline:</b> <a href={telLink(s.phone)} className={linkCls}>{s.phone}</a></li> : null}
                {s.whatsapp ? <li><b className="font-semibold text-ink-2">WhatsApp:</b> <a href={waLink(s.whatsapp)} target="_blank" rel="noopener noreferrer" className={linkCls}>{s.whatsapp}</a></li> : null}
                {s.email ? <li><b className="font-semibold text-ink-2">Email:</b> <a href={`mailto:${s.email}`} className={`break-all ${linkCls}`}>{s.email}</a></li> : null}
              </ul>
            </div>
          </div>
        </div>

        {/* bottom line: copyright · payment methods · developer — a shade darker, edge to edge */}
        <div className="footer-bottom relative z-10 -mx-4 mt-12 bg-[#f3e6ee] px-4 pb-28 pt-4 text-[13px] text-stone-600 sm:-mx-6 sm:px-6 md:-mx-10 md:px-10 lg:-mx-16 lg:px-16 lg:pb-4">
          <div className="mx-auto grid max-w-[1290px] items-center gap-3 text-center md:grid-cols-[1fr_auto_1fr] md:gap-6">
            <div className="md:text-left"><Copyright text={s.copyright} siteTitle={s.site_title} /></div>
            <div className="flex justify-center">
              {s.payment_logos ? (
                <Image src={imgUrl(s.payment_logos)} alt="Payment methods we accept" width={360} height={28} className="h-7 w-auto max-w-full rounded-md object-contain ring-1 ring-gold-line/70" />
              ) : null}
            </div>
            <p className="md:text-right">
              Developed by{' '}
              <a
                href={DEVELOPER_WHATSAPP}
                target="_blank"
                rel="noopener noreferrer"
                title="Chat with DreamSpaceIT on WhatsApp"
                className="font-semibold text-gold-deep underline-offset-4 transition hover:underline"
              >
                DreamSpaceIT
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
