import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserRound } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import { PasswordField, loginFormSchema } from '../../components/auth/AuthFormComponents';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../services/api';

export default function PassengerLogin() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
  });

  const onSubmit = async (values) => {
    setServerError(null);
    try {
      await login({ ...values, role: 'PASSENGER' });
      navigate('/passenger/dashboard', { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Login failed'));
    }
  };

  return (
    <AuthLayout
      title="Passenger Login"
      subtitle="Sign in to find buses and track live arrivals"
      icon={UserRound}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#DC2626]">
            {serverError}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">Mobile Number</label>
          <input
            type="tel"
            placeholder="10-digit mobile number"
            {...register('mobileNumber')}
            className="w-full h-11 px-3.5 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#F5A623] focus:outline-none"
          />
          {errors.mobileNumber && (
            <p className="mt-1 text-xs text-[#DC2626]">{errors.mobileNumber.message}</p>
          )}
        </div>

        <PasswordField
          label="Password"
          registerProps={register('password')}
          error={errors.password}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-11 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612] disabled:opacity-60 transition-colors"
        >
          {isSubmitting ? 'Signing in...' : 'Login'}
        </button>

        <div className="pt-2 text-center text-sm text-[#64748B]">
          New passenger?{' '}
          <Link to="/passenger/signup" className="font-semibold text-[#F5A623] hover:underline">
            Sign Up
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
