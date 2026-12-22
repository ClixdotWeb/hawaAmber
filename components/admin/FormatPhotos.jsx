'use client';

import { useState } from 'react';
import { COMBO_TAG, GIFT_TAG, PHOTO_TAGS, isComboSize, photoTag } from '@/lib/format';
import { GalleryField } from './ui';

// One tab of photos per way the fragrance is sold, then the photos shared by every size.
// A photo's tab is stored at the end of its alt text ("ROSE OUD — Attar"); see isPhotoOf in lib/format.js.
const GROUPS = [
  { key: 'Perfume', type: 'SPRAY', hint: 'Shown on the Perfumes page, and when 100, 50 or 30 ml is picked. Also on the Combo page when it has no photos of its own.' },
  { key: 'Attar', type: 'ATTAR', hint: 'Shown on the Attar page, and when an attar size is picked.' },
  { key: 'Car Perfume', type: 'CAR_PERFUME', hint: 'Shown on the Car Perfume page, and when the car perfume is picked.' },
  { key: COMBO_TAG, type: 'COMBO', hint: 'Shown on the Combo page, and when the 20 ml bottle is picked.' },
  { key: GIFT_TAG, label: 'Gift', type: 'GIFT', hint: 'The fragrance in its gift box. Leads the card on the Gift page (tick "Gift" under Categories → Also show in), and shows with every size on the product page.' },
  { key: '', type: '', label: 'All sizes', hint: 'Shown with every size, after the photos made for it.' },
];

/** Product photos sorted into Perfume / Attar / Car Perfume / Combo / Gift box / All sizes tabs; each tab uploads into itself. */
export default function FormatPhotos({ name, images, variants, onChange }) {
  const [tab, setTab] = useState('Perfume');
  // photos tagged with one size by the original catalogue ("100 ml") belong to that size's format
  const groupOf = (im) => {
    const t = photoTag(im.alt);
    if (t === COMBO_TAG || t === GIFT_TAG || Object.values(PHOTO_TAGS).includes(t)) return t;
    const v = variants.find((x) => x.label === t);
    if (v && isComboSize(v)) return COMBO_TAG;
    return v && PHOTO_TAGS[v.type] ? PHOTO_TAGS[v.type] : '';
  };
  const inTab = images.filter((im) => groupOf(im) === tab);
  const lead = GROUPS.find((g) => images.some((im) => groupOf(im) === g.key))?.key;

  // saved in tab order, so the first Perfume photo stays the product's main photo
  const update = (list) => {
    const tagged = list.map((im) => (photoTag(im.alt) || !tab ? im : { ...im, alt: `${name} — ${tab}` }));
    const rest = (key) => (key === tab ? tagged : images.filter((im) => groupOf(im) === key));
    onChange(GROUPS.flatMap((g) => rest(g.key)));
  };

  const active = GROUPS.find((g) => g.key === tab);
  return (
    <div className="stack stack--sm">
      <div className="tabs-adm photo-tabs" role="tablist" aria-label="Photos for">
        {GROUPS.map((g) => (
          <button key={g.label || g.key} type="button" role="tab" aria-selected={tab === g.key} aria-pressed={tab === g.key} onClick={() => setTab(g.key)}>
            {g.label || g.key}<span className="n">{images.filter((im) => groupOf(im) === g.key).length}</span>
          </button>
        ))}
      </div>
      <p className="hint photo-tabs__hint">{active.hint}</p>
      <GalleryField images={inTab} onChange={update} showMain={lead === tab} />
    </div>
  );
}
