import L from 'leaflet';

function createCircleIcon(color, label = '', size = 28) {
  return L.divIcon({
    className: 'custom-map-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:11px;font-weight:700;font-family:Inter,sans-serif;">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

export const busIcon = L.divIcon({
  className: 'custom-bus-marker',
  html: `<div style="width:36px;height:36px;border-radius:9999px;background:#1677FF;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(22,119,255,0.45);display:flex;align-items:center;justify-content:center;color:#FFFFFF;">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>
  </div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
  popupAnchor: [0, -18],
});

export const startIcon = createCircleIcon('#16A34A', 'S', 28);
export const pickupIcon = createCircleIcon('#16A34A', 'P', 28);
export const destinationIcon = createCircleIcon('#DC2626', 'D', 28);
export const stopIcon = createCircleIcon('#64748B', '•', 20);
export const flexiblePickupIcon = createCircleIcon('#F59E0B', 'F', 24);
export const userLocationIcon = createCircleIcon('#2563EB', '', 18);
