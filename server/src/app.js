import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { ApiError } from './utils/ApiError.js';
import apiRouter from './routes/index.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  // Required behind Render / Vercel proxy so rate limiting and secure cookies see client IP & HTTPS.
  // Use TRUST_PROXY_HOPS=2 when proxying Vercel rewrites -> Render -> Express.
  if (env.isProduction || env.trustProxyHops > 0) {
    app.set('trust proxy', env.trustProxyHops || 1);
  }

  // Security headers
  app.use(helmet());

  // Strict CORS allow-list (credentials enabled for httpOnly cookies)
  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server tools (curl, PowerShell, Postman) with no Origin header
        if (!origin) return callback(null, true);
        if (env.allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new ApiError(403, 'FORBIDDEN', `Origin "${origin}" is not allowed by CORS.`));
      },
      credentials: true,
    })
  );

  // Cookie parsing (for httpOnly auth token + CSRF cookie)
  app.use(cookieParser());

  // Body parsing with size limits
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Versioned API routes
  app.use('/api/v1', apiRouter);

  // 404 + centralized error handler
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
