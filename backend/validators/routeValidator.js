import { z } from 'zod';

const coordinatesSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

const locationPointSchema = z.object({
  name: z.string().trim().min(1, 'Location name is required').max(200),
  address: z.string().trim().max(400).optional().default(''),
  coordinates: coordinatesSchema,
});

const stopSchema = z.object({
  name: z.string().trim().min(1, 'Stop name is required').max(200),
  address: z.string().trim().max(400).optional().default(''),
  coordinates: coordinatesSchema,
  order: z.number().int().min(0),
  allowPickup: z.boolean().optional().default(true),
  allowDropoff: z.boolean().optional().default(true),
});

const waypointSchema = z.object({
  name: z.string().trim().max(200).optional().default(''),
  address: z.string().trim().max(400).optional().default(''),
  coordinates: coordinatesSchema,
  order: z.number().int().min(0),
});

const approvedPickupPointSchema = z.object({
  name: z.string().trim().min(1).max(200),
  address: z.string().trim().max(400).optional().default(''),
  coordinates: coordinatesSchema,
  safetyNote: z.string().trim().max(300).optional().default('Driver-approved pickup point'),
  requiresConfirmation: z.boolean().optional().default(true),
});

const approvedPickupZoneSchema = z.object({
  name: z.string().trim().min(1).max(200),
  center: coordinatesSchema,
  radiusMeters: z.number().min(50).max(2000).optional().default(300),
  requiresConfirmation: z.boolean().optional().default(true),
});

const geometrySchema = z.object({
  type: z.enum(['LineString', 'MultiLineString']),
  coordinates: z.any(),
});

export const previewRouteSchema = z.object({
  startLocation: locationPointSchema,
  destination: locationPointSchema,
  waypoints: z.array(waypointSchema).max(20).optional().default([]),
});

export const createRouteSchema = z.object({
  routeName: z.string().trim().max(200).optional().default(''),
  startLocation: locationPointSchema,
  destination: locationPointSchema,
  waypoints: z.array(waypointSchema).max(20).optional().default([]),
  stops: z.array(stopSchema).max(50).optional().default([]),
  geometry: geometrySchema,
  distanceMeters: z.number().positive().optional(),
  estimatedDurationSeconds: z.number().positive(),
  pickupPolicy: z.enum(['FIXED_STOPS', 'FLEXIBLE_PICKUP', 'BOTH']).default('FIXED_STOPS'),
  approvedPickupPoints: z.array(approvedPickupPointSchema).max(50).optional().default([]),
  approvedPickupZones: z.array(approvedPickupZoneSchema).max(30).optional().default([]),
  isConfirmed: z.boolean().optional().default(false),
});

export const updateRouteSchema = createRouteSchema.partial();
