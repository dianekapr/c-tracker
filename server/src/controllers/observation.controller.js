export function createObservationController({ observations }) {
  return {
    async list(req, res) {
      res.json({ data: await observations.list(req.user.id, req.valid.params.id) });
    },
    async create(req, res) {
      const data = await observations.record(req.user.id, req.valid.params.id, req.valid.body);
      res.status(201).json({ data });
    },
    async update(req, res) {
      res.json({
        data: await observations.update(req.user.id, req.valid.params.id, req.valid.body),
      });
    },
    async sold(req, res) {
      const data = await observations.markSold(req.user.id, req.valid.params.id, req.valid.body);
      res.status(201).json({ data });
    },
    async removed(req, res) {
      res.json({ data: await observations.markRemoved(req.user.id, req.valid.params.id) });
    },
    async relist(req, res) {
      res.json({ data: await observations.relist(req.user.id, req.valid.params.id) });
    },
    async void(req, res) {
      res.json({ data: await observations.void(req.user.id, req.valid.params.id) });
    },
    async valuation(req, res) {
      res.json({ data: await observations.valuation(req.user.id, req.valid.params.id) });
    },
    async priceStats(req, res) {
      const data = await observations.priceStats(req.user.id, req.valid.params.id, req.valid.query);
      res.json({ data });
    },
  };
}
