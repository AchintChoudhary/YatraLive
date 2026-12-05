import api from './api';

export async function searchBuses(payload, signal) {
  const res = await api.post('/passenger/search', payload, { signal });
  return res.data.data;
}

export async function startTracking(payload) {
  const res = await api.post('/passenger/tracking/start', payload);
  return res.data.data;
}

export async function getActiveTracking() {
  const res = await api.get('/passenger/tracking/active');
  return res.data.data.active;
}

export async function stopTracking(trackingId) {
  const res = await api.post(`/passenger/tracking/${trackingId}/stop`);
  return res.data.data.tracking;
}

export async function getTrackingHistory(page = 1, limit = 10) {
  const res = await api.get('/passenger/history', { params: { page, limit } });
  return res.data.data;
}

export async function getTrackingHistoryById(id) {
  const res = await api.get(`/passenger/history/${id}`);
  return res.data.data.record;
}

export async function deleteTrackingHistory(id) {
  await api.delete(`/passenger/history/${id}`);
}
