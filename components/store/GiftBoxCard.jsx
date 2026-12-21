'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ProductImage from './ProductImage';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { formatINR } from '@/lib/format';

/** Same card as a product card; a gift box with packaging choices opens its page, a plain one adds straight to the bag. */
export default function GiftBoxCard({ box, priority = false, sizes }) {
  const { addGift, setOpen } = useCart();
  const { toast } = useToast();
  const router = useRouter();
  const href = `/gift-boxes/${box.slug}`;
  const contents = box.items.map((i) => `${i.quantity > 1 ? `${i.quantity} × ` : ''}${i.productName}`).join(', ');

  const add = () => {
    addGift(box.id, {}, 1, { productName: box.name, variantLabel: 'Gift box', image: box.image, href });
    toast(`${box.name} added to your bag`, { action: { onClick: () => setOpen(true), label: 'View bag' } });
  };
  const openCard = (e) => {
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.target.closest('a, button')) return;
    router.push(href);
  };

  return (
    <article className="pcard pcard--click" onClick={openCard}>
      <div className="pcard__frame">
        <Link href={href} className="pcard__media" aria-label={box.name}>
          <ProductImage src={box.image} alt={box.name} name={box.name} typeLabel="Gift box" priority={priority} sizes={sizes} />
          <span className="pcard__tags">{!box.inStock ? <span className="tag">Sold out</span> : <span className="tag tag--dark">Gift box</span>}</span>
        </Link>
      </div>
      <div className="pcard__body">
        <h3 className="pcard__name"><Link href={href}>{box.name}</Link></h3>
        <div className="pcard__price-row">
          <Link href={href} className="pcard__price"><span>{formatINR(box.price)}</span>{box.compareAtPrice ? <s>{formatINR(box.compareAtPrice)}</s> : null}</Link>
        </div>
        {contents ? <p className="pcard__desc">{contents}</p> : null}
        <div className="pcard__row">
          {!box.inStock ? (
            <span className="pcard__cta is-disabled" aria-disabled="true">Sold out</span>
          ) : box.hasOptions ? (
            <Link href={href} className="pcard__cta">Customise</Link>
          ) : (
            <button type="button" className="pcard__cta" onClick={add}>Add to bag</button>
          )}
        </div>
      </div>
    </article>
  );
}
