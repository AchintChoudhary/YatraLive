import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Phone, UserRound } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import {
  AuthInputField,
  AuthSubmitButton,
  PasswordField,
  signupFormSchema,
} from '../../components/auth/AuthFormComponents';
import GoogleAuthButton from '../../components/auth/GoogleAuthButton';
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
      brandTag="YATRALIVE • PASSENGER"
      heroHeading="Travel with"
      heroEmphasis="Clarity."
      portalSwitchLink="/driver/signup"
      portalSwitchLabel="Driver Sign Up →"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#DC2626]">
            {serverError}
          </div>
        )}

        <AuthInputField
          label="Full Name"
          icon={UserRound}
          type="text"
          placeholder="Enter your full name"
          registerProps={register('fullName')}
          error={errors.fullName}
        />

        <AuthInputField
          label="Mobile Number"
          icon={Phone}
          type="tel"
          placeholder="10-digit Indian mobile number"
          registerProps={register('mobileNumber')}
          error={errors.mobileNumber}
        />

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

        <div className="pt-1">
          <AuthSubmitButton
            isSubmitting={isSubmitting}
            label="Sign Up"
            loadingLabel="Creating Account..."
          />
        </div>

        <GoogleAuthButton role="PASSENGER" onError={setServerError} />

        <div className="pt-2 text-center text-sm text-[#64748B]">
          Already have a passenger account?{' '}
          <Link to="/passenger/login" className="font-semibold text-[#F5A623] hover:underline">
            Login
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
