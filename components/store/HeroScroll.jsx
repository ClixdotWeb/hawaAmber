'use client';

import { useEffect, useRef, useState } from 'react';

// The film as still frames: d = 16:9, m = portrait for phones, in public/media/hero-film-3.
// Rename that folder whenever the frames change: browsers keep them for 30 days.
// Frames on a canvas follow the scroll smoothly on every device; seeking a <video> stutters (iPhones especially).
const SETS = { d: { count: 165 }, m: { count: 131 } };
const PHONE = '(max-width: 760px) and (orientation: portrait)';
const STILL = { d: 60, m: 40 }; // frame shown when the film does not play
const EASE = 0.2; // how quickly the film catches up with the scroll (per 60 Hz frame)
const END = 0.94; // the film is complete slightly before the hero lets go
const WINDOW = 10; // decoded frames kept on each side of the current one (the rest stay compressed, to save memory)
const url = (set, n) => `/media/hero-film-3/${set}/${String(n).padStart(3, '0')}.webp`;

/** Scroll-driven hero film: the hero is sticky inside a taller wrapper and the scroll position picks the frame. */
export default function HeroScroll() {
  const box = useRef(null);
  const canvasRef = useRef(null);
  const [still, setStill] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData) { setStill(true); return undefined; }
    const wrap = box.current.closest('.hero-wrap');
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const phone = window.matchMedia(PHONE);
    let set; let blobs = []; let maps = new Map(); let decoding = 0; let alive = true; let run = 0;
    let pos = 0; let drawn = -1; let raf = 0; let last = 0;

    const target = () => {
      const r = wrap.getBoundingClientRect();
      const distance = r.height - canvas.clientHeight;
      return distance > 0 ? Math.min(1, Math.max(0, -r.top / (distance * END))) * (SETS[set].count - 1) : 0;
    };
    // decode off the main thread, nearest frames first; frames far from the current one are released
    const decodeAround = () => {
      if (!alive) return;
      const at = Math.round(pos);
      for (const [i, bmp] of maps) if (bmp && Math.abs(i - at) > WINDOW * 1.5) { bmp.close(); maps.delete(i); }
      for (let k = 0; k <= WINDOW && decoding < 4; k += 1) {
        for (const i of k ? [at + k, at - k] : [at]) {
          if (decoding < 4 && blobs[i] && !maps.has(i)) {
            const mine = maps;
            maps.set(i, null);
            decoding += 1;
            createImageBitmap(blobs[i]).then((bmp) => {
              if (!alive || mine !== maps) { bmp.close(); return; }
              maps.set(i, bmp);
              if (!raf) draw();
            }, () => mine.delete(i)).finally(() => { decoding -= 1; decodeAround(); });
          }
        }
      }
    };
    // the wanted frame, or the closest decoded one
    const nearest = (want) => {
      let best = -1;
      for (const [i, bmp] of maps) if (bmp && (best < 0 || Math.abs(i - want) < Math.abs(best - want))) best = i;
      return best;
    };
    const draw = (force) => {
      const n = nearest(Math.round(pos));
      if (n >= 0 && (n !== drawn || force)) {
        const im = maps.get(n);
        const s = Math.max(canvas.width / im.width, canvas.height / im.height);
        const w = im.width * s; const h = im.height * s;
        ctx.drawImage(im, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
        drawn = n;
      }
    };
    const tick = (now) => {
      const dt = Math.min(64, now - last || 16); last = now;
      const t = target();
      pos += (t - pos) * (1 - (1 - EASE) ** (dt / 16.7));
      if (Math.abs(t - pos) < 0.05) pos = t;
      draw();
      decodeAround();
      raf = pos === t ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => { if (!raf && alive) { last = performance.now(); raf = requestAnimationFrame(tick); } };

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * dpr); const h = Math.round(canvas.clientHeight * dpr);
      if (w !== canvas.width || h !== canvas.height) { canvas.width = w; canvas.height = h; draw(true); }
    };
    const fetchFrame = async (i, mine) => {
      try {
        const r = await fetch(url(set, i + 1));
        if (r.ok) mine[i] = await r.blob();
      } catch { /* a missing frame: its neighbour is shown */ }
      if (alive && mine === blobs) decodeAround();
    };
    // first every 8th frame (the film already follows the scroll), then the rest, a few at a time
    const load = async () => {
      run += 1;
      const me = run;
      const mine = blobs;
      const all = [...Array(SETS[set].count).keys()];
      const queue = [...all.filter((i) => i % 8 === 0), all.length - 1, ...all.filter((i) => i % 8 !== 0)];
      const worker = async () => { while (alive && me === run && queue.length) await fetchFrame(queue.shift(), mine); };
      await Promise.all(Array.from({ length: 6 }, worker));
    };
    const pick = () => {
      const next = phone.matches ? 'm' : 'd';
      if (next === set) return;
      set = next; blobs = []; drawn = -1; pos = target();
      maps.forEach((bmp) => bmp?.close()); maps = new Map();
      load();
    };

    pick(); // before size(): drawing needs the frame set
    size();
    const ro = new ResizeObserver(() => { size(); wake(); });
    ro.observe(canvas);
    phone.addEventListener('change', pick);
    window.addEventListener('scroll', wake, { passive: true });
    return () => {
      alive = false;
      maps.forEach((bmp) => bmp?.close());
      cancelAnimationFrame(raf);
      ro.disconnect();
      phone.removeEventListener('change', pick);
      window.removeEventListener('scroll', wake);
    };
  }, []);

  const first = (set) => url(set, still ? STILL[set] : 1);
  return (
    <div ref={box} className={`hero-film${still ? ' is-still' : ''}`} aria-hidden>
      {/* first frame: painted at once and kept behind the canvas */}
      <picture>
        <source media={PHONE} srcSet={first('m')} />
        <img src={first('d')} alt="" fetchPriority="high" decoding="async" />
      </picture>
      {still ? null : <canvas ref={canvasRef} />}
      <noscript><style>{'.lux .hero-wrap--scroll{height:auto!important}.lux .hslide__cta,.lux .hero-film{animation:none!important}'}</style></noscript>
    </div>
  );
}
