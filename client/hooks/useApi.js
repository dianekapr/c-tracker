'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '@/services/api';

// Loads a GET endpoint. While a new path loads, the previous result stays in
// `body` so lists do not flash empty.
export function useApi(path) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: null, body: null, error: '', status: 0 });
  const key = `${path}#${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    apiGet(path, { signal: controller.signal })
      .then(({ ok, body, message, status }) =>
        setResult({ key, body: ok ? body : null, error: message, status }),
      )
      .catch(() => {}); // aborted
    return () => controller.abort();
  }, [path, key]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  const loading = result.key !== key;

  return {
    data: result.body?.data,
    meta: result.body?.meta,
    error: loading ? '' : result.error,
    status: result.status,
    loading,
    reload,
  };
}
