const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

const TOKEN_STORAGE_KEY = 'aurelle_token';

export function getStoredToken() {
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getSupportWsUrl(token) {
  if (API_BASE_URL) {
    const wsBase = API_BASE_URL.replace(/^http/, 'ws');
    return `${wsBase}/api/ws/support?token=${encodeURIComponent(token)}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/api/ws/support?token=${encodeURIComponent(token)}`;
}

async function requestJson(path, options = {}) {
  const token = options.token !== undefined ? options.token : getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const detail = data?.detail || `Request failed (${response.status})`;
    const error = new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    error.status = response.status;
    throw error;
  }

  return data;
}

// System
export const fetchBackendHealth = () => requestJson('/api/health');
export const fetchSystemOverview = () => requestJson('/api/system/overview');

// Auth
export const registerUserApi = (payload) =>
  requestJson('/api/auth/register', { method: 'POST', body: JSON.stringify(payload), token: null });
export const loginUserApi = (payload) =>
  requestJson('/api/auth/login', { method: 'POST', body: JSON.stringify(payload), token: null });
export const loginAdminApi = (payload) =>
  requestJson('/api/auth/admin/login', { method: 'POST', body: JSON.stringify(payload), token: null });
export const fetchMeApi = (token) => requestJson('/api/auth/me', { token });
export const logoutApi = () => requestJson('/api/auth/logout', { method: 'POST' });
export const changeAdminPasswordApi = (payload) =>
  requestJson('/api/auth/admin/change-password', { method: 'POST', body: JSON.stringify(payload) });

// Catalog, Preferences, Wishlist & Recommendations
export const fetchAttributesApi = () => requestJson('/api/products/attributes');
export const fetchProductsApi = (params = {}) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'All') {
      qs.set(k, String(v));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return requestJson(`/api/products${suffix}`);
};
export const toggleProductLikeApi = (productId) =>
  requestJson(`/api/products/${productId}/like`, { method: 'POST' });
export const fetchWishlistApi = () => requestJson('/api/wishlist');
export const toggleWishlistApi = (productId) =>
  requestJson(`/api/wishlist/${productId}`, { method: 'POST' });
export const fetchPreferencesApi = () => requestJson('/api/preferences');
export const updatePreferencesApi = (payload) =>
  requestJson('/api/preferences', { method: 'PUT', body: JSON.stringify(payload) });
export const fetchRecommendationsApi = (params = {}) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return requestJson(`/api/recommendations${suffix}`);
};

// ML Capsule Wardrobe & User Analytics
export const generateCapsuleApi = (payload) =>
  requestJson('/api/capsule/generate', { method: 'POST', body: JSON.stringify(payload) });
export const fetchSavedCapsulesApi = () => requestJson('/api/capsule/saved');
export const deleteCapsuleApi = (capsuleId) =>
  requestJson(`/api/capsule/${capsuleId}`, { method: 'DELETE' });
export const fetchUserAnalyticsApi = () => requestJson('/api/analytics/user');

// AI Style Assistant
export const sendChatMessageApi = (payload) =>
  requestJson('/api/chat/message', { method: 'POST', body: JSON.stringify(payload) });
export const fetchChatConversationsApi = (sessionKey) =>
  requestJson(`/api/chat/conversations?session_key=${encodeURIComponent(sessionKey)}`);
export const fetchChatHistoryApi = (conversationId, sessionKey) =>
  requestJson(`/api/chat/conversations/${conversationId}?session_key=${encodeURIComponent(sessionKey)}`);
export const clearChatConversationApi = (conversationId, sessionKey) =>
  requestJson(`/api/chat/conversations/${conversationId}?session_key=${encodeURIComponent(sessionKey)}`, {
    method: 'DELETE',
  });
export const clearAllChatHistoryApi = (sessionKey) =>
  requestJson(`/api/chat/history?session_key=${encodeURIComponent(sessionKey)}`, { method: 'DELETE' });

// Real-Time Customer Support
export const fetchSupportPresenceApi = () => requestJson('/api/support/status');
export const fetchUserSupportTicketsApi = () => requestJson('/api/support/conversations');
export const createSupportTicketApi = (payload) =>
  requestJson('/api/support/conversations', { method: 'POST', body: JSON.stringify(payload) });
export const escalateChatToSupportApi = (payload) =>
  requestJson('/api/support/escalate-from-chat', { method: 'POST', body: JSON.stringify(payload) });
export const fetchSupportTicketDetailApi = (conversationId) =>
  requestJson(`/api/support/conversations/${conversationId}`);
export const postSupportMessageApi = (conversationId, content) =>
  requestJson(`/api/support/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
export const markSupportReadApi = (conversationId) =>
  requestJson(`/api/support/conversations/${conversationId}/read`, { method: 'POST' });
export const closeSupportTicketApi = (conversationId) =>
  requestJson(`/api/support/conversations/${conversationId}/close`, { method: 'PATCH' });

// Admin Panel
export const fetchAdminDashboardApi = () => requestJson('/api/admin/dashboard');
export const fetchAdminUsersApi = (search = '') =>
  requestJson(`/api/admin/users${search ? `?search=${encodeURIComponent(search)}` : ''}`);
export const updateAdminUserStatusApi = (userId, isActive) =>
  requestJson(`/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: isActive }),
  });
export const fetchAdminUserPreferencesApi = (userId) =>
  requestJson(`/api/admin/users/${userId}/preferences`);
export const fetchAllPreferencesAdminApi = () => requestJson('/api/admin/preferences');
export const createProductAdminApi = (payload) =>
  requestJson('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) });
export const updateProductAdminApi = (productId, payload) =>
  requestJson(`/api/admin/products/${productId}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteProductAdminApi = (productId) =>
  requestJson(`/api/admin/products/${productId}`, { method: 'DELETE' });
export const fetchAdminAttributesApi = () => requestJson('/api/admin/attributes');
export const createAdminAttributeApi = (payload) =>
  requestJson('/api/admin/attributes', { method: 'POST', body: JSON.stringify(payload) });
export const deleteAdminAttributeApi = (attrId) =>
  requestJson(`/api/admin/attributes/${attrId}`, { method: 'DELETE' });
export const fetchProductPopularityAdminApi = () => requestJson('/api/admin/analytics/popularity');
export const fetchRecommendationLogsAdminApi = () => requestJson('/api/admin/recommendations/logs');
export const fetchAdminChatConversationsApi = () => requestJson('/api/admin/chat/conversations');
export const fetchAdminChatDetailApi = (conversationId) =>
  requestJson(`/api/admin/chat/conversations/${conversationId}`);
export const transferChatToSupportAdminApi = (conversationId) =>
  requestJson(`/api/admin/chat/conversations/${conversationId}/transfer`, { method: 'POST' });
export const fetchAdminSupportTicketsApi = (statusFilter = '') =>
  requestJson(
    `/api/admin/support/conversations${statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''}`
  );
export const updateAdminSupportTicketApi = (conversationId, payload) =>
  requestJson(`/api/admin/support/conversations/${conversationId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
export const adminReplySupportApi = (conversationId, content) =>
  requestJson(`/api/admin/support/conversations/${conversationId}/reply`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
