import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../services/api';

export default function GoogleAuthButton({ role, onError }) {
  const { googleLogin } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const handleSuccess = async (credentialResponse) => {
    const idToken = credentialResponse?.credential;
    if (!idToken) {
      onError?.('Google sign-in did not return a valid credential.');
      return;
    }

    onError?.(null);
    setSubmitting(true);
    try {
      await googleLogin({ idToken, role });
      navigate(role === 'DRIVER' ? '/driver/dashboard' : '/passenger/dashboard', { replace: true });
    } catch (err) {
      onError?.(extractErrorMessage(err, 'Google sign-in failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleError = () => {
    onError?.('Google sign-in was cancelled or failed. Please try again.');
  };

  return (
    <div className="space-y-3">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#E2E8F0]" />
        <span className="mx-3 shrink-0 text-xs font-medium uppercase tracking-wider text-[#64748B]">
          or
        </span>
        <div className="flex-grow border-t border-[#E2E8F0]" />
      </div>

      <div className={`w-full flex justify-center ${submitting ? 'opacity-60 pointer-events-none' : ''}`}>
        <GoogleLogin
          onSuccess={handleSuccess}
          onError={handleError}
          text="continue_with"
          shape="rectangular"
          theme="outline"
          size="large"
        />
      </div>
    </div>
  );
}
