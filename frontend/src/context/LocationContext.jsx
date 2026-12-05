import { createContext, useCallback, useEffect, useRef, useState } from 'react';

export const LocationContext = createContext(null);

export const GPS_USABLE_ACCURACY_METERS = 150;
export const GPS_STALE_THRESHOLD_MS = 120000;

export function isValidGpsCoordinates(lat, lng) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

export function isLocationFreshAndUsable(loc, now = Date.now()) {
  if (!loc) return false;
  if (!isValidGpsCoordinates(loc.lat, loc.lng)) return false;
  if (typeof loc.accuracy !== 'number' || !Number.isFinite(loc.accuracy)) return false;
  if (loc.accuracy > GPS_USABLE_ACCURACY_METERS) return false;
  const ts = typeof loc.timestamp === 'number' ? loc.timestamp : new Date(loc.timestamp).getTime();
  if (!Number.isFinite(ts) || now - ts > GPS_STALE_THRESHOLD_MS) return false;
  return true;
}

function mapGeolocationError(geoErr) {
  if (!geoErr) {
    return { code: 'UNKNOWN', message: 'Unable to determine your location.' };
  }
  if (geoErr.code === 1 || geoErr.code === geoErr.PERMISSION_DENIED) {
    return {
      code: 'PERMISSION_DENIED',
      message: 'Location permission was denied. Enable location access in your browser settings.',
    };
  }
  if (geoErr.code === 2 || geoErr.code === geoErr.POSITION_UNAVAILABLE) {
    return {
      code: 'POSITION_UNAVAILABLE',
      message: 'GPS signal is currently unavailable. Check that device location services are turned on.',
    };
  }
  if (geoErr.code === 3 || geoErr.code === geoErr.TIMEOUT) {
    return {
      code: 'TIMEOUT',
      message: 'Location request timed out. Move to an open area and retry.',
    };
  }
  return { code: 'UNKNOWN', message: geoErr.message || 'Unable to determine your location.' };
}

