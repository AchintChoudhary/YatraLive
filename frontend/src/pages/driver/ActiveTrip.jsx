import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  OctagonX,
  Square,
  Gauge,
  Navigation,
  Clock,
  Info,
} from 'lucide-react';
import { useActiveTrip } from '../../hooks/useActiveTrip';
import { useSocket } from '../../hooks/useSocket';
import { useGeolocation } from '../../hooks/useGeolocation';
import * as tripService from '../../services/tripService';
import { extractErrorMessage } from '../../services/api';
import LiveTrackingMap from '../../components/maps/LiveTrackingMap';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import { formatDateTime, formatDistance, formatTimestamp } from '../../utils/formatters';

const GPS_THROTTLE_MS = 4000;

export default function ActiveTrip() {
  const { activeTrip, setActiveTrip, loading, error, refreshActiveTrip } = useActiveTrip(true);
  const { socket, connected } = useSocket();
  const { isOnline } = useGeolocation();
  const navigate = useNavigate();

  const [gpsStatusText, setGpsStatusText] = useState('Initializing GPS...');
  const [gpsError, setGpsError] = useState(null);
  const [liveLoc, setLiveLoc] = useState(null);
  const [stopConfirmOpen, setStopConfirmOpen] = useState(false);
  const [interruptOpen, setInterruptOpen] = useState(false);
  const [interruptReason, setInterruptReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  const seqRef = useRef(1);
  const lastSentAtRef = useRef(0);

  // Sync initial sequence number and location when activeTrip loads or recovers after refresh
  useEffect(() => {
    if (!activeTrip) return;
    seqRef.current = (activeTrip.lastSequenceNumber || 1) + 1;
    if (activeTrip.latestLocation?.coordinates?.length === 2) {
      setLiveLoc({
        lat: activeTrip.latestLocation.coordinates[1],
        lng: activeTrip.latestLocation.coordinates[0],
        accuracy: activeTrip.latestLocation.accuracy,
        speed: activeTrip.latestLocation.speed,
        heading: activeTrip.latestLocation.heading,
        timestamp: activeTrip.latestLocation.timestamp,
      });
    }
  }, [activeTrip?._id]);

  // Subscribe to trip room and sync on socket reconnect
  useEffect(() => {
    if (!socket || !connected || !activeTrip?._id) return undefined;
    socket.emit('trip:subscribe', { tripId: activeTrip._id });
    return () => {
      socket.emit('trip:unsubscribe', { tripId: activeTrip._id });
    };
  }, [socket, connected, activeTrip?._id]);

  // Watch GPS position and share throttled updates
  useEffect(() => {
    if (!activeTrip || activeTrip.status !== 'ACTIVE') return undefined;
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by this browser.');
      return undefined;
    }

    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const now = Date.now();
        if (now - lastSentAtRef.current < GPS_THROTTLE_MS) return;
        lastSentAtRef.current = now;

        const nextLoc = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          speed: pos.coords.speed,
          heading: pos.coords.heading,
          timestamp: new Date(pos.timestamp).toISOString(),
        };

        setLiveLoc(nextLoc);
        setGpsError(null);
        setGpsStatusText(`GPS active (±${Math.round(pos.coords.accuracy || 0)}m)`);

        if (pos.coords.accuracy > 300) {
          setGpsError(`GPS accuracy is too poor (${Math.round(pos.coords.accuracy)}m) — waiting for stronger signal.`);
          return;
        }

        const seq = seqRef.current;
        seqRef.current += 1;
        const payload = { tripId: activeTrip._id, ...nextLoc, sequenceNumber: seq };

        if (socket && connected) {
          socket.emit('driver:location:update', payload, (ack) => {
            if (ack?.success) {
              setActiveTrip((prev) =>
                prev
                  ? {
                      ...prev,
                      trackingStatus: ack.trackingStatus || 'LIVE',
                      routeDeviationStatus: ack.routeDeviationStatus || prev.routeDeviationStatus,
                      lastUpdatedAt: new Date().toISOString(),
                    }
                  : prev,
              );
            }
          });
        } else if (isOnline) {
          try {
            const res = await tripService.sendLocationHttp(activeTrip._id, payload);
            setActiveTrip((prev) =>
              prev
                ? {
                    ...prev,
                    trackingStatus: res.trackingStatus,
                    routeDeviationStatus: res.routeDeviationStatus,
                    lastUpdatedAt: res.lastUpdatedAt,
                  }
                : prev,
            );
          } catch {
            // Will retry on next GPS tick
          }
        }
      },
      (err) => {
        setGpsError(err.message || 'Unable to read GPS location.');
        setGpsStatusText('GPS error');
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 10000,
      },
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [activeTrip?._id, activeTrip?.status, socket, connected, isOnline]);

  const handleStopTrip = async () => {
    setActionBusy(true);
    setActionError(null);
    try {
      await tripService.stopTrip(activeTrip._id);
      setStopConfirmOpen(false);
      setActiveTrip(null);
      navigate('/driver/history');
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleInterruptTrip = async (e) => {
    e.preventDefault();
    if (!interruptReason.trim()) return;
    setActionBusy(true);
    setActionError(null);
    try {
      await tripService.interruptTrip(activeTrip._id, interruptReason.trim());
      setInterruptOpen(false);
      setActiveTrip(null);
      navigate('/driver/history');
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={3} />;

  if (!activeTrip) {
    return (
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center space-y-3">
        <Navigation className="w-10 h-10 text-[#94A3B8] mx-auto" />
        <h1 className="text-xl font-semibold text-[#0F172A]">No Active Trip</h1>
        <p className="text-sm text-[#64748B]">
          {error || 'You do not have an active trip running right now.'}
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link
            to="/driver/dashboard"
            className="px-5 py-2.5 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9]"
          >
            Go to Dashboard to Start Trip
          </Link>
          <button
            type="button"
            onClick={refreshActiveTrip}
            className="px-4 py-2.5 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#0F172A]"
          >
            Refresh
          </button>
        </div>
      </div>
    );
  }

  const snapshot = activeTrip.confirmedRouteSnapshot || {};

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold text-[#0F172A]">Active Trip</h1>
            <StatusBadge status={activeTrip.trackingStatus} />
            <StatusBadge status={activeTrip.routeDeviationStatus} />
          </div>
          <p className="text-sm text-[#64748B] mt-0.5">
            {activeTrip.busId?.busName} ({activeTrip.busId?.registrationNumber}) •{' '}
            {snapshot.startLocation?.name} → {snapshot.destination?.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setInterruptOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-sm font-semibold hover:bg-amber-100 min-h-[44px]"
          >
            <OctagonX className="w-4 h-4" />
            Mark Interrupted
          </button>
          <button
            type="button"
            onClick={() => setStopConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#DC2626] text-white text-sm font-semibold hover:bg-red-700 min-h-[44px]"
          >
            <Square className="w-4 h-4" />
            Stop Trip
          </button>
        </div>
      </div>

      {/* Browser background limitation notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-[#EAF2FF] px-4 py-3 text-xs text-[#0F172A]">
        <Info className="w-4 h-4 text-[#1677FF] shrink-0 mt-0.5" />
        <p>
          <strong>Keep this screen open while driving:</strong> Web browsers may pause GPS location
          updates if you minimize the browser, lock your phone, or enable battery-saver mode.
        </p>
      </div>

      {gpsError && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
          {gpsError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8">
          <LiveTrackingMap
            geometry={snapshot.geometry}
            busLocation={liveLoc}
            pickupLocation={snapshot.startLocation}
            destination={snapshot.destination}
            stops={snapshot.stops || []}
            busLabel={activeTrip.busId?.busName}
            className="h-[52dvh] lg:h-[540px] w-full rounded-xl overflow-hidden border border-[#E2E8F0]"
          />
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#0F172A]">Live Telemetry</h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-[#F5F7FA]">
                <p className="text-xs text-[#64748B] flex items-center gap-1">
                  <Gauge className="w-3.5 h-3.5" /> Speed
                </p>
                <p className="font-semibold text-[#0F172A] mt-0.5">
                  {liveLoc?.speed != null ? `${Math.round(liveLoc.speed * 3.6)} km/h` : '0 km/h'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F5F7FA]">
                <p className="text-xs text-[#64748B] flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Last Update
                </p>
                <p className="font-semibold text-[#0F172A] mt-0.5">
                  {formatTimestamp(activeTrip.lastUpdatedAt)}
                </p>
              </div>
            </div>

            <div className="text-xs text-[#64748B] space-y-1 pt-2 border-t border-[#F1F5F9]">
              <p>
                GPS Status: <strong className="text-[#0F172A]">{gpsStatusText}</strong>
              </p>
              <p>
                Started: <strong className="text-[#0F172A]">{formatDateTime(activeTrip.startedAt)}</strong>
              </p>
              <p>
                Route Distance:{' '}
                <strong className="text-[#0F172A]">{formatDistance(snapshot.distanceMeters)}</strong>
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-2">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Route Stops ({snapshot.stops?.length || 0})
            </h2>
            {snapshot.stops?.length > 0 ? (
              <ul className="space-y-2 text-sm max-h-56 overflow-y-auto">
                {snapshot.stops.map((s, idx) => (
                  <li key={idx} className="flex items-center gap-2 text-[#0F172A]">
                    <span className="w-5 h-5 rounded-full bg-[#EAF2FF] text-[#1677FF] text-xs font-semibold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="truncate">{s.name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#64748B]">Direct route without intermediate stops</p>
            )}
          </div>
        </div>
      </div>

      {/* Stop Trip Confirmation Modal */}
      {stopConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl border border-[#E2E8F0] max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-[#0F172A]">Stop Active Trip?</h3>
            <p className="text-sm text-[#64748B]">
              This will end GPS sharing, mark the trip as completed, and notify any passengers
              currently tracking this bus.
            </p>
            {actionError && <p className="text-xs text-[#DC2626]">{actionError}</p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setStopConfirmOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStopTrip}
                disabled={actionBusy}
                className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-60"
              >
                {actionBusy ? 'Stopping...' : 'Confirm Stop Trip'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interrupt Trip Modal */}
      {interruptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleInterruptTrip}
            className="bg-white rounded-xl border border-[#E2E8F0] max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-[#0F172A]">Mark Trip Interrupted</h3>
            <p className="text-sm text-[#64748B]">
              Use this if the bus has broken down or cannot continue the route.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1">Reason</label>
              <input
                type="text"
                required
                placeholder="e.g., Mechanical issue near Dewas"
                value={interruptReason}
                onChange={(e) => setInterruptReason(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#CBD5E1] text-sm"
              />
            </div>
            {actionError && <p className="text-xs text-[#DC2626]">{actionError}</p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setInterruptOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 disabled:opacity-60"
              >
                {actionBusy ? 'Updating...' : 'Mark Interrupted'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
