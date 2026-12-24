import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { checkOrigin } from './middleware/origin.js';
import { authRoutes } from './routes/auth.routes.js';
import { healthRoutes } from './routes/health.routes.js';
import { taxonomyRoutes } from './routes/taxonomy.routes.js';
import { createAuthService } from './services/auth.service.js';
import { createTaxonomyService } from './services/taxonomy.service.js';

// Dependencies are passed in so tests can run without real services.
export function createApp({ logger, clientOrigin, checks, db, production = false, trustProxy = 0 }) {
  const app = express();
  // Behind a proxy, rate limiting needs the visitor's address, not the proxy's.
  app.set('trust proxy', trustProxy);

  app.use(pinoHttp({ logger }));
  app.use(helmet());
  app.use(cors({ origin: clientOrigin, credentials: true }));
  app.use(checkOrigin(clientOrigin));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  const auth = createAuthService({ db });
  // The __Host- prefix makes browsers insist on Secure, Path=/ and no Domain.
  const cookieName = production ? '__Host-archive_session' : 'archive_session';
  const authenticate = requireAuth({ auth, cookieName });

  app.use('/api/v1/health', healthRoutes({ checks }));
  app.use(
    '/api/v1/auth',
    authRoutes({ auth, cookieName, secureCookies: production, authenticate }),
  );
  app.use('/api/v1', taxonomyRoutes({ taxonomy: createTaxonomyService({ db }), authenticate }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
