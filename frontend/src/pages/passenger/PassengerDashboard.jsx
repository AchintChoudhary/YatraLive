import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, LocateFixed, Map as MapIcon, Navigation, History, ExternalLink } from 'lucide-react';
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
  const [historySort, setHistorySort] = useState('recent');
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
          passengerService.getTrackingHistory(1, 6),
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

  const sortedHistory = useMemo(() => {
    const list = [...recentHistory];
    if (historySort === 'bus') {
      return list.sort((a, b) =>
        (a.busId?.busName || '').localeCompare(b.busId?.busName || ''),
      );
    }
    return list;
  }, [recentHistory, historySort]);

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
        <h1 className="text-[20px] font-bold text-[#1a1a1a]">
          {user ? `Welcome, ${user.fullName}` : 'Find Your Bus'}
        </h1>
        <p className="text-[13px] text-[#666666] mt-0.5">
          Find approaching buses along your route and track them live
        </p>
      </div>

      <LocationPermissionBanner role="PASSENGER" />

      {activeTracking && (
        <div className="bg-white rounded-[12px] border border-[#E2E8F0] border-l-[3px] border-l-[#F5A623] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge status={activeTracking.trip?.trackingStatus || 'TRACKING'} />
              <span className="text-[12px] text-[#666666]">Active Tracking Session</span>
            </div>
            <p className="text-[15px] font-bold text-[#1a1a1a] mt-1.5">
              {activeTracking.tracking.busId?.busName}{' '}
              <span className="font-mono text-[11px] bg-[#fcfcfc] border border-[#efefef] px-2 py-0.5 rounded text-[#666666] ml-1">
                {activeTracking.tracking.busId?.registrationNumber}
              </span>
            </p>
            <p className="text-[13px] text-[#666666] mt-0.5">
              {activeTracking.tracking.pickupLocation?.name} →{' '}
              {activeTracking.tracking.destination?.name}
            </p>
          </div>
          <Link
            to="/passenger/live-tracking"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#F5A623] hover:bg-[#E09612] text-white text-[13px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] min-h-[44px]"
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
        className="animate-enter-up bg-white rounded-[12px] border border-[#E2E8F0] border-l-[3px] border-l-[#F5A623] p-5 sm:p-6 shadow-[0_2px_12px_rgba(0,0,0,0.08)] space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[#1a1a1a]">Find Your Bus</h2>
          <span className="text-[12px] text-[#666666]">Confirm a fixed pickup point</span>
        </div>

        {searchError && (
          <div role="alert" className="rounded-[8px] bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#ef4444]">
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
                  className="group text-[12px] font-semibold text-[#F5A623] hover:text-[#E09612] transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] inline-flex items-center gap-1"
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  Pick on Map
                </button>
              }
            />
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="group inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#F5A623] hover:text-[#E09612] transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] disabled:opacity-50"
            >
              <LocateFixed
                className={
                  locating
                    ? 'w-3.5 h-3.5 animate-spin'
                    : 'w-3.5 h-3.5'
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
                className="group text-[12px] font-semibold text-[#F5A623] hover:text-[#E09612] transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] inline-flex items-center gap-1"
              >
                <MapIcon className="w-3.5 h-3.5" />
                Pick on Map
              </button>
            }
          />
        </div>

        <button
          type="submit"
          disabled={!isOnline}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[8px] bg-[#F5A623] hover:bg-[#E09612] text-white text-[13px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] active:scale-[0.98] disabled:opacity-60 min-h-[44px]"
        >
          <Search className="w-4 h-4" />
          Search Buses
        </button>
      </form>

      {/* Resource Management Grid: Recent Tracking Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-bold text-[#1a1a1a]">
            Recent Tracking Sessions
          </h2>
          <div className="flex items-center gap-3">
            <select
              value={historySort}
              onChange={(e) => setHistorySort(e.target.value)}
              aria-label="Sort tracking history"
              className="h-8 px-2.5 rounded-[8px] border border-[#efefef] bg-white text-[12px] font-medium text-[#1a1a1a]"
            >
              <option value="recent">Most Recent</option>
              <option value="bus">Bus Name</option>
            </select>
            <Link
              to="/passenger/history"
              className="text-[12px] font-semibold text-[#F5A623] hover:underline"
            >
              View all
            </Link>
          </div>
        </div>

        {sortedHistory.length === 0 ? (
          <div className="bg-white rounded-[12px] border border-[#efefef] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.08)]">
            <p className="text-[13px] text-[#666666]">
              No tracking history recorded yet. Search for a bus above to get started.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sortedHistory.slice(0, 3).map((rec) => (
              <div
                key={rec._id}
                className="bg-white rounded-[12px] border border-[#E2E8F0] border-l-[3px] border-l-[#F5A623] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.08)] hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(0,0,0,0.14)] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[15px] font-bold text-[#1a1a1a]">
                      {rec.busId?.busName || 'Local Bus'}
                    </h3>
                    <StatusBadge status={rec.status} />
                  </div>
                  <div className="space-y-1.5 text-[13px] text-[#666666]">
                    <p className="truncate">
                      {rec.pickupLocation?.name} → {rec.destination?.name}
                    </p>
                    <p className="font-mono text-[11px] bg-[#fcfcfc] border border-[#efefef] px-2.5 py-1 rounded-[6px] truncate">
                      {rec.busId?.registrationNumber || 'N/A'} • {formatDateTime(rec.trackingStartedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-[#efefef]">
                  <Link
                    to="/passenger/history"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#F5A623] hover:bg-[#E09612] text-white text-[12px] font-semibold transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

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
