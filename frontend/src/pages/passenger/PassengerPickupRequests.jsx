import { useEffect, useState } from 'react';
import { Bell, XCircle } from 'lucide-react';
import * as pickupService from '../../services/pickupService';
import { useAuth } from '../../hooks/useAuth';
import { useSocket } from '../../hooks/useSocket';
import { extractErrorMessage } from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import GuestLoginPrompt from '../../components/common/GuestLoginPrompt';
import { formatDateTime } from '../../utils/formatters';

export default function PassengerPickupRequests() {
  const { isAuthenticated, user } = useAuth();
  const isPassenger = isAuthenticated && user?.role === 'PASSENGER';
  const { socket } = useSocket();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(isPassenger);
  const [error, setError] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    if (!isPassenger) return undefined;
    let mounted = true;
    (async () => {
      try {
        const list = await pickupService.getMyPickupRequests();
        if (mounted) setRequests(list);
      } catch (err) {
        if (mounted) setError(extractErrorMessage(err));
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [isPassenger]);

  useEffect(() => {
    if (!socket) return undefined;
    const onResponded = (payload) => {
      setRequests((prev) =>
        prev.map((r) =>
          r._id === payload.requestId
            ? { ...r, status: payload.status, driverNote: payload.driverNote, respondedAt: payload.respondedAt }
            : r,
        ),
      );
    };
    socket.on('pickup:responded', onResponded);
    return () => {
      socket.off('pickup:responded', onResponded);
    };
  }, [socket]);

  const handleCancel = async (id) => {
    setCancellingId(id);
    try {
      const updated = await pickupService.cancelPickupRequest(id);
      setRequests((prev) => prev.map((r) => (r._id === id ? { ...r, status: updated.status } : r)));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  };

  if (!isPassenger) {
    return (
      <GuestLoginPrompt
        pageTitle="My Pickup Requests"
        pageSubtitle="Track driver acknowledgements for your pickup requests"
        icon={Bell}
        heading="Login to View Your Pickup Requests"
        description="Send pickup requests to approaching buses and track driver responses by signing in. Live bus tracking is always free without an account."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-[#1A1A1A]">My Pickup Requests</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Track driver acknowledgements for your pickup requests. Acknowledgement does not guarantee
          seat availability.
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
          <p className="text-base font-semibold text-[#1A1A1A]">No pickup requests sent</p>
          <p className="text-sm text-[#64748B] mt-1">
            You can send a pickup request while tracking a live bus.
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
                <p className="text-sm font-semibold text-[#1A1A1A]">
                  {req.tripId?.busId?.busName} ({req.tripId?.busId?.registrationNumber}) —{' '}
                  {req.pickupLocation?.name}
                </p>
                {req.driverNote && (
                  <p className="text-xs text-[#64748B]">Driver note: {req.driverNote}</p>
                )}
              </div>

              {req.status === 'PENDING' && (
                <button
                  type="button"
                  disabled={cancellingId === req._id}
                  onClick={() => handleCancel(req._id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#DC2626] hover:bg-red-50 disabled:opacity-50 min-h-[40px]"
                >
                  <XCircle className="w-4 h-4" />
                  Cancel Request
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
