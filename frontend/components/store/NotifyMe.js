'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { api } from '@/lib/client';
import { imgUrl } from '@/lib/format';

/** Phone number + "Notify me": an SMS goes out when this product (or option) is back in stock */
export function NotifyMeForm({ productId, variantId = null, autoFocus = false, onDone }) {
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => { setMsg(null); }, [productId, variantId]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await api('/stock-alerts', { method: 'POST', body: { product_id: productId, variant_id: variantId, phone } });
      setMsg({ ok: true, text: r?.message || 'Done! We will let you know as soon as it is back in stock.' });
      onDone?.();
    } catch (err) {
      setMsg({ ok: false, text: err.message || 'Something went wrong. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  if (msg?.ok) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3.5 py-3 text-sm font-medium text-emerald-700">
        <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" /> {msg.text}
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex gap-2">
        <input type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} autoFocus={autoFocus}
          placeholder="Enter your Mobile number" aria-label="Your mobile number"
          className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-white px-3.5 text-[15px] outline-none focus:border-gold-line focus:ring-4 focus:ring-gold-soft" />
        <button type="submit" disabled={busy}
          className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-gold-deep px-4 text-sm font-semibold text-white shadow-[0_10px_22px_-12px_rgba(74,25,66,0.8)] transition hover:bg-bronze disabled:opacity-60 sm:px-5 sm:text-[15px]">
          <Icon name="bell" className="h-[18px] w-[18px]" /> {busy ? 'Saving…' : 'Notify me'}
        </button>
      </div>
      {msg ? <p role="alert" className="text-sm font-medium text-rose">{msg.text}</p> : null}
    </form>
  );
}

/** The pop-up opened by "Notify me" on a product card */
export default function NotifyMeDialog({ item, onClose }) {
  const box = useRef(null);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  if (!item) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-end bg-black/45 p-0 sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Notify me when back in stock"
      onMouseDown={(e) => { if (!box.current?.contains(e.target)) onClose(); }}>
      <div ref={box} className="w-full rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-md sm:rounded-3xl sm:p-6">
        <div className="flex items-start gap-3">
          {item.thumbnail ? (
            <Image src={imgUrl(item.thumbnail)} alt="" width={64} height={64} sizes="64px" className="h-16 w-16 shrink-0 rounded-xl bg-sand object-contain ring-1 ring-line" />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose">Out of stock</p>
            <p className="mt-0.5 line-clamp-2 text-[15px] font-semibold text-ink-2">{item.name}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-stone-500 hover:bg-stone-100">
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-4 text-sm text-stone-600">Leave your mobile number. We will send you an SMS as soon as it is back in stock.</p>
        <div className="mt-3"><NotifyMeForm productId={item.id} autoFocus /></div>
      </div>
    </div>
  );
}
