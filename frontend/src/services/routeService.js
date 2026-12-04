import api from './api';

export async function previewRoute(payload) {
  const res = await api.post('/routes/preview', payload);
  return res.data.data.routes;
}

export async function createRoute(payload) {
  const res = await api.post('/routes', payload);
  return res.data.data.route;
}

export async function getMyRoutes() {
  const res = await api.get('/routes/my-routes');
  return res.data.data.routes;
}

export async function getRouteById(id) {
  const res = await api.get(`/routes/${id}`);
  return res.data.data.route;
}

export async function updateRoute(id, payload) {
  const res = await api.patch(`/routes/${id}`, payload);
  return res.data.data.route;
}

export async function deleteRoute(id) {
  await api.delete(`/routes/${id}`);
}
