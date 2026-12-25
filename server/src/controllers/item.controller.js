import { pipeline } from 'node:stream/promises';

export function createItemController({ items, images }) {
  return {
    async list(req, res) {
      res.json(await items.list(req.user.id, req.valid.query));
    },
    async get(req, res) {
      res.json({ data: await items.get(req.user.id, req.valid.params.id) });
    },
    async create(req, res) {
      res.status(201).json({ data: await items.create(req.user.id, req.valid.body) });
    },
    async update(req, res) {
      res.json({ data: await items.update(req.user.id, req.valid.params.id, req.valid.body) });
    },
    async remove(req, res) {
      await items.remove(req.user.id, req.valid.params.id);
      res.status(204).end();
    },
    async addImage(req, res) {
      const data = await images.add(req.user.id, req.valid.params.id, {
        buffer: req.file.buffer,
        role: req.valid.body.role,
      });
      res.status(201).json({ data });
    },
    async updateImage(req, res) {
      res.json({ data: await images.update(req.user.id, req.valid.params.id, req.valid.body) });
    },
    async removeImage(req, res) {
      await images.remove(req.user.id, req.valid.params.id);
      res.status(204).end();
    },
    async imageFile(req, res) {
      const stream = await images.open(req.user.id, req.valid.params.id, req.valid.query.size);
      // An image id never changes content; "private" keeps shared caches out.
      res.set('Cache-Control', 'private, max-age=86400, immutable');
      res.type('image/webp');
      await pipeline(stream, res);
    },
  };
}
