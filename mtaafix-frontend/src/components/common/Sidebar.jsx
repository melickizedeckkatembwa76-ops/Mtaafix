import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  AlertTriangle,
  MapPin,
  Building2,
  Navigation,
  FileClock,
  LogOut,
  ExternalLink,
  Compass,
  Database,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function Sidebar({ onCloseMobile }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const navItems = [
    { label: 'Dashboard', path: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Incidents', path: '/admin/incidents', icon: AlertTriangle },
    { label: 'Media Vault', path: '/admin/database-media', icon: Database },
    { label: 'Departments', path: '/admin/departments', icon: Building2 },
    { label: 'Service Centers', path: '/admin/service-centers', icon: Navigation },
    { label: 'Audit Logs', path: '/admin/audit-logs', icon: FileClock }
  ];

  const displayName = user?.fullName || user?.username || 'Admin Officer';
  const displayEmail = user?.email || 'admin@mtaafix.go.tz';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <aside
      className="admin-sidebar"
      style={{
        backgroundColor: '#2A3F3B',
        color: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '28px 0 22px 16px',
        height: '100%',
        minHeight: '100vh',
        boxSizing: 'border-box',
        position: 'relative'
      }}
    >
      <div>
        {/* Mobile close button */}
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="btn btn-icon hide-on-desktop"
            style={{
              color: '#CBD5E1',
              padding: '6px',
              position: 'absolute',
              top: '12px',
              right: '12px'
            }}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        )}

        {/* Centered Profile Avatar Header (Matches Video Style) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            paddingRight: '16px',
            marginBottom: '30px'
          }}
        >
          <div
            style={{
              width: '72px',
              height: '72px',
              borderRadius: '50%',
              padding: '3px',
              background: 'linear-gradient(135deg, #E2B456 0%, #B88A32 100%)',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.25)',
              marginBottom: '12px'
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                backgroundColor: '#1E2E2B',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                fontWeight: 800,
                color: '#E2B456',
                letterSpacing: '0.5px'
              }}
            >
              {initials || 'AD'}
            </div>
          </div>

          <div
            style={{
              fontSize: '14px',
              fontWeight: 800,
              color: '#FFFFFF',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              maxWidth: '190px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {displayName}
          </div>
          <div
            style={{
              fontSize: '11px',
              color: '#A7B8B4',
              marginTop: '3px',
              maxWidth: '190px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {displayEmail}
          </div>
        </div>

        {/* Clean Navigation Rail */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                onClick={() => onCloseMobile && onCloseMobile()}
                style={({ isActive }) => ({
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '11px 16px',
                  borderRadius: '24px 0 0 24px',
                  color: isActive ? '#223532' : '#C9D5D2',
                  backgroundColor: isActive ? '#F3F5F4' : 'transparent',
                  fontWeight: isActive ? 700 : 500,
                  fontSize: '13px',
                  letterSpacing: '0.01em',
                  transition: 'all 0.18s ease',
                  textDecoration: 'none'
                })}
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      size={17}
                      style={{
                        color: isActive ? '#D9A74A' : '#E2B456',
                        flexShrink: 0
                      }}
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Compact Actions */}
      <div
        style={{
          paddingRight: '16px',
          paddingTop: '16px',
          borderTop: '1px solid rgba(255, 255, 255, 0.1)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}
      >
        {/* Brand mark */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 6px 6px'
          }}
        >
          <span style={{ fontSize: '13px', fontWeight: 900, letterSpacing: '0.02em', color: '#FFFFFF' }}>
            MTAA<span style={{ color: '#E2B456' }}>FIX</span>
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '10px',
              fontWeight: 600,
              color: '#86EFAC'
            }}
          >
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#4ADE80' }} />
            Active
          </span>
        </div>

        <NavLink
          to="/app"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '9px 12px',
            borderRadius: '10px',
            color: '#C9D5D2',
            backgroundColor: 'rgba(255, 255, 255, 0.06)',
            fontSize: '12px',
            fontWeight: 600,
            textDecoration: 'none',
            transition: 'background 0.15s ease'
          }}
        >
          <span>Citizen Portal</span>
          <ExternalLink size={13} />
        </NavLink>

        <button
          onClick={handleLogout}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '9px 12px',
            borderRadius: '10px',
            color: '#FECACA',
            backgroundColor: 'rgba(220, 38, 38, 0.14)',
            border: '1px solid rgba(248, 113, 113, 0.22)',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          <LogOut size={14} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
