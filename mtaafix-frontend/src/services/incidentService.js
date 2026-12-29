import api from './api';

export const incidentService = {
  // Create new incident (JSON or Multipart/Form-data)
  async createIncident(formData) {
    return api.post('/incidents', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
  },

  // Get incidents with filters and pagination
  async getIncidents(params = {}) {
    return api.get('/incidents', { params });
  },

  // Get logged-in citizen reports
  async getMyReports(params = {}) {
    return api.get('/incidents/my-reports', { params });
  },

  // Get incident by tracking number
  async getByTrackingNumber(trackingNumber) {
    return api.get(`/incidents/tracking/${trackingNumber}`);
  },

  // Update incident status (Admin)
  async updateStatus(id, status, notes = '') {
    return api.patch(`/incidents/${id}/status`, { status, notes });
  },

  // Assign departments (Admin)
  async assignDepartments(id, departmentIds) {
    return api.patch(`/incidents/${id}/assign`, { departmentIds });
  },

  // Send admin response to citizen
  async sendResponse(incidentId, message, responseTypeOrOfficial = 'DISPATCH_UPDATE', newStatus = null) {
    const validTypes = ['STATUS_UPDATE', 'PUBLIC_NOTICE', 'DISPATCH_UPDATE', 'CITIZEN_INQUIRY_REPLY'];
    const responseType = typeof responseTypeOrOfficial === 'string' && validTypes.includes(responseTypeOrOfficial)
      ? responseTypeOrOfficial
      : 'DISPATCH_UPDATE';

    const payload = {
      incidentId,
      message: message.trim(),
      responseType
    };

    if (newStatus) {
      payload.newStatus = newStatus;
    }

    return api.post('/responses', payload);
  },

  // Get responses for an incident
  async getResponses(incidentId) {
    return api.get(`/responses/incident/${incidentId}`);
  },

  // Delete incident (Admin only)
  async deleteIncident(id) {
    return api.delete(`/incidents/${id}`);
  }
};
