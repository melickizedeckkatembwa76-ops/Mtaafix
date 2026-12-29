import React from 'react';

export function CardSkeleton({ count = 3 }) {
  return (
    <div className="grid-3" style={{ marginBottom: 'var(--space-6)' }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card">
          <div className="skeleton" style={{ height: '24px', width: '40%', marginBottom: '12px' }} />
          <div className="skeleton" style={{ height: '36px', width: '70%', marginBottom: '16px' }} />
          <div className="skeleton" style={{ height: '16px', width: '90%' }} />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="table-container" style={{ padding: 'var(--space-4)' }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="skeleton"
          style={{ height: '40px', width: '100%', marginBottom: '8px', borderRadius: 'var(--radius-sm)' }}
        />
      ))}
    </div>
  );
}
