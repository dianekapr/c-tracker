import { getReadiness } from '../services/health.service.js';

export function createHealthController({ checks }) {
  return {
    live(req, res) {
      res.json({ data: { status: 'ok' } });
    },
    async ready(req, res) {
      const data = await getReadiness(checks);
      res.set('Cache-Control', 'no-store');
      res.status(data.status === 'unavailable' ? 503 : 200).json({ data });
    },
  };
}
