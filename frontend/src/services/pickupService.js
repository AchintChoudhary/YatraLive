import api from './api';

export async function createPickupRequest(payload) {
  const res = await api.post('/pickup-requests', payload);
  return res.data.data.request;
}

export async function getMyPickupRequests() {
  const res = await api.get('/pickup-requests/my-requests');
  return res.data.data.requests;
}

export async function respondToPickupRequest(id, payload) {
  const res = await api.patch(`/pickup-requests/${id}/respond`, payload);
  return res.data.data.request;
}

export async function cancelPickupRequest(id) {
  const res = await api.patch(`/pickup-requests/${id}/cancel`);
  return res.data.data.request;
}
