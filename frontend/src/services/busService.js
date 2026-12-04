import api from './api';

export async function getMyBuses() {
  const res = await api.get('/buses/my-buses');
  return res.data.data.buses;
}

export async function createBus(payload) {
  const res = await api.post('/buses', payload);
  return res.data.data.bus;
}

export async function updateBus(id, payload) {
  const res = await api.patch(`/buses/${id}`, payload);
  return res.data.data.bus;
}

export async function deleteBus(id) {
  await api.delete(`/buses/${id}`);
}
