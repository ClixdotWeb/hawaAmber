// Read-only star rating, e.g. ★★★★☆ 4.3 (12)
export default function Stars({ value = 0, count, size = 13, showValue = false, className = '' }) {
  const pct = Math.max(0, Math.min(100, (Number(value) / 5) * 100));
  return (
    <span className={`stars ${className}`} aria-label={`Rated ${value} out of 5${count ? `, ${count} review${count === 1 ? '' : 's'}` : ''}`}>
      <span className="stars__track" style={{ fontSize: size }} aria-hidden>
        ★★★★★
        <span className="stars__fill" style={{ width: `${pct}%` }}>★★★★★</span>
      </span>
      {showValue ? <span className="stars__val" aria-hidden>{Number(value).toFixed(1)}</span> : null}
      {count !== undefined ? <span className="stars__count" aria-hidden>({count})</span> : null}
    </span>
  );
}
