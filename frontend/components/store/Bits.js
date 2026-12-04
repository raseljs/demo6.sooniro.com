// Small server-rendered building blocks
import Link from 'next/link';
import Icon from '@/components/Icon';

export function Breadcrumb({ items }) {
  const list = items.filter(Boolean);
  return (
    <nav aria-label="Breadcrumb" className="overflow-x-auto text-[13px] text-slate-500 no-scrollbar">
      <ol className="flex items-center gap-1.5 whitespace-nowrap">
        {list.map((it, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 ? <Icon name="chevron-right" className="h-3.5 w-3.5 text-slate-300" /> : null}
            {it.href && i < list.length - 1 ? (
              <Link prefetch={false} href={it.href} className="transition hover:text-gold-deep">{it.name}</Link>
            ) : (
              <span className="max-w-[60vw] truncate font-semibold text-ink">{it.name}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

// Tinted header bars (ogerio-style): pastel background, coloured edge, white icon tile
const BAR = {
  peach: { box: 'bg-champagne-soft border-champagne-line', edge: 'bg-champagne', icon: 'text-champagne-deep', eyebrow: 'text-champagne-deep' },
  mint: { box: 'bg-mint border-gold-line', edge: 'bg-gold-deep', icon: 'text-gold-deep', eyebrow: 'text-gold-deep' },
  rose: { box: 'bg-rose-soft border-[#f7cfdc]', edge: 'bg-rose', icon: 'text-rose', eyebrow: 'text-rose' },
  sky: { box: 'bg-sky border-[#e4dcef]', edge: 'bg-[#6e4d8e]', icon: 'text-[#6e4d8e]', eyebrow: 'text-[#6e4d8e]' },
  violet: { box: 'bg-[#fbf2ee] border-[#f1ddd4]', edge: 'bg-[#b46a5c]', icon: 'text-[#a5564a]', eyebrow: 'text-[#a5564a]' },
};

/**
 * Section heading. With `bar` (peach | mint | rose | sky | violet) it is drawn as a tinted bar with an
 * icon and a small label above the title; without it, as a plain title. `tone="dark"` is for dark bands.
 */
export function SectionTitle({ title, subtitle, eyebrow, icon, bar, href, linkLabel = 'View all', reveal = false, tone = 'light', children }) {
  const link = href ? (
    <Link prefetch={false} href={href} className={`pill-link ${tone === 'dark' ? 'text-white' : ''}`}>
      {linkLabel} <Icon name="arrow-right" className="h-4 w-4" />
    </Link>
  ) : null;
  if (bar && BAR[bar]) {
    const b = BAR[bar];
    return (
      <div data-reveal={reveal ? '' : undefined} suppressHydrationWarning className={`sec-head ${b.box}`}>
        <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${b.edge}`} />
        <div className="flex min-w-0 items-center gap-3 md:gap-4">
          {icon ? <span className={`sec-icon ${b.icon}`}><Icon name={icon} className="h-5 w-5 md:h-6 md:w-6" /></span> : null}
          <div className="min-w-0">
            {eyebrow ? <p className={`text-[10px] font-semibold uppercase tracking-[0.16em] md:text-[11px] ${b.eyebrow}`}>{eyebrow}</p> : null}
            <h2 className="truncate text-lg font-bold leading-tight tracking-tight text-ink md:text-2xl">{title}</h2>
          </div>
          {children}
        </div>
        {link}
      </div>
    );
  }
  return (
    <div data-reveal={reveal ? '' : undefined} suppressHydrationWarning className="mb-4 flex items-center justify-between gap-3 md:mb-5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0">
          {eyebrow ? <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-deep">{eyebrow}</p> : null}
          <h2 className={`w-fit text-xl font-bold leading-tight tracking-tight md:text-[26px] ${tone === 'dark' ? 'text-white' : 'text-ink'}`}>{title}</h2>
          {subtitle ? <p className={`mt-1 line-clamp-1 text-sm ${tone === 'dark' ? 'text-white/70' : 'text-stone-500'}`}>{subtitle}</p> : null}
        </div>
        {children}
      </div>
      {link}
    </div>
  );
}

export function Stars({ rating = 0, className = 'h-4 w-4' }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-400" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name={i <= Math.round(rating) ? 'star-fill' : 'star'} className={`${className} ${i <= Math.round(rating) ? '' : 'text-slate-300'}`} />
      ))}
    </span>
  );
}

const TRUST = [
  ['award', '100% Authentic', 'Original products only'],
  ['truck', 'Nationwide delivery', 'To all 64 districts'],
  ['shield', 'Cash on delivery', 'Pay when it arrives'],
  ['refresh', 'Easy returns', 'Simple return process'],
];

// Four promises in one light strip
export function TrustBar() {
  return (
    <section aria-label="Why shop with us" className="container-x my-6 md:my-10">
      <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3.5">
        {TRUST.map(([icon, title, note]) => (
          <li key={title} className="flex items-center gap-2.5 rounded-2xl border border-line bg-white px-2.5 py-2.5 md:gap-3 md:px-4 md:py-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint text-gold-deep md:h-11 md:w-11">
              <Icon name={icon} className="h-[18px] w-[18px] md:h-5 md:w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-[12.5px] font-semibold leading-tight text-ink md:text-sm">{title}</span>
              <span className="mt-0.5 hidden truncate text-xs leading-tight text-stone-500 sm:block">{note}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Pagination({ page, lastPage, hrefFor }) {
  if (lastPage <= 1) return null;
  const pages = [];
  for (let i = 1; i <= lastPage; i++) {
    if (i === 1 || i === lastPage || Math.abs(i - page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }
  const cls = 'grid h-10 min-w-10 place-items-center rounded-xl border px-3 text-sm font-medium transition';
  return (
    <nav className="mt-8 flex flex-wrap items-center justify-center gap-1.5" aria-label="Pagination">
      {page > 1 ? <Link prefetch={false} href={hrefFor(page - 1)} className={`${cls} border-slate-200 bg-white hover:border-gold-deep hover:text-gold-deep`}>Previous</Link> : null}
      {pages.map((p, i) => (p === '…' ? (
        <span key={`e${i}`} className="px-1 text-slate-400">…</span>
      ) : (
        <Link prefetch={false} key={p} href={hrefFor(p)} aria-current={p === page ? 'page' : undefined}
          className={`${cls} ${p === page ? 'border-gold-deep bg-gold-deep text-white' : 'border-slate-200 bg-white hover:border-gold-deep hover:text-gold-deep'}`}>{p}</Link>
      )))}
      {page < lastPage ? <Link prefetch={false} href={hrefFor(page + 1)} className={`${cls} border-slate-200 bg-white hover:border-gold-deep hover:text-gold-deep`}>Next</Link> : null}
    </nav>
  );
}

export function EmptyState({ icon = 'package', title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-gold-line bg-mint/40 px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-white text-slate-400 shadow-sm"><Icon name={icon} className="h-7 w-7" /></span>
      <p className="text-base font-semibold text-slate-800">{title}</p>
      {text ? <p className="max-w-sm text-sm text-slate-500">{text}</p> : null}
      {action}
    </div>
  );
}
