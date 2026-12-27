import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { invalidateOnWrite } from './middleware/invalidate.js';
import { checkOrigin } from './middleware/origin.js';
import { AppError } from './utils/app-error.js';
import { accountRoutes } from './routes/account.routes.js';
import { analyticsRoutes } from './routes/analytics.routes.js';
import { authRoutes } from './routes/auth.routes.js';
import { healthRoutes } from './routes/health.routes.js';
import { itemRoutes } from './routes/item.routes.js';
import { lookupRoutes } from './routes/lookup.routes.js';
import { offerRoutes } from './routes/offer.routes.js';
import { observationRoutes } from './routes/observation.routes.js';
import { purchaseRoutes } from './routes/purchase.routes.js';
import { taxonomyRoutes } from './routes/taxonomy.routes.js';
import { wishlistRoutes } from './routes/wishlist.routes.js';
import { createAccountService } from './services/account.service.js';
import { createAnalyticsService } from './services/analytics.service.js';
import { createArtistLookup } from './services/artist-lookup.service.js';
import { createAuthService } from './services/auth.service.js';
import { createCache } from './services/cache.service.js';
import { createImageFiles } from './services/image-files.js';
import { createImageService } from './services/image.service.js';
import { createItemService } from './services/item.service.js';
import { createOfferService } from './services/offer.service.js';
import { createObservationService } from './services/observation.service.js';
import { createPurchaseService } from './services/purchase.service.js';
import { createTaxonomyService } from './services/taxonomy.service.js';
import { createWishlistService } from './services/wishlist.service.js';
import { todayIn } from './utils/today.js';

const stripNul = (key, value) =>
  typeof value === 'string' ? value.replaceAll('\u0000', '') : value;

function rejectNulInUrl(req, res, next) {
  if (req.url.includes('%00')) return next(new AppError(400, 'BAD_REQUEST', 'Invalid request'));
  next();
}

// Dependencies are passed in so tests can run without real services.
export function createApp({
  logger,
  clientOrigin,
  checks,
  db,
  storage,
  redis,
  timeZone = 'Asia/Jakarta',
  production = false,
  trustProxy = 0,
  requestsPerMinute = 600,
  musicbrainzContact,
  google,
}) {
  const app = express();
  // Behind a proxy, rate limiting needs the visitor's address, not the proxy's.
  app.set('trust proxy', trustProxy);

  app.use(pinoHttp({ logger }));
  app.use(helmet());
  app.use(cors({ origin: clientOrigin, credentials: true }));
  app.use(checkOrigin(clientOrigin));
  // PostgreSQL cannot store NUL characters; refuse them before they reach a query.
  app.use(rejectNulInUrl);
  app.use(express.json({ limit: '100kb', reviver: stripNul }));
  app.use(cookieParser());

  const auth = createAuthService({ db });
  // The __Host- prefix makes browsers insist on Secure, Path=/ and no Domain.
  const cookieName = production ? '__Host-archive_session' : 'archive_session';
  const cache = createCache({ redis, logger });
  const authenticate = [requireAuth({ auth, cookieName }), invalidateOnWrite(cache)];

  app.use('/api/v1/health', healthRoutes({ checks }));
  // A ceiling per address, far above normal use. Sign-in has its own stricter one.
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: requestsPerMinute,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Slow down.' } },
    }),
  );
  app.use(
    '/api/v1/auth',
    authRoutes({ auth, cookieName, secureCookies: production, authenticate, google, clientOrigin }),
  );
  app.use('/api/v1', taxonomyRoutes({ taxonomy: createTaxonomyService({ db, cache }), authenticate }));

  const lookup = createArtistLookup({ redis, logger, contact: musicbrainzContact });
  app.use('/api/v1', lookupRoutes({ lookup, authenticate }));

  const today = todayIn(timeZone);
  const files = createImageFiles({ storage, logger });
  const account = createAccountService({ db, files });
  app.use('/api/v1', accountRoutes({ account, cookieName, authenticate }));
  const items = createItemService({ db, today });
  const images = createImageService({ db, files, items });
  const purchases = createPurchaseService({ db, items, today });
  const wishlist = createWishlistService({ db, files, items, purchases });
  const observations = createObservationService({ db, items, today, cache });
  app.use('/api/v1', observationRoutes({ observations, authenticate }));
  const analytics = createAnalyticsService({ db, items, today, cache });
  app.use('/api/v1', analyticsRoutes({ analytics, authenticate }));
  app.use('/api/v1', itemRoutes({ items, images, authenticate }));
  app.use('/api/v1', purchaseRoutes({ purchases, authenticate }));
  app.use('/api/v1', wishlistRoutes({ wishlist, authenticate }));
  app.use('/api/v1', offerRoutes({ offers: createOfferService({ db }), authenticate }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
