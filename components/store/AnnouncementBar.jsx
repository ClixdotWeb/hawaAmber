'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function AnnouncementBar({ messages }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (messages.length < 2) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % messages.length), 5000);
    return () => clearInterval(t);
  }, [messages.length]);
  if (!messages.length) return null;
  const m = messages[i % messages.length];
  return (
    <div className="announce" role="region" aria-label="Announcements">
      <div className="announce__inner">
        <span className="announce__msg" key={i}>
          {m.link ? <Link href={m.link}>{m.text}</Link> : m.text}
        </span>
      </div>
    </div>
  );
}
