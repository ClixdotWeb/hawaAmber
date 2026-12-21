// What is inside a gift box line, which packaging was chosen and the gift message.
// Used by the bag, checkout, order pages and the admin order view (same snapshot shape everywhere).
export default function GiftDetails({ meta, className = '' }) {
  if (!meta) return null;
  const contents = Array.isArray(meta.contents) ? meta.contents : [];
  const o = meta.options || {};
  const packaging = [o.box, o.ribbon, o.card ? 'Message card' : ''].filter(Boolean);
  return (
    <div className={`gift-details ${className}`}>
      {contents.length ? (
        <ul className="gift-details__list">
          {contents.map((c, i) => <li key={i}>{c.quantity > 1 ? `${c.quantity} × ` : ''}{c.name}{c.variantLabel ? ` (${c.variantLabel})` : ''}</li>)}
        </ul>
      ) : null}
      {packaging.length ? <div className="gift-details__row"><strong>Packaging:</strong> {packaging.join(' · ')}</div> : null}
      {meta.message ? <div className="gift-details__row"><strong>Gift message:</strong> “{meta.message}”</div> : null}
    </div>
  );
}
