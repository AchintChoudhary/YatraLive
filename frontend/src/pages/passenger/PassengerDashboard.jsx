import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, LocateFixed, Map as MapIcon, Navigation, History } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useGeolocation } from '../../hooks/useGeolocation';
import * as locationService from '../../services/locationService';
import * as passengerService from '../../services/passengerService';
import LocationPermissionBanner from '../../components/common/LocationPermissionBanner';
import LocationAutocompleteInput from '../../components/common/LocationAutocompleteInput';
import LocationPicker from '../../components/maps/LocationPicker';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/formatters';

export default function PassengerDashboard() {
  const { user, isAuthenticated } = useAuth();
  const {
    currentLocation,
    isGpsUsable,
    requestCurrentLocation,
    checkPermissionAndSync,
    isOnline,
  } = useGeolocation();
  const navigate = useNavigate();

  const [pickup, setPickup] = useState(null);
  const [destination, setDestination] = useState(null);
  const [pickerTarget, setPickerTarget] = useState(null); // 'pickup' | 'destination'
  const [locating, setLocating] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const manualPickupTouchedRef = useRef(false);
  const autoFilledCoordsRef = useRef(null);

  const [activeTracking, setActiveTracking] = useState(null);
  const [recentHistory, setRecentHistory] = useState([]);

  useEffect(() => {
    checkPermissionAndSync();
  }, [checkPermissionAndSync]);

  useEffect(() => {
    if (isGpsUsable && searchError && /location|gps|permission/i.test(searchError)) {
      setSearchError(null);
    }
  }, [isGpsUsable, searchError]);

  // Automatically populate pickup when GPS is usable and user hasn't manually chosen a pickup
  useEffect(() => {
    if (!isGpsUsable || !currentLocation || manualPickupTouchedRef.current) return;
    const coordKey = `${currentLocation.lat.toFixed(5)},${currentLocation.lng.toFixed(5)}`;
    if (autoFilledCoordsRef.current === coordKey) return;
    autoFilledCoordsRef.current = coordKey;

    let cancelled = false;
    (async () => {
      try {
        const rev = await locationService.reverseGeocode(currentLocation.lat, currentLocation.lng);
        if (cancelled || manualPickupTouchedRef.current) return;
        setPickup({
          name: rev.name || 'Current Location',
          address: rev.address || '',
          coordinates: [currentLocation.lng, currentLocation.lat],
        });
      } catch {
        if (cancelled || manualPickupTouchedRef.current) return;
        setPickup({
          name: 'Current Location',
          address: `${currentLocation.lat.toFixed(4)}, ${currentLocation.lng.toFixed(4)}`,
          coordinates: [currentLocation.lng, currentLocation.lat],
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isGpsUsable, currentLocation]);

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'PASSENGER') {
      setActiveTracking(null);
      setRecentHistory([]);
      return undefined;
    }

    let mounted = true;
    (async () => {
      try {
        const [active, hist] = await Promise.all([
          passengerService.getActiveTracking(),
          passengerService.getTrackingHistory(1, 4),
        ]);
        if (!mounted) return;
        setActiveTracking(active);
        setRecentHistory(hist.records || []);
      } catch {
        // Ignore non-critical dashboard preload error
      }
    })();
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, user?.role]);

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    setSearchError(null);
    manualPickupTouchedRef.current = false;
    try {
      const loc = await requestCurrentLocation({ maximumAge: 0 });
      try {
        const rev = await locationService.reverseGeocode(loc.lat, loc.lng);
        setPickup({
          name: rev.name || 'Current Location',
          address: rev.address || '',
          coordinates: [loc.lng, loc.lat],
        });
      } catch {
        setPickup({
          name: 'Current Location',
          address: `${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`,
          coordinates: [loc.lng, loc.lat],
        });
      }
    } catch (err) {
      setSearchError(err?.message || 'Unable to get your current location.');
    } finally {
      setLocating(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setSearchError(null);
    if (!pickup || !destination) {
      setSearchError('Please select both a pickup location and a destination.');
      return;
    }
    navigate('/passenger/available-buses', {
      state: { pickup, destination },
    });
  };

  return (
    <div className="space-y-6">
      <div className="animate-enter-up">
        <h1 className="text-2xl font-semibold text-[#1A1A1A]">
          {user ? `Welcome, ${user.fullName}` : 'Find Your Bus'}
        </h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Find approaching buses along your route and track them live
        </p>
      </div>

      <LocationPermissionBanner role="PASSENGER" />

      {activeTracking && (
        <div className="bg-white rounded-xl border-2 border-[#F5A623] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge status={activeTracking.trip?.trackingStatus || 'TRACKING'} />
              <span className="text-xs text-[#64748B]">Active Tracking Session</span>
            </div>
            <p className="text-base font-semibold text-[#1A1A1A] mt-1">
              {activeTracking.tracking.busId?.busName} (
              {activeTracking.tracking.busId?.registrationNumber})
            </p>
            <p className="text-xs text-[#64748B]">
              {activeTracking.tracking.pickupLocation?.name} →{' '}
              {activeTracking.tracking.destination?.name}
            </p>
          </div>
          <Link
            to="/passenger/live-tracking"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612] min-h-[44px]"
          >
            <Navigation className="w-4 h-4" />
            Resume Live Tracking
          </Link>
        </div>
      )}

      {/* Find Your Bus Card */}
      <form
        onSubmit={handleSearch}
        style={{ animationDelay: '50ms' }}
        className="animate-enter-up bg-white rounded-xl border border-[#E2E8F0] p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#1A1A1A]">Find Your Bus</h2>
          <span className="text-xs text-[#64748B]">Confirm a fixed pickup point</span>
        </div>

        {searchError && (
          <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#DC2626]">
            {searchError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <LocationAutocompleteInput
              label="Pickup Location"
              required
              placeholder="Enter pickup stop, town, or area..."
              value={pickup}
              onSelect={(loc) => {
                manualPickupTouchedRef.current = true;
                setPickup(loc);
              }}
              biasCoords={currentLocation}
              rightAction={
                <button
                  type="button"
                  onClick={() => setPickerTarget('pickup')}
                  className="group text-xs font-medium text-[#F5A623] hover:text-[#E09612] transition-colors duration-150 inline-flex items-center gap-1"
                >
                  <MapIcon className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  Pick on Map
                </button>
              }
            />
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="group inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5A623] hover:text-[#E09612] transition-colors duration-150 disabled:opacity-50"
            >
              <LocateFixed
                className={
                  locating
                    ? 'w-3.5 h-3.5 animate-spin'
                    : 'w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5'
                }
              />
              {locating ? 'Getting current location...' : 'Use Current Location'}
            </button>
          </div>

          <LocationAutocompleteInput
            label="Destination"
            required
            placeholder="Enter your destination..."
            value={destination}
            onSelect={setDestination}
            biasCoords={currentLocation}
            rightAction={
              <button
                type="button"
                onClick={() => setPickerTarget('destination')}
                className="group text-xs font-medium text-[#F5A623] hover:text-[#E09612] transition-colors duration-150 inline-flex items-center gap-1"
              >
                <MapIcon className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                Pick on Map
              </button>
            }
          />
        </div>

        <button
          type="submit"
          disabled={!isOnline}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612] hover:shadow-sm transition-all duration-150 ease-out active:scale-[0.98] disabled:opacity-60 min-h-[44px]"
        >
          <Search className="w-4 h-4" />
          Search Buses
        </button>
      </form>

      {/* Recent Tracking History */}
      <div
        style={{ animationDelay: '100ms' }}
        className="animate-enter-up bg-white rounded-xl border border-[#E2E8F0] p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#1A1A1A] flex items-center gap-2">
            <History className="w-4 h-4 text-[#F5A623]" />
            Recent Tracking History
          </h2>
          <Link
            to="/passenger/history"
            className="text-xs font-semibold text-[#F5A623] hover:text-[#E09612] transition-colors duration-150"
          >
            View all
          </Link>
        </div>

        {recentHistory.length === 0 ? (
          <p className="text-sm text-[#64748B] animate-enter-subtle">
            No tracking history recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[#F1F5F9] animate-enter-subtle">
            {recentHistory.map((rec) => (
              <div key={rec._id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-[#1A1A1A]">
                    {rec.busId?.busName} ({rec.busId?.registrationNumber})
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {rec.pickupLocation?.name} → {rec.destination?.name} •{' '}
                    {formatDateTime(rec.trackingStartedAt)}
                  </p>
                </div>
                <StatusBadge status={rec.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      <LocationPicker
        isOpen={Boolean(pickerTarget)}
        title={pickerTarget === 'pickup' ? 'Select Pickup Location' : 'Select Destination'}
        onClose={() => setPickerTarget(null)}
        onConfirm={(loc) => {
          if (pickerTarget === 'pickup') {
            manualPickupTouchedRef.current = true;
            setPickup(loc);
          } else {
            setDestination(loc);
          }
        }}
      />
    </div>
  );
}
