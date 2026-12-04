import { createContext, useCallback, useEffect, useState } from 'react';

export const LocationContext = createContext(null);

export function LocationProvider({ children }) {
  const [permissionState, setPermissionState] = useState('prompt'); // 'prompt' | 'granted' | 'denied' | 'unsupported'
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [requesting, setRequesting] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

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

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPermissionState('unsupported');
      return;
    }

    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          setPermissionState(status.state);
          status.onchange = () => {
            setPermissionState(status.state);
          };
        })
        .catch(() => {
          // Permissions API not supported in some browsers
        });
    }
  }, []);

  const requestCurrentLocation = useCallback(() => {
    return new Promise((resolve, reject) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        const err = { code: 'UNSUPPORTED', message: 'Geolocation is not supported by your browser.' };
        setPermissionState('unsupported');
        setLocationError(err);
        reject(err);
        return;
      }

      setRequesting(true);
      setLocationError(null);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            speed: pos.coords.speed,
            heading: pos.coords.heading,
            timestamp: pos.timestamp,
          };
          setPermissionState('granted');
          setCurrentLocation(loc);
          setRequesting(false);
          if (pos.coords.accuracy > 150) {
            setLocationError({
              code: 'POOR_ACCURACY',
              message: `GPS accuracy is low (${Math.round(pos.coords.accuracy)}m). Move to an open area for better accuracy.`,
            });
          }
          resolve(loc);
        },
        (geoErr) => {
          setRequesting(false);
          let mapped = { code: 'UNKNOWN', message: 'Unable to determine your location.' };
          if (geoErr.code === geoErr.PERMISSION_DENIED) {
            setPermissionState('denied');
            mapped = {
              code: 'PERMISSION_DENIED',
              message: 'Location permission was denied. Enable location access in browser settings.',
            };
          } else if (geoErr.code === geoErr.POSITION_UNAVAILABLE) {
            mapped = {
              code: 'POSITION_UNAVAILABLE',
              message: 'GPS signal is currently unavailable. Check device location services.',
            };
          } else if (geoErr.code === geoErr.TIMEOUT) {
            mapped = {
              code: 'TIMEOUT',
              message: 'Location request timed out. Please try again.',
            };
          }
          setLocationError(mapped);
          reject(mapped);
        },
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 10000,
        },
      );
    });
  }, []);

  return (
    <LocationContext.Provider
      value={{
        permissionState,
        currentLocation,
        locationError,
        requesting,
        isOnline,
        requestCurrentLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}
