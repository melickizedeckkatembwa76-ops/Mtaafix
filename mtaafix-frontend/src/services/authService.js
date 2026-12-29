import api from './api';

export const authService = {
  // Citizen registration
  async register(data) {
    return api.post('/auth/register', data);
  },

  // Citizen / Universal login
  async login(identifier, password) {
    return api.post('/auth/login', { identifier, password });
  },

  // Dedicated Admin login
  async adminLogin(email, password) {
    return api.post('/auth/admin/login', { email, password });
  },

  // Get current user profile
  async getMe() {
    return api.get('/auth/me');
  }
};