export function LocationProvider({ children }) {
  const [permissionState, setPermissionState] = useState('checking'); // 'checking' | 'prompt' | 'granted' | 'denied' | 'unsupported' | 'insecure'
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [requesting, setRequesting] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [nowTick, setNowTick] = useState(() => Date.now());

  const inFlightRequestRef = useRef(null);
  const requestSeqRef = useRef(0);
  const watchIdRef = useRef(null);
  const watchCallbacksRef = useRef({ onLocation: null, onError: null });
  const currentLocationRef = useRef(null);

  useEffect(() => {
    currentLocationRef.current = currentLocation;
  }, [currentLocation]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Periodically check for stale coordinates
  useEffect(() => {
    const timer = setInterval(() => {
      setNowTick(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const isGpsUsable =
    permissionState !== 'denied' &&
    permissionState !== 'unsupported' &&
    permissionState !== 'insecure' &&
    isLocationFreshAndUsable(currentLocation, nowTick);

  const stopWatchingLocation = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    watchCallbacksRef.current = { onLocation: null, onError: null };
  }, []);

  const requestCurrentLocation = useCallback(
    ({ maximumAge = 0, timeout = 12000 } = {}) => {
      setLocationError(null);
      if (inFlightRequestRef.current) {
        return inFlightRequestRef.current;
      }

      const callSeq = ++requestSeqRef.current;

      const promise = new Promise((resolve, reject) => {
        if (typeof window !== 'undefined' && window.isSecureContext === false) {
          const err = {
            code: 'INSECURE_CONTEXT',
            message: 'Location access requires a secure HTTPS connection (or localhost).',
          };
          setPermissionState('insecure');
          setCurrentLocation(null);
          setLocationError(err);
          reject(err);
          return;
        }

        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          const err = {
            code: 'UNSUPPORTED',
            message: 'Geolocation is not supported by your browser.',
          };
          setPermissionState('unsupported');
          setCurrentLocation(null);
          setLocationError(err);
          reject(err);
          return;
        }

        setRequesting(true);

        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (callSeq < requestSeqRef.current) {
              // Ignore outdated callback if a newer request or watcher update already succeeded
              resolve(currentLocationRef.current);
              return;
            }
            const loc = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
              speed: pos.coords.speed,
              heading: pos.coords.heading,
              timestamp: pos.timestamp || Date.now(),
            };
            setRequesting(false);
            setNowTick(Date.now());

            if (!isValidGpsCoordinates(loc.lat, loc.lng)) {
              const invalidErr = {
                code: 'INVALID_COORDINATES',
                message: 'Received invalid GPS coordinates from device. Please retry.',
              };
              setCurrentLocation(null);
              setLocationError(invalidErr);
              reject(invalidErr);
              return;
            }

            setPermissionState('granted');
            setCurrentLocation(loc);

            if (typeof loc.accuracy === 'number' && loc.accuracy > GPS_USABLE_ACCURACY_METERS) {
              setLocationError({
                code: 'POOR_ACCURACY',
                message: 'Unable to get a reliable location fix. Move to an open area and try again.',
              });
            } else {
              setLocationError(null);
            }
            resolve(loc);
          },
          (geoErr) => {
            if (callSeq < requestSeqRef.current) {
              reject(mapGeolocationError(geoErr));
              return;
            }
            setRequesting(false);
            const mapped = mapGeolocationError(geoErr);
            if (mapped.code === 'PERMISSION_DENIED') {
              setPermissionState('denied');
              setCurrentLocation(null);
              stopWatchingLocation();
            } else if (mapped.code === 'POSITION_UNAVAILABLE') {
              setCurrentLocation(null);
            } else if (
              mapped.code === 'TIMEOUT' &&
              !isLocationFreshAndUsable(currentLocationRef.current)
            ) {
              setCurrentLocation(null);
            }
            setLocationError(mapped);
            reject(mapped);
          },
          {
            enableHighAccuracy: true,
            timeout,
            maximumAge,
          },
        );
      }).finally(() => {
        inFlightRequestRef.current = null;
      });

      inFlightRequestRef.current = promise;
      return promise;
    },
    [stopWatchingLocation],
  );

  const checkPermissionAndSync = useCallback(async () => {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setPermissionState('insecure');
      setCurrentLocation(null);
      setLocationError({
        code: 'INSECURE_CONTEXT',
        message: 'Location access requires HTTPS or localhost.',
      });
      return 'insecure';
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPermissionState('unsupported');
      setCurrentLocation(null);
      setLocationError({
        code: 'UNSUPPORTED',
        message: 'Geolocation is not supported by your browser.',
      });
      return 'unsupported';
    }

    if (!navigator.permissions || typeof navigator.permissions.query !== 'function') {
      // Fallback for browsers without Permissions API (e.g., older Safari)
      setPermissionState((prev) => (prev === 'checking' ? 'prompt' : prev));
      return 'prompt';
    }

    try {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      setPermissionState(status.state);

      if (status.state === 'denied') {
        setCurrentLocation(null);
        stopWatchingLocation();
        setLocationError({
          code: 'PERMISSION_DENIED',
          message: 'Location permission is blocked. Enable location access in browser settings.',
        });
      } else if (status.state === 'granted') {
        setLocationError((prev) => (prev?.code === 'PERMISSION_DENIED' ? null : prev));
        if (!isLocationFreshAndUsable(currentLocationRef.current)) {
          requestCurrentLocation({ maximumAge: 10000 }).catch(() => {});
        }
      }

      return status;
    } catch {
      setPermissionState((prev) => (prev === 'checking' ? 'prompt' : prev));
      return 'prompt';
    }
  }, [requestCurrentLocation, stopWatchingLocation]);

  // Initial permission check + live Permissions API change listener + focus/visibility recheck
  useEffect(() => {
    let permissionStatus = null;
    let mounted = true;

    checkPermissionAndSync().then((res) => {
      if (!mounted || !res || typeof res === 'string') return;
      permissionStatus = res;
      permissionStatus.onchange = () => {
        if (!mounted) return;
        const nextState = permissionStatus.state;
        setPermissionState(nextState);
        if (nextState === 'denied') {
          setCurrentLocation(null);
          stopWatchingLocation();
          setLocationError({
            code: 'PERMISSION_DENIED',
            message: 'Location permission was revoked. Enable location access in browser settings.',
          });
        } else if (nextState === 'granted') {
          setLocationError(null);
          requestCurrentLocation({ maximumAge: 5000 }).catch(() => {});
        } else {
          setCurrentLocation(null);
          setLocationError(null);
        }
      };
    });

    const handleFocus = () => {
      checkPermissionAndSync();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkPermissionAndSync();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      mounted = false;
      if (permissionStatus) {
        permissionStatus.onchange = null;
      }
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      stopWatchingLocation();
    };
  }, [checkPermissionAndSync, requestCurrentLocation, stopWatchingLocation]);

  const startWatchingLocation = useCallback(
    (onLocation, onError) => {
      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        const err = {
          code: 'INSECURE_CONTEXT',
          message: 'Location tracking requires HTTPS or localhost.',
        };
        setPermissionState('insecure');
        setLocationError(err);
        onError?.(err);
        return () => {};
      }

      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        const err = { code: 'UNSUPPORTED', message: 'Geolocation is not supported by this browser.' };
        setPermissionState('unsupported');
        setLocationError(err);
        onError?.(err);
        return () => {};
      }

      // Ensure only one active GPS watcher exists at any time
      stopWatchingLocation();
      watchCallbacksRef.current = { onLocation, onError };

      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          requestSeqRef.current += 1;
          const loc = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            speed: pos.coords.speed,
            heading: pos.coords.heading,
            timestamp: pos.timestamp || Date.now(),
          };
          setNowTick(Date.now());
          if (!isValidGpsCoordinates(loc.lat, loc.lng)) return;

          setPermissionState('granted');
          setCurrentLocation(loc);
          if (typeof loc.accuracy === 'number' && loc.accuracy > GPS_USABLE_ACCURACY_METERS) {
            setLocationError({
              code: 'POOR_ACCURACY',
              message: 'Unable to get a reliable location fix. Move to an open area and try again.',
            });
          } else {
            setLocationError(null);
          }

          watchCallbacksRef.current.onLocation?.(loc);
        },
        (geoErr) => {
          const mapped = mapGeolocationError(geoErr);
          if (mapped.code === 'PERMISSION_DENIED') {
            setPermissionState('denied');
            setCurrentLocation(null);
            stopWatchingLocation();
          } else if (mapped.code === 'POSITION_UNAVAILABLE') {
            setCurrentLocation(null);
          }
          setLocationError(mapped);
          watchCallbacksRef.current.onError?.(mapped);
        },
        {
          enableHighAccuracy: true,
          maximumAge: 3000,
          timeout: 10000,
        },
      );

      return stopWatchingLocation;
    },
    [stopWatchingLocation],
  );

  return (
    <LocationContext.Provider
      value={{
        permissionState,
        currentLocation,
        locationError,
        requesting,
        isOnline,
        isGpsUsable,
        requestCurrentLocation,
        checkPermissionAndSync,
        startWatchingLocation,
        stopWatchingLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}
