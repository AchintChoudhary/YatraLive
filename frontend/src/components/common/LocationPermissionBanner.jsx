import { MapPin, AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react';
import { useGeolocation } from '../../hooks/useGeolocation';

export default function LocationPermissionBanner({ role = 'PASSENGER' }) {
  const {
    permissionState,
    requesting,
    requestCurrentLocation,
  } = useGeolocation();

  if (
    permissionState === 'checking' ||
    permissionState === 'granted'
  ) {
    return null;
  }

  return (
    <div className="space-y-3">
      {permissionState === 'insecure' && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <ShieldAlert className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <div>
            <p className="font-semibold">Secure connection required for location</p>
            <p className="text-xs text-red-700 mt-0.5">
              Browsers require HTTPS to access your device location.
            </p>
          </div>
        </div>
      )}

      {permissionState === 'unsupported' && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <p className="font-semibold">Location not supported</p>
            <p className="text-xs text-amber-800 mt-0.5">
              {role === 'DRIVER'
                ? 'Your browser does not support location sharing. Please use a modern browser.'
                : 'Your browser does not support automatic location. You can still search buses manually.'}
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
                  ? 'Enable location access in your browser site settings before starting a trip, then click Retry.'
                  : 'You can search buses manually, or allow location access in your browser site settings.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => requestCurrentLocation({ maximumAge: 0 }).catch(() => {})}
            disabled={requesting}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 min-h-[40px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${requesting ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      )}

      {permissionState === 'prompt' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFF5E0] px-4 py-3 text-sm text-[#1A1A1A]">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 shrink-0 text-[#F5A623] mt-0.5" />
            <div>
              <p className="font-semibold">Enable location access</p>
              <p className="text-xs text-[#64748B] mt-0.5">
                {role === 'DRIVER'
                  ? 'Location access is required to share live bus updates during trips.'
                  : 'Allow location access to fill your current pickup point, or search manually anytime.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => requestCurrentLocation({ maximumAge: 0 }).catch(() => {})}
            disabled={requesting}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F5A623] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E09612] disabled:opacity-60 min-h-[40px]"
          >
            <MapPin className="w-4 h-4" />
            {requesting ? 'Requesting...' : 'Enable Location'}
          </button>
        </div>
      )}
    </div>
  );
}
