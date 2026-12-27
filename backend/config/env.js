import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const booleanFromString = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    return val.toLowerCase() === 'true';
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().optional(),
  JWT_REFRESH_SECRET: z.string().optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GEOAPIFY_API_KEY: z.string().optional().default(''),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  TRUST_PROXY: z.string().default('false'),
  GPS_UPDATE_INTERVAL_MS: z.coerce.number().int().positive().default(5000),
  GPS_DELAYED_THRESHOLD_MS: z.coerce.number().int().positive().default(30000),
  GPS_UNAVAILABLE_THRESHOLD_MS: z.coerce.number().int().positive().default(120000),
  ETA_REFRESH_INTERVAL_MS: z.coerce.number().int().positive().default(60000),
  GPS_HISTORY_RETENTION_DAYS: z.coerce.number().int().positive().default(7),
  MAX_FLEXIBLE_PICKUP_DISTANCE_METERS: z.coerce.number().int().positive().default(2000),
  MAX_FIXED_STOP_DISTANCE_METERS: z.coerce.number().int().positive().default(3000),
  MAX_DESTINATION_DISTANCE_METERS: z.coerce.number().int().positive().default(3000),
  MAX_EXTENDED_SEARCH_DISTANCE_METERS: z.coerce.number().int().positive().default(5000),
  BUS_PASSED_TOLERANCE_METERS: z.coerce.number().int().nonnegative().default(150),
  PASSENGER_SEARCH_REFRESH_INTERVAL_MS: z.coerce.number().int().positive().default(15000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const env = parsed.data;

if (env.NODE_ENV !== 'test') {
  const missing = [];
  if (!env.MONGODB_URI) missing.push('MONGODB_URI');
  if (!env.JWT_ACCESS_SECRET || env.JWT_ACCESS_SECRET.length < 16) {
    missing.push('JWT_ACCESS_SECRET (min 16 chars)');
  }
  if (!env.JWT_REFRESH_SECRET || env.JWT_REFRESH_SECRET.length < 16) {
    missing.push('JWT_REFRESH_SECRET (min 16 chars)');
  }
  if (missing.length > 0) {
    console.error(`Missing or invalid required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
} else {
  env.JWT_ACCESS_SECRET = env.JWT_ACCESS_SECRET || 'test-access-secret-key-min-32-chars!!';
  env.JWT_REFRESH_SECRET = env.JWT_REFRESH_SECRET || 'test-refresh-secret-key-min-32-chars!';
}

export const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export default env;
