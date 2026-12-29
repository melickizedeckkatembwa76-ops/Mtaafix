import api from './api';

export const dashboardService = {
  async getOverview() {
    return api.get('/admin/dashboard/overview');
  },

  async getIncidentsByCategory() {
    return api.get('/admin/dashboard/incidents-by-category');
  },

  async getIncidentsByRegion() {
    return api.get('/admin/dashboard/incidents-by-region');
  },

  async getRecentIncidents() {
    return api.get('/admin/dashboard/recent-incidents');
  },

  async getAuditLogs(params = {}) {
    return api.get('/admin/dashboard/audit-logs', { params });
  }
};
