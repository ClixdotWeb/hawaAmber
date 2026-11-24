'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Storefront scroll animations (GSAP + ScrollTrigger). Presentation only:
 * elements below the fold fade/slide in as they enter the viewport; on desktop the hero text drifts on scroll.
 * Nothing is hidden before JS runs, anything already on screen is left alone (no flash), and everything is skipped
 * for "reduce motion". transforms are cleared after each entrance (clearProps): a leftover transform would trap
 * fixed-position children (drawers).
 */
export default function ScrollAnimations() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true }); // the mobile address bar showing/hiding must not recalc everything

    // Scroll-linked (scrubbed) parallax repaints on every scroll frame: desktop with a mouse only.
    const desktop = window.matchMedia('(min-width: 861px) and (hover: hover)').matches;
    const dist = desktop ? 1 : 0.6; // shorter moves and timings on phones
    const dur = (d) => (desktop ? d : d * 0.7);

    let ctx;
    // start shortly after mount: the page (and its Suspense parts) must finish hydrating before GSAP touches it,
    // otherwise React reports a hydration mismatch for the inline styles GSAP adds
    const timer = setTimeout(() => {
      const vh = window.innerHeight;
      const belowFold = (el) => el.getBoundingClientRect().top > vh * 0.92;

      ctx = gsap.context(() => {
        const q = (sel) => gsap.utils.toArray(sel).filter(belowFold);

        const hero = document.querySelector('.hslider');
        if (hero && desktop) {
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
          gsap.from(el, { y: 36 * dist, opacity: 0, duration: dur(0.8), ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
        });

        // "The Fragrance World" editorial block
        const fw = document.querySelector('.fw');
        if (fw && belowFold(fw)) {
          const tl = gsap.timeline({ scrollTrigger: { trigger: fw, start: 'top 82%', once: true } });
          tl.from('.fw__photo', { y: 60 * dist, opacity: 0, duration: dur(0.9), ease: 'power3.out', clearProps: 'transform,opacity' })
            .from('.fw__word', { y: 30 * dist, opacity: 0, duration: dur(0.7), stagger: 0.1, ease: 'power3.out', clearProps: 'transform,opacity' }, '-=0.6')
            .from('.fw__thumb', { y: 40 * dist, opacity: 0, duration: dur(0.7), ease: 'power3.out', clearProps: 'transform,opacity' }, '-=0.5')
            .from('.fw__text > *', { y: 24 * dist, opacity: 0, duration: dur(0.6), stagger: 0.08, ease: 'power3.out', clearProps: 'transform,opacity' }, '-=0.5');
        }
        if (fw && desktop) {
          gsap.fromTo('.fw__photo-media', { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: fw, start: 'top bottom', end: 'bottom top', scrub: true } });
        }

        // cards: product cards, category / gender tiles — staggered in batches as each row enters
        const cards = q('main .pcard, main .cat-tile, main .gender-tile');
        if (cards.length) {
          gsap.set(cards, { y: 40 * dist, opacity: 0 });
          ScrollTrigger.batch(cards, {
            start: 'top 95%',
            once: true,
            onEnter: (batch) => gsap.to(batch, { y: 0, opacity: 1, duration: dur(0.6), stagger: 0.07, ease: 'power3.out', overwrite: true, clearProps: 'transform,opacity' }),
          });
        }

        // larger blocks
        q('main .story, main .newsletter-card, main .pdp, main .checkout, main .card').forEach((el) => {
          gsap.from(el, { y: 40 * dist, opacity: 0, duration: dur(0.8), ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
        });

        // footer columns
        const foot = q('.footer__grid > *');
        if (foot.length) {
          gsap.from(foot, { y: 30 * dist, opacity: 0, duration: dur(0.7), stagger: 0.08, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '.footer', start: 'top 92%', once: true } });
        }
      });
      ScrollTrigger.refresh();
    }, 150);

    return () => {
      clearTimeout(timer);
      if (ctx) ctx.revert();
    };
  }, [pathname]);

  return null;
}
