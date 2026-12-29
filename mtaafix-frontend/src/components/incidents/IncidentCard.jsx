import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Calendar, Building2, ChevronRight, Image as ImageIcon } from 'lucide-react';
import { StatusBadge, PriorityBadge } from '../common/Badge';
import { INCIDENT_TYPES } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

export function IncidentCard({ incident, basePath = '/app/reports' }) {
  const typeConfig = INCIDENT_TYPES.find((t) => t.id === incident.incidentType) || {
    nameSwahili: incident.incidentType,
    color: '#64748B',
    bg: '#F1F5F9'
  };

  const hasEvidence = incident.evidence && incident.evidence.length > 0;

  return (
    <Link
      to={`${basePath}/${incident.trackingNumber || incident._id}`}
      className="card card-hover"
      style={{
        display: 'block',
        textDecoration: 'none',
        color: 'inherit',
        marginBottom: 'var(--space-3)',
        padding: 'var(--space-4) var(--space-5)',
        borderLeft: `4px solid ${typeConfig.color}`
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '240px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-1)', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: typeConfig.color,
                backgroundColor: typeConfig.bg,
                padding: '2px 8px',
                borderRadius: 'var(--radius-sm)'
              }}
            >
              {typeConfig.nameSwahili}
            </span>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-mono)' }}>
              {incident.trackingNumber}
            </span>
            {hasEvidence && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                <ImageIcon size={12} /> {incident.evidence.length}
              </span>
            )}
          </div>

          <h4 style={{ fontSize: 'var(--font-size-base)', fontWeight: 700, color: 'var(--color-text-dark)', marginBottom: '4px' }}>
            {incident.title}
          </h4>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '6px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <MapPin size={13} style={{ color: 'var(--color-primary-blue)' }} />
              {incident.district ? `${incident.district}, ` : ''}{incident.region || 'Tanzania'}
            </span>

            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Calendar size={13} />
              {formatDate(incident.createdAt || incident.submittedAt)}
            </span>

            {incident.assignedDepartments && incident.assignedDepartments.length > 0 && (
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Building2 size={13} />
                {incident.assignedDepartments[0]?.name || 'Mamlaka Husika'}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
            <StatusBadge status={incident.status} />
            <PriorityBadge priority={incident.priority} />
          </div>
          <ChevronRight size={18} style={{ color: 'var(--color-text-muted)' }} />
        </div>
      </div>
    </Link>
  );
}
