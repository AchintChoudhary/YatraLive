import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, BusFront } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import * as busService from '../../services/busService';
import { extractErrorMessage } from '../../services/api';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';

const addBusSchema = z.object({
  busName: z.string().trim().min(2, 'Bus name must be at least 2 characters').max(100),
  registrationNumber: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, '').toUpperCase())
    .refine(
      (v) => /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(v) || /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(v),
      'Enter a valid Indian registration number (e.g., MP09AB1234)',
    ),
});

export default function AddBus() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [checkingExisting, setCheckingExisting] = useState(true);
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const existing = await busService.getMyBuses();
        if (mounted && existing.length > 0) {
          navigate('/driver/buses', { replace: true });
          return;
        }
      } catch {
        // Proceed to form if check fails; backend still enforces 1-bus limit
      } finally {
        if (mounted) setCheckingExisting(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(addBusSchema),
  });

  const onSubmit = async (values) => {
    setServerError(null);
    try {
      await busService.createBus(values);
      navigate('/driver/buses', { replace: true });
    } catch (err) {
      if (err.response?.data?.code === 'DRIVER_BUS_LIMIT_REACHED') {
        navigate('/driver/buses', { replace: true });
        return;
      }
      setServerError(extractErrorMessage(err));
    }
  };

  if (checkingExisting) {
    return <LoadingSkeleton rows={2} />;
  }

  return (
    <div className="max-w-xl space-y-5">
      <Link
        to="/driver/buses"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#1A1A1A]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to My Bus
      </Link>

      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#FFF5E0] text-[#F5A623] flex items-center justify-center">
            <BusFront className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[#1A1A1A]">Register Your Bus</h1>
            <p className="text-xs text-[#64748B]">
              Registration format validation does not imply official ownership verification
            </p>
          </div>
        </div>

        {serverError && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#DC2626]">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">Driver Name</label>
            <input
              type="text"
              value={user?.fullName || ''}
              disabled
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] bg-slate-50 text-sm text-[#64748B]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">Bus Name</label>
            <input
              type="text"
              placeholder="e.g., Malwa Express"
              {...register('busName')}
              className="w-full h-11 px-3.5 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#F5A623] focus:outline-none"
            />
            {errors.busName && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.busName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">
              Registration Number
            </label>
            <input
              type="text"
              placeholder="e.g., MP09AB1234"
              {...register('registrationNumber')}
              className="w-full h-11 px-3.5 rounded-lg border border-[#CBD5E1] text-sm uppercase font-mono focus:border-[#F5A623] focus:outline-none"
            />
            {errors.registrationNumber && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.registrationNumber.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-11 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612] disabled:opacity-60"
          >
            {isSubmitting ? 'Saving Bus...' : 'Save Bus'}
          </button>
        </form>
      </div>
    </div>
  );
}
