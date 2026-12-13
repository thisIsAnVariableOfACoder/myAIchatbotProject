import { API_BASE, IS_OFFLINE } from './config';
import { offlineApi } from './offlineStore';
import { validateEmail, evaluatePassword } from './authValidation';

function buildUrl(path) {
  const normalizedPath = String(path || '').startsWith('/') ? path : `/${path}`;
  if (!API_BASE) return normalizedPath;
  return `${API_BASE}${normalizedPath}`;
}

function shouldBlockRelativeApiCall(path) {
  const normalizedPath = String(path || '').startsWith('/') ? path : `/${path}`;
  if (!normalizedPath.startsWith('/api/')) return false;
  if (API_BASE) return false;
  if (typeof window === 'undefined') return false;
  const hostname = String(window.location?.hostname || '');
  const isLocalhost = /^(localhost|127\.0\.0\.1)$/i.test(hostname);
  return !isLocalhost;
}

async function request(path, options = {}) {
  if (shouldBlockRelativeApiCall(path)) {
    return {
      success: false,
      status: 0,
      error: 'Backend API chưa được cấu hình. Cập nhật window.__API_BASE__ trong runtime-config.js.'
    };
  }

  const timeoutMs = Number(options.timeoutMs) || 30000;
  const { timeoutMs: _timeoutMs, ...fetchOptions } = options;
  let controller = null;
  let timeoutId = null;
  if (!fetchOptions.signal && typeof AbortController !== 'undefined') {
    controller = new AbortController();
    fetchOptions.signal = controller.signal;
    timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  }

  try {
    const res = await fetch(buildUrl(path), fetchOptions);
    const text = await res.text();
    let json = null;

    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }

    if (!res.ok) {
      return {
        success: false,
        status: res.status,
        error: json?.error || `Request failed (${res.status})`
      };
    }

    if (json && typeof json === 'object') return json;
    return { success: true, data: null };
  } catch (error) {
    const timedOut = Boolean(controller?.signal?.aborted) || error?.name === 'AbortError';
    return {
      success: false,
      status: 0,
      network_error: true,
      timeout: timedOut,
      error: timedOut
        ? 'Máy chủ phản hồi quá lâu. Kiểm tra backend local đang chạy ở cổng 3001 (hoặc backend online đang khởi động) rồi thử lại.'
        : 'Không thể kết nối máy chủ. Vui lòng kiểm tra API hoặc thử lại.'
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export const api = {
  async login(body) {
    if (IS_OFFLINE) return offlineApi.login(body);
    return request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  },
  async register(body) {
    const emailValidation = validateEmail(body?.email);
    if (!body?.email || !emailValidation.valid) {
      return { success: false, status: 400, error: emailValidation.error || 'Email chưa đúng định dạng' };
    }
    const confirmPassword = body?.confirm_password ?? body?.confirmPassword ?? body?.retype_password;
    if (typeof confirmPassword !== 'undefined' && confirmPassword !== body?.password) {
      return { success: false, status: 400, error: 'Mật khẩu nhập lại không khớp' };
    }
    if (!evaluatePassword(body?.password || '').acceptable) {
      return { success: false, status: 400, error: 'Mật khẩu chưa đủ mạnh: cần tối thiểu 8 ký tự, gồm chữ thường, chữ hoa, số, ký tự đặc biệt và không chứa khoảng trắng' };
    }
    if (IS_OFFLINE) return offlineApi.register(body);
    return request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  },
  async me(token) {
    if (IS_OFFLINE) return offlineApi.getMe(token);
    return request('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  async getProfile(userId, token) {
    if (IS_OFFLINE) return offlineApi.getProfile(userId);
    return request(`/api/profile/${userId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  async updateProfile(userId, token, payload) {
    if (IS_OFFLINE) return offlineApi.updateProfile(userId, payload);
    return request(`/api/profile/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
  },
  async sendMessage(payload, token) {
    return request('/api/chat/message', {
      method: 'POST',
      timeoutMs: 90000,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload)
    });
  },
  async getHistory(userId, token) {
    if (IS_OFFLINE) return offlineApi.getHistory(userId);
    return request(`/api/chat/history/${userId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  async getMessages(conversationId, token) {
    if (IS_OFFLINE) return offlineApi.getMessages(conversationId);
    return request(`/api/chat/messages/${conversationId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  async getRecommendations(conversationId, token) {
    if (IS_OFFLINE) return offlineApi.getRecommendations(conversationId);
    return request(`/api/chat/recommendations/${conversationId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  async renameConversation(conversationId, title, token) {
    if (IS_OFFLINE) return offlineApi.renameConversation(conversationId, title);
    return request(`/api/chat/conversation/${conversationId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title })
    });
  },
  async deleteConversation(conversationId, token) {
    if (IS_OFFLINE) return offlineApi.deleteConversation(conversationId);
    return request(`/api/chat/conversation/${conversationId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  async deleteHistory(userId, token) {
    if (IS_OFFLINE) return offlineApi.deleteHistory(userId);
    return request(`/api/chat/history/${userId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  async exploreFilters() {
    if (IS_OFFLINE) return offlineApi.exploreFilters();
    return request('/api/explore/filters');
  },
  async exploreJobs(params) {
    if (IS_OFFLINE) return offlineApi.exploreJobs(params);
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.category) query.set('category', params.category);
    if (params.tag) query.set('tag', params.tag);
    if (params.limit) query.set('limit', String(params.limit));
    if (params.offset) query.set('offset', String(params.offset));
    return request(`/api/explore/jobs?${query.toString()}`);
  },
  async getScenarios(token) {
    if (IS_OFFLINE) return { success: true, data: [] };
    return request('/api/admin/scenarios', {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  async saveScenario(payload, token, id) {
    if (IS_OFFLINE) return { success: true, data: { updated: true } };
    return request(id ? `/api/admin/scenario/${id}` : '/api/admin/scenario', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
  },
  async deleteScenario(id, token) {
    if (IS_OFFLINE) return { success: true, data: { deleted: true } };
    return request(`/api/admin/scenario/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  async analyticsSummary(token) {
    if (IS_OFFLINE) return { success: true, data: null };
    return request('/api/analytics/summary', {
      headers: { Authorization: `Bearer ${token}` }
    });
  }
};
