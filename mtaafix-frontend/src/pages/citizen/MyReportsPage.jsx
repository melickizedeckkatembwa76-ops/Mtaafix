import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Search, Filter, FileText } from 'lucide-react';
import { incidentService } from '../../services/incidentService';
import { IncidentCard } from '../../components/incidents/IncidentCard';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

const STATUS_FILTERS = [
  { label: 'Zote', value: '' },
  { label: 'Zinazosubiri', value: 'PENDING' },
  { label: 'Zinazochunguzwa', value: 'UNDER_REVIEW' },
  { label: 'Zinazoshughulikiwa', value: 'IN_PROGRESS' },
  { label: 'Zilizotatuliwa', value: 'RESOLVED' },
  { label: 'Zilizokataliwa', value: 'REJECTED' }
];

export function MyReportsPage() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    async function fetchReports() {
      setLoading(true);
      try {
        const params = {};
        if (selectedStatus) params.status = selectedStatus;
        if (searchQuery.trim()) params.search = searchQuery.trim();

        const res = await incidentService.getMyReports(params);
        if (res.success && res.data) {
          setIncidents(res.data.incidents || []);
        }
      } catch (err) {
        console.warn('Error loading reports:', err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchReports();
  }, [selectedStatus, searchQuery]);

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <div>
          <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, color: 'var(--color-primary-navy)' }}>
            Ripoti Zangu (My Reports)
          </h1>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', margin: '2px 0 0' }}>
            Fuatilia matukio uliyowasilisha na hatua zinazochukuliwa na serikali na mamlaka husika
          </p>
        </div>

        <Link to="/app/report/new" className="btn btn-primary">
          <PlusCircle size={16} />
          <span>Wasilisha Ripoti Mpya</span>
        </Link>
      </div>

      {/* Filters & Search */}
      <div className="card" style={{ padding: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-4)' }}>
          {/* Status Buttons */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                onClick={() => setSelectedStatus(f.value)}
                className="btn btn-sm"
                style={{
                  backgroundColor: selectedStatus === f.value ? 'var(--color-primary-blue)' : 'var(--color-bg-surface-muted)',
                  color: selectedStatus === f.value ? 'white' : 'var(--color-text-body)',
                  fontWeight: selectedStatus === f.value ? 700 : 500
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Search bar */}
          <div style={{ position: 'relative', minWidth: '240px', flex: '1 1 240px', maxWidth: '360px' }}>
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: '36px' }}
              placeholder="Tafuta namba au jina la tukio..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
          </div>
        </div>
      </div>

      {/* Incident List */}
      {loading ? (
        <TableSkeleton rows={4} />
      ) : incidents.length === 0 ? (
        <EmptyState
          title="Hakuna Ripoti Zilizopatikana"
          description={selectedStatus ? "Hakuna ripoti zenye hadhi hii kwa sasa." : "Hujawahi kuripoti tukio lolote kwenye mfumo wa MTAAFIX."}
          action={
            <Link to="/app/report/new" className="btn btn-primary">
              <PlusCircle size={16} />
              <span>Anza kwa Kuripoti Tukio</span>
            </Link>
          }
        />
      ) : (
        <div>
          {incidents.map((incident) => (
            <IncidentCard key={incident._id} incident={incident} basePath="/app/reports" />
          ))}
        </div>
      )}
    </div>
  );
}
