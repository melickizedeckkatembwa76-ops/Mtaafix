import api from './api';

export const notificationService = {
  async getNotifications(params = {}) {
    return api.get('/notifications', { params });
  },

  async markAsRead(id) {
    return api.patch(`/notifications/${id}/read`);
  },

  async markAllAsRead() {
    return api.patch('/notifications/read-all');
  }
};
