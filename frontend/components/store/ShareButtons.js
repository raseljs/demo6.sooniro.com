'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';

// each network's own colour on hover
const HOVER = {
  facebook: 'hover:bg-[#1877F2] hover:text-white hover:ring-[#1877F2]',
  instagram: 'hover:bg-gradient-to-tr hover:from-[#feda75] hover:via-[#d62976] hover:to-[#4f5bd5] hover:text-white hover:ring-[#d62976]',
  whatsapp: 'hover:bg-[#25D366] hover:text-white hover:ring-[#25D366]',
  tiktok: 'hover:bg-black hover:text-white hover:ring-black',
  youtube: 'hover:bg-[#FF0000] hover:text-white hover:ring-[#FF0000]',
  twitter: 'hover:bg-black hover:text-white hover:ring-black',
};

/** "Follow us:" the shop's own pages (Admin → Settings → Contact), then a button that copies this product's link */
export default function ShareButtons({ follow = [] }) {
  const [copied, setCopied] = useState(false);
  const pill = 'grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-gold-deep ring-1 ring-gold-line transition hover:-translate-y-0.5';
  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); } catch { return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-slate-600">
      <span className="font-medium">{follow.length ? 'Follow us:' : 'Share:'}</span>
      {follow.map((it) => (
        <a key={it.icon} href={it.url} target="_blank" rel="noopener noreferrer" aria-label={`Follow us on ${it.label}`} title={it.label}
          className={`${pill} ${HOVER[it.icon] || 'hover:bg-gold-deep hover:text-white'}`}>
          <Icon name={it.icon} className="h-4 w-4" />
        </a>
      ))}
      <button type="button" onClick={copy} aria-label="Copy this product's link" title="Copy link"
        className={`${pill} ${copied ? 'bg-emerald-50 text-emerald-600 ring-emerald-300' : 'hover:bg-gold-deep hover:text-white'}`}>
        <Icon name={copied ? 'check' : 'copy'} className="h-4 w-4" />
      </button>
      {copied ? <span className="text-xs font-medium text-emerald-600">Link copied</span> : null}
    </div>
  );
}
