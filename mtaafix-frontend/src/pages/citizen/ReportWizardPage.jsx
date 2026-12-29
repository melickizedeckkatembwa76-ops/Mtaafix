import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { IncidentWizard } from '../../components/incidents/IncidentWizard';

export function ReportWizardPage() {
  const [searchParams] = useSearchParams();
  const initialType = searchParams.get('type') || null;

  return (
    <div>
      <div style={{ marginBottom: 'var(--space-6)', textAlign: 'center' }}>
        <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, color: 'var(--color-primary-navy)' }}>
          Ripoti Tukio au Changamoto ya Miundombinu
        </h1>
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
          Fuata hatua 5 hapa chini ili kutoa taarifa sahihi zitakazomfikia mhusika haraka iwezekanavyo
        </p>
      </div>

      <IncidentWizard initialType={initialType} />
    </div>
  );
}
