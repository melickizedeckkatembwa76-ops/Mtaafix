import api from './api';

export const departmentService = {
  async getDepartments(params = {}) {
    return api.get('/departments', { params });
  },

  async getDepartment(id) {
    return api.get(`/departments/${id}`);
  },

  async createDepartment(data) {
    return api.post('/departments', data);
  },

  async updateDepartment(id, data) {
    return api.patch(`/departments/${id}`, data);
  },

  async deleteDepartment(id) {
    return api.delete(`/departments/${id}`);
  }
};
