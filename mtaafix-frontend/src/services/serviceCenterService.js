import api from './api';

export const serviceCenterService = {
  async getServiceCenters(params = {}) {
    return api.get('/service-centers', { params });
  },

  async getNearby(params = {}) {
    return api.get('/service-centers/nearby', { params });
  },

  async getServiceCenter(id) {
    return api.get(`/service-centers/${id}`);
  },

  async createServiceCenter(data) {
    return api.post('/service-centers', data);
  },

  async updateServiceCenter(id, data) {
    return api.patch(`/service-centers/${id}`, data);
  },

  async verifyServiceCenter(id) {
    return api.patch(`/service-centers/${id}/verify`);
  },

  async deleteServiceCenter(id) {
    return api.delete(`/service-centers/${id}`);
  }
};
