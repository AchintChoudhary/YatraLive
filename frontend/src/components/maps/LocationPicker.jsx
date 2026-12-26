import { useState } from 'react';
import { Marker, useMapEvents } from 'react-leaflet';
import { X, Check } from 'lucide-react';
import LeafletMap from './LeafletMap';
import { pickupIcon } from './mapIcons';
import * as locationService from '../../services/locationService';

function ClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function LocationPicker({
  isOpen,
  title = 'Select Location on Map',
  initialCenter = [22.7196, 75.8577],
  onConfirm,
  onClose,
}) {
  const [picked, setPicked] = useState(null);
  const [resolving, setResolving] = useState(false);

  if (!isOpen) return null;

  const handleMapClick = async (lat, lng) => {
    setPicked({ lat, lng, name: `${lat.toFixed(4)}, ${lng.toFixed(4)}`, address: '' });
    setResolving(true);
    try {
      const info = await locationService.reverseGeocode(lat, lng);
      setPicked({
        lat,
        lng,
        name: info.name,
        address: info.address,
      });
    } catch {
      // Fallback to coordinates if reverse geocode fails
    } finally {
      setResolving(false);
    }
  };

  const handleConfirm = () => {
    if (!picked) return;
    onConfirm({
      name: picked.name,
      address: picked.address,
      coordinates: [picked.lng, picked.lat],
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-[#1A1A1A]">{title}</h3>
            <p className="text-xs text-[#64748B]">Click anywhere on the map to pin a location</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100"
            aria-label="Close map picker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <LeafletMap center={initialCenter} zoom={13} className="h-[340px] w-full rounded-xl overflow-hidden border border-[#E2E8F0]">
            <ClickHandler onPick={handleMapClick} />
            {picked && <Marker position={[picked.lat, picked.lng]} icon={pickupIcon} />}
          </LeafletMap>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="text-sm">
              {picked ? (
                <>
                  <p className="font-medium text-[#1A1A1A]">
                    {resolving ? 'Resolving address...' : picked.name}
                  </p>
                  {picked.address && <p className="text-xs text-[#64748B]">{picked.address}</p>}
                </>
              ) : (
                <p className="text-xs text-[#64748B]">No location pinned yet</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#1A1A1A] hover:bg-slate-50 min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!picked || resolving}
                onClick={handleConfirm}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F5A623] text-sm font-semibold text-white hover:bg-[#E09612] disabled:opacity-50 min-h-[42px]"
              >
                <Check className="w-4 h-4" />
                Confirm Location
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
