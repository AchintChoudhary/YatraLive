import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BusFront,
  RefreshCw,
  Navigation,
  AlertTriangle,
  MapPin,
} from 'lucide-react';
import * as passengerService from '../../services/passengerService';
import { useSocket } from '../../hooks/useSocket';
import { useGeolocation } from '../../hooks/useGeolocation';
import { extractErrorMessage } from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import {
  formatDistance,
  formatRelativeSeconds,
  pickupPolicyLabel,
} from '../../utils/formatters';

export default function AvailableBuses() {
  const location = useLocation();
  const navigate = useNavigate();
  const { socket } = useSocket();
  const { isOnline } = useGeolocation();

  const pickup = location.state?.pickup || null;
  const destination = location.state?.destination || null;

  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [trackingTripId, setTrackingTripId] = useState(null);

  const fetchBuses = useCallback(async () => {
    if (!pickup || !destination) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await passengerService.searchBuses({
        pickup: { lat: pickup.coordinates[1], lng: pickup.coordinates[0] },
        destination: { lat: destination.coordinates[1], lng: destination.coordinates[0] },
      });
      setBuses(data.buses || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to search available buses'));
    } finally {
      setLoading(false);
    }
  }, [pickup?.coordinates?.[0], pickup?.coordinates?.[1], destination?.coordinates?.[0], destination?.coordinates?.[1]]);

  useEffect(() => {
    fetchBuses();
  }, [fetchBuses]);

  // Auto-refresh when trips start, end, change route, or tracking status changes
  useEffect(() => {
    if (!socket) return undefined;
    const handleInvalidate = () => {
      fetchBuses();
    };
    socket.on('search:invalidate', handleInvalidate);
    return () => {
      socket.off('search:invalidate', handleInvalidate);
    };
  }, [socket, fetchBuses]);

  const handleTrackLive = async (busMatch) => {
    setTrackingTripId(busMatch.tripId);
    setError(null);
    try {
      await passengerService.startTracking({
        tripId: busMatch.tripId,
        pickupLocation: pickup,
        destination,
      });
      navigate('/passenger/live-tracking');
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not start live tracking for this bus'));
      fetchBuses();
    } finally {
      setTrackingTripId(null);
    }
  };

  if (!pickup || !destination) {
    return (
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center space-y-3">
        <p className="text-base font-semibold text-[#0F172A]">No search criteria selected</p>
        <Link
          to="/passenger/dashboard"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1677FF] text-white text-sm font-semibold"
        >
          Search Buses
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            to="/passenger/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A] mb-1"
          >
            <ArrowLeft className="w-4 h-4" />
            Change Search
          </Link>
          <h1 className="text-2xl font-semibold text-[#0F172A]">
            Available Buses ({buses.length})
          </h1>
          <p className="text-sm text-[#64748B]">
            From <strong className="text-[#0F172A]">{pickup.name}</strong> to{' '}
            <strong className="text-[#0F172A]">{destination.name}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={fetchBuses}
          disabled={loading || !isOnline}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#E2E8F0] bg-white text-sm font-semibold text-[#0F172A] hover:bg-slate-50 min-h-[44px]"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626] flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={fetchBuses} className="text-xs font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : buses.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center space-y-2">
          <BusFront className="w-10 h-10 text-[#94A3B8] mx-auto" />
          <p className="text-base font-semibold text-[#0F172A]">No matching approaching buses</p>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            There are currently no active buses travelling in your direction with an eligible pickup
            point near your location. Results refresh automatically when a matching trip starts.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {buses.map((item) => (
            <div
              key={item.tripId}
              className="bg-white rounded-xl border border-[#E2E8F0] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#EAF2FF] text-[#1677FF] flex items-center justify-center">
                    <BusFront className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[#0F172A]">
                      {item.bus.busName}{' '}
                      <span className="text-xs font-mono font-normal text-[#64748B]">
                        ({item.bus.registrationNumber})
                      </span>
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      {item.route.startLocation?.name} → {item.route.destination?.name}
                    </p>
                  </div>
                  <StatusBadge status={item.trackingStatus} />
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#64748B] pt-1">
                  <span>
                    ETA:{' '}
                    <strong className="text-[#0F172A]">
                      {item.eta?.labelRange || item.eta?.label || 'ETA unavailable'}
                    </strong>
                  </span>
                  <span>
                    Road Distance:{' '}
                    <strong className="text-[#0F172A]">
                      {formatDistance(item.remainingDistanceToPickupMeters)}
                    </strong>
                  </span>
                  <span>
                    Policy:{' '}
                    <strong className="text-[#0F172A]">
                      {pickupPolicyLabel(item.route.pickupPolicy)}
                    </strong>
                  </span>
                  <span>
                    Updated:{' '}
                    <strong className="text-[#0F172A]">
                      {formatRelativeSeconds(item.lastUpdatedAt)}
                    </strong>
                  </span>
                </div>

                <div className="flex items-start gap-1.5 text-xs text-[#0F172A] bg-[#F5F7FA] rounded-lg px-3 py-2">
                  <MapPin className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                  <div>
                    <span>
                      Eligible Pickup: <strong>{item.eligiblePickup.name}</strong> (
                      {formatDistance(item.eligiblePickup.walkingDistanceMeters)} away)
                    </span>
                    {item.eligiblePickup.requiresConfirmation && (
                      <p className="text-amber-800 flex items-center gap-1 mt-0.5">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        {item.eligiblePickup.safetyNote}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleTrackLive(item)}
                disabled={trackingTripId === item.tripId}
                className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9] disabled:opacity-60 min-h-[44px]"
              >
                <Navigation className="w-4 h-4" />
                {trackingTripId === item.tripId ? 'Opening...' : 'Track Live'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
