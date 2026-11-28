'use client';

import { useEffect, useState } from 'react';

const MIN_MS = 1700; // the full intro plays once: ring draws, logo shines, name reveals
const MAX_MS = 4000; // never block the page longer than this
const EMBLEM = '/brand/hawa-amber-emblem-dark.png';

/**
 * Brand loading screen shown whenever the website is opened or refreshed.
 * It lives in the store layout, which stays mounted while customers move between pages,
 * so clicking around the site never shows it again. <noscript> hides it without JavaScript.
 */
export default function SiteLoader() {
  const [state, setState] = useState('show'); // show → leaving → gone

  useEffect(() => {
    const start = performance.now();
    let t1;
    let t2;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      const wait = Math.max(0, MIN_MS - (performance.now() - start));
      t1 = setTimeout(() => {
        setState('leaving');
        t2 = setTimeout(() => setState('gone'), 900);
      }, wait);
    };
    const safety = setTimeout(finish, MAX_MS);
    if (document.readyState === 'complete') finish();
    else window.addEventListener('load', finish, { once: true });
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(safety); window.removeEventListener('load', finish); };
  }, []);

  if (state === 'gone') return null;
  return (
    <>
      <noscript><style>{'.site-loader{display:none!important}'}</style></noscript>
      <div className={`site-loader${state === 'leaving' ? ' is-leaving' : ''}`} role="status" aria-label="Loading HAWA AMBER">
        <div className="site-loader__inner">
          <span className="site-loader__mark">
            {/* thin gold circle that draws itself around the emblem */}
            <svg className="site-loader__ring" viewBox="0 0 120 120" aria-hidden>
              <circle cx="60" cy="60" r="57" />
            </svg>
            <img src={EMBLEM} alt="" width="416" height="420" />
            {/* a light sweep across the emblem only (masked to its shape) */}
            <span className="site-loader__shine" style={{ WebkitMaskImage: `url(${EMBLEM})`, maskImage: `url(${EMBLEM})` }} aria-hidden />
          </span>
          <span className="site-loader__name-wrap">
            <img className="site-loader__name" src="/brand/hawa-amber-name-dark.png" alt="HAWA AMBER" width="1006" height="160" />
          </span>
          <span className="site-loader__tag"><i aria-hidden />The Fragrance World<i aria-hidden /></span>
        </div>
      </div>
    </>
  );
}
