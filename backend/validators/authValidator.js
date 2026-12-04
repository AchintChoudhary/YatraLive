import { z } from 'zod';
import { normalizeIndianMobile } from '../utils/normalizers.js';

const mobileField = z
  .string({ required_error: 'Mobile number is required' })
  .trim()
  .transform((val, ctx) => {
    const normalized = normalizeIndianMobile(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Enter a valid 10-digit Indian mobile number',
      });
      return z.NEVER;
    }
    return normalized;
  });

const passwordField = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');

export const registerSchema = z
  .object({
    fullName: z
      .string({ required_error: 'Full name is required' })
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name must be at most 100 characters'),
    mobileNumber: mobileField,
    password: passwordField,
    confirmPassword: z.string({ required_error: 'Confirm password is required' }),
    role: z.enum(['DRIVER', 'PASSENGER'], {
      required_error: 'Role must be DRIVER or PASSENGER',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  mobileNumber: mobileField,
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
  role: z.enum(['DRIVER', 'PASSENGER'], {
    required_error: 'Role must be DRIVER or PASSENGER',
  }),
});

export const updateProfileSchema = z.object({
  fullName: z
    .string({ required_error: 'Full name is required' })
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must be at most 100 characters'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ required_error: 'Current password is required' }).min(1, 'Current password is required'),
    newPassword: passwordField,
    confirmNewPassword: z.string({ required_error: 'Confirm new password is required' }),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New passwords do not match',
    path: ['confirmNewPassword'],
  });

export const otpSendSchema = z.object({
  mobileNumber: mobileField,
  role: z.enum(['DRIVER', 'PASSENGER']),
});

export const otpVerifySchema = z.object({
  mobileNumber: mobileField,
  role: z.enum(['DRIVER', 'PASSENGER']),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

export const resetPasswordSchema = z
  .object({
    mobileNumber: mobileField,
    role: z.enum(['DRIVER', 'PASSENGER']),
    otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
    newPassword: passwordField,
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'Passwords do not match',
    path: ['confirmNewPassword'],
  });
