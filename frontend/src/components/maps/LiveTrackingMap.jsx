import { useEffect, useMemo, useRef, useState } from 'react';
import { Marker, Polyline, Popup } from 'react-leaflet';
import LeafletMap from './LeafletMap';
import {
  busIcon,
  pickupIcon,
  destinationIcon,
  stopIcon,
  userLocationIcon,
} from './mapIcons';
import { geoJsonToLeafletPositions } from '../../utils/formatters';

export default function LiveTrackingMap({
  geometry,
  busLocation,
  pickupLocation,
  destination,
  stops = [],
  userLocation = null,
  busLabel = 'Bus',
  className = 'h-[55dvh] lg:h-[calc(100vh-140px)] w-full rounded-xl overflow-hidden border border-[#E2E8F0]',
}) {
  const polylinePositions = useMemo(() => geoJsonToLeafletPositions(geometry), [geometry]);

  // Smoothly interpolate bus marker between valid received coordinates
  const [displayPos, setDisplayPos] = useState(() =>
    busLocation ? [busLocation.lat, busLocation.lng] : null,
  );
  const animRef = useRef(null);
  const prevPosRef = useRef(displayPos);

  useEffect(() => {
    if (!busLocation || typeof busLocation.lat !== 'number' || typeof busLocation.lng !== 'number') {
      return undefined;
    }

    const target = [busLocation.lat, busLocation.lng];
    const start = prevPosRef.current;

    if (!start) {
      prevPosRef.current = target;
      setDisplayPos(target);
      return undefined;
    }

    if (animRef.current) cancelAnimationFrame(animRef.current);

    const startTime = performance.now();
    const duration = 800;

    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const lat = start[0] + (target[0] - start[0]) * t;
      const lng = start[1] + (target[1] - start[1]) * t;
      const next = [lat, lng];
      prevPosRef.current = next;
      setDisplayPos(next);
      if (t < 1) {
        animRef.current = requestAnimationFrame(step);
      }
    };

    animRef.current = requestAnimationFrame(step);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [busLocation?.lat, busLocation?.lng]);

  // Compute initial bounds once from route & key points (does not re-fit on every GPS tick)
  const initialBounds = useMemo(() => {
    const pts = [];
    if (pickupLocation?.coordinates) {
      pts.push([pickupLocation.coordinates[1], pickupLocation.coordinates[0]]);
    }
    if (destination?.coordinates) {
      pts.push([destination.coordinates[1], destination.coordinates[0]]);
    }
    if (busLocation) {
      pts.push([busLocation.lat, busLocation.lng]);
    }
    for (const line of polylinePositions) {
      if (line.length > 0) {
        pts.push(line[0]);
        pts.push(line[line.length - 1]);
      }
    }
    return pts;
  }, [geometry, pickupLocation?.coordinates?.[0], destination?.coordinates?.[0]]);

  return (
    <LeafletMap
      boundsPoints={initialBounds}
      recenterPoint={displayPos}
      className={className}
    >
      {polylinePositions.map((line, idx) => (
        <Polyline
          key={`track-line-${idx}`}
          positions={line}
          pathOptions={{ color: '#1677FF', weight: 5, opacity: 0.85 }}
        />
      ))}

      {stops.map((stop, idx) => (
        <Marker
          key={`track-stop-${idx}`}
          position={[stop.coordinates[1], stop.coordinates[0]]}
          icon={stopIcon}
        >
          <Popup>
            <div className="text-xs font-medium">{stop.name}</div>
          </Popup>
        </Marker>
      ))}

      {pickupLocation?.coordinates && (
        <Marker
          position={[pickupLocation.coordinates[1], pickupLocation.coordinates[0]]}
          icon={pickupIcon}
        >
          <Popup>
            <div className="text-xs">
              <p className="font-semibold text-green-700">Pickup</p>
              <p>{pickupLocation.name}</p>
            </div>
          </Popup>
        </Marker>
      )}

      {destination?.coordinates && (
        <Marker
          position={[destination.coordinates[1], destination.coordinates[0]]}
          icon={destinationIcon}
        >
          <Popup>
            <div className="text-xs">
              <p className="font-semibold text-red-700">Destination</p>
              <p>{destination.name}</p>
            </div>
          </Popup>
        </Marker>
      )}

      {userLocation && (
        <Marker position={[userLocation.lat, userLocation.lng]} icon={userLocationIcon}>
          <Popup>
            <div className="text-xs font-medium">Your Current Location</div>
          </Popup>
        </Marker>
      )}

      {displayPos && (
        <Marker position={displayPos} icon={busIcon}>
          <Popup>
            <div className="text-xs">
              <p className="font-semibold text-[#1677FF]">{busLabel}</p>
              {busLocation?.speed != null && (
                <p>Speed: {Math.round(busLocation.speed * 3.6)} km/h</p>
              )}
            </div>
          </Popup>
        </Marker>
      )}
    </LeafletMap>
  );
}
