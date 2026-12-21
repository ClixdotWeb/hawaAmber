import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

const STEPS = ['For whom', 'Scent type', 'Format'];

/** Small "Not sure what to pick?" strip → /finder (top of the shop, search panel). */
export default function FinderPromo({ onClick }) {
  return (
    <Link href="/finder" className="fstrip" onClick={onClick}>
      <span className="fstrip__text">
        <span className="fstrip__title">Not sure which one to buy?</span>
        <span className="fstrip__steps">{STEPS.map((s, i) => <span key={s}>{i ? <i aria-hidden /> : null}{s}</span>)}</span>
      </span>
      <span className="fstrip__cta">
        <span>Find yours</span>
        <span className="fstrip__cta-go" aria-hidden><ArrowUpRight size={15} strokeWidth={1.8} /></span>
      </span>
    </Link>
  );
}
