import Image from 'next/image';

/** Product photo, or a clean branded placeholder until the admin uploads the real image. */
export default function ProductImage({ src, hoverSrc, alt, name, typeLabel, sizes = '(max-width: 760px) 50vw, 25vw', priority = false, className = '' }) {
  const isArt = String(src || '').startsWith('/catalog-art/');
  return (
    <div className={`pimg${isArt ? ' pimg--art' : ''} ${className}`}>
      {src ? (
        <>
          <Image src={src} alt={alt || name || ''} fill sizes={sizes} priority={priority} style={{ objectFit: 'cover' }} />
          {hoverSrc ? <Image className="pimg__hover" src={hoverSrc} alt="" fill sizes={sizes} style={{ objectFit: 'cover' }} /> : null}
        </>
      ) : (
        <div className="placeholder" role="img" aria-label={name ? `${name} — image coming soon` : 'Image coming soon'}>
          <img className="placeholder__mark" src="/brand/hawa-amber-emblem-dark.png" alt="" width="416" height="420" />
          {name ? <span className="placeholder__name">{name}</span> : null}
          {typeLabel ? <span className="placeholder__type">{typeLabel}</span> : null}
        </div>
      )}
    </div>
  );
}
