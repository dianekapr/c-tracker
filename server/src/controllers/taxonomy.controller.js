const list = (res, data) => res.json({ data, meta: { total: data.length } });

export function createTaxonomyController({ taxonomy }) {
  const childController = (service) => ({
    async create(req, res) {
      const data = await service.create(req.user.id, req.valid.params.id, req.valid.body);
      res.status(201).json({ data });
    },
    async rename(req, res) {
      res.json({ data: await service.rename(req.user.id, req.valid.params.id, req.valid.body) });
    },
    async remove(req, res) {
      await service.remove(req.user.id, req.valid.params.id);
      res.status(204).end();
    },
  });

  return {
    async categories(req, res) {
      list(res, await taxonomy.categories());
    },
    async groups(req, res) {
      list(res, await taxonomy.groups(req.user.id));
    },
    async createGroup(req, res) {
      res.status(201).json({ data: await taxonomy.createGroup(req.user.id, req.valid.body) });
    },
    async renameGroup(req, res) {
      const data = await taxonomy.renameGroup(req.user.id, req.valid.params.id, req.valid.body);
      res.json({ data });
    },
    async removeGroup(req, res) {
      await taxonomy.removeGroup(req.user.id, req.valid.params.id);
      res.status(204).end();
    },
    members: childController(taxonomy.members),
    eras: childController(taxonomy.eras),
    units: childController(taxonomy.units),
  };
}
