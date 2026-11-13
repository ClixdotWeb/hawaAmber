'use client';

import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';

/** Card button: adds the shown variant directly when the product has one size; otherwise links to choose. */
// label (optional): custom button content, e.g. an icon; the visible text then moves to the tooltip / aria-label.
export default function QuickAdd({ product, className = 'btn btn--sm btn--block', label }) {
  const { add, setOpen } = useCart();
  const { toast } = useToast();
  const needsChoice = product.variantCount > 1;

  if (!product.inStock) return null;
  if (needsChoice) {
    const href = `/product/${product.slug}${product.preferType ? `?format=${product.preferType}` : ''}`;
    return <Link className={className} href={href} title={label ? 'Choose size' : undefined}>{label || 'Choose size'}</Link>;
  }
  return (
    <button
      type="button"
      className={className}
      title={label ? 'Add to bag' : undefined}
      onClick={(e) => {
        e.preventDefault();
        add(product.quickVariant.id, 1, { productName: product.name, variantLabel: product.quickVariant.label, image: product.image, slug: product.slug });
        toast(`${product.name} added to your bag`, { action: { onClick: () => setOpen(true), label: 'View bag' } });
      }}
    >
      {label || 'Add to bag'}
    </button>
  );
}
