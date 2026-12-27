import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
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

export const AUTH_INPUT_CLASSES =
  'w-full bg-[#f9fafb] border border-[#e5e7eb] p-3 pl-11 rounded-xl text-sm text-[#1A1A1A] placeholder:text-[#9ca3af] transition-all duration-300 ease-out focus:outline-none focus:border-[#F5A623] focus:shadow-[0_0_20px_rgba(245,166,35,0.25)]';

export function AuthInputField({
  label,
  icon: Icon,
  type = 'text',
  placeholder,
  registerProps,
  error,
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-[#1a1a1a] mb-1.5">{label}</label>
      <div className="relative">
        {Icon && (
          <Icon
            className="w-5 h-5 text-[#9ca3af] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
        )}
        <input
          type={type}
          placeholder={placeholder}
          {...registerProps}
          className={AUTH_INPUT_CLASSES}
        />
      </div>
      {error && <p className="mt-1.5 text-xs text-[#DC2626]">{error.message}</p>}
    </div>
  );
}

export function PasswordField({ label, registerProps, error, placeholder = '••••••••' }) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label className="block text-sm font-medium text-[#1a1a1a] mb-1.5">{label}</label>
      <div className="relative">
        <Lock
          className="w-5 h-5 text-[#9ca3af] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
          {...registerProps}
          className={`${AUTH_INPUT_CLASSES} pr-11`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#9ca3af] hover:text-[#1a1a1a] transition-colors"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs text-[#DC2626]">{error.message}</p>}
    </div>
  );
}

export function AuthSubmitButton({ isSubmitting, label, loadingLabel }) {
  return (
    <button
      type="submit"
      disabled={isSubmitting}
      className="group w-full py-[14px] px-6 rounded-xl bg-[#F5A623] hover:bg-[#E09612] text-white text-sm font-semibold shadow-lg shadow-[#F5A623]/25 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[#F5A623]/35 active:scale-95 disabled:opacity-60 disabled:hover:translate-y-0 transition-all duration-300 ease-out flex items-center justify-center gap-2"
    >
      <span>{isSubmitting ? loadingLabel : label}</span>
      <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
    </button>
  );
}
