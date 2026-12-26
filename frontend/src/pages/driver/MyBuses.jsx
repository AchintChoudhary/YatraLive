import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BusFront, Plus, Edit3, ShieldAlert, Info, CheckCircle2 } from 'lucide-react';
import * as busService from '../../services/busService';
import { useActiveTrip } from '../../hooks/useActiveTrip';
import { extractErrorMessage } from '../../services/api';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';

const editBusSchema = z.object({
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

export default function MyBuses() {
  const [bus, setBus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [editing, setEditing] = useState(false);

  const { activeTrip } = useActiveTrip(true);
  const hasActiveTrip = Boolean(activeTrip && activeTrip.status === 'ACTIVE');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(editBusSchema),
  });

  const loadBus = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await busService.getMyBuses();
      const singleBus = list[0] || null;
      setBus(singleBus);
      if (singleBus) {
        reset({
          busName: singleBus.busName,
          registrationNumber: singleBus.registrationNumber,
        });
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBus();
  }, []);

  const onSaveEdit = async (values) => {
    if (!bus || hasActiveTrip) return;
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await busService.updateBus(bus._id, values);
      setBus(updated);
      setEditing(false);
      setSuccessMsg('Bus details updated successfully.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#1A1A1A]">My Bus</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Each driver account can register and manage one bus
          </p>
        </div>

        {!loading && !bus && (
          <Link
            to="/driver/buses/add"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612] min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            Add Bus
          </Link>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {successMsg}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={2} />
      ) : !bus ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center">
          <BusFront className="w-10 h-10 text-[#94A3B8] mx-auto mb-3" />
          <p className="text-base font-semibold text-[#1A1A1A]">Register Your Bus</p>
          <p className="text-sm text-[#64748B] mt-1">
            Add your bus name and registration number to start live GPS trips.
          </p>
          <Link
            to="/driver/buses/add"
            className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612]"
          >
            <Plus className="w-4 h-4" />
            Add Bus
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-lg bg-[#FFF5E0] text-[#F5A623] flex items-center justify-center shrink-0">
                <BusFront className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#1A1A1A]">{bus.busName}</h2>
                <p className="text-sm font-mono text-[#64748B]">{bus.registrationNumber}</p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              <ShieldAlert className="w-3.5 h-3.5" />
              {bus.ownershipVerificationStatus === 'VERIFIED'
                ? 'Verified'
                : 'Ownership Unverified'}
            </span>
          </div>

          {hasActiveTrip && (
            <div className="flex items-start gap-2.5 rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
              <Info className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                You currently have an active trip. Bus details can be edited after stopping the trip.
              </span>
            </div>
          )}

          {!editing ? (
            <div className="pt-3 border-t border-[#F1F5F9] flex justify-end">
              <button
                type="button"
                disabled={hasActiveTrip}
                onClick={() => {
                  setSuccessMsg(null);
                  reset({
                    busName: bus.busName,
                    registrationNumber: bus.registrationNumber,
                  });
                  setEditing(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612] disabled:opacity-50 disabled:cursor-not-allowed min-h-[42px]"
              >
                <Edit3 className="w-4 h-4" />
                Edit Bus
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSaveEdit)} className="pt-4 border-t border-[#F1F5F9] space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#1A1A1A] mb-1.5">Bus Name</label>
                <input
                  type="text"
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
                  {...register('registrationNumber')}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#CBD5E1] text-sm uppercase font-mono focus:border-[#F5A623] focus:outline-none"
                />
                {errors.registrationNumber && (
                  <p className="mt-1 text-xs text-[#DC2626]">
                    {errors.registrationNumber.message}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#1A1A1A] hover:bg-slate-50 min-h-[42px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612] disabled:opacity-60 min-h-[42px]"
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
