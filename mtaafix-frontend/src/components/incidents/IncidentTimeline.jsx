import React from 'react';
import { CheckCircle2, Clock, AlertCircle, MessageSquare, ShieldCheck, XCircle } from 'lucide-react';
import { formatDate } from '../../utils/formatters';

const STEPS = [
  { key: 'PENDING', label: 'Imepokelewa (Submitted)', desc: 'Ripoti imewasilishwa kwenye mfumo wa MTAAFIX' },
  { key: 'ACKNOWLEDGED', label: 'Imethibitishwa (Acknowledged)', desc: 'Mfumo na wasimamizi wamethibitisha taarifa' },
  { key: 'UNDER_REVIEW', label: 'Inachunguzwa (Under Review)', desc: 'Idara husika inatathmini ukubwa na uharaka' },
  { key: 'IN_PROGRESS', label: 'Inashughulikiwa (In Progress)', desc: 'Timu ya wataalamu iko eneo la tukio au inafanyia kazi' },
  { key: 'RESOLVED', label: 'Imetatuliwa (Resolved)', desc: 'Kazi imekamilika na changamoto imetatuliwa' }
];

export function IncidentTimeline({ incident, responses = [] }) {
  const currentStatus = incident?.status || 'PENDING';
  const isRejected = currentStatus === 'REJECTED';

  const getStepIndex = (status) => {
    return STEPS.findIndex((s) => s.key === status);
  };

  const currentIndex = getStepIndex(currentStatus);

  return (
    <div className="card">
      <h3 className="card-title" style={{ marginBottom: 'var(--space-6)', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Clock size={20} style={{ color: 'var(--color-primary-blue)' }} />
        Mwenendo wa Ripoti (Status Progression)
      </h3>

      {isRejected ? (
        <div
          style={{
            padding: 'var(--space-4)',
            backgroundColor: 'var(--color-danger-bg)',
            border: '1px solid var(--color-danger-border)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 'var(--space-3)',
            marginBottom: 'var(--space-6)'
          }}
        >
          <XCircle size={22} style={{ color: 'var(--color-danger)', flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong style={{ color: 'var(--color-danger)' }}>Ripoti Hii Imekataliwa (Rejected)</strong>
            <p style={{ margin: '4px 0 0', fontSize: 'var(--font-size-sm)', color: '#7F1D1D' }}>
              Ripoti hii haikidhi vigezo au imebainika kuwa si sahihi. Wasimamizi wametoa maelezo hapa chini.
            </p>
          </div>
        </div>
      ) : (
        <div style={{ position: 'relative', paddingLeft: '28px', marginBottom: 'var(--space-6)' }}>
          {/* Vertical connecting line */}
          <div
            style={{
              position: 'absolute',
              left: '11px',
              top: '12px',
              bottom: '12px',
              width: '2px',
              backgroundColor: 'var(--border-color)'
            }}
          />

          {STEPS.map((step, idx) => {
            const isCompleted = idx <= currentIndex;
            const isCurrent = idx === currentIndex;

            return (
              <div
                key={step.key}
                style={{
                  position: 'relative',
                  marginBottom: idx === STEPS.length - 1 ? 0 : 'var(--space-6)'
                }}
              >
                {/* Circle marker */}
                <div
                  style={{
                    position: 'absolute',
                    left: '-28px',
                    top: '2px',
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    backgroundColor: isCompleted
                      ? 'var(--color-success)'
                      : 'var(--color-bg-surface)',
                    border: `2px solid ${isCompleted ? 'var(--color-success)' : 'var(--border-color-dark)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    boxShadow: isCurrent ? '0 0 0 4px rgba(22, 163, 74, 0.2)' : 'none',
                    transition: 'all var(--transition-fast)'
                  }}
                >
                  {isCompleted ? <CheckCircle2 size={14} /> : <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--border-color-dark)' }} />}
                </div>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: 'var(--font-size-sm)',
                        color: isCompleted ? 'var(--color-text-dark)' : 'var(--color-text-muted)'
                      }}
                    >
                      {step.label}
                    </span>
                    {isCurrent && (
                      <span className="badge badge-in_progress" style={{ fontSize: '10px' }}>
                        Hali ya Sasa
                      </span>
                    )}
                  </div>
                  <p style={{ margin: '2px 0 0', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                    {step.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Official Admin Responses section */}
      {responses.length > 0 && (
        <div style={{ borderTop: '1px solid var(--border-color-light)', paddingTop: 'var(--space-5)' }}>
          <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, color: 'var(--color-text-dark)', marginBottom: 'var(--space-3)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MessageSquare size={16} style={{ color: 'var(--color-primary-blue)' }} />
            Majibu Rasmi ya Wasimamizi (Official Responses)
          </h4>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {responses.map((resp, i) => (
              <div
                key={resp._id || i}
                style={{
                  backgroundColor: 'var(--color-bg-surface-muted)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  padding: 'var(--space-3) var(--space-4)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldCheck size={14} style={{ color: 'var(--color-success)' }} />
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text-dark)' }}>
                      {resp.responderId?.fullName || 'Afisa wa MTAAFIX'}
                    </span>
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                    {formatDate(resp.createdAt)}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--color-text-body)' }}>
                  {resp.message}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
