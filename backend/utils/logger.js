import pino from 'pino';
import env from '../config/env.js';

const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : 'error',

  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'password',
      'passwordHash',
      'refreshToken',
      'refreshTokenHash',
      'accessToken',
      'GEOAPIFY_API_KEY',
    ],
    censor: '[REDACTED]',
  },
});

export default logger;