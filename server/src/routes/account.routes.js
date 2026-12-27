import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { singleImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { sendImage } from '../utils/send-image.js';
import { avatarSizeSchema, passwordSchema, profileSchema } from '../validators/account.validator.js';

export function accountRoutes({ account, cookieName, authenticate }) {
  // Failed attempts only, as at sign-in: a borrowed session cannot guess freely.
  const passwordLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } },
  });
  const router = Router();

  router.get('/account', authenticate, async (req, res) => {
    res.json({ data: await account.get(req.user.id) });
  });
  router.patch('/account', authenticate, validate(profileSchema), async (req, res) => {
    res.json({ data: await account.update(req.user.id, req.valid.body) });
  });
  router.post('/account/password', passwordLimit, authenticate, validate(passwordSchema), async (req, res) => {
    await account.changePassword(req.user.id, req.cookies[cookieName], req.valid.body);
    res.status(204).end();
  });
  router.post('/account/avatar', authenticate, singleImage, async (req, res) => {
    res.status(201).json({ data: await account.uploadAvatar(req.user.id, req.file.buffer) });
  });
  router.delete('/account/avatar', authenticate, async (req, res) => {
    res.json({ data: await account.removeAvatar(req.user.id) });
  });
  router.get('/account/avatar/file', authenticate, validate(avatarSizeSchema, 'query'), async (req, res) => {
    await sendImage(res, await account.openAvatar(req.user.id, req.valid.query.size));
  });

  return router;
}
