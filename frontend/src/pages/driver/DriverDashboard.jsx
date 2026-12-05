import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BusFront,
  Route as RouteIcon,
  Navigation,
  Bell,
  History,
  Play,
  Plus,
  MapPin,
  Wifi,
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
import { formatDateTime, formatDistance } from '../../utils/formatters';

export default function DriverDashboard() {
  const { user } = useAuth();
  const { permissionState, currentLocation, isOnline, requestCurrentLocation } = useGeolocation();
  const { activeTrip, loading: loadingTrip } = useActiveTrip(true);
  const navigate = useNavigate();

  const [registeredBus, setRegisteredBus] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [recentTrips, setRecentTrips] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [b, r, h] = await Promise.all([
          busService.getMyBuses(),
          routeService.getMyRoutes(),
          tripService.getTripHistory(1, 5),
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

  const confirmedRoutes = routes.filter((r) => r.isConfirmed);

  const handleStartTrip = async () => {
    setStartError(null);
    if (!registeredBus) {
      navigate('/driver/buses/add');
      return;
    }
    if (!selectedRouteId) {
      setStartError('Please select a confirmed route.');
      return;
    }

    setStarting(true);
    try {
      const loc = currentLocation || (await requestCurrentLocation());
      if (loc.accuracy && loc.accuracy > 150) {
        setStartError(
          `GPS accuracy is ${Math.round(loc.accuracy)}m (needs ≤ 150m). Please move to an open area and retry.`,
        );
        setStarting(false);
        return;
      }
      await tripService.startTrip({
        busId: registeredBus._id,
        routeId: selectedRouteId,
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F172A]">Welcome, {user?.fullName}</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Manage your buses, confirmed routes, and real-time trip sharing
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] font-medium">
            <MapPin className="w-3.5 h-3.5 text-[#1677FF]" />
            GPS: {permissionState === 'granted' ? 'Ready' : permissionState}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] font-medium">
            <Wifi className="w-3.5 h-3.5 text-[#1677FF]" />
            {isOnline ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>

      <LocationPermissionBanner role="DRIVER" />

      {/* Current Trip Card */}
      {loadingTrip ? (
        <LoadingSkeleton rows={1} />
      ) : activeTrip ? (
        <div className="bg-white rounded-xl border-2 border-[#1677FF] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <StatusBadge status={activeTrip.status} />
              <StatusBadge status={activeTrip.trackingStatus} />
              <span className="text-xs text-[#64748B]">
                Started {formatDateTime(activeTrip.startedAt)}
              </span>
            </div>
            <h2 className="text-lg font-semibold text-[#0F172A]">
              {activeTrip.busId?.busName} ({activeTrip.busId?.registrationNumber})
            </h2>
            <p className="text-sm text-[#64748B]">
              {activeTrip.confirmedRouteSnapshot?.startLocation?.name} →{' '}
              {activeTrip.confirmedRouteSnapshot?.destination?.name}
            </p>
          </div>
          <Link
            to="/driver/active-trip"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9] min-h-[44px]"
          >
            <Navigation className="w-4 h-4" />
            Resume Active Trip
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0F172A]">Start a New Trip</h2>
            <span className="text-xs text-[#64748B]">No active trip running</span>
          </div>

          {startError && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#DC2626]">
              {startError}
            </div>
          )}

          {loadingData ? (
            <LoadingSkeleton rows={1} />
          ) : !registeredBus || confirmedRoutes.length === 0 ? (
            <div className="rounded-lg bg-[#F5F7FA] border border-[#E2E8F0] p-4 text-sm text-[#64748B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>
                {!registeredBus
                  ? 'Register your bus first before starting a trip.'
                  : 'Create and confirm a road route before starting a trip.'}
              </span>
              <Link
                to={!registeredBus ? '/driver/buses/add' : '/driver/routes/create'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1677FF] text-white text-xs font-semibold hover:bg-[#0958D9]"
              >
                <Plus className="w-4 h-4" />
                {!registeredBus ? 'Register Your Bus' : 'Create Route'}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1.5">
                  Registered Bus
                </label>
                <div className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] text-sm text-[#0F172A] flex items-center justify-between">
                  <span className="font-medium truncate">{registeredBus.busName}</span>
                  <span className="text-xs font-mono text-[#64748B] ml-2 shrink-0">
                    {registeredBus.registrationNumber}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1.5">
                  Select Confirmed Route
                </label>
                <select
                  value={selectedRouteId}
                  onChange={(e) => setSelectedRouteId(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm text-[#0F172A]"
                >
                  {confirmedRoutes.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.routeName} ({formatDistance(r.distanceMeters)})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleStartTrip}
                disabled={starting || !isOnline}
                className="h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9] disabled:opacity-60"
              >
                <Play className="w-4 h-4" />
                {starting ? 'Starting Trip...' : 'Start Trip'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to={registeredBus ? '/driver/buses' : '/driver/buses/add'}
          className="bg-white rounded-xl border border-[#E2E8F0] p-4 hover:border-[#1677FF] transition-colors flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-lg bg-[#EAF2FF] text-[#1677FF] flex items-center justify-center shrink-0">
            <BusFront className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0F172A]">
              {registeredBus ? 'My Bus' : 'Register Your Bus'}
            </p>
            <p className="text-xs text-[#64748B]">
              {registeredBus ? registeredBus.registrationNumber : 'Not registered yet'}
            </p>
          </div>
        </Link>

        <Link
          to="/driver/routes/create"
          className="bg-white rounded-xl border border-[#E2E8F0] p-4 hover:border-[#1677FF] transition-colors flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-lg bg-[#EAF2FF] text-[#1677FF] flex items-center justify-center shrink-0">
            <RouteIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0F172A]">Create Route</p>
            <p className="text-xs text-[#64748B]">{confirmedRoutes.length} confirmed</p>
          </div>
        </Link>

        <Link
          to="/driver/pickup-requests"
          className="bg-white rounded-xl border border-[#E2E8F0] p-4 hover:border-[#1677FF] transition-colors flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-lg bg-[#EAF2FF] text-[#1677FF] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0F172A]">Pickup Requests</p>
            <p className="text-xs text-[#64748B]">View passenger requests</p>
          </div>
        </Link>

        <Link
          to="/driver/history"
          className="bg-white rounded-xl border border-[#E2E8F0] p-4 hover:border-[#1677FF] transition-colors flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-lg bg-[#EAF2FF] text-[#1677FF] flex items-center justify-center shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0F172A]">Trip History</p>
            <p className="text-xs text-[#64748B]">Past completed trips</p>
          </div>
        </Link>
      </div>

      {/* Recent Trips */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Recent Trips</h2>
          <Link to="/driver/history" className="text-xs font-semibold text-[#1677FF] hover:underline">
            View all
          </Link>
        </div>

        {recentTrips.length === 0 ? (
          <p className="text-sm text-[#64748B]">No trips recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {recentTrips.map((t) => (
              <div key={t._id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-[#0F172A]">
                    {t.confirmedRouteSnapshot?.startLocation?.name} →{' '}
                    {t.confirmedRouteSnapshot?.destination?.name}
                  </p>
                  <p className="text-xs text-[#64748B]">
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
