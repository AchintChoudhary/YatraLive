import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, Trash2, Navigation, LogIn } from 'lucide-react';
import * as passengerService from '../../services/passengerService';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import { formatDateTime } from '../../utils/formatters';

export default function TrackingHistory() {
  const { isAuthenticated, user } = useAuth();
  const isPassenger = isAuthenticated && user?.role === 'PASSENGER';

  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(isPassenger);
  const [error, setError] = useState(null);

  const loadPage = useCallback(async (page) => {
    setLoading(true);
    setError(null);
    try {
      const data = await passengerService.getTrackingHistory(page, 10);
      setRecords(data.records || []);
      setPagination(data.pagination || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPassenger) return;
    loadPage(1);
  }, [isPassenger, loadPage]);

  if (!isPassenger) {
    return (
      <div className="space-y-5 animate-enter-up">
        <div>
          <h1 className="text-2xl font-semibold text-[#1A1A1A]">Tracking History</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Your past and active bus tracking sessions
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#FFF5E0] text-[#F5A623] flex items-center justify-center mx-auto">
            <History className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-[#1A1A1A]">
            Login to View Your Tracking History
          </h2>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            Save and revisit buses you track across devices by signing in. Live bus tracking is
            always free without an account.
          </p>
          <div className="pt-1">
            <Link
              to="/login?role=passenger"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#F5A623] hover:bg-[#E09612] text-white text-sm font-semibold transition-all duration-150 ease-out active:scale-[0.98]"
            >
              <LogIn className="w-4 h-4" />
              Login / Sign Up
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this tracking history record?')) return;
    try {
      await passengerService.deleteTrackingHistory(id);
      setRecords((prev) => prev.filter((r) => r._id !== id));
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-[#1A1A1A]">Tracking History</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Your past and active bus tracking sessions
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : records.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center">
          <History className="w-10 h-10 text-[#94A3B8] mx-auto mb-3" />
          <p className="text-base font-semibold text-[#1A1A1A]">No tracking history yet</p>
          <p className="text-sm text-[#64748B] mt-1">
            Buses you track live will be saved here.
          </p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#F9FAFB] text-xs font-semibold text-[#64748B] uppercase">
                <tr>
                  <th className="py-3.5 px-4">Tracked Bus</th>
                  <th className="py-3.5 px-4">Pickup → Destination</th>
                  <th className="py-3.5 px-4">Started</th>
                  <th className="py-3.5 px-4">Ended</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {records.map((rec) => (
                  <tr key={rec._id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#1A1A1A]">{rec.busId?.busName}</p>
                      <p className="text-xs font-mono text-[#64748B]">
                        {rec.busId?.registrationNumber}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#1A1A1A]">
                      {rec.pickupLocation?.name} → {rec.destination?.name}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B]">
                      {formatDateTime(rec.trackingStartedAt)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B]">
                      {rec.trackingEndedAt ? formatDateTime(rec.trackingEndedAt) : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={rec.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {rec.status === 'TRACKING' ? (
                        <Link
                          to="/passenger/live-tracking"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5A623] hover:underline"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          Resume
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDelete(rec._id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#DC2626] hover:bg-red-50 px-2.5 py-1.5 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => loadPage(pagination.page - 1)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] bg-white disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-xs text-[#64748B]">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadPage(pagination.page + 1)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] bg-white disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
