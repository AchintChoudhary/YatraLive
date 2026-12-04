import { useEffect, useState } from 'react';
import { Bell, Check, X } from 'lucide-react';
import * as pickupService from '../../services/pickupService';
import { useSocket } from '../../hooks/useSocket';
import { extractErrorMessage } from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import { formatDateTime } from '../../utils/formatters';

export default function DriverPickupRequests() {
  const { socket } = useSocket();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const list = await pickupService.getMyPickupRequests();
      setRequests(list);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const onNewRequest = ({ request }) => {
      setRequests((prev) => [request, ...prev.filter((r) => r._id !== request._id)]);
    };
    socket.on('pickup:requested', onNewRequest);
    return () => {
      socket.off('pickup:requested', onNewRequest);
    };
  }, [socket]);

  const handleRespond = async (id, status) => {
    setBusyId(id);
    setError(null);
    try {
      const updated = await pickupService.respondToPickupRequest(id, { status });
      setRequests((prev) =>
        prev.map((r) => (r._id === id ? { ...r, status: updated.status, respondedAt: updated.respondedAt } : r)),
      );
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-[#0F172A]">Pickup Requests</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Acknowledge or decline passenger pickup requests only when safely stopped. Acknowledgement
          does not guarantee seat availability.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : requests.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center">
          <Bell className="w-10 h-10 text-[#94A3B8] mx-auto mb-3" />
          <p className="text-base font-semibold text-[#0F172A]">No pickup requests yet</p>
          <p className="text-sm text-[#64748B] mt-1">
            Requests from passengers along your active trip route will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <div
              key={req._id}
              className="bg-white rounded-xl border border-[#E2E8F0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusBadge status={req.status} />
                  <span className="text-xs text-[#64748B]">{formatDateTime(req.requestedAt)}</span>
                </div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  {req.passengerId?.fullName || 'Passenger'} — Pickup at {req.pickupLocation?.name}
                </p>
                {req.pickupLocation?.address && (
                  <p className="text-xs text-[#64748B]">{req.pickupLocation.address}</p>
                )}
              </div>

              {req.status === 'PENDING' && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === req._id}
                    onClick={() => handleRespond(req._id, 'ACKNOWLEDGED')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-semibold hover:bg-green-700 disabled:opacity-50 min-h-[40px]"
                  >
                    <Check className="w-4 h-4" />
                    Acknowledge
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req._id}
                    onClick={() => handleRespond(req._id, 'DECLINED')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] text-[#DC2626] text-xs font-semibold hover:bg-red-50 disabled:opacity-50 min-h-[40px]"
                  >
                    <X className="w-4 h-4" />
                    Decline
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
