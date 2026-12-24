import { AppError } from '../utils/app-error.js';

export function notFound(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', 'Resource not found'));
}

// Express 5 forwards rejected promises here, so controllers need no try/catch.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  // Body parser errors carry a 4xx status and are the client's fault.
  const status = error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status === 500) req.log.error({ err: error }, 'Request failed');

  const known = error instanceof AppError;
  res.status(status).json({
    error: {
      code: known ? error.code : status === 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST',
      message: known ? error.message : status === 500 ? 'Something went wrong' : 'Invalid request',
      details: known ? error.details : undefined,
    },
  });
}
