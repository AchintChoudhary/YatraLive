import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Navigation,
  Clock,
  MapPin,
  Square,
  Bell,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import * as passengerService from '../../services/passengerService';
import * as pickupService from '../../services/pickupService';
import * as tripService from '../../services/tripService';
import { useSocket } from '../../hooks/useSocket';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../services/api';
import LiveTrackingMap from '../../components/maps/LiveTrackingMap';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import { formatDistance, formatRelativeSeconds, formatTimestamp } from '../../utils/formatters';

export default function LiveTracking() {
  const { tripId: paramTripId } = useParams();
  const location = useLocation();
  const { socket, connected } = useSocket();
  const { currentLocation } = useGeolocation();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const guestTripId = paramTripId || location.state?.tripId || null;
  const userRole = user?.role;

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busLocation, setBusLocation] = useState(null);
  const [trackingStatus, setTrackingStatus] = useState('LIVE');
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [tripEndedInfo, setTripEndedInfo] = useState(null);
  const [pickupReqStatus, setPickupReqStatus] = useState(null);
  const [requestingPickup, setRequestingPickup] = useState(false);

  const loadActive = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let active = null;
      if (isAuthenticated && userRole === 'PASSENGER' && !guestTripId) {
        active = await passengerService.getActiveTracking();
      } else if (guestTripId) {
        const trip = await tripService.getTripById(guestTripId);
        if (trip) {
          const snapshot = trip.confirmedRouteSnapshot || {};
          active = {
            trip,
            tracking: {
              busId: trip.busId,
              pickupLocation: location.state?.pickup || {
                name: snapshot.startLocation?.name || 'Origin',
                coordinates: snapshot.startLocation?.coordinates,
              },
              destination: location.state?.destination || {
                name: snapshot.destination?.name || 'Destination',
                coordinates: snapshot.destination?.coordinates,
              },
            },
            match: location.state?.busMatch || null,
          };
        }
      }

      setSession(active);
      if (active?.trip) {
        setTrackingStatus(active.trip.trackingStatus);
        setLastUpdatedAt(active.trip.lastUpdatedAt);
        if (active.trip.latestLocation?.coordinates?.length === 2) {
          setBusLocation({
            lat: active.trip.latestLocation.coordinates[1],
            lng: active.trip.latestLocation.coordinates[0],
            speed: active.trip.latestLocation.speed,
            heading: active.trip.latestLocation.heading,
          });
        }
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, userRole, guestTripId, location.state]);

  useEffect(() => {
    loadActive();
  }, [loadActive]);

  const tripId = session?.trip?._id;

  useEffect(() => {
    if (!socket || !connected || !tripId) return undefined;

    socket.emit('trip:subscribe', { tripId }, (ack) => {
      if (ack?.success && ack.tripState) {
        setTrackingStatus(ack.tripState.trackingStatus);
        setLastUpdatedAt(ack.tripState.lastUpdatedAt);
        if (ack.tripState.location) setBusLocation(ack.tripState.location);
      }
    });

    const onLocationUpdated = (payload) => {
      if (payload.tripId !== tripId) return;
      setBusLocation(payload.location);
      setTrackingStatus(payload.trackingStatus || 'LIVE');
      setLastUpdatedAt(payload.lastUpdatedAt);
    };

    const onDelayed = (payload) => {
      if (payload.tripId !== tripId) return;
      setTrackingStatus('DELAYED');
    };

    const onUnavailable = (payload) => {
      if (payload.tripId !== tripId) return;
      setTrackingStatus('UNAVAILABLE');
    };

    const onRestored = (payload) => {
      if (payload.tripId !== tripId) return;
      setTrackingStatus('LIVE');
      loadActive();
    };

    const onTripEnded = (payload) => {
      if (payload.tripId !== tripId) return;
      setTripEndedInfo(payload);
    };

    const onRouteUpdated = () => {
      loadActive();
    };

    const onReconnect = () => {
      socket.emit('trip:subscribe', { tripId });
      loadActive();
    };

    const onPickupResponded = (payload) => {
      if (payload.tripId === tripId) {
        setPickupReqStatus(payload.status);
      }
    };

    socket.on('trip:location:updated', onLocationUpdated);
    socket.on('tracking:delayed', onDelayed);
    socket.on('tracking:unavailable', onUnavailable);
    socket.on('tracking:restored', onRestored);
    socket.on('trip:ended', onTripEnded);
    socket.on('trip:route:updated', onRouteUpdated);
    socket.on('connect', onReconnect);
    socket.on('pickup:responded', onPickupResponded);

    return () => {
      socket.emit('trip:unsubscribe', { tripId });
      socket.off('trip:location:updated', onLocationUpdated);
      socket.off('tracking:delayed', onDelayed);
      socket.off('tracking:unavailable', onUnavailable);
      socket.off('tracking:restored', onRestored);
      socket.off('trip:ended', onTripEnded);
      socket.off('trip:route:updated', onRouteUpdated);
      socket.off('connect', onReconnect);
      socket.off('pickup:responded', onPickupResponded);
    };
  }, [socket, connected, tripId]);

  const handleStopTracking = async () => {
    if (session?.tracking?._id) {
      try {
        await passengerService.stopTracking(session.tracking._id);
        navigate('/passenger/dashboard');
      } catch (err) {
        setError(extractErrorMessage(err));
      }
      return;
    }
    navigate('/passenger/search');
  };

  const handleRequestPickup = async () => {
    if (!isAuthenticated || user?.role !== 'PASSENGER') {
      navigate('/login?role=passenger', { state: { from: location } });
      return;
    }
    if (!session?.tracking || !session?.trip) return;
    setRequestingPickup(true);
    setError(null);
    try {
      const req = await pickupService.createPickupRequest({
        tripId: session.trip._id,
        pickupLocation: session.tracking.pickupLocation,
        destination: session.tracking.destination,
      });
      setPickupReqStatus(req.status);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setRequestingPickup(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={3} />;

  if (!session || !session.trip) {
    return (
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center space-y-3">
        <Navigation className="w-10 h-10 text-[#94A3B8] mx-auto" />
        <h1 className="text-xl font-semibold text-[#1A1A1A]">No Active Bus Tracking</h1>
        <p className="text-sm text-[#64748B]">
          Search for an available bus along your route to start live tracking.
        </p>
        <Link
          to="/passenger/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612]"
        >
          Find a Bus
        </Link>
      </div>
    );
  }

  const { tracking, trip, match } = session;
  const snapshot = trip.confirmedRouteSnapshot || {};

  return (
    <div className="space-y-4">
      {tripEndedInfo && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-red-900">
              {tripEndedInfo.status === 'INTERRUPTED'
                ? 'Bus trip was interrupted'
                : 'Bus trip has ended'}
            </p>
            <p className="text-xs text-red-700">
              {tripEndedInfo.interruptionReason ||
                'The driver has stopped sharing live GPS for this trip.'}
            </p>
          </div>
          <Link
            to="/passenger/dashboard"
            className="px-4 py-2 rounded-lg bg-[#F5A623] text-white text-xs font-semibold"
          >
            Search Another Bus
          </Link>
        </div>
      )}

      {trackingStatus === 'UNAVAILABLE' && !tripEndedInfo && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
          <p>
            <strong>Tracking unavailable:</strong> Live GPS updates from this bus have stopped.
            Last known location is shown from {formatTimestamp(lastUpdatedAt)}.
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {/* Desktop: 70% Map / 30% Info Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-5">
        <div className="lg:col-span-7">
          <LiveTrackingMap
            geometry={snapshot.geometry}
            busLocation={trackingStatus === 'UNAVAILABLE' ? null : busLocation}
            pickupLocation={tracking.pickupLocation}
            destination={tracking.destination}
            stops={snapshot.stops || []}
            userLocation={currentLocation}
            busLabel={tracking.busId?.busName}
          />
        </div>

        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h1 className="text-lg font-semibold text-[#1A1A1A]">
                  {tracking.busId?.busName}
                </h1>
                <p className="text-xs font-mono text-[#64748B]">
                  {tracking.busId?.registrationNumber}
                </p>
              </div>
              <StatusBadge status={trackingStatus} />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <div className="p-3 rounded-lg bg-[#F9FAFB]">
                <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Approx. ETA
                </p>
                <p className="text-sm font-semibold text-[#1A1A1A] mt-0.5">
                  {trackingStatus === 'LIVE'
                    ? match?.eta?.label || 'Calculating...'
                    : trackingStatus === 'DELAYED'
                      ? 'Delayed'
                      : 'Unavailable'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F9FAFB]">
                <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Remaining
                </p>
                <p className="text-sm font-semibold text-[#1A1A1A] mt-0.5">
                  {match ? formatDistance(match.remainingDistanceToPickupMeters) : '—'}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#64748B]">
              Last GPS update: <strong className="text-[#1A1A1A]">{formatRelativeSeconds(lastUpdatedAt)}</strong>
            </p>

            {/* Pickup Request Action */}
            <div className="pt-2 border-t border-[#F1F5F9] space-y-2.5">
              {pickupReqStatus ? (
                <div className="flex items-center justify-between text-xs bg-[#F9FAFB] rounded-lg px-3 py-2.5">
                  <span className="font-medium text-[#1A1A1A] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#F5A623]" />
                    Pickup Request:
                  </span>
                  <StatusBadge status={pickupReqStatus} />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleRequestPickup}
                  disabled={
                    requestingPickup ||
                    Boolean(tripEndedInfo) ||
                    session.match?.canRequestPickup === false
                  }
                  className="w-full h-11 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612] disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  <Bell className="w-4 h-4" />
                  {session.match?.canRequestPickup === false
                    ? 'Pickup Unavailable'
                    : requestingPickup
                      ? 'Sending...'
                      : 'Request Pickup'}
                </button>
              )}

              <button
                type="button"
                onClick={handleStopTracking}
                className="w-full h-11 rounded-lg border border-[#E2E8F0] text-[#DC2626] text-sm font-semibold hover:bg-red-50 inline-flex items-center justify-center gap-2"
              >
                <Square className="w-4 h-4" />
                Stop Tracking
              </button>
            </div>
          </div>

          {/* Route Progress Timeline */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#1A1A1A]">Trip Progress</h2>
            <ol className="space-y-3 text-xs border-l-2 border-[#E2E8F0] ml-2 pl-4">
              <li className="relative">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] absolute -left-[21px] top-1" />
                <p className="font-semibold text-[#1A1A1A]">Pickup: {tracking.pickupLocation?.name}</p>
                {tracking.pickupLocation?.eligibleStopName && (
                  <p className="text-[#64748B]">Stop: {tracking.pickupLocation.eligibleStopName}</p>
                )}
              </li>
              {(snapshot.stops || []).slice(0, 5).map((s, idx) => (
                <li key={idx} className="relative">
                  <span className="w-2 h-2 rounded-full bg-[#94A3B8] absolute -left-[20px] top-1" />
                  <p className="text-[#64748B]">{s.name}</p>
                </li>
              ))}
              <li className="relative">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] absolute -left-[21px] top-1" />
                <p className="font-semibold text-[#1A1A1A]">
                  Destination: {tracking.destination?.name}
                </p>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
