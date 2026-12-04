import api from './api';

export async function startTrip(payload) {
  const res = await api.post('/trips/start', payload);
  return res.data.data.trip;
}

export async function getActiveTrip() {
  const res = await api.get('/trips/active');
  return res.data.data.trip;
}

export async function getTripById(id) {
  const res = await api.get(`/trips/${id}`);
  return res.data.data.trip;
}

export async function getTripHistory(page = 1, limit = 10) {
  const res = await api.get('/trips/history', { params: { page, limit } });
  return res.data.data;
}

export async function stopTrip(id) {
  const res = await api.post(`/trips/${id}/stop`);
  return res.data.data.trip;
}

export async function interruptTrip(id, reason) {
  const res = await api.post(`/trips/${id}/interrupt`, { reason });
  return res.data.data.trip;
}

export async function sendLocationHttp(id, payload) {
  const res = await api.post(`/trips/${id}/location`, payload);
  return res.data.data;
}
