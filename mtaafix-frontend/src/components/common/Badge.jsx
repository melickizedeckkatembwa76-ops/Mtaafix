import React from 'react';
import { INCIDENT_STATUSES, INCIDENT_PRIORITIES } from '../../utils/constants';

export function StatusBadge({ status }) {
  const config = INCIDENT_STATUSES[status] || {
    label: status || 'Haikulikana',
    badgeClass: 'badge-pending'
  };

  return <span className={`badge ${config.badgeClass}`}>{config.label}</span>;
}

export function PriorityBadge({ priority }) {
  const config = INCIDENT_PRIORITIES[priority] || {
    label: priority || 'Kati',
    badgeClass: 'badge-priority-medium'
  };

  return <span className={`badge ${config.badgeClass}`}>{config.label}</span>;
}
