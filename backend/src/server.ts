import express, { Express } from 'express';
import { env } from './config';
import { apiRouter } from './routes';
import {
  errorHandler,
  notFoundHandler,
  requestLogger,
} from './common/middleware';
import { ipLimiter } from './common/middleware/rateLimit';
import { createProxyWarning } from './common/middleware/proxyWarning';
import { createCors, resolveCorsOrigins, securityHeaders } from './common/middleware/security';
import { logger } from './common/utils/logger';
import { legalRoutes } from './modules/legal/legal.routes';

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(securityHeaders);
  app.use(createCors(resolveCorsOrigins(env.CORS_ORIGINS, env.NODE_ENV)));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(requestLogger);

  // Tope por IP antes de comprobar la sesión (no cuenta /api/health).
  app.use(createProxyWarning(env.TRUST_PROXY, (msg) => logger.warn(msg)));
  app.use('/api', ipLimiter, apiRouter);
  app.use(ipLimiter, legalRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info('Server listening', { port: env.PORT, env: env.NODE_ENV });
});

function shutdown(signal: string): void {
  logger.info('Shutting down', { signal });
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
