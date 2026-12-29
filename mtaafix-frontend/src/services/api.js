import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('mtaafix_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for unified error formatting and auth handling
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response?.status === 401) {
      // Clear expired token if current path is protected
      const isAuthPage = window.location.pathname.includes('/login') || window.location.pathname.includes('/register');
      if (!isAuthPage) {
        localStorage.removeItem('mtaafix_token');
        localStorage.removeItem('mtaafix_user');
      }
    }
    
    // Normalize error message
    const message = error.response?.data?.message || error.message || 'Hitilafu ya mtandao imetokea';
    const errors = error.response?.data?.errors || [];
    
    return Promise.reject({
      status: error.response?.status,
      message,
      errors,
      originalError: error
    });
  }
);

export default api;
