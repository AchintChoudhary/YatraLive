import { useCallback, useEffect, useState } from 'react';
import * as tripService from '../services/tripService';

export function useActiveTrip(enabled = true) {
  const [activeTrip, setActiveTrip] = useState(null);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState(null);

  const refreshActiveTrip = useCallback(async () => {
    if (!enabled) return null;
    setLoading(true);
    setError(null);
    try {
      const trip = await tripService.getActiveTrip();
      setActiveTrip(trip);
      return trip;
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load active trip');
      return null;
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    refreshActiveTrip();
  }, [refreshActiveTrip]);

  return { activeTrip, setActiveTrip, loading, error, refreshActiveTrip };
}
