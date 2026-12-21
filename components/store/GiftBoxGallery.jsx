'use client';

import { useState } from 'react';
import ProductImage from './ProductImage';

export default function GiftBoxGallery({ images, name }) {
  const [i, setI] = useState(0);
  const cur = images[i] || images[0];
  return (
    <div className="gallery">
      <div className="gallery__main"><ProductImage src={cur?.url} alt={cur?.alt || name} name={name} typeLabel="Gift box" priority sizes="(max-width: 900px) 100vw, 50vw" /></div>
      {images.length > 1 ? (
        <div className="gallery__thumbs" aria-label="Gift box photos">
          {images.map((im, n) => (
            <button key={im.url} type="button" aria-current={n === i ? 'true' : undefined} className="gallery__thumb" onClick={() => setI(n)} aria-label={`Photo ${n + 1}`}>
              <ProductImage src={im.url} alt="" name="" sizes="72px" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
