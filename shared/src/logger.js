import pino from 'pino';

export function createLogger({ name, level = 'info' }) {
  return pino({
    name,
    level,
    redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
  });
}
