import { z } from 'zod';
import { normalizeIndianRegistration } from '../utils/normalizers.js';

const registrationField = z
  .string({ required_error: 'Registration number is required' })
  .trim()
  .transform((val, ctx) => {
    const normalized = normalizeIndianRegistration(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Enter a valid Indian vehicle registration number (e.g., MP09AB1234)',
      });
      return z.NEVER;
    }
    return normalized;
  });

export const createBusSchema = z.object({
  busName: z
    .string({ required_error: 'Bus name is required' })
    .trim()
    .min(2, 'Bus name must be at least 2 characters')
    .max(100, 'Bus name must be at most 100 characters'),
  registrationNumber: registrationField,
});

export const updateBusSchema = z
  .object({
    busName: z
      .string()
      .trim()
      .min(2, 'Bus name must be at least 2 characters')
      .max(100, 'Bus name must be at most 100 characters')
      .optional(),
    registrationNumber: registrationField.optional(),
  })
  .refine((data) => data.busName !== undefined || data.registrationNumber !== undefined, {
    message: 'At least one field must be provided to update',
  });
