import { sendImage } from '../utils/send-image.js';

export function createWishlistController({ wishlist }) {
  return {
    async list(req, res) {
      res.json(await wishlist.list(req.user.id, req.valid.query));
    },
    async get(req, res) {
      res.json({ data: await wishlist.get(req.user.id, req.valid.params.id) });
    },
    async create(req, res) {
      res.status(201).json({ data: await wishlist.create(req.user.id, req.valid.body) });
    },
    async update(req, res) {
      res.json({ data: await wishlist.update(req.user.id, req.valid.params.id, req.valid.body) });
    },
    async remove(req, res) {
      await wishlist.remove(req.user.id, req.valid.params.id);
      res.status(204).end();
    },
    async acquire(req, res) {
      const data = await wishlist.acquire(req.user.id, req.valid.params.id, req.valid.body);
      res.status(201).json({ data });
    },
    async addImage(req, res) {
      const data = await wishlist.addImage(req.user.id, req.valid.params.id, {
        buffer: req.file.buffer,
        role: req.valid.body.role,
      });
      res.status(201).json({ data });
    },
    async removeImage(req, res) {
      await wishlist.removeImage(req.user.id, req.valid.params.id);
      res.status(204).end();
    },
    async imageFile(req, res) {
      await sendImage(
        res,
        await wishlist.openImage(req.user.id, req.valid.params.id, req.valid.query.size),
      );
    },
  };
}
