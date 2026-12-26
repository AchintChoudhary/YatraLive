import { useMemo } from 'react';
import { Marker, Polyline, Popup } from 'react-leaflet';
import LeafletMap from './LeafletMap';
import {
  startIcon,
  destinationIcon,
  stopIcon,
  flexiblePickupIcon,
} from './mapIcons';
import { geoJsonToLeafletPositions } from '../../utils/formatters';

export default function RouteMap({
  startLocation,
  destination,
  stops = [],
  approvedPickupPoints = [],
  geometry,
  alternativeGeometries = [],
  selectedRouteIndex = 0,
  onSelectAlternative,
  className = 'h-[420px] w-full rounded-xl overflow-hidden border border-[#E2E8F0]',
}) {
  const polylinePositions = useMemo(() => geoJsonToLeafletPositions(geometry), [geometry]);

  const boundsPoints = useMemo(() => {
    const pts = [];
    if (startLocation?.coordinates) {
      pts.push([startLocation.coordinates[1], startLocation.coordinates[0]]);
    }
    if (destination?.coordinates) {
      pts.push([destination.coordinates[1], destination.coordinates[0]]);
    }
    for (const line of polylinePositions) {
      if (line.length > 0) {
        pts.push(line[0]);
        pts.push(line[Math.floor(line.length / 2)]);
        pts.push(line[line.length - 1]);
      }
    }
    return pts;
  }, [startLocation, destination, polylinePositions]);

  return (
    <LeafletMap boundsPoints={boundsPoints} className={className}>
      {alternativeGeometries.map((alt, idx) => {
        if (idx === selectedRouteIndex) return null;
        const altLines = geoJsonToLeafletPositions(alt.geometry);
        return altLines.map((line, lIdx) => (
          <Polyline
            key={`alt-${idx}-${lIdx}`}
            positions={line}
            pathOptions={{ color: '#94A3B8', weight: 4, opacity: 0.7, dashArray: '6 6' }}
            eventHandlers={
              onSelectAlternative ? { click: () => onSelectAlternative(idx) } : undefined
            }
          />
        ));
      })}

      {polylinePositions.map((line, idx) => (
        <Polyline
          key={`main-${idx}`}
          positions={line}
          pathOptions={{ color: '#F5A623', weight: 5, opacity: 0.9 }}
        />
      ))}

      {startLocation?.coordinates && (
        <Marker
          position={[startLocation.coordinates[1], startLocation.coordinates[0]]}
          icon={startIcon}
        >
          <Popup>
            <div className="text-xs">
              <p className="font-semibold text-green-700">Start</p>
              <p>{startLocation.name}</p>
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

      {stops.map((stop, idx) => (
        <Marker
          key={`stop-${idx}-${stop.name}`}
          position={[stop.coordinates[1], stop.coordinates[0]]}
          icon={stopIcon}
        >
          <Popup>
            <div className="text-xs">
              <p className="font-semibold">Stop {idx + 1}: {stop.name}</p>
              <p className="text-slate-500">
                {stop.allowPickup !== false ? 'Pickup ' : ''}
                {stop.allowDropoff !== false ? 'Drop-off' : ''}
              </p>
            </div>
          </Popup>
        </Marker>
      ))}

      {approvedPickupPoints.map((pt, idx) => (
        <Marker
          key={`flex-${idx}-${pt.name}`}
          position={[pt.coordinates[1], pt.coordinates[0]]}
          icon={flexiblePickupIcon}
        >
          <Popup>
            <div className="text-xs">
              <p className="font-semibold text-amber-700">Approved Pickup: {pt.name}</p>
              {pt.safetyNote && <p className="text-slate-500">{pt.safetyNote}</p>}
            </div>
          </Popup>
        </Marker>
      ))}
    </LeafletMap>
  );
}
