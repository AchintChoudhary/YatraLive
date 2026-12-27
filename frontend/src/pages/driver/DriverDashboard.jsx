import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BusFront,
  Route as RouteIcon,
  Navigation,
  Bell,
  History,
  Play,
  Plus,
  ExternalLink,
  RotateCw,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useActiveTrip } from '../../hooks/useActiveTrip';
import * as busService from '../../services/busService';
import * as routeService from '../../services/routeService';
import * as tripService from '../../services/tripService';
import { extractErrorMessage } from '../../services/api';
import LocationPermissionBanner from '../../components/common/LocationPermissionBanner';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import { formatDateTime, formatDistance, formatRouteTitle } from '../../utils/formatters';

export default function DriverDashboard() {
  const { user } = useAuth();
  const {
    permissionState,
    locationError,
    isOnline,
    isGpsUsable,
    requestCurrentLocation,
    checkPermissionAndSync,
  } = useGeolocation();
  const { activeTrip, loading: loadingTrip } = useActiveTrip(true);
  const navigate = useNavigate();

  const [registeredBus, setRegisteredBus] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [recentTrips, setRecentTrips] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [routeSort, setRouteSort] = useState('recent');
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(null);

  useEffect(() => {
    checkPermissionAndSync();
  }, [checkPermissionAndSync]);

  useEffect(() => {
    if (isGpsUsable && startError && /location|gps|permission/i.test(startError)) {
      setStartError(null);
    }
  }, [isGpsUsable, startError]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [b, r, h] = await Promise.all([
          busService.getMyBuses(),
          routeService.getMyRoutes(),
          tripService.getTripHistory(1, 6),
        ]);
        if (!mounted) return;
        setRegisteredBus(b[0] || null);
        setRoutes(r);
        setRecentTrips(h.trips || []);
        const confirmed = r.filter((rt) => rt.isConfirmed);
        if (confirmed.length > 0) setSelectedRouteId(confirmed[0]._id);
      } catch {
        // Handled individually
      } finally {
        if (mounted) setLoadingData(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const confirmedRoutes = useMemo(() => routes.filter((r) => r.isConfirmed), [routes]);

  const sortedRoutes = useMemo(() => {
    const list = [...routes];
    if (routeSort === 'distance') {
      return list.sort((a, b) => (b.distanceMeters || 0) - (a.distanceMeters || 0));
    }
    if (routeSort === 'name') {
      return list.sort((a, b) => formatRouteTitle(a).localeCompare(formatRouteTitle(b)));
    }
    return list;
  }, [routes, routeSort]);

  const handleStartTrip = async (overrideRouteId = null) => {
    setStartError(null);
    const targetRouteId = overrideRouteId || selectedRouteId;
    if (!registeredBus) {
      navigate('/driver/buses/add');
      return;
    }
    if (!targetRouteId) {
      setStartError('Please select a confirmed route.');
      return;
    }
    if (permissionState === 'denied' || permissionState === 'insecure' || permissionState === 'unsupported') {
      setStartError(
        locationError?.message ||
          'Location permission is required before starting a trip. Enable location access and retry.',
      );
      return;
    }

    setStarting(true);
    try {
      // Always obtain a fresh GPS fix (maximumAge: 0) before starting a trip
      const loc = await requestCurrentLocation({ maximumAge: 0 });
      if (typeof loc.accuracy !== 'number' || loc.accuracy > 150) {
        setStartError(
          'Unable to get a reliable location fix. Please move to an open area and try again.',
        );
        setStarting(false);
        return;
      }
      await tripService.startTrip({
        busId: registeredBus._id,
        routeId: targetRouteId,
        location: loc,
      });
      navigate('/driver/active-trip');
    } catch (err) {
      setStartError(err?.message || extractErrorMessage(err, 'Failed to start trip'));
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[20px] font-bold text-[#1a1a1a]">Welcome, {user?.fullName}</h1>
        <p className="text-[13px] text-[#666666] mt-0.5">
          Manage your bus, confirmed routes, and live trip sharing
        </p>
      </div>

      <LocationPermissionBanner role="DRIVER" />

      {/* Current Trip or Start New Trip Card */}
      {loadingTrip ? (
        <LoadingSkeleton rows={1} />
      ) : activeTrip ? (
        <div className="bg-white rounded-[12px] border border-[#E2E8F0] border-l-[3px] border-l-[#F5A623] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.08)] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={activeTrip.status} />
              <StatusBadge status={activeTrip.trackingStatus} />
              <span className="text-[12px] text-[#666666]">
                Started {formatDateTime(activeTrip.startedAt)}
              </span>
            </div>
            <h2 className="text-[16px] font-semibold text-[#1a1a1a]">
              {activeTrip.busId?.busName}{' '}
              <span className="font-mono text-[11px] bg-[#fcfcfc] border border-[#efefef] px-2 py-0.5 rounded text-[#666666] ml-1">
                {activeTrip.busId?.registrationNumber}
              </span>
            </h2>
            <p className="text-[13px] text-[#666666]">
              {activeTrip.confirmedRouteSnapshot?.startLocation?.name} →{' '}
              {activeTrip.confirmedRouteSnapshot?.destination?.name}
            </p>
          </div>
          <Link
            to="/driver/active-trip"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#F5A623] hover:bg-[#E09612] text-white text-[13px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] min-h-[44px]"
          >
            <Navigation className="w-4 h-4" />
            Resume Active Trip
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-[12px] border border-[#E2E8F0] border-l-[3px] border-l-[#F5A623] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.08)] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[#1a1a1a]">Start a New Trip</h2>
            <StatusBadge status="IDLE" label="No Active Trip" />
          </div>

          {startError && (
            <div className="rounded-[8px] bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#ef4444]">
              {startError}
            </div>
          )}

          {loadingData ? (
            <LoadingSkeleton rows={1} />
          ) : !registeredBus || confirmedRoutes.length === 0 ? (
            <div className="rounded-[8px] bg-[#fcfcfc] border border-[#efefef] p-4 text-[13px] text-[#666666] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>
                {!registeredBus
                  ? 'Register your bus first before starting a trip.'
                  : 'Create and confirm a road route before starting a trip.'}
              </span>
              <Link
                to={!registeredBus ? '/driver/buses/add' : '/driver/routes/create'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#F5A623] hover:bg-[#E09612] text-white text-[13px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
              >
                <Plus className="w-4 h-4" />
                {!registeredBus ? 'Register Your Bus' : 'Create Route'}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-[13px] font-medium text-[#666666] mb-1.5">
                  Registered Bus
                </label>
                <div className="w-full h-11 px-3 rounded-[8px] border border-[#efefef] bg-[#fcfcfc] text-[13px] text-[#1a1a1a] flex items-center justify-between">
                  <span className="font-semibold truncate">{registeredBus.busName}</span>
                  <span className="text-[11px] font-mono bg-white border border-[#efefef] px-2 py-0.5 rounded text-[#666666] ml-2 shrink-0">
                    {registeredBus.registrationNumber}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-[#666666] mb-1.5">
                  Select Confirmed Route
                </label>
                <select
                  value={selectedRouteId}
                  onChange={(e) => setSelectedRouteId(e.target.value)}
                  className="w-full h-11 px-3 rounded-[8px] border border-[#efefef] bg-white text-[13px] text-[#1a1a1a]"
                >
                  {confirmedRoutes.map((r) => (
                    <option key={r._id} value={r._id}>
                      {formatRouteTitle(r)} ({formatDistance(r.distanceMeters)})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => handleStartTrip()}
                disabled={starting || !isOnline}
                className="h-11 inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#F5A623] hover:bg-[#E09612] text-white text-[13px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] disabled:opacity-60"
              >
                <Play className="w-4 h-4" />
                {starting ? 'Starting Trip...' : 'Start Trip'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Resource Management Grid: Routes & Portal Resources */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-bold text-[#1a1a1a]">
            Route & Fleet Management
          </h2>
          <div className="flex items-center gap-2">
            <label htmlFor="route-sort" className="text-[12px] text-[#666666]">
              Sort by:
            </label>
            <select
              id="route-sort"
              value={routeSort}
              onChange={(e) => setRouteSort(e.target.value)}
              className="h-8 px-2.5 rounded-[8px] border border-[#efefef] bg-white text-[12px] font-medium text-[#1a1a1a]"
            >
              <option value="recent">Most Recent</option>
              <option value="distance">Distance</option>
              <option value="name">Route Name</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedRoutes.slice(0, 3).map((route) => (
            <div
              key={route._id}
              className="bg-white rounded-[12px] border border-[#E2E8F0] border-l-[3px] border-l-[#F5A623] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.08)] hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(0,0,0,0.14)] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[15px] font-bold text-[#1a1a1a] leading-snug">
                    {formatRouteTitle(route)}
                  </h3>
                  <StatusBadge
                    status={route.isConfirmed ? 'CONFIRMED' : 'BUILDING'}
                    label={route.isConfirmed ? 'Confirmed' : 'Draft'}
                  />
                </div>
                <div className="space-y-1.5 text-[13px] text-[#666666]">
                  <p>
                    Distance: <strong className="text-[#1a1a1a]">{formatDistance(route.distanceMeters)}</strong>
                  </p>
                  <p className="font-mono text-[11px] bg-[#fcfcfc] border border-[#efefef] px-2.5 py-1 rounded-[6px] truncate">
                    /driver/routes/{route._id}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#efefef]">
                <Link
                  to={`/driver/routes/${route._id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#F5A623] hover:bg-[#E09612] text-white text-[12px] font-semibold transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open
                </Link>
                {route.isConfirmed && !activeTrip && registeredBus && (
                  <button
                    type="button"
                    onClick={() => handleStartTrip(route._id)}
                    disabled={starting || !isOnline}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#efefef] bg-white hover:bg-[#fcfcfc] text-[#1a1a1a] text-[12px] font-medium transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] disabled:opacity-50"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    Launch
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Quick Management Cards for Bus & Pickup Requests */}
          <div className="bg-white rounded-[12px] border border-[#E2E8F0] border-l-[3px] border-l-[#F5A623] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.08)] hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(0,0,0,0.14)] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[15px] font-bold text-[#1a1a1a]">
                  {registeredBus ? registeredBus.busName : 'Register Your Bus'}
                </h3>
                <StatusBadge
                  status={registeredBus ? 'ACTIVE' : 'PENDING'}
                  label={registeredBus ? 'Registered' : 'Setup'}
                />
              </div>
              <div className="space-y-1.5 text-[13px] text-[#666666]">
                <p>
                  {registeredBus
                    ? `Vehicle: ${registeredBus.registrationNumber}`
                    : 'Add your bus details to begin trips'}
                </p>
                <p className="font-mono text-[11px] bg-[#fcfcfc] border border-[#efefef] px-2.5 py-1 rounded-[6px] truncate">
                  {registeredBus ? '/driver/buses' : '/driver/buses/add'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-[#efefef]">
              <Link
                to={registeredBus ? '/driver/buses' : '/driver/buses/add'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#F5A623] hover:bg-[#E09612] text-white text-[12px] font-semibold transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
              >
                {registeredBus ? 'Manage Bus' : 'Register Bus'}
              </Link>
              <Link
                to="/driver/pickup-requests"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#efefef] bg-white hover:bg-[#fcfcfc] text-[#1a1a1a] text-[12px] font-medium transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
              >
                <Bell className="w-3.5 h-3.5" />
                Pickups
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Trips */}
      <div className="bg-white rounded-[12px] border border-[#E2E8F0] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.08)]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[16px] font-bold text-[#1a1a1a] flex items-center gap-2">
            <History className="w-4 h-4 text-[#F5A623]" />
            Recent Trips
          </h2>
          <Link to="/driver/history" className="text-[12px] font-semibold text-[#F5A623] hover:underline">
            View all
          </Link>
        </div>

        {recentTrips.length === 0 ? (
          <p className="text-[13px] text-[#666666]">No trips recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#efefef]">
            {recentTrips.map((t) => (
              <div key={t._id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-[14px] font-medium text-[#1a1a1a]">
                    {t.confirmedRouteSnapshot?.startLocation?.name} →{' '}
                    {t.confirmedRouteSnapshot?.destination?.name}
                  </p>
                  <p className="text-[12px] text-[#666666]">
                    {t.busId?.busName} ({t.busId?.registrationNumber}) • {formatDateTime(t.startedAt)}
                  </p>
                </div>
                <StatusBadge status={t.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
