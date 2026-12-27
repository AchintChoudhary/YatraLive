import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Phone } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import {
  AuthInputField,
  AuthSubmitButton,
  PasswordField,
  loginFormSchema,
} from '../../components/auth/AuthFormComponents';
import GoogleAuthButton from '../../components/auth/GoogleAuthButton';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../services/api';

export default function DriverLogin() {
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
      await login({ ...values, role: 'DRIVER' });
      navigate('/driver/dashboard', { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Login failed'));
    }
  };

  return (
    <AuthLayout
      title="Driver Login"
      subtitle="Sign in to manage your buses, routes, and live trips"
      brandTag="YATRALIVE • DRIVER PORTAL"
      heroHeading="Drive with"
      heroEmphasis="Precision."
      portalSwitchLink="/passenger/login"
      portalSwitchLabel="Passenger Login →"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#DC2626]">
            {serverError}
          </div>
        )}

        <AuthInputField
          label="Mobile Number"
          icon={Phone}
          type="tel"
          placeholder="10-digit mobile number"
          registerProps={register('mobileNumber')}
          error={errors.mobileNumber}
        />

        <PasswordField
          label="Password"
          registerProps={register('password')}
          error={errors.password}
        />

        <div className="pt-1">
          <AuthSubmitButton isSubmitting={isSubmitting} label="Login" loadingLabel="Signing in..." />
        </div>

        <GoogleAuthButton role="DRIVER" onError={setServerError} />

        <div className="pt-2 text-center text-sm text-[#64748B]">
          New driver?{' '}
          <Link to="/driver/signup" className="font-semibold text-[#F5A623] hover:underline">
            Sign Up
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
