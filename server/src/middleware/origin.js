import { AppError } from '../utils/app-error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// CSRF defence on top of SameSite cookies: browsers always send Origin on
// state-changing requests, and it must be our own site.
export function checkOrigin(allowedOrigin) {
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method) || req.get('origin') === allowedOrigin) return next();
    next(new AppError(403, 'BAD_ORIGIN', 'Request origin is not allowed'));
  };
}
