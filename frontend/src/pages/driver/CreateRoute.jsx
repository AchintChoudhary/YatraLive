import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Trash2,
  Map as MapIcon,
  Plus,
  Route as RouteIcon,
} from 'lucide-react';
import LocationAutocompleteInput from '../../components/common/LocationAutocompleteInput';
import LocationPicker from '../../components/maps/LocationPicker';
import RouteMap from '../../components/maps/RouteMap';
import * as routeService from '../../services/routeService';
import { extractErrorMessage } from '../../services/api';
import { formatDistance, formatDuration } from '../../utils/formatters';

export default function CreateRoute() {
  const navigate = useNavigate();

  const [startLocation, setStartLocation] = useState(null);
  const [destination, setDestination] = useState(null);
  const [stops, setStops] = useState([]);
  const [pickupPolicy, setPickupPolicy] = useState('FIXED_STOPS');
  const [approvedPickupPoints, setApprovedPickupPoints] = useState([]);

  const [newStopInput, setNewStopInput] = useState(null);
  const [newFlexInput, setNewFlexInput] = useState(null);
  const [pickerTarget, setPickerTarget] = useState(null); // 'start' | 'dest' | 'stop' | 'flex'

  const [previewRoutes, setPreviewRoutes] = useState([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const selectedPreview = previewRoutes[selectedRouteIndex] || null;

  const handleAddStop = (loc) => {
    if (!loc) return;
    setStops((prev) => [
      ...prev,
      {
        ...loc,
        order: prev.length,
        allowPickup: true,
        allowDropoff: true,
      },
    ]);
    setNewStopInput(null);
  };

  const moveStop = (index, direction) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= stops.length) return;
    const copy = [...stops];
    [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
    setStops(copy.map((s, idx) => ({ ...s, order: idx })));
  };

  const removeStop = (index) => {
    setStops((prev) => prev.filter((_, i) => i !== index).map((s, idx) => ({ ...s, order: idx })));
  };

  const toggleStopPermission = (index, field) => {
    setStops((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [field]: !s[field] } : s)),
    );
  };

  const handleAddFlexPoint = (loc) => {
    if (!loc) return;
    setApprovedPickupPoints((prev) => [
      ...prev,
      {
        ...loc,
        safetyNote: 'Driver-approved roadside pickup point',
        requiresConfirmation: true,
      },
    ]);
    setNewFlexInput(null);
  };

  const handlePreviewRoute = async () => {
    setError(null);
    if (!startLocation || !destination) {
      setError('Please select both a starting location and a final destination.');
      return;
    }

    setLoadingPreview(true);
    try {
      const waypoints = stops.map((s, idx) => ({
        name: s.name,
        address: s.address,
        coordinates: s.coordinates,
        order: idx,
      }));
      const routes = await routeService.previewRoute({
        startLocation,
        destination,
        waypoints,
      });
      setPreviewRoutes(routes);
      setSelectedRouteIndex(0);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to calculate road route. Please retry.'));
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSaveAndContinue = async () => {
    if (!selectedPreview) {
      await handlePreviewRoute();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await routeService.createRoute({
        startLocation,
        destination,
        waypoints: stops.map((s, idx) => ({
          name: s.name,
          address: s.address,
          coordinates: s.coordinates,
          order: idx,
        })),
        stops: stops.map((s, idx) => ({ ...s, order: idx })),
        geometry: selectedPreview.geometry,
        distanceMeters: selectedPreview.distanceMeters,
        estimatedDurationSeconds: selectedPreview.durationSeconds,
        pickupPolicy,
        approvedPickupPoints,
        isConfirmed: false,
      });
      navigate(`/driver/routes/${created._id}/preview`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save route'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link
        to="/driver/routes"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#1A1A1A]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Routes
      </Link>

      <div>
        <h1 className="text-2xl font-semibold text-[#1A1A1A]">Create Route</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Configure starting point, destination, intermediate stops, and pickup policy
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Column */}
        <div className="lg:col-span-5 space-y-5 bg-white rounded-xl border border-[#E2E8F0] p-5">
          <LocationAutocompleteInput
            label="Starting Location"
            required
            value={startLocation}
            onSelect={setStartLocation}
            rightAction={
              <button
                type="button"
                onClick={() => setPickerTarget('start')}
                className="text-xs font-medium text-[#F5A623] hover:underline inline-flex items-center gap-1"
              >
                <MapIcon className="w-3.5 h-3.5" />
                Pick on Map
              </button>
            }
          />

          <LocationAutocompleteInput
            label="Final Destination"
            required
            value={destination}
            onSelect={setDestination}
            rightAction={
              <button
                type="button"
                onClick={() => setPickerTarget('dest')}
                className="text-xs font-medium text-[#F5A623] hover:underline inline-flex items-center gap-1"
              >
                <MapIcon className="w-3.5 h-3.5" />
                Pick on Map
              </button>
            }
          />

          {/* Intermediate Stops */}
          <div className="pt-2 border-t border-[#F1F5F9] space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-[#1A1A1A]">
                Intermediate Stops / Towns
              </label>
              <button
                type="button"
                onClick={() => setPickerTarget('stop')}
                className="text-xs font-medium text-[#F5A623] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Pin Stop on Map
              </button>
            </div>

            <LocationAutocompleteInput
              placeholder="Search intermediate bus stop or town..."
              value={newStopInput}
              onSelect={handleAddStop}
            />

            {stops.length > 0 && (
              <ul className="space-y-2">
                {stops.map((stop, idx) => (
                  <li
                    key={`${stop.name}-${idx}`}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F9FAFB] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#1A1A1A] truncate">
                        {idx + 1}. {stop.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveStop(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-[#64748B] hover:text-[#1A1A1A] disabled:opacity-30"
                          aria-label="Move stop up"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStop(idx, 1)}
                          disabled={idx === stops.length - 1}
                          className="p-1 text-[#64748B] hover:text-[#1A1A1A] disabled:opacity-30"
                          aria-label="Move stop down"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStop(idx)}
                          className="p-1 text-[#DC2626] hover:bg-red-50 rounded"
                          aria-label="Remove stop"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs text-[#64748B]">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={stop.allowPickup !== false}
                          onChange={() => toggleStopPermission(idx, 'allowPickup')}
                        />
                        Allow Pickup
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={stop.allowDropoff !== false}
                          onChange={() => toggleStopPermission(idx, 'allowDropoff')}
                        />
                        Allow Drop-off
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Pickup Policy */}
          <div className="pt-2 border-t border-[#F1F5F9] space-y-2">
            <label className="block text-sm font-medium text-[#1A1A1A]">Pickup Policy</label>
            <select
              value={pickupPolicy}
              onChange={(e) => setPickupPolicy(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm text-[#1A1A1A]"
            >
              <option value="FIXED_STOPS">Fixed Stops Only</option>
              <option value="FLEXIBLE_PICKUP">Flexible Pickup (Driver Confirmation)</option>
              <option value="BOTH">Both Fixed Stops &amp; Flexible Pickup</option>
            </select>

            {(pickupPolicy === 'FLEXIBLE_PICKUP' || pickupPolicy === 'BOTH') && (
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#64748B]">
                    Approved Flexible Pickup Points (Optional)
                  </span>
                  <button
                    type="button"
                    onClick={() => setPickerTarget('flex')}
                    className="text-xs font-medium text-[#F5A623] hover:underline"
                  >
                    + Pin on Map
                  </button>
                </div>
                <LocationAutocompleteInput
                  placeholder="Add approved roadside pickup point..."
                  value={newFlexInput}
                  onSelect={handleAddFlexPoint}
                />
                {approvedPickupPoints.map((pt, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-xs bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"
                  >
                    <span className="truncate font-medium text-amber-900">{pt.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setApprovedPickupPoints((prev) => prev.filter((_, idx) => idx !== i))
                      }
                      className="text-red-600 ml-2"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handlePreviewRoute}
              disabled={loadingPreview}
              className="flex-1 h-11 rounded-lg border border-[#F5A623] text-[#F5A623] text-sm font-semibold hover:bg-[#FFF5E0] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <RouteIcon className="w-4 h-4" />
              {loadingPreview ? 'Calculating...' : 'Preview Road Route'}
            </button>

            <button
              type="button"
              onClick={handleSaveAndContinue}
              disabled={saving || !selectedPreview}
              className="flex-1 h-11 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save & Review'}
            </button>
          </div>
        </div>

        {/* Map Column */}
        <div className="lg:col-span-7 space-y-4">
          <RouteMap
            startLocation={startLocation}
            destination={destination}
            stops={stops}
            approvedPickupPoints={approvedPickupPoints}
            geometry={selectedPreview?.geometry}
            alternativeGeometries={previewRoutes}
            selectedRouteIndex={selectedRouteIndex}
            onSelectAlternative={setSelectedRouteIndex}
            className="h-[460px] lg:h-[580px] w-full rounded-xl overflow-hidden border border-[#E2E8F0]"
          />

          {previewRoutes.length > 0 && (
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">
                Available Road Routes ({previewRoutes.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {previewRoutes.map((rt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedRouteIndex(idx)}
                    className={`text-left p-3 rounded-lg border transition-colors ${
                      idx === selectedRouteIndex
                        ? 'border-[#F5A623] bg-[#FFF5E0]'
                        : 'border-[#E2E8F0] hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#1A1A1A]">
                      Route {idx + 1} {idx === 0 ? '(Primary)' : '(Alternative)'}
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {formatDistance(rt.distanceMeters)} • {formatDuration(rt.durationSeconds)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <LocationPicker
        isOpen={Boolean(pickerTarget)}
        title={
          pickerTarget === 'start'
            ? 'Pick Starting Location'
            : pickerTarget === 'dest'
              ? 'Pick Final Destination'
              : pickerTarget === 'flex'
                ? 'Pin Approved Flexible Pickup Point'
                : 'Pin Intermediate Stop'
        }
        onClose={() => setPickerTarget(null)}
        onConfirm={(loc) => {
          if (pickerTarget === 'start') setStartLocation(loc);
          else if (pickerTarget === 'dest') setDestination(loc);
          else if (pickerTarget === 'stop') handleAddStop(loc);
          else if (pickerTarget === 'flex') handleAddFlexPoint(loc);
        }}
      />
    </div>
  );
}
