import api from './api';

export async function autocompleteLocations(text, coords = null) {
  const params = { text, limit: 6 };
  if (coords && typeof coords.lat === 'number' && typeof coords.lng === 'number') {
    params.lat = coords.lat;
    params.lng = coords.lng;
  }
  const res = await api.get('/locations/autocomplete', { params });
  return res.data.data.results;
}

export async function geocodeLocation(text) {
  const res = await api.get('/locations/geocode', { params: { text, limit: 5 } });
  return res.data.data.results;
}

export async function reverseGeocode(lat, lng) {
  const res = await api.get('/locations/reverse', { params: { lat, lng } });
  return res.data.data.result;
}

export async function searchNearbyPlaces(lat, lng, categories = 'public_transport.bus') {
  const res = await api.get('/locations/places', {
    params: { lat, lng, categories, radiusMeters: 2000, limit: 12 },
  });
  return res.data.data.results;
}

export async function getWalkingRoute(from, to) {
  const res = await api.post('/locations/walking-route', { from, to });
  return res.data.data.route;
}
