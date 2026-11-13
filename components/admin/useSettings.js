'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api-client';

export function useSettings() {
  const [settings, setSettings] = useState(null);
  const [integrations, setIntegrations] = useState({});
  const [error, setError] = useState('');
  useEffect(() => {
    api('/api/admin/settings').then((d) => { setSettings(d.settings); setIntegrations(d.integrations); }).catch((e) => setError(e.message));
  }, []);
  const save = async (key, value) => {
    const saved = await api('/api/admin/settings', { method: 'PUT', body: { key, value } });
    setSettings((s) => ({ ...s, [key]: saved }));
    return saved;
  };
  const patch = (key, fn) => setSettings((s) => ({ ...s, [key]: fn(s[key]) }));
  return { settings, integrations, error, save, patch };
}
