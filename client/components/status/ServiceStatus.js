'use client';

import { useEffect, useState } from 'react';
import { apiGet } from '@/services/api';

const SERVICES = [
  { key: 'api', name: 'API', note: 'Express' },
  { key: 'database', name: 'Database', note: 'PostgreSQL' },
  { key: 'cache', name: 'Cache', note: 'Redis' },
];

async function readStatus(signal) {
  try {
    const { body } = await apiGet('/health/ready', { signal });
    if (body?.data?.checks) return { api: 'up', ...body.data.checks };
  } catch (error) {
    if (error.name === 'AbortError') return null;
  }
  return { api: 'down', database: 'unknown', cache: 'unknown' };
}

const STYLES = {
  up: { text: 'text-success-ink', dot: 'bg-success', label: 'Up' },
  down: { text: 'text-danger-ink', dot: 'bg-danger', label: 'Down' },
  unknown: { text: 'text-muted-ink', dot: 'bg-muted', label: 'Unknown' },
};

export default function ServiceStatus() {
  const [status, setStatus] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    readStatus(controller.signal).then((result) => result && setStatus(result));
    return () => controller.abort();
  }, [attempt]);

  return (
    <div>
      <ul className="divide-y divide-dashed divide-line" aria-live="polite" aria-busy={!status}>
        {SERVICES.map(({ key, name, note }) => {
          const style = status ? STYLES[status[key]] : null;
          return (
            <li key={key} className="flex items-center justify-between gap-4 py-4">
              <span>
                <span className="block font-display text-lg font-medium">{name}</span>
                <span className="text-sm text-muted-ink">{note}</span>
              </span>
              {style ? (
                <span className={`flex items-center gap-2 text-sm font-semibold ${style.text}`}>
                  <span className={`size-2 rounded-full ${style.dot}`} />
                  {style.label}
                </span>
              ) : (
                <span className="h-4 w-14 animate-pulse rounded bg-line">
                  <span className="sr-only">Checking</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={() => {
          setStatus(null);
          setAttempt((value) => value + 1);
        }}
        className="mt-4 rounded-button bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-px hover:shadow-card active:translate-y-0"
      >
        Check again
      </button>
    </div>
  );
}
