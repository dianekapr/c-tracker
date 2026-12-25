export function createPurchaseController({ purchases }) {
  return {
    async list(req, res) {
      res.json({ data: await purchases.list(req.user.id, req.valid.params.id) });
    },
    async create(req, res) {
      const data = await purchases.create(req.user.id, req.valid.params.id, req.valid.body);
      res.status(201).json({ data });
    },
    async update(req, res) {
      res.json({
        data: await purchases.update(req.user.id, req.valid.params.id, req.valid.body),
      });
    },
    async void(req, res) {
      res.json({ data: await purchases.void(req.user.id, req.valid.params.id) });
    },
    async lastRate(req, res) {
      res.json({ data: await purchases.lastRate(req.user.id, req.valid.query.currency) });
    },
  };
}
