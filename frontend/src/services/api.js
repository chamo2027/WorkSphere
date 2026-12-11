import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('worksphere_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== '/login' && path !== '/register' && path !== '/') {
        localStorage.removeItem('worksphere_token');
        localStorage.removeItem('worksphere_user');
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data).then((r) => r.data),
  login: (data) => api.post('/auth/login', data).then((r) => r.data),
};

export const userAPI = {
  getProfile: () => api.get('/users/profile').then((r) => r.data),
  updateProfile: (data) => api.put('/users/profile', data).then((r) => r.data),
  listUsers: (params) => api.get('/users', { params }).then((r) => r.data),
  updateRole: (id, role) => api.put(`/users/${id}/role`, { role }).then((r) => r.data),
};

export const projectAPI = {
  getAll: (params) => api.get('/projects', { params }).then((r) => r.data),
  getById: (id) => api.get(`/projects/${id}`).then((r) => r.data),
  create: (data) => api.post('/projects', data).then((r) => r.data),
  update: (id, data) => api.put(`/projects/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/projects/${id}`).then((r) => r.data),
  addMember: (id, data) => api.post(`/projects/${id}/members`, data).then((r) => r.data),
  removeMember: (id, userId) =>
    api.delete(`/projects/${id}/members/${userId}`).then((r) => r.data),
};

export const taskAPI = {
  getAll: (params) => api.get('/tasks', { params }).then((r) => r.data),
  getById: (id) => api.get(`/tasks/${id}`).then((r) => r.data),
  create: (data) => api.post('/tasks', data).then((r) => r.data),
  update: (id, data) => api.put(`/tasks/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/tasks/${id}`).then((r) => r.data),
};

export const notificationAPI = {
  getAll: (params) => api.get('/notifications', { params }).then((r) => r.data),
  markRead: (id) => api.put(`/notifications/${id}`).then((r) => r.data),
  markAllRead: () => api.put('/notifications/read-all').then((r) => r.data),
};

export const reportAPI = {
  getSummary: () => api.get('/reports/summary').then((r) => r.data),
};

export default api;
