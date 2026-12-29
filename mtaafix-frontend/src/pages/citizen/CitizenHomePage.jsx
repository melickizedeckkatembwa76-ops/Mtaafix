import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Flame,
  ShieldAlert,
  Lock,
  Droplets,
  Trash2,
  Car,
  Activity,
  AlertTriangle,
  HelpCircle,
  PlusCircle,
  FileText,
  Clock,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
  Phone
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { incidentService } from '../../services/incidentService';
import { IncidentCard } from '../../components/incidents/IncidentCard';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { INCIDENT_TYPES } from '../../utils/constants';

const ICON_MAP = {
  Flame,
  ShieldAlert,
  Lock,
  Droplets,
  Trash2,
  Car,
  Activity,
  AlertTriangle,
  HelpCircle
};

export function CitizenHomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0
  });
  const [recentReports, setRecentReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCitizenData() {
      try {
        const res = await incidentService.getMyReports({ limit: 5 });
        if (res.success && res.data) {
          const reports = res.data.incidents || [];
          setRecentReports(reports);

          // Calculate real stats from user's reports
          const total = res.meta?.total || reports.length;
          const pending = reports.filter((r) => r.status === 'PENDING' || r.status === 'ACKNOWLEDGED').length;
          const inProgress = reports.filter((r) => r.status === 'IN_PROGRESS' || r.status === 'UNDER_REVIEW').length;
          const resolved = reports.filter((r) => r.status === 'RESOLVED').length;

          setStats({ total, pending, inProgress, resolved });
        }
      } catch (err) {
        console.warn('Could not load citizen stats:', err.message);
      } finally {
        setLoading(false);
      }
    }

    loadCitizenData();
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section
        style={{
          background: 'linear-gradient(135deg, var(--color-primary-navy) 0%, #1A3755 100%)',
          color: 'white',
          borderRadius: 'var(--radius-xl)',
          padding: 'var(--space-10) var(--space-8)',
          marginBottom: 'var(--space-8)',
          boxShadow: 'var(--shadow-md)',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <div style={{ maxWidth: '640px', position: 'relative', zIndex: 2 }}>
          <span
            style={{
              display: 'inline-block',
              backgroundColor: 'rgba(37, 99, 235, 0.3)',
              color: '#93C5FD',
              fontSize: '11px',
              fontWeight: 700,
              padding: '4px 12px',
              borderRadius: 'var(--radius-full)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              marginBottom: 'var(--space-3)'
            }}
          >
            Huduma ya Jamii Tanzania
          </span>

          <h1 style={{ fontSize: 'var(--font-size-4xl)', fontWeight: 800, color: 'white', lineHeight: 1.15, marginBottom: 'var(--space-3)', letterSpacing: '-0.5px' }}>
            Ripoti Leo. <span style={{ color: '#60A5FA' }}>Boresha Kesho.</span>
          </h1>

          <p style={{ fontSize: 'var(--font-size-base)', color: 'rgba(255, 255, 255, 0.85)', lineHeight: 1.6, marginBottom: 'var(--space-6)' }}>
            Karibu {user?.fullName || 'Mwananchi'}. Tuma taarifa za miundombinu iliyoharibika, uvujaji wa maji, moto, au changamoto za usalama mtaani kwako kwa sekunde chache.
          </p>

          <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <Link
              to="/app/report/new"
              className="btn btn-primary btn-lg"
              style={{
                backgroundColor: 'var(--color-primary-blue)',
                padding: '0.875rem 2rem',
                fontSize: 'var(--font-size-base)',
                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.4)'
              }}
            >
              <PlusCircle size={20} />
              <span>Ripoti Tukio Sasa (Report Incident)</span>
            </Link>

            <Link
              to="/app/reports"
              className="btn btn-secondary btn-lg"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                color: 'white',
                borderColor: 'rgba(255, 255, 255, 0.2)'
              }}
            >
              <FileText size={18} />
              <span>Ripoti Zangu</span>
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Stats Cards */}
      <section style={{ marginBottom: 'var(--space-8)' }}>
        {loading ? (
          <CardSkeleton count={4} />
        ) : (
          <div className="grid-4" style={{ gap: 'var(--space-4)' }}>
            <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-primary-blue-light)', color: 'var(--color-primary-blue)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <TrendingUp size={24} />
              </div>
              <div>
                <div style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, color: 'var(--color-text-dark)' }}>{stats.total}</div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Ripoti Zangu Zote</div>
              </div>
            </div>

            <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--status-pending-bg)', color: '#B45309', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Clock size={24} />
              </div>
              <div>
                <div style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, color: 'var(--color-text-dark)' }}>{stats.pending}</div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Zinazosubiri (Pending)</div>
              </div>
            </div>

            <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--status-in-progress-bg)', color: '#0E7490', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Activity size={24} />
              </div>
              <div>
                <div style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, color: 'var(--color-text-dark)' }}>{stats.inProgress}</div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Zinazoshughulikiwa</div>
              </div>
            </div>

            <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--status-resolved-bg)', color: '#15803D', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircle2 size={24} />
              </div>
              <div>
                <div style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, color: 'var(--color-text-dark)' }}>{stats.resolved}</div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Zilizotatuliwa (Resolved)</div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Quick Report Categories */}
      <section style={{ marginBottom: 'var(--space-8)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-4)' }}>
          <div>
            <h2 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 800, color: 'var(--color-text-dark)' }}>
              Ripoti Haraka kwa Kitengo (Quick Categories)
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
              Bofya aina ya changamoto uliyoiona ili kuanza ripoti mara moja:
            </p>
          </div>
        </div>

        <div className="grid-3" style={{ gap: 'var(--space-4)' }}>
          {INCIDENT_TYPES.map((type) => {
            const Icon = ICON_MAP[type.icon] || AlertTriangle;
            return (
              <div
                key={type.id}
                onClick={() => navigate(`/app/report/new?type=${type.id}`)}
                className="card card-hover"
                style={{
                  cursor: 'pointer',
                  padding: 'var(--space-5)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 'var(--space-3)'
                }}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: type.bg,
                    color: type.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <Icon size={22} />
                </div>
                <div>
                  <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, color: 'var(--color-text-dark)', marginBottom: '2px' }}>
                    {type.nameSwahili}
                  </h4>
                  <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.4 }}>
                    {type.description}
                  </p>
                  <span style={{ fontSize: '11px', color: 'var(--color-primary-blue)', fontWeight: 600, display: 'inline-block', marginTop: '6px' }}>
                    Ripoti sasa &rarr;
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Reports section */}
      {recentReports.length > 0 && (
        <section style={{ marginBottom: 'var(--space-8)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-4)' }}>
            <h2 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 800, color: 'var(--color-text-dark)' }}>
              Ripoti Zako za Hivi Karibuni
            </h2>
            <Link to="/app/reports" className="btn btn-secondary btn-sm">
              <span>Tazama Zote</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div>
            {recentReports.map((inc) => (
              <IncidentCard key={inc._id} incident={inc} basePath="/app/reports" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
