import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BusFront, Plus, Trash2, ShieldAlert } from 'lucide-react';
import * as busService from '../../services/busService';
import { extractErrorMessage } from '../../services/api';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';

export default function MyBuses() {
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const loadBuses = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await busService.getMyBuses();
      setBuses(list);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBuses();
  }, []);

  const handleDelete = async (bus) => {
    if (!window.confirm(`Delete bus ${bus.busName} (${bus.registrationNumber})?`)) return;
    setDeletingId(bus._id);
    setError(null);
    try {
      await busService.deleteBus(bus._id);
      setBuses((prev) => prev.filter((b) => b._id !== bus._id));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F172A]">My Buses</h1>
          <p className="text-sm text-[#64748B] mt-0.5">Register and manage your public transport vehicles</p>
        </div>
        <Link
          to="/driver/buses/add"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9] min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          Add Bus
        </Link>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : buses.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center">
          <BusFront className="w-10 h-10 text-[#94A3B8] mx-auto mb-3" />
          <p className="text-base font-semibold text-[#0F172A]">No buses registered yet</p>
          <p className="text-sm text-[#64748B] mt-1">
            Add your bus details to create routes and start live GPS trips.
          </p>
          <Link
            to="/driver/buses/add"
            className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9]"
          >
            <Plus className="w-4 h-4" />
            Register Your First Bus
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {buses.map((bus) => (
            <div key={bus._id} className="bg-white rounded-xl border border-[#E2E8F0] p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-lg bg-[#EAF2FF] text-[#1677FF] flex items-center justify-center shrink-0">
                    <BusFront className="w-5 h-5" />
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    <ShieldAlert className="w-3 h-3" />
                    {bus.ownershipVerificationStatus === 'VERIFIED'
                      ? 'Verified'
                      : 'Ownership Unverified'}
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#0F172A]">{bus.busName}</h3>
                  <p className="text-sm font-mono text-[#64748B] mt-0.5">{bus.registrationNumber}</p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#F1F5F9] flex justify-end">
                <button
                  type="button"
                  onClick={() => handleDelete(bus)}
                  disabled={deletingId === bus._id}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-50 px-3 py-1.5 rounded-lg disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {deletingId === bus._id ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
