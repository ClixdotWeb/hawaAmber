'use client';

import { useState } from 'react';
import Link from 'next/link';
import ProductImage from './ProductImage';
import WishlistButton from './WishlistButton';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { formatINR, GENDERS, VARIANT_TYPES } from '@/lib/format';

// "100 ml, 50 ml, 30 ml & 4 more"
const sizeText = (sizes) => {
  const list = (sizes || []).filter((s) => s !== 'Standard');
  if (!list.length) return '';
  return list.length > 3 ? `${list.slice(0, 3).join(', ')} & ${list.length - 3} more` : list.join(', ');
};

export default function ProductCard({ product, priority = false, sizes }) {
  const [qty, setQty] = useState(1);
  const { add, setOpen } = useCart();
  const { toast } = useToast();

  const href = `/product/${product.slug}${product.preferType ? `?format=${product.preferType}` : ''}`;
  const kind = [product.preferType ? VARIANT_TYPES[product.preferType] : product.typeLabel, product.family, GENDERS[product.gender]].filter(Boolean).join(' · ');
  const sizeLine = sizeText(product.sizes);
  // Two short lines under the name: the admin's short description, else type · family and the sizes.
  const desc = product.shortDescription || [kind, sizeLine ? `Available in ${sizeLine}` : ''].filter(Boolean).join(' — ');

  const dec = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setQty((q) => Math.max(1, q - 1));
  };

  const inc = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setQty((q) => Math.min(20, q + 1));
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!product.inStock || !product.quickVariant) return;
    add(product.quickVariant.id, qty, {
      productName: product.name,
      variantLabel: product.quickVariant.label,
      image: product.image,
      slug: product.slug,
    });
    toast(`${qty > 1 ? `${qty}× ` : ''}${product.name} added to your bag`, {
      action: { onClick: () => setOpen(true), label: 'View bag' },
    });
  };

  const needsChoice = product.variantCount > 1;

  return (
    <article className="pcard" style={product.tint ? { '--tint': product.tint } : undefined}>
      <div className="pcard__frame">
        <Link href={href} className="pcard__media" aria-label={product.name}>
          <ProductImage src={product.image} hoverSrc={product.hoverImage} alt={product.alt} name={product.name} typeLabel={product.typeLabel} priority={priority} sizes={sizes} />
          <span className="pcard__tags">
            {product.isBestSeller ? <span className="tag tag--dark">Best seller</span> : null}
            {!product.inStock ? <span className="tag">Sold out</span> : null}
          </span>
        </Link>
        <WishlistButton productId={product.id} name={product.name} className="round-btn pcard__wish" />
      </div>

      <div className="pcard__body">
        {/* 1. Title */}
        <h3 className="pcard__name">
          <Link href={href}>{product.name}</Link>
        </h3>

        {/* 2. Price — directly under the title */}
        {product.fromPrice !== null ? (
          <div className="pcard__price-row">
            <Link href={href} className={`pcard__price${product.isBestSeller ? ' is-dark' : ''}`}>
              {!product.singlePrice ? <span className="from">from </span> : null}
              <span>{formatINR(product.fromPrice)}</span>
              {product.compareAt ? <s>{formatINR(product.compareAt)}</s> : null}
            </Link>
          </div>
        ) : null}

        {/* 3. Description — directly under the price */}
        {desc ? <p className="pcard__desc">{desc}</p> : null}

        {/* 4. Action row — Quantity Stepper [- 1 +] on the left, [add to cart] on the right */}
        <div className="pcard__row">
          <div className="pcard__stepper" role="group" aria-label="Quantity">
            <button type="button" className="pcard__step-btn" onClick={dec} aria-label="Decrease quantity" disabled={!product.inStock || qty <= 1}>
              –
            </button>
            <span className="pcard__step-val" aria-live="polite">{qty}</span>
            <button type="button" className="pcard__step-btn" onClick={inc} aria-label="Increase quantity" disabled={!product.inStock || qty >= 20}>
              +
            </button>
          </div>

          {!product.inStock ? (
            <span className="pcard__cta is-disabled" aria-disabled="true">
              sold out
            </span>
          ) : needsChoice ? (
            <Link href={`${href}${href.includes('?') ? '&' : '?'}qty=${qty}`} className="pcard__cta">
              choose size
            </Link>
          ) : (
            <button type="button" className="pcard__cta" onClick={handleAdd}>
              add to cart
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
