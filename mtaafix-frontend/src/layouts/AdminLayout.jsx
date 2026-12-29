import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/common/Sidebar';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import { Clock, Menu, X } from 'lucide-react';

const PAGE_TITLES = [
  { match: '/admin/incidents', title: 'Incidents', subtitle: 'Inbound queue, verification & dispatch' },
  { match: '/admin/database-media', title: 'Media Vault', subtitle: 'Photos & videos stored in MongoDB' },
  { match: '/admin/departments', title: 'Departments', subtitle: 'Municipal response agencies' },
  { match: '/admin/service-centers', title: 'Service Centers', subtitle: 'Regional depots & stations' },
  { match: '/admin/audit-logs', title: 'Audit Logs', subtitle: 'System & officer activity history' },
  { match: '/admin', title: 'Dashboard', subtitle: 'Overview of incidents, trends & dispatch' }
];

export function AdminLayout() {
  const { isConnected } = useSocket();
  const { user } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedTime = currentTime.toLocaleTimeString('en-GB', {
    timeZone: 'Africa/Dar_es_Salaam',
    hour: '2-digit',
    minute: '2-digit'
  });

  const formattedDate = currentTime.toLocaleDateString('en-GB', {
    timeZone: 'Africa/Dar_es_Salaam',
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });

  const pageMeta =
    PAGE_TITLES.find((p) => (p.match === '/admin' ? location.pathname.startsWith('/admin') : location.pathname.startsWith(p.match))) ||
    PAGE_TITLES[PAGE_TITLES.length - 1];

  return (
    <div
      className="admin-layout-wrapper"
      style={{
        display: 'flex',
        minHeight: '100vh',
        backgroundColor: '#F3F5F4'
      }}
    >
      {/* Forest Green Left Sidebar */}
      <div
        className={`admin-sidebar-container ${mobileMenuOpen ? 'mobile-open' : ''}`}
        style={{
          width: '235px',
          flexShrink: 0,
          zIndex: 1000
        }}
      >
        <Sidebar onCloseMobile={() => setMobileMenuOpen(false)} />
      </div>

      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(20, 32, 30, 0.55)',
            zIndex: 999,
            backdropFilter: 'blur(2px)'
          }}
        />
      )}

      {/* Main Alabaster Content Area */}
      <div
        className="admin-content-area"
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          overflowX: 'hidden',
          backgroundColor: '#F3F5F4'
        }}
      >
        {/* Minimal, Airy Top Bar */}
        <header
          style={{
            height: '64px',
            backgroundColor: '#F3F5F4',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 28px',
            position: 'sticky',
            top: 0,
            zIndex: 200,
            borderBottom: '1px solid #E3E8E6'
          }}
        >
          {/* Left: Mobile toggle + clean Page Title */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="btn btn-icon hide-on-desktop"
              style={{ color: '#2A3F3B', padding: '6px' }}
              aria-label="Toggle Navigation"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

            <div>
              <h1
                style={{
                  fontSize: '20px',
                  fontWeight: 800,
                  color: '#1F302D',
                  margin: 0,
                  letterSpacing: '-0.02em',
                  lineHeight: 1.1
                }}
              >
                {pageMeta.title}
              </h1>
              <div
                className="hide-on-mobile"
                style={{ fontSize: '12px', color: '#6E7F7B', marginTop: '1px' }}
              >
                {pageMeta.subtitle}
              </div>
            </div>
          </div>

          {/* Right: Minimal Status Dot, Date/Time Pill & Initial */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              className="hide-on-mobile"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '999px',
                backgroundColor: '#FFFFFF',
                border: '1px solid #E1E6E4',
                fontSize: '12px',
                color: '#3A4F4B',
                fontWeight: 600
              }}
            >
              <Clock size={13} style={{ color: '#D9A74A' }} />
              <span>{formattedDate}</span>
              <span style={{ color: '#B4C0BC' }}>•</span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formattedTime}</span>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '999px',
                backgroundColor: '#FFFFFF',
                border: '1px solid #E1E6E4',
                fontSize: '11px',
                fontWeight: 700,
                color: isConnected ? '#15803D' : '#B45309'
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  backgroundColor: isConnected ? '#22C55E' : '#F59E0B'
                }}
              />
              <span className="hide-on-mobile">{isConnected ? 'Live' : 'Connecting'}</span>
            </div>

            <div
              title={user?.fullName || user?.username || 'Admin'}
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '50%',
                backgroundColor: '#2A3F3B',
                color: '#E2B456',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '12px',
                fontWeight: 800,
                border: '2px solid #E2B456'
              }}
            >
              {(user?.fullName || user?.username || 'A')[0].toUpperCase()}
            </div>
          </div>
        </header>

        {/* Content Outlet */}
        <main
          style={{
            flex: 1,
            padding: '22px 28px 36px',
            maxWidth: '1560px',
            width: '100%',
            margin: '0 auto',
            boxSizing: 'border-box'
          }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
