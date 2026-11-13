'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * transforms are cleared after each entrance (clearProps): a leftover transform would trap fixed-position children (drawers).
 * Storefront scroll animations (GSAP + ScrollTrigger). Presentation only:
 * elements fade/slide in as they enter the viewport, the hero text drifts on scroll.
 * Nothing is hidden before JS runs, and everything is skipped for "reduce motion".
 */
export default function ScrollAnimations() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    gsap.registerPlugin(ScrollTrigger);

    let ctx;
    // start shortly after mount: the page (and its Suspense parts) must finish hydrating before GSAP touches it,
    // otherwise React reports a hydration mismatch for the inline styles GSAP adds
    const raf = setTimeout(() => {
      ctx = gsap.context(() => {
        const q = (sel) => gsap.utils.toArray(sel);

        // hero: wordmark and button drift up and fade as the page scrolls past
        const hero = document.querySelector('.hslider');
        if (hero) {
          gsap.to('.hslider .hslide__mark-row', {
            yPercent: -40, opacity: 0.15, ease: 'none',
            scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
          });
          gsap.to('.hslider .hslide__lead', {
            y: -60, opacity: 0, ease: 'none',
            scrollTrigger: { trigger: hero, start: 'center center', end: 'bottom top', scrub: true },
          });
        }

        // section headings and intro text
        q('main .intro, main .page-head, main .shop-head, main .section-head').forEach((el) => {
          gsap.from(el, { y: 36, opacity: 0, duration: 0.9, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
        });

        // "The Fragrance World" editorial block
        const fw = document.querySelector('.fw');
        if (fw) {
          const tl = gsap.timeline({ scrollTrigger: { trigger: fw, start: 'top 80%', once: true } });
          tl.from('.fw__photo', { y: 60, opacity: 0, scale: 0.97, duration: 1, ease: 'power3.out' })
            .from('.fw__word', { y: 30, opacity: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out' }, '-=0.6')
            .from('.fw__thumb', { y: 40, opacity: 0, duration: 0.8, ease: 'power3.out' }, '-=0.6')
            .from('.fw__text > *', { y: 24, opacity: 0, duration: 0.7, stagger: 0.1, ease: 'power3.out' }, '-=0.5');
          gsap.fromTo('.fw__photo-media', { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: fw, start: 'top bottom', end: 'bottom top', scrub: true } });
        }

        // cards: product cards, category / gender tiles — staggered in batches as each row enters
        const cards = q('main .pcard, main .cat-tile, main .gender-tile');
        if (cards.length) {
          gsap.set(cards, { y: 50, opacity: 0 });
          ScrollTrigger.batch(cards, {
            start: 'top 92%',
            once: true,
            onEnter: (batch) => gsap.to(batch, { y: 0, opacity: 1, duration: 0.8, stagger: 0.09, ease: 'power3.out', overwrite: true, clearProps: 'transform,opacity' }),
          });
        }

        // larger blocks
        q('main .story, main .newsletter-card, main .pdp, main .checkout, main .card').forEach((el) => {
          gsap.from(el, { y: 50, opacity: 0, duration: 1, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
        });

        // footer columns
        const foot = q('.footer__grid > *');
        if (foot.length) {
          gsap.from(foot, { y: 30, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: '.footer', start: 'top 90%', once: true } });
        }
      });
      ScrollTrigger.refresh();
    }, 300);

    return () => {
      clearTimeout(raf);
      if (ctx) ctx.revert();
    };
  }, [pathname]);

  return null;
}
