'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';

const INTERVAL = 6000;
const pad = (n) => String(n).padStart(2, '0');

/**
 * Banner slider. Slides come from Admin → Homepage → Hero slides.
 * A slide without text is a pure image banner (the whole slide is the link).
 */
export default function Hero({ slides, fallback }) {
  const list = slides.length ? slides : [fallback];
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef(null);
  const n = list.length;
  const go = useCallback((d) => setI((x) => (x + d + n) % n), [n]);

  useEffect(() => {
    if (n < 2 || paused) return undefined;
    const t = setTimeout(() => go(1), INTERVAL);
    return () => clearTimeout(t);
  }, [i, n, paused, go]);

  return (
    <div className="container hero-wrap">
      <section
        className="hslider"
        aria-roledescription="carousel"
        aria-label="Featured"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touch.current = null;
        }}
      >
        {list.map((s, n2) => {
          const active = n2 === i;
          const hasText = Boolean(s.title || s.eyebrow || s.description);
          return (
            <div key={s.id || n2} className={`hslide${active ? ' is-active' : ''}${s.image ? '' : ' hslide--brand'}${hasText ? ' hslide--split' : ' hslide--full'}`} aria-roledescription="slide" aria-label={`${n2 + 1} of ${list.length}`} aria-hidden={!active}>
              {s.image ? (
                <div className="hslide__media">
                  <Image className={s.mobileImage ? 'hslide__img--desk' : ''} src={s.image} alt={hasText ? '' : s.title || 'Banner'} fill priority={n2 === 0} sizes="100vw" style={{ objectFit: 'cover' }} />
                  {s.mobileImage ? <Image className="hslide__img--mob" src={s.mobileImage} alt="" fill priority={n2 === 0} sizes="100vw" style={{ objectFit: 'cover' }} /> : null}
                </div>
              ) : (
                <img className="hslide__mark" src="/brand/hawa-amber-emblem-dark.png" alt="" width="416" height="420" />
              )}
              {s.image && hasText ? <div className="hslide__shade" /> : null}
              {!hasText && s.ctaLink ? <Link className="hslide__link" href={s.ctaLink} tabIndex={active ? 0 : -1} aria-label={s.ctaText || 'Shop now'} /> : null}
              {hasText ? (
                /* editorial layout: giant wordmark (eyebrow) between hairlines · tagline (description) top-right ·
                   title + button bottom-left · collection links bottom-right */
                <div className="hslide__content">
                  {s.eyebrow ? (
                    <div className="hslide__mark-row">
                      <span className="hslide__eyebrow" style={{ '--len': Math.max(s.eyebrow.length, 6) }}>{s.eyebrow}</span>
                    </div>
                  ) : null}
                  {s.description ? <p className="hslide__sub"><span>{s.description}</span></p> : null}
                  <div className="hslide__lead">
                    {s.title ? (n2 === 0 ? <h1 className="hslide__title">{s.title}</h1> : <h2 className="hslide__title">{s.title}</h2>) : null}
                    {s.ctaText && s.ctaLink ? (
                      <div className="hslide__cta">
                        <Link className="hero-btn" href={s.ctaLink} tabIndex={active ? 0 : -1}>
                          <span className="hero-btn__text">{s.ctaText}</span>
                          <span className="hero-btn__go" aria-hidden><ArrowRight size={16} strokeWidth={1.5} /></span>
                        </Link>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}

        {n > 1 ? (
          <div className="hslider__ui">
            <span className="hslider__count" aria-live="polite">{pad(i + 1)} / {pad(n)}</span>
            <button className="hslider__arrow" onClick={() => go(-1)} aria-label="Previous slide"><ChevronLeft size={18} /></button>
            <button className="hslider__arrow hslider__arrow--next" onClick={() => go(1)} aria-label="Next slide"><ChevronRight size={18} /></button>
          </div>
        ) : null}
        {n > 1 ? (
          <div className="hslider__bars">
            {list.map((_, k) => <button key={k} className="hslider__bar" aria-label={`Show slide ${k + 1}`} aria-current={k === i} onClick={() => setI(k)} />)}
          </div>
        ) : null}
      </section>
    </div>
  );
}
