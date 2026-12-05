import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Route as RouteIcon, Plus, Trash2, CheckCircle2, Eye } from 'lucide-react';
import * as routeService from '../../services/routeService';
import { extractErrorMessage } from '../../services/api';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import { formatDistance, formatDuration, formatRouteTitle, pickupPolicyLabel } from '../../utils/formatters';

export default function RoutesList() {
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const list = await routeService.getMyRoutes();
      setRoutes(list);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (route) => {
    if (!window.confirm(`Delete route "${route.routeName}"?`)) return;
    try {
      await routeService.deleteRoute(route._id);
      setRoutes((prev) => prev.filter((r) => r._id !== route._id));
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F172A]">My Routes</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Create road routes with intermediate stops and confirm them before starting trips
          </p>
        </div>
        <Link
          to="/driver/routes/create"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9] min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          Create Route
        </Link>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : routes.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center">
          <RouteIcon className="w-10 h-10 text-[#94A3B8] mx-auto mb-3" />
          <p className="text-base font-semibold text-[#0F172A]">No routes created yet</p>
          <p className="text-sm text-[#64748B] mt-1">
            Build a route using Geoapify road routing and add intermediate stops.
          </p>
          <Link
            to="/driver/routes/create"
            className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9]"
          >
            <Plus className="w-4 h-4" />
            Create First Route
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {routes.map((route) => (
            <div key={route._id} className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#0F172A]">{formatRouteTitle(route)}</h3>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {formatDistance(route.distanceMeters)} •{' '}
                    {formatDuration(route.estimatedDurationSeconds)} •{' '}
                    {route.stops?.length || 0} stops
                  </p>
                </div>
                {route.isConfirmed ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirmed
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                    Draft
                  </span>
                )}
              </div>

              <p className="text-xs text-[#64748B]">
                Policy: <strong className="text-[#0F172A]">{pickupPolicyLabel(route.pickupPolicy)}</strong>
              </p>

              <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between">
                <Link
                  to={`/driver/routes/${route._id}/preview`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1677FF] hover:underline"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview &amp; Confirm
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(route)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#DC2626] hover:bg-red-50 px-2.5 py-1.5 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
