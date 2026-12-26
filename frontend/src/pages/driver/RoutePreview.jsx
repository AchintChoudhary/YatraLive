import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Edit3 } from 'lucide-react';
import RouteMap from '../../components/maps/RouteMap';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import * as routeService from '../../services/routeService';
import { extractErrorMessage } from '../../services/api';
import { formatDistance, formatDuration, formatRouteTitle, pickupPolicyLabel } from '../../utils/formatters';

export default function RoutePreview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await routeService.getRouteById(id);
        if (mounted) setRoute(data);
      } catch (err) {
        if (mounted) setError(extractErrorMessage(err));
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id]);

  const handleConfirm = async () => {
    setConfirming(true);
    setError(null);
    try {
      const updated = await routeService.updateRoute(id, { isConfirmed: true });
      setRoute(updated);
      navigate('/driver/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setConfirming(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={3} />;
  if (!route) {
    return (
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 text-sm text-[#DC2626]">
        {error || 'Route not found'}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Link
        to="/driver/routes"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#1A1A1A]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Routes
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#1A1A1A]">{formatRouteTitle(route)}</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Review the road geometry, intermediate stops, and pickup policy before confirming
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/driver/routes/create"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#E2E8F0] bg-white text-sm font-semibold text-[#1A1A1A] hover:bg-slate-50 min-h-[44px]"
          >
            <Edit3 className="w-4 h-4" />
            Edit Route
          </Link>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={confirming || route.isConfirmed}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612] disabled:opacity-60 min-h-[44px]"
          >
            <CheckCircle2 className="w-4 h-4" />
            {route.isConfirmed ? 'Route Confirmed' : confirming ? 'Confirming...' : 'Confirm Route'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          <RouteMap
            startLocation={route.startLocation}
            destination={route.destination}
            stops={route.stops}
            approvedPickupPoints={route.approvedPickupPoints}
            geometry={route.geometry}
            className="h-[460px] w-full rounded-xl overflow-hidden border border-[#E2E8F0]"
          />
        </div>

        <div className="lg:col-span-4 bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#1A1A1A]">Route Summary</h2>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-lg bg-[#F9FAFB]">
              <p className="text-xs text-[#64748B]">Road Distance</p>
              <p className="font-semibold text-[#1A1A1A] mt-0.5">
                {formatDistance(route.distanceMeters)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#F9FAFB]">
              <p className="text-xs text-[#64748B]">Est. Duration</p>
              <p className="font-semibold text-[#1A1A1A] mt-0.5">
                {formatDuration(route.estimatedDurationSeconds)}
              </p>
            </div>
          </div>

          <div className="text-sm">
            <p className="text-xs text-[#64748B]">Pickup Policy</p>
            <p className="font-medium text-[#1A1A1A] mt-0.5">
              {pickupPolicyLabel(route.pickupPolicy)}
            </p>
          </div>

          <div className="pt-3 border-t border-[#F1F5F9]">
            <p className="text-xs font-semibold text-[#64748B] uppercase mb-2">
              Intermediate Stops ({route.stops?.length || 0})
            </p>
            {route.stops?.length > 0 ? (
              <ol className="space-y-2 text-sm">
                {route.stops.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#FFF5E0] text-[#F5A623] text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-medium text-[#1A1A1A]">{s.name}</p>
                      <p className="text-xs text-[#64748B]">
                        {s.allowPickup !== false ? 'Pickup' : 'No Pickup'} •{' '}
                        {s.allowDropoff !== false ? 'Drop-off' : 'No Drop-off'}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-[#64748B]">Direct route (no intermediate stops)</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
