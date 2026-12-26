import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import * as tripService from '../../services/tripService';
import { extractErrorMessage } from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import { formatDateTime, formatDistance, formatDuration } from '../../utils/formatters';

export default function TripHistory() {
  const [trips, setTrips] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadPage = async (page) => {
    setLoading(true);
    setError(null);
    try {
      const data = await tripService.getTripHistory(page, 10);
      setTrips(data.trips || []);
      setPagination(data.pagination || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPage(1);
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-[#1A1A1A]">Trip History</h1>
        <p className="text-sm text-[#64748B] mt-0.5">All past and active trips recorded on your account</p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : trips.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center">
          <History className="w-10 h-10 text-[#94A3B8] mx-auto mb-3" />
          <p className="text-base font-semibold text-[#1A1A1A]">No trip history yet</p>
          <p className="text-sm text-[#64748B] mt-1">Completed or interrupted trips will appear here.</p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#F9FAFB] text-xs font-semibold text-[#64748B] uppercase">
                <tr>
                  <th className="py-3.5 px-4">Bus</th>
                  <th className="py-3.5 px-4">Route</th>
                  <th className="py-3.5 px-4">Started</th>
                  <th className="py-3.5 px-4">Ended</th>
                  <th className="py-3.5 px-4">Distance</th>
                  <th className="py-3.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {trips.map((t) => {
                  const durationSec =
                    t.endedAt && t.startedAt
                      ? (new Date(t.endedAt) - new Date(t.startedAt)) / 1000
                      : null;
                  return (
                    <tr key={t._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#1A1A1A]">{t.busId?.busName}</p>
                        <p className="text-xs font-mono text-[#64748B]">
                          {t.busId?.registrationNumber}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-[#1A1A1A]">
                          {t.confirmedRouteSnapshot?.startLocation?.name} →{' '}
                          {t.confirmedRouteSnapshot?.destination?.name}
                        </p>
                        {durationSec != null && (
                          <p className="text-xs text-[#64748B]">Duration: {formatDuration(durationSec)}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#64748B]">
                        {formatDateTime(t.startedAt)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#64748B]">
                        {t.endedAt ? formatDateTime(t.endedAt) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#1A1A1A]">
                        {formatDistance(t.confirmedRouteSnapshot?.distanceMeters)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={t.status} />
                      </td>
                    </tr>
                  );
                })}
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
