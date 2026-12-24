import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { errorHandler, notFound } from './middleware/errors.js';
import { healthRoutes } from './routes/health.routes.js';

// Dependencies are passed in so tests can run without real services.
export function createApp({ logger, clientOrigin, checks }) {
  const app = express();

  app.use(pinoHttp({ logger }));
  app.use(helmet());
  app.use(cors({ origin: clientOrigin, credentials: true }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/v1/health', healthRoutes({ checks }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
