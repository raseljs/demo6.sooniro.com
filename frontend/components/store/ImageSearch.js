'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { API_BASE } from '@/lib/format';
import { ProductGrid } from './ProductCard';

// The label reader (Tesseract, open source) is fetched only when a photo is chosen, so the shop stays light.
const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

let loader = null;
function loadTesseract() {
  if (typeof window !== 'undefined' && window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = TESSERACT_URL;
      s.async = true;
      s.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error('reader missing')));
      s.onerror = () => { loader = null; reject(new Error('Could not load the label reader. Check the internet connection.')); };
      document.head.appendChild(s);
    });
  }
  return loader;
}

/** Photo → canvas, at most 1600px, grey and with stronger contrast (easier to read); optionally turned 90° */
async function prepare(file, turn = 0) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('This photo could not be opened. Please use a JPG, PNG or WebP picture.'));
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale);
    const h = Math.round(img.naturalHeight * scale);
    const c = document.createElement('canvas');
    const side = turn % 180 !== 0;
    c.width = side ? h : w;
    c.height = side ? w : h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((turn * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    const data = ctx.getImageData(0, 0, c.width, c.height);
    const px = data.data;
    let lo = 255; let hi = 0;
    for (let i = 0; i < px.length; i += 4) {
      const g = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      px[i] = g;
      if (g < lo) lo = g;
      if (g > hi) hi = g;
    }
    const span = Math.max(1, hi - lo);
    for (let i = 0; i < px.length; i += 4) {
      const v = ((px[i] - lo) * 255) / span;
      px[i] = px[i + 1] = px[i + 2] = v;
    }
    ctx.putImageData(data, 0, 0);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// direct to the API server first (it allows this site), the shop's own /api proxy as a fallback
async function matchWords(text) {
  const body = JSON.stringify({ text });
  for (const base of API_BASE ? [API_BASE, ''] : ['']) {
    try {
      const res = await fetch(`${base}/api/search/photo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      const raw = await res.text();
      if (res.ok && raw) return JSON.parse(raw);
    } catch { /* try the next way */ }
  }
  throw new Error('Could not reach the shop. Please try again.');
}

const meaningful = (text) => (String(text).match(/[A-Za-z]{4,}/g) || []).length;

export default function ImageSearch() {
  const [photo, setPhoto] = useState(null); // { file, url }
  const [step, setStep] = useState('idle'); // idle | reading | done | error
  const [progress, setProgress] = useState({ label: '', pct: 0 });
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [typed, setTyped] = useState('');
  const [drag, setDrag] = useState(false);
  const pick = useRef(null);
  const shoot = useRef(null);
  const run = useRef(0);

  const start = useCallback(async (file) => {
    setError('');
    if (!file) return;
    if (file.type && !TYPES.includes(file.type)) { setError('Please use a JPG, PNG or WebP picture.'); return; }
    if (file.size > MAX_BYTES) { setError('That picture is bigger than 10 MB. Please choose a smaller one.'); return; }
    const id = ++run.current;
    const url = URL.createObjectURL(file);
    setPhoto((old) => { if (old?.url && old.url !== url) URL.revokeObjectURL(old.url); return { file, url }; });
    setResult(null);
    setStep('reading');
    setProgress({ label: 'Getting the label reader ready…', pct: 5 });
    let worker = null;
    try {
      const T = await loadTesseract();
      worker = await T.createWorker('eng', 1, {
        logger: (m) => {
          if (run.current !== id) return;
          if (m.status === 'recognizing text') setProgress((p) => ({ label: p.label.startsWith('Getting') ? 'Reading the words on the pack…' : p.label, pct: Math.round(20 + m.progress * 70) }));
          else if (m.status) setProgress((p) => ({ label: 'Getting the label reader ready…', pct: Math.max(p.pct, 10) }));
        },
      });
      // straight first; if that finds little, try the photo turned both ways (tubes are often printed sideways)
      let text = '';
      let found = null;
      for (const turn of [0, 90, 270]) {
        if (run.current !== id) return;
        if (turn) setProgress({ label: 'Trying the photo turned sideways…', pct: 20 });
        const { data } = await worker.recognize(await prepare(file, turn));
        text += `\n${data.text || ''}`;
        if (turn === 0 && meaningful(text) >= 2) {
          found = await matchWords(text);
          if (found.products.length) break;
        }
        found = null;
      }
      if (run.current !== id) return;
      if (!found) found = await matchWords(text);
      setResult({ ...found, any: meaningful(text) > 0 });
      setTyped(found.matched.join(' '));
      setStep('done');
    } catch (e) {
      if (run.current !== id) return;
      setError(e.message || 'Something went wrong. Please try another photo.');
      setStep('error');
    } finally {
      if (worker) worker.terminate().catch(() => {});
    }
  }, []);

  // Ctrl+V / ⌘V anywhere on the page
  useEffect(() => {
    const onPaste = (e) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
      if (item) { e.preventDefault(); start(item.getAsFile()); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [start]);
  useEffect(() => () => { run.current += 1; }, []);

  const pasteButton = async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) {
        const type = it.types.find((t) => t.startsWith('image/'));
        if (type) { const blob = await it.getType(type); start(new File([blob], 'pasted.png', { type: blob.type || 'image/png' })); return; }
      }
      setError('No picture was found on the clipboard. Copy a photo first, then press Paste.');
    } catch {
      setError('Your browser blocked reading the clipboard. Press Ctrl+V (⌘V on Mac) on this page instead.');
    }
  };
  const reset = () => {
    run.current += 1;
    setStep('idle'); setResult(null); setError('');
    setPhoto((old) => { if (old?.url) URL.revokeObjectURL(old.url); return null; });
  };

  const onDrop = (e) => { e.preventDefault(); setDrag(false); start(e.dataTransfer.files?.[0]); };
  const reading = step === 'reading';

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="flex items-center gap-2.5 text-2xl font-bold text-ink-2 md:text-[28px]">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-champagne-soft text-champagne-deep"><Icon name="scan-photo" className="h-5 w-5" /></span>
        Search by photo
      </h1>
      <p className="mt-1.5 text-sm text-stone-500">Take or choose a photo of the product. We read the brand and name printed on the pack and show the matching products.</p>

      {/* drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        className={`mt-5 rounded-3xl border-2 border-dashed p-5 text-center transition md:p-8 ${drag ? 'border-gold-deep bg-mint' : 'border-champagne-line bg-champagne-soft/60'}`}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.url} alt="Your photo" className="mx-auto max-h-56 rounded-2xl bg-white object-contain shadow-sm ring-1 ring-black/5" />
        ) : (
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-champagne-deep shadow-sm ring-1 ring-champagne-line"><Icon name="image" className="h-7 w-7" /></span>
        )}
        <p className="mt-3 text-base font-semibold text-ink-2">{photo ? 'Want to try another photo?' : 'Drop a product photo here'}</p>

        <div className="mt-4 flex flex-col items-center gap-3">
          <button type="button" disabled={reading} onClick={() => pick.current?.click()}
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-gold-deep px-6 text-[15px] font-semibold text-white shadow-[0_10px_22px_-12px_rgba(74,25,66,0.8)] transition hover:bg-bronze disabled:opacity-60">
            Choose image <Icon name="arrow-right" className="h-[18px] w-[18px]" />
          </button>
          <div className="flex w-full max-w-sm items-center gap-3 text-xs text-stone-400"><span className="h-px flex-1 bg-champagne-line" />or<span className="h-px flex-1 bg-champagne-line" /></div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" disabled={reading} onClick={() => shoot.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink-2 transition hover:border-gold-deep hover:text-gold-deep disabled:opacity-60">
              <Icon name="camera" className="h-4 w-4" /> Take photo
            </button>
            <button type="button" disabled={reading} onClick={pasteButton}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink-2 transition hover:border-gold-deep hover:text-gold-deep disabled:opacity-60">
              <Icon name="clipboard" className="h-4 w-4" /> Paste image <kbd className="hidden rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-500 sm:inline">Ctrl+V / ⌘V</kbd>
            </button>
          </div>
          <p className="text-[11px] text-stone-400">JPG, PNG or WebP · up to 10 MB · the photo is read on your device and is not uploaded</p>
        </div>
        <input ref={pick} type="file" accept={TYPES.join(',')} className="hidden" onChange={(e) => { start(e.target.files?.[0]); e.target.value = ''; }} />
        <input ref={shoot} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { start(e.target.files?.[0]); e.target.value = ''; }} />
      </div>

      {error ? <p role="alert" className="mt-4 rounded-xl bg-rose-soft px-4 py-3 text-sm font-medium text-rose">{error}</p> : null}

      {reading ? (
        <div className="mt-5 rounded-2xl border border-line bg-white p-4" aria-live="polite">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="font-semibold text-ink-2">{progress.label}</span>
            <button type="button" onClick={reset} className="text-xs font-semibold text-stone-500 hover:text-rose">Cancel</button>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-gold-deep transition-all duration-300" style={{ width: `${progress.pct}%` }} /></div>
          <p className="mt-2 text-xs text-stone-400">The first search takes a few seconds while the reader loads.</p>
        </div>
      ) : null}

      {step === 'done' && result ? (
        <section className="mt-6" aria-live="polite">
          {result.products.length ? (
            <>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-ink-2">We read:</span>
                {result.brands.map((b) => <span key={b} className="rounded-full bg-gold-deep px-3 py-1 text-xs font-semibold text-white">{b}</span>)}
                {result.matched.filter((w) => !result.brands.some((b) => b.toLowerCase() === w)).map((w) => (
                  <span key={w} className="rounded-full bg-mint px-3 py-1 text-xs font-semibold text-gold-deep">{w}</span>
                ))}
              </div>
              <h2 className="mt-4 text-lg font-bold text-ink-2">{result.products.length} matching {result.products.length === 1 ? 'product' : 'products'}</h2>
              <div className="mt-3"><ProductGrid products={result.products} cols={4} /></div>
            </>
          ) : (
            <div className="rounded-2xl border border-line bg-white p-5 text-center">
              <p className="text-base font-semibold text-ink-2">{result.any ? 'We could not find this product in our shop.' : 'We could not read any words on this photo.'}</p>
              <p className="mt-1 text-sm text-stone-500">Try a closer, brighter photo of the front of the pack, or type what is written on it below.</p>
            </div>
          )}

          <form onSubmit={(e) => { e.preventDefault(); if (typed.trim()) window.location.href = `/shop?q=${encodeURIComponent(typed.trim())}`; }}
            className="mt-6 rounded-2xl bg-sand p-4">
            <label htmlFor="photo-words" className="text-sm font-semibold text-ink-2">Not right? Type the brand or name on the pack</label>
            <div className="mt-2 flex gap-2">
              <input id="photo-words" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="e.g. COSRX snail essence"
                className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[15px] outline-none focus:border-gold-line focus:ring-4 focus:ring-gold-soft" />
              <button type="submit" className="h-11 shrink-0 rounded-xl bg-gold-deep px-4 text-sm font-semibold text-white transition hover:bg-bronze">Search</button>
            </div>
          </form>
          <button type="button" onClick={reset} className="mt-4 text-sm font-semibold text-gold-deep hover:underline">← Try another photo</button>
        </section>
      ) : null}

      <details className="group mt-6 rounded-2xl border border-line bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3.5 text-sm font-semibold text-ink-2 [&::-webkit-details-marker]:hidden">
          Photo search tips <Icon name="chevron-down" className="h-4 w-4 text-stone-500 transition group-open:rotate-180" />
        </summary>
        <ul className="space-y-1.5 border-t border-line px-5 py-4 text-sm text-stone-600 [list-style:disc]">
          <li>Show the front of the pack, where the brand and product name are printed.</li>
          <li>Use good light and avoid shine or glare on the label.</li>
          <li>Fill the photo with one product and keep it sharp (tap to focus).</li>
          <li>Screenshots from Facebook or other shops work too — press Paste image.</li>
        </ul>
      </details>

      <p className="mt-6 text-center text-sm text-stone-500">Prefer typing? <Link prefetch={false} href="/shop" className="font-semibold text-gold-deep hover:underline">Browse all products</Link></p>
    </div>
  );
}
