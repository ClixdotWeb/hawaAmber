import { formatINR, OFFER_LABEL, OFFER_HELP } from '@/lib/format';

/** Under a bag / order line: the units of it that the Buy 3 Get Cheapest Free offer makes free, price struck through. */
export function FreeUnits({ qty, unitPrice, name }) {
  if (!qty) return null;
  return (
    <div className="free-row">
      <span className="badge-free">FREE</span>
      <span className="free-row__name">{qty > 1 ? `${qty} × ` : ''}{name}</span>
      <span className="free-row__price"><s>{formatINR(qty * unitPrice)}</s> {formatINR(0)}</span>
    </div>
  );
}

/** The totals line for the offer, with its one-line explanation. */
export function OfferTotalRow({ amount }) {
  if (!amount) return null;
  return (
    <>
      <div className="totals__row totals__row--offer"><span>{OFFER_LABEL}</span><span>− {formatINR(amount)}</span></div>
      <p className="totals__help">{OFFER_HELP}</p>
    </>
  );
}
