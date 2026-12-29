import React from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  title = 'Hakuna Taarifa Zilizopatikana',
  description = 'Hakuna ripoti au kumbukumbu zilizopo kwa sasa.',
  action = null,
  icon: Icon = Inbox
}) {
  return (
    <div
      className="card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-12) var(--space-6)',
        textAlign: 'center',
        borderStyle: 'dashed'
      }}
    >
      <div
        style={{
          width: '56px',
          height: '56px',
          borderRadius: '50%',
          backgroundColor: 'var(--color-bg-surface-muted)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--color-text-secondary)',
          marginBottom: 'var(--space-4)'
        }}
      >
        <Icon size={28} />
      </div>
      <h3 style={{ fontSize: 'var(--font-size-lg)', marginBottom: 'var(--space-2)' }}>{title}</h3>
      <p style={{ maxWidth: '420px', color: 'var(--color-text-secondary)', marginBottom: action ? 'var(--space-6)' : 0 }}>
        {description}
      </p>
      {action && <div>{action}</div>}
    </div>
  );
}
