'use client';

import { createContext, useCallback, useContext, useRef, useState } from 'react';
import Link from 'next/link';

const ToastContext = createContext({ toast: () => {} });
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const seq = useRef(0);

  const dismiss = useCallback((id) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const toast = useCallback((message, { type = 'info', action, duration = 3800 } = {}) => {
    const id = ++seq.current;
    setItems((xs) => [...xs.slice(-2), { id, message, type, action }]);
    setTimeout(() => dismiss(id), duration);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast${t.type === 'error' ? ' toast--error' : ''}`}>
            <span>{t.message}</span>
            {t.action?.href ? (
              <Link href={t.action.href} onClick={() => dismiss(t.id)}>{t.action.label}</Link>
            ) : t.action?.onClick ? (
              <button className="text-btn" style={{ color: 'inherit' }} onClick={() => { t.action.onClick(); dismiss(t.id); }}>{t.action.label}</button>
            ) : null}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
