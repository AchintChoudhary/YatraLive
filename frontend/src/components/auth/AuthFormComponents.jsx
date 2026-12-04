import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { z } from 'zod';

export function normalizeMobileInput(raw) {
  let cleaned = String(raw || '').replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('+91')) cleaned = cleaned.slice(3);
  else if (cleaned.startsWith('91') && cleaned.length === 12) cleaned = cleaned.slice(2);
  else if (cleaned.startsWith('0') && cleaned.length === 11) cleaned = cleaned.slice(1);
  return cleaned;
}

const mobileZod = z
  .string()
  .trim()
  .refine((val) => /^[6-9]\d{9}$/.test(normalizeMobileInput(val)), {
    message: 'Enter a valid 10-digit Indian mobile number',
  });

const passwordZod = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');

export const signupFormSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    mobileNumber: mobileZod,
    password: passwordZod,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginFormSchema = z.object({
  mobileNumber: mobileZod,
  password: z.string().min(1, 'Password is required'),
});

export function PasswordField({ label, registerProps, error, placeholder = '••••••••' }) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label className="block text-sm font-medium text-[#0F172A] mb-1.5">{label}</label>
      <div className="relative">
        <input
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
          {...registerProps}
          className="w-full h-11 px-3.5 pr-11 rounded-lg border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:border-[#1677FF] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#64748B] hover:text-[#0F172A]"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-[#DC2626]">{error.message}</p>}
    </div>
  );
}
