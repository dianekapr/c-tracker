export function createAnalyticsController({ analytics }) {
  return {
    async dashboard(req, res) {
      res.json({ data: await analytics.dashboard(req.user.id) });
    },
    async reports(req, res) {
      res.json({ data: await analytics.reports(req.user.id, req.valid.query) });
    },
  };
}
