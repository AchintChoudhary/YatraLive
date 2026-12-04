import { MapPin, AlertTriangle, WifiOff, RefreshCw } from 'lucide-react';
import { useGeolocation } from '../../hooks/useGeolocation';

export default function LocationPermissionBanner({ role = 'PASSENGER' }) {
  const {
    permissionState,
    locationError,
    requesting,
    isOnline,
    requestCurrentLocation,
  } = useGeolocation();

  return (
    <div className="space-y-3">
      {!isOnline && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <WifiOff className="w-5 h-5 shrink-0 text-red-600" />
          <div>
            <p className="font-semibold">Internet connection unavailable</p>
            <p className="text-xs text-red-700">
              Live updates and search are paused until your connection is restored.
            </p>
          </div>
        </div>
      )}

      {permissionState === 'denied' && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-semibold">Location permission is blocked</p>
              <p className="text-xs text-amber-800 mt-0.5">
                {role === 'DRIVER'
                  ? 'Drivers must enable location access before starting a trip. Click the lock/site-info icon in your browser address bar, set Location to Allow, and reload.'
                  : 'You can still search buses manually by entering your pickup and destination, or enable Location in your browser site settings.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => requestCurrentLocation().catch(() => {})}
            disabled={requesting}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 min-h-[40px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${requesting ? 'animate-spin' : ''}`} />
            Retry Permission
          </button>
        </div>
      )}

      {permissionState === 'prompt' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#EAF2FF] px-4 py-3 text-sm text-[#0F172A]">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 shrink-0 text-[#1677FF] mt-0.5" />
            <div>
              <p className="font-semibold">Enable location access</p>
              <p className="text-xs text-[#64748B] mt-0.5">
                {role === 'DRIVER'
                  ? 'Location access is required to share live bus GPS coordinates during trips.'
                  : 'Allow location access to quickly fill your current pickup point, or search manually anytime.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => requestCurrentLocation().catch(() => {})}
            disabled={requesting}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1677FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0958D9] disabled:opacity-60 min-h-[40px]"
          >
            <MapPin className="w-4 h-4" />
            {requesting ? 'Requesting...' : 'Enable Location'}
          </button>
        </div>
      )}

      {locationError && permissionState !== 'denied' && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
          <span>{locationError.message}</span>
        </div>
      )}
    </div>
  );
}
