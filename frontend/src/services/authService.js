import api, { setAccessToken } from './api';

export async function register(payload) {
  const res = await api.post('/auth/register', payload);
  const { user, accessToken } = res.data.data;
  setAccessToken(accessToken);
  return user;
}

export async function login(payload) {
  const res = await api.post('/auth/login', payload);
  const { user, accessToken } = res.data.data;
  setAccessToken(accessToken);
  return user;
}

export async function refreshSession() {
  const res = await api.post('/auth/refresh');
  const { user, accessToken } = res.data.data;
  setAccessToken(accessToken);
  return user;
}

export async function logout() {
  try {
    await api.post('/auth/logout');
  } finally {
    setAccessToken(null);
  }
}

export async function getMe() {
  const res = await api.get('/auth/me');
  return res.data.data;
}

export async function updateProfile(payload) {
  const res = await api.patch('/auth/profile', payload);
  return res.data.data.user;
}

export async function changePassword(payload) {
  const res = await api.patch('/auth/change-password', payload);
  setAccessToken(null);
  return res.data;
}
