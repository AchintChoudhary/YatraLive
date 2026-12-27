import api, { clearRefreshCache, refreshAuthSession, setAccessToken } from './api';

export async function register(payload) {
  const res = await api.post('/auth/register', payload);
  const { user, accessToken } = res.data.data;
  clearRefreshCache();
  setAccessToken(accessToken);
  return user;
}

export async function login(payload) {
  const res = await api.post('/auth/login', payload);
  const { user, accessToken } = res.data.data;
  clearRefreshCache();
  setAccessToken(accessToken);
  return user;
}

export async function googleLogin({ idToken, role }) {
  const res = await api.post('/auth/google', { idToken, role });
  const { user, accessToken } = res.data.data;
  clearRefreshCache();
  setAccessToken(accessToken);
  return user;
}

export async function refreshSession() {
  const data = await refreshAuthSession();
  return data.user;
}

export async function logout() {
  try {
    await api.post('/auth/logout');
  } finally {
    clearRefreshCache();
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
  clearRefreshCache();
  setAccessToken(null);
  return res.data;
}
