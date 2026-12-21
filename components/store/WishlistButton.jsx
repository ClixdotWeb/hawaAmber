'use client';

import { Heart } from 'lucide-react';
import { useWishlist } from '@/context/WishlistContext';
import { useToast } from '@/context/ToastContext';

export default function WishlistButton({ productId, name, className = 'icon-btn', withLabel = false }) {
  const { has, toggle } = useWishlist();
  const { toast } = useToast();
  const active = has(productId);
  return (
    <button
      type="button"
      className={className}
      aria-pressed={active}
      aria-label={active ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      onClick={(e) => {
        e.preventDefault();
        const added = toggle(productId);
        toast(added ? 'Saved to your wishlist' : 'Removed from wishlist', added ? { action: { href: '/wishlist', label: 'View' } } : {});
      }}
    >
      <Heart size={18} strokeWidth={1.4} fill={active ? 'currentColor' : 'none'} />
      {withLabel ? <span>{active ? 'Saved' : 'Wishlist'}</span> : null}
    </button>
  );
}
