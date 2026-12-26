import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BusFront,
  RefreshCw,
  Navigation,
  AlertTriangle,
  MapPin,
  Bell,
} from 'lucide-react';
import * as passengerService from '../../services/passengerService';
import * as pickupService from '../../services/pickupService';
import { useSocket } from '../../hooks/useSocket';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import {
  formatDistance,
  formatDuration,
  formatRelativeSeconds,
  pickupPolicyLabel,
} from '../../utils/formatters';

const SEARCH_REFRESH_INTERVAL_MS = 15000;
const RADIUS_OPTIONS = [
  { value: 500, label: '500 m' },
  { value: 1000, label: '1 km' },
  { value: 2000, label: '2 km (Default)' },
  { value: 3000, label: '3 km' },
  { value: 5000, label: '5 km (Extended)' },
];

export default function AvailableBuses() {
  const location = useLocation();
  const navigate = useNavigate();
  const { socket, connected } = useSocket();
  const { isOnline } = useGeolocation();
  const { isAuthenticated, user } = useAuth();

  const pickup = location.state?.pickup || null;
  const destination = location.state?.destination || null;

  const [searchRadiusMeters, setSearchRadiusMeters] = useState(2000);
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [trackingTripId, setTrackingTripId] = useState(null);
  const [requestingTripId, setRequestingTripId] = useState(null);
  const [requestedTripIds, setRequestedTripIds] = useState({});

  const abortRef = useRef(null);
  const searchSeqRef = useRef(0);
  const debounceRef = useRef(null);

  const pickupLat = pickup?.coordinates?.[1];
  const pickupLng = pickup?.coordinates?.[0];
  const destLat = destination?.coordinates?.[1];
  const destLng = destination?.coordinates?.[0];

  const fetchBuses = useCallback(
    async ({ silent = false } = {}) => {
      if (
        typeof pickupLat !== 'number' ||
        typeof pickupLng !== 'number' ||
        typeof destLat !== 'number' ||
        typeof destLng !== 'number'
      ) {
        setLoading(false);
        return;
      }

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++searchSeqRef.current;

      if (!silent) {
        setLoading(true);
      }
      setError(null);

      try {
        const data = await passengerService.searchBuses(
          {
            pickup: { lat: pickupLat, lng: pickupLng },
            destination: { lat: destLat, lng: destLng },
            searchRadiusMeters,
          },
          controller.signal,
        );
        if (seq !== searchSeqRef.current) return;
        setBuses(data.buses || []);
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        if (seq !== searchSeqRef.current) return;
        setError(extractErrorMessage(err, 'Failed to search available buses'));
      } finally {
        if (seq === searchSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [pickupLat, pickupLng, destLat, destLng, searchRadiusMeters],
  );

  useEffect(() => {
    fetchBuses();
    return () => {
      if (abortRef.current) abortRef.current.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [fetchBuses]);

  // Debounced real-time refresh on Socket.IO lifecycle events & reconnection
  useEffect(() => {
    if (!socket) return undefined;

    const scheduleRefresh = () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        fetchBuses({ silent: true });
      }, 450);
    };

    const events = [
      'search:invalidate',
      'trip:started',
      'trip:ended',
      'trip:route:updated',
      'tracking:delayed',
      'tracking:unavailable',
      'tracking:restored',
      'connect',
    ];
    for (const ev of events) {
      socket.on(ev, scheduleRefresh);
    }

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      for (const ev of events) {
        socket.off(ev, scheduleRefresh);
      }
    };
  }, [socket, connected, fetchBuses]);

  // 15-second periodic fallback refresh while search page is open
  useEffect(() => {
    if (!isOnline) return undefined;
    const timer = setInterval(() => {
      fetchBuses({ silent: true });
    }, SEARCH_REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isOnline, fetchBuses]);

  const handleTrackLive = async (busMatch) => {
    setTrackingTripId(busMatch.tripId);
    setError(null);
    try {
      if (isAuthenticated && user?.role === 'PASSENGER') {
        await passengerService.startTracking({
          tripId: busMatch.tripId,
          pickupLocation: pickup,
          destination,
        });
        navigate('/passenger/live-tracking');
      } else {
        navigate(`/passenger/live-tracking/${busMatch.tripId}`, {
          state: { tripId: busMatch.tripId, pickup, destination, busMatch },
        });
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not start live tracking for this bus'));
      fetchBuses({ silent: true });
    } finally {
      setTrackingTripId(null);
    }
  };

  const handleRequestPickup = async (busMatch) => {
    if (!busMatch.canRequestPickup) return;
    if (!isAuthenticated || user?.role !== 'PASSENGER') {
      navigate('/login?role=passenger', { state: { from: location } });
      return;
    }
    setRequestingTripId(busMatch.tripId);
    setError(null);
    try {
      const targetPickup = busMatch.eligiblePickup?.coordinates
        ? {
            name: busMatch.eligiblePickup.name || pickup.name,
            address: busMatch.eligiblePickup.address || pickup.address || '',
            coordinates: busMatch.eligiblePickup.coordinates,
          }
        : pickup;

      await pickupService.createPickupRequest({
        tripId: busMatch.tripId,
        pickupLocation: targetPickup,
        destination,
      });
      setRequestedTripIds((prev) => ({ ...prev, [busMatch.tripId]: true }));
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not send pickup request'));
      fetchBuses({ silent: true });
    } finally {
      setRequestingTripId(null);
    }
  };

  if (!pickup || !destination) {
    return (
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center space-y-3">
        <p className="text-base font-semibold text-[#1A1A1A]">No search criteria selected</p>
        <Link
          to="/passenger/dashboard"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F5A623] text-white text-sm font-semibold"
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
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#1A1A1A] mb-1"
          >
            <ArrowLeft className="w-4 h-4" />
            Change Search
          </Link>
          <h1 className="text-2xl font-semibold text-[#1A1A1A]">
            Available Buses ({buses.length})
          </h1>
          <p className="text-sm text-[#64748B]">
            From <strong className="text-[#1A1A1A]">{pickup.name}</strong> to{' '}
            <strong className="text-[#1A1A1A]">{destination.name}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="text-xs font-medium text-[#64748B] flex items-center gap-1.5">
            Radius:
            <select
              value={searchRadiusMeters}
              onChange={(e) => setSearchRadiusMeters(Number(e.target.value))}
              className="h-10 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#1A1A1A]"
            >
              {RADIUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => fetchBuses()}
            disabled={loading || !isOnline}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] bg-white text-sm font-semibold text-[#1A1A1A] hover:bg-slate-50 min-h-[40px]"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626] flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => fetchBuses()} className="text-xs font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : buses.length === 0 ? (
        <div className="animate-enter-subtle bg-white rounded-xl border border-[#E2E8F0] p-8 text-center space-y-3">
          <BusFront className="w-10 h-10 text-[#94A3B8] mx-auto" />
          <p className="text-base font-semibold text-[#1A1A1A]">No matching buses found</p>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            There are currently no active buses serving your pickup and destination within{' '}
            {formatDistance(searchRadiusMeters)}. Results refresh automatically when a matching trip starts.
          </p>
          {searchRadiusMeters < 5000 && (
            <button
              type="button"
              onClick={() => setSearchRadiusMeters(5000)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F5A623] text-white text-xs font-semibold hover:bg-[#E09612]"
            >
              Expand Search Radius to 5 km
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4 animate-enter-subtle">
          {buses.map((item) => {
            const pickupInfo = item.eligiblePickup || {};
            const hasWalkingRoute = typeof pickupInfo.walkingDistanceMeters === 'number';
            const distanceText = hasWalkingRoute
              ? `${formatDistance(pickupInfo.walkingDistanceMeters)} walk${
                  pickupInfo.walkingDurationSeconds
                    ? ` (~${formatDuration(pickupInfo.walkingDurationSeconds)})`
                    : ''
                }`
              : pickupInfo.straightLineDistanceMeters != null
                ? `~${formatDistance(pickupInfo.straightLineDistanceMeters)} straight-line`
                : 'Nearby';

            return (
              <div
                key={item.tripId}
                className="bg-white rounded-xl border border-[#E2E8F0] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="w-9 h-9 rounded-lg bg-[#FFF5E0] text-[#F5A623] flex items-center justify-center">
                      <BusFront className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-[#1A1A1A]">
                        {item.bus.busName}{' '}
                        <span className="text-xs font-mono font-normal text-[#64748B]">
                          ({item.bus.registrationNumber})
                        </span>
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        {item.route.startLocation?.name} → {item.route.destination?.name}
                      </p>
                    </div>
                    <StatusBadge status={item.availabilityStatus || 'AVAILABLE'} />
                    <StatusBadge status={item.trackingStatus} />
                  </div>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#64748B] pt-1">
                    <span>
                      ETA:{' '}
                      <strong className="text-[#1A1A1A]">
                        {item.eta?.labelRange || item.eta?.label || 'ETA unavailable'}
                      </strong>
                    </span>
                    <span>
                      Remaining Road Distance:{' '}
                      <strong className="text-[#1A1A1A]">
                        {item.remainingDistanceToPickupMeters != null
                          ? formatDistance(item.remainingDistanceToPickupMeters)
                          : '—'}
                      </strong>
                    </span>
                    <span>
                      Policy:{' '}
                      <strong className="text-[#1A1A1A]">
                        {pickupPolicyLabel(item.route.pickupPolicy)}
                      </strong>
                    </span>
                    <span>
                      Last GPS:{' '}
                      <strong className="text-[#1A1A1A]">
                        {formatRelativeSeconds(item.lastUpdatedAt)}
                      </strong>
                    </span>
                  </div>

                  {item.availabilityReason && (
                    <p className="text-xs text-[#64748B]">{item.availabilityReason}</p>
                  )}

                  <div className="flex items-start gap-1.5 text-xs text-[#1A1A1A] bg-[#F9FAFB] rounded-lg px-3 py-2">
                    <MapPin className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                    <div>
                      <span>
                        {item.availabilityStatus === 'NEARBY_PICKUP'
                          ? 'Suggested Boarding Point: '
                          : 'Boarding Point: '}
                        <strong>{pickupInfo.name || 'Along route'}</strong> ({distanceText})
                      </span>
                      {pickupInfo.reachableBeforeBus === false && (
                        <p className="text-amber-800 mt-0.5">
                          Walking time may exceed the bus arrival estimate.
                        </p>
                      )}
                      {pickupInfo.requiresConfirmation && pickupInfo.safetyNote && (
                        <p className="text-amber-800 flex items-center gap-1 mt-0.5">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          {pickupInfo.safetyNote}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTrackLive(item)}
                    disabled={trackingTripId === item.tripId || item.canTrack === false}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612] disabled:opacity-60 min-h-[42px]"
                  >
                    <Navigation className="w-4 h-4" />
                    {trackingTripId === item.tripId ? 'Opening...' : 'Track Live'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRequestPickup(item)}
                    disabled={
                      !item.canRequestPickup ||
                      requestingTripId === item.tripId ||
                      requestedTripIds[item.tripId]
                    }
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#1A1A1A] hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed min-h-[38px]"
                  >
                    <Bell className="w-3.5 h-3.5 text-[#F5A623]" />
                    {requestedTripIds[item.tripId]
                      ? 'Pickup Requested'
                      : requestingTripId === item.tripId
                        ? 'Sending...'
                        : 'Request Pickup'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
