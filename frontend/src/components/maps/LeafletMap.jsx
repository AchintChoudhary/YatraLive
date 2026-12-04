import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import { Crosshair } from 'lucide-react';
import { API_BASE_URL } from '../../services/api';

const DEFAULT_CENTER = [22.7196, 75.8577]; // Central India default when no points provided

function MapLifecycleHelper({ boundsPoints, recenterTarget }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 100);
    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (boundsPoints && boundsPoints.length >= 2) {
      map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 15 });
    } else if (boundsPoints && boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    }
  }, [map, JSON.stringify(boundsPoints)]);

  useEffect(() => {
    if (recenterTarget) {
      map.setView(recenterTarget, Math.max(map.getZoom(), 14), { animate: true });
    }
  }, [map, recenterTarget]);

  return null;
}

export default function LeafletMap({
  center = DEFAULT_CENTER,
  zoom = 12,
  boundsPoints = null,
  recenterPoint = null,
  className = 'h-[400px] w-full rounded-xl overflow-hidden border border-[#E2E8F0]',
  children,
}) {
  const [tileError, setTileError] = useState(false);
  const [recenterTrigger, setRecenterTrigger] = useState(null);

  const tileUrl = `${API_BASE_URL}/locations/tiles/{z}/{x}/{y}.png`;

  return (
    <div className={`relative bg-slate-100 ${className}`}>
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          url={tileUrl}
          attribution='Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Geoapify</a> | &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
          maxZoom={19}
          eventHandlers={{
            tileerror: () => setTileError(true),
            tileload: () => setTileError(false),
          }}
        />
        <MapLifecycleHelper boundsPoints={boundsPoints} recenterTarget={recenterTrigger} />
        {children}
      </MapContainer>

      {recenterPoint && (
        <button
          type="button"
          onClick={() => setRecenterTrigger([recenterPoint[0], recenterPoint[1], Date.now()])}
          title="Recenter map"
          aria-label="Recenter map"
          className="absolute bottom-4 right-3 z-[400] bg-white border border-[#E2E8F0] shadow-md rounded-lg px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 flex items-center gap-1.5 min-h-[38px]"
        >
          <Crosshair className="w-4 h-4 text-[#1677FF]" />
          Recenter
        </button>
      )}

      {tileError && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[400] bg-white/95 border border-amber-200 text-amber-800 text-xs px-3 py-1.5 rounded-lg shadow-xs">
          Map tiles could not load. Check backend Geoapify API key configuration.
        </div>
      )}
    </div>
  );
}
