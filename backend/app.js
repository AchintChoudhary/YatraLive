import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import env, { corsOrigins } from './config/env.js';
import { apiRateLimiter } from './middleware/rateLimitMiddleware.js';
import { notFoundHandler, errorHandler } from './middleware/errorMiddleware.js';
import { sendSuccess } from './utils/apiResponse.js';

import authRoutes from './routes/authRoutes.js';
import busRoutes from './routes/busRoutes.js';
import routeRoutes from './routes/routeRoutes.js';
import tripRoutes from './routes/tripRoutes.js';
import passengerRoutes from './routes/passengerRoutes.js';
import pickupRoutes from './routes/pickupRoutes.js';
import locationRoutes from './routes/locationRoutes.js';

const app = express();

if (env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
} else if (/^\d+$/.test(env.TRUST_PROXY)) {
  app.set('trust proxy', Number(env.TRUST_PROXY));
} else {
  app.set('trust proxy', false);
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(cookieParser());

app.use('/api/v1', apiRateLimiter);

app.get('/api/v1/health', (req, res) => {
  sendSuccess(res, {
    message: 'Service is healthy',
    data: {
      status: 'ok',
      environment: env.NODE_ENV,
      otpEnabled: env.OTP_ENABLED,
      timestamp: new Date().toISOString(),
    },
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/buses', busRoutes);
app.use('/api/v1/routes', routeRoutes);
app.use('/api/v1/trips', tripRoutes);
app.use('/api/v1/passenger', passengerRoutes);
app.use('/api/v1/pickup-requests', pickupRoutes);
app.use('/api/v1/locations', locationRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
