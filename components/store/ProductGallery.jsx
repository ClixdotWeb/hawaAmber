'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductImage from './ProductImage';
import { COMBO_TAG, isComboSize, isPhotoOf, photoFor, photoTag } from '@/lib/format';

// Only the photos of the selected variant's type (Spray / Attar / Car Perfume) are shown, plus untagged photos
// (e.g. admin uploads). When the type has no photo of its own, every photo is shown.
export default function ProductGallery({ images: all, variants = [], name, typeLabel, initialLabel }) {
  // photo groups: the format of a size (Spray / Attar / Car Perfume), with the 20 ml Combo bottle as its own group
  const groupOfVariant = (v) => (isComboSize(v) ? 'COMBO' : v.type);
  const typeOf = (label) => { const v = variants.find((x) => x.label === label); return v ? groupOfVariant(v) : ''; };
  const imageType = (im) => {
    if (photoTag(im.alt) === COMBO_TAG) return 'COMBO';
    const own = variants.find((v) => v.label === photoTag(im.alt));
    if (own) return groupOfVariant(own);
    return variants.find((v) => isPhotoOf(im, v))?.type || '';
  };
  // the photo of exactly that size first, else one made for its format (Perfume / Attar / Car Perfume), or -1
  const indexForLabel = (list, label) => {
    const v = variants.find((x) => x.label === label);
    if (!v) return -1;
    const exact = list.findIndex((im) => (im.alt || '').endsWith(` — ${label}`));
    return exact >= 0 ? exact : list.indexOf(photoFor(list, v));
  };
  const [type, setType] = useState(() => typeOf(initialLabel));
  const images = useMemo(() => {
    const own = all.filter((im) => imageType(im) === type);
    return type && own.length ? all.filter((im) => !imageType(im) || imageType(im) === type) : all;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, type]);
  const [i, setI] = useState(() => Math.max(0, indexForLabel(images, initialLabel)));
  const [want, setWant] = useState(null);
  useEffect(() => {
    const onVariant = (e) => {
      const label = e.detail?.label;
      setType(typeOf(label));
      setWant(label);
    };
    window.addEventListener('hawa:variant', onVariant);
    return () => window.removeEventListener('hawa:variant', onVariant);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variants]);
  // after the visible set changes, jump to the selected size's photo (or the first one)
  useEffect(() => {
    if (want === null) return;
    setI(Math.max(0, indexForLabel(images, want)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images, want]);
  if (!images.length) {
    return <div className="gallery gallery--single"><div className="gallery__main"><ProductImage name={name} typeLabel={typeLabel} /></div></div>;
  }
  const cur = Math.min(i, images.length - 1);
  const go = (d) => setI((n) => (Math.min(n, images.length - 1) + d + images.length) % images.length);
  return (
    <div className={`gallery${images.length === 1 ? ' gallery--single' : ''}`}>
      {images.length > 1 ? (
        <div className="gallery__thumbs" role="tablist" aria-label="Product images">
          {images.map((im, n) => (
            <button key={im.id || im.url} className="gallery__thumb" role="tab" aria-selected={n === cur} aria-current={n === cur} aria-label={`Image ${n + 1}`} onClick={() => setI(n)}>
              <Image src={im.url} alt="" width={76} height={95} sizes="76px" style={{ objectFit: 'cover', width: '100%', height: '100%' }} />
            </button>
          ))}
        </div>
      ) : null}
      <div className="gallery__main">
        <ProductImage src={images[cur].url} alt={images[cur].alt || name} name={name} sizes="(max-width: 960px) 100vw, 55vw" priority />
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
