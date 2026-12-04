import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserRound } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import { PasswordField, signupFormSchema } from '../../components/auth/AuthFormComponents';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../services/api';

export default function PassengerSignup() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupFormSchema),
  });

  const onSubmit = async (values) => {
    setServerError(null);
    try {
      await registerUser({ ...values, role: 'PASSENGER' });
      navigate('/passenger/dashboard', { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Registration failed'));
    }
  };

  return (
    <AuthLayout
      title="Passenger Sign Up"
      subtitle="Create an account to search routes and track buses live"
      icon={UserRound}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#DC2626]">
            {serverError}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-[#0F172A] mb-1.5">Full Name</label>
          <input
            type="text"
            placeholder="Enter your full name"
            {...register('fullName')}
            className="w-full h-11 px-3.5 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#1677FF] focus:outline-none"
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-[#DC2626]">{errors.fullName.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-[#0F172A] mb-1.5">Mobile Number</label>
          <input
            type="tel"
            placeholder="10-digit Indian mobile number"
            {...register('mobileNumber')}
            className="w-full h-11 px-3.5 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#1677FF] focus:outline-none"
          />
          {errors.mobileNumber && (
            <p className="mt-1 text-xs text-[#DC2626]">{errors.mobileNumber.message}</p>
          )}
        </div>

        <PasswordField
          label="Password"
          registerProps={register('password')}
          error={errors.password}
          placeholder="At least 8 characters with letters & numbers"
        />

        <PasswordField
          label="Confirm Password"
          registerProps={register('confirmPassword')}
          error={errors.confirmPassword}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-11 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9] disabled:opacity-60 transition-colors"
        >
          {isSubmitting ? 'Creating Account...' : 'Sign Up'}
        </button>

        <div className="pt-2 text-center text-sm text-[#64748B]">
          Already have a passenger account?{' '}
          <Link to="/passenger/login" className="font-semibold text-[#1677FF] hover:underline">
            Login
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
