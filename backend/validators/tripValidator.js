import { z } from 'zod';

export const startTripSchema = z.object({
  busId: z.string({ required_error: 'Bus ID is required' }).min(1),
  routeId: z.string({ required_error: 'Route ID is required' }).min(1),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    accuracy: z.number().min(0).optional(),
    speed: z.number().min(0).nullable().optional(),
    heading: z.number().min(0).max(360).nullable().optional(),
    timestamp: z.union([z.string(), z.number()]).optional(),
  }),
});

export const interruptTripSchema = z.object({
  reason: z
    .string({ required_error: 'Interruption reason is required' })
    .trim()
    .min(3, 'Please provide a brief reason')
    .max(300),
});

export const updateTripRouteSchema = z.object({
  routeId: z.string({ required_error: 'Route ID is required' }).min(1),
});

export const locationUpdateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).nullable().optional(),
  speed: z.number().min(0).nullable().optional(),
  heading: z.number().min(0).max(360).nullable().optional(),
  timestamp: z.union([z.string(), z.number()]).optional(),
  sequenceNumber: z.number().int().min(1),
});
