'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductImage from './ProductImage';

// Image whose alt ends with " — <variant label>" (set by scripts/product-photos.js), or -1.
const indexForLabel = (images, label) => (label ? images.findIndex((im) => (im.alt || '').endsWith(` — ${label}`)) : -1);

export default function ProductGallery({ images, name, typeLabel, initialLabel }) {
  const [i, setI] = useState(() => Math.max(0, indexForLabel(images, initialLabel)));
  useEffect(() => {
    const onVariant = (e) => {
      const n = indexForLabel(images, e.detail?.label);
      if (n >= 0) setI(n);
    };
    window.addEventListener('hawa:variant', onVariant);
    return () => window.removeEventListener('hawa:variant', onVariant);
  }, [images]);
  if (!images.length) {
    return <div className="gallery gallery--single"><div className="gallery__main"><ProductImage name={name} typeLabel={typeLabel} /></div></div>;
  }
  const go = (d) => setI((n) => (n + d + images.length) % images.length);
  return (
    <div className={`gallery${images.length === 1 ? ' gallery--single' : ''}`}>
      {images.length > 1 ? (
        <div className="gallery__thumbs" role="tablist" aria-label="Product images">
          {images.map((im, n) => (
            <button key={im.id || im.url} className="gallery__thumb" role="tab" aria-selected={n === i} aria-current={n === i} aria-label={`Image ${n + 1}`} onClick={() => setI(n)}>
              <Image src={im.url} alt="" width={76} height={95} sizes="76px" style={{ objectFit: 'cover', width: '100%', height: '100%' }} />
            </button>
          ))}
        </div>
      ) : null}
      <div className="gallery__main">
        <ProductImage src={images[i].url} alt={images[i].alt || name} name={name} sizes="(max-width: 960px) 100vw, 55vw" priority />
        {images.length > 1 ? (
          <>
            <button className="icon-btn gallery__nav gallery__nav--prev" onClick={() => go(-1)} aria-label="Previous image"><ChevronLeft size={20} /></button>
            <button className="icon-btn gallery__nav gallery__nav--next" onClick={() => go(1)} aria-label="Next image"><ChevronRight size={20} /></button>
          </>
        ) : null}
      </div>
    </div>
  );
}
