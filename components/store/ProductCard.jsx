'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ProductImage from './ProductImage';
import WishlistButton from './WishlistButton';
import Stars from './Stars';
import SizeSheet from './SizeSheet';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { cardHref, formatINR, GENDERS, VARIANT_TYPES } from '@/lib/format';

// "100 ml, 50 ml, 30 ml & 4 more"
const sizeText = (sizes) => {
  const list = (sizes || []).filter((s) => s !== 'Standard');
  if (!list.length) return '';
  return list.length > 3 ? `${list.slice(0, 3).join(', ')} & ${list.length - 3} more` : list.join(', ');
};

export default function ProductCard({ product, priority = false, sizes }) {
  const [qty, setQty] = useState(1);
  const [sheet, setSheet] = useState(false);
  const { add, setOpen } = useCart();
  const { toast } = useToast();
  const router = useRouter();

  const baseHref = cardHref(product);
  // every link on the card (photo, name, price, Choose size) keeps the quantity picked in the stepper
  const href = qty > 1 ? `${baseHref}${baseHref.includes('?') ? '&' : '?'}qty=${qty}` : baseHref;
  const kind = [product.preferType && product.preferType !== 'SPRAY' ? VARIANT_TYPES[product.preferType] : product.typeLabel, product.preferSize ? `${product.preferSize} ml` : '', product.family, GENDERS[product.gender]].filter(Boolean).join(' · ');
  const sizeLine = product.preferSize ? '' : sizeText(product.sizes);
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
  // "Choose ml" when every size is in ml (perfume, attar, lotion); bakhoor (grams) etc. keep "Choose size"
  const labels = (product.options?.length ? product.options.map((o) => o.label) : product.sizes) || [];
  const chooseLabel = labels.length && labels.every((l) => /\d\s*ml\b/i.test(String(l))) ? 'Choose ml' : 'Choose size';

  // a click anywhere on the card (description, empty space…) opens the product page;
  // buttons, links, the stepper and the size picker keep doing their own job
  const openCard = (e) => {
    if (e.defaultPrevented || e.button !== 0) return;
    if (!e.currentTarget.contains(e.target)) return; // clicks inside the size picker (rendered elsewhere) bubble here too
    if (e.target.closest('a, button, input, select, textarea, label, [role="group"]')) return;
    if (window.getSelection?.().toString()) return; // the customer is selecting text
    if (e.ctrlKey || e.metaKey || e.shiftKey) { window.open(href, '_blank', 'noopener'); return; }
    router.push(href);
  };

  return (
    <article className="pcard pcard--click" onClick={openCard} style={product.tint ? { '--tint': product.tint } : undefined}>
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

        {/* 2. Price — directly under the title; stars sit on the same line (right side) so every card lines up */}
        {product.fromPrice !== null ? (
          <div className="pcard__price-row">
            <Link href={href} className={`pcard__price${product.isBestSeller ? ' is-dark' : ''}`}>
              {!product.singlePrice ? <span className="from">from </span> : null}
              <span>{formatINR(product.fromPrice)}</span>
              {product.compareAt ? <s>{formatINR(product.compareAt)}</s> : null}
            </Link>
            {product.rating ? <Stars value={product.rating.avg} count={product.rating.count} className="pcard__stars" /> : null}
          </div>
        ) : product.rating ? <Stars value={product.rating.avg} count={product.rating.count} className="pcard__stars" /> : null}

        {/* 3. Description — directly under the price */}
        {/* phones show only the short "type · family" part (the sizes are on the product page) */}
        {product.shortDescription ? <p className="pcard__desc">{product.shortDescription}</p>
          : desc ? <p className="pcard__desc"><span className="pcard__kind">{kind}</span>{sizeLine ? <span className="pcard__sizes">{kind ? ' — ' : ''}Available in {sizeLine}</span> : null}</p> : null}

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
              Sold out
            </span>
          ) : needsChoice ? (
            // opens the quick size picker; the link still works without JavaScript
            <Link
              href={href}
              className="pcard__cta"
              onClick={(e) => { if (product.options?.length) { e.preventDefault(); setSheet(true); } }}
            >
              {chooseLabel}
            </Link>
          ) : (
            <button type="button" className="pcard__cta" onClick={handleAdd}>
              Add to bag
            </button>
          )}
        </div>
      </div>
      {sheet ? <SizeSheet product={product} qty={qty} href={href} onClose={() => setSheet(false)} /> : null}
    </article>
  );
}
