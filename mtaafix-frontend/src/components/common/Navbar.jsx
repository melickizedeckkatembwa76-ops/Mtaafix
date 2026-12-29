import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ShieldAlert,
  Bell,
  User,
  LogOut,
  Menu,
  X,
  PlusCircle,
  FileText,
  MapPin,
  LayoutDashboard
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useGeolocation } from '../../context/GeolocationContext';

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { geoDetails } = useGeolocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  return (
    <header
      style={{
        backgroundColor: 'var(--color-bg-surface)',
        borderBottom: '1px solid var(--border-color)',
        position: 'sticky',
        top: 0,
        zIndex: 'var(--z-header)',
        boxShadow: 'var(--shadow-xs)'
      }}
    >
      <div
        style={{
          maxWidth: '1280px',
          margin: '0 auto',
          padding: '0 var(--space-6)',
          height: '70px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-4)'
        }}
      >
        {/* Brand / Logo */}
        <Link to={isAdmin ? '/admin' : '/app'} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-primary-navy)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-primary-blue)'
            }}
          >
            <ShieldAlert size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '2px' }}>
              <span style={{ fontSize: 'var(--font-size-xl)', fontWeight: 800, color: 'var(--color-primary-navy)', letterSpacing: '-0.5px' }}>
                MTAA<span style={{ color: 'var(--color-primary-blue)' }}>FIX</span>
              </span>
            </div>
            <span
              className="hide-on-mobile"
              style={{ fontSize: '10px', color: 'var(--color-text-secondary)', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}
            >
              Ripoti Leo. Boresha Kesho.
            </span>
          </div>
        </Link>

        {/* Location Pill (Desktop) */}
        {geoDetails.region && (
          <div
            className="hide-on-mobile"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              backgroundColor: 'var(--color-bg-surface-muted)',
              borderRadius: 'var(--radius-full)',
              fontSize: 'var(--font-size-xs)',
              color: 'var(--color-text-dark)',
              fontWeight: 600,
              border: '1px solid var(--border-color-light)'
            }}
          >
            <MapPin size={13} style={{ color: 'var(--color-primary-blue)' }} />
            <span>{geoDetails.ward ? `${geoDetails.ward}, ` : ''}{geoDetails.region}</span>
          </div>
        )}

        {/* Desktop Navigation Links */}
        <nav className="hide-on-mobile" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          {isAuthenticated ? (
            <>
              {isAdmin ? (
                <Link
                  to="/admin"
                  className={`btn ${isActive('/admin') ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                >
                  <LayoutDashboard size={15} />
                  Dashibodi ya Admin
                </Link>
              ) : (
                <>
                  <Link
                    to="/app"
                    style={{
                      padding: '8px 12px',
                      fontSize: 'var(--font-size-sm)',
                      fontWeight: 600,
                      color: isActive('/app') ? 'var(--color-primary-blue)' : 'var(--color-text-body)',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: isActive('/app') ? 'var(--color-primary-blue-light)' : 'transparent'
                    }}
                  >
                    Nyumbani
                  </Link>

                  <Link
                    to="/app/reports"
                    style={{
                      padding: '8px 12px',
                      fontSize: 'var(--font-size-sm)',
                      fontWeight: 600,
                      color: isActive('/app/reports') ? 'var(--color-primary-blue)' : 'var(--color-text-body)',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: isActive('/app/reports') ? 'var(--color-primary-blue-light)' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <FileText size={16} />
                    Ripoti Zangu
                  </Link>

                  <Link
                    to="/app/report/new"
                    className="btn btn-primary btn-sm"
                    style={{ marginLeft: 'var(--space-2)' }}
                  >
                    <PlusCircle size={15} />
                    Ripoti Tukio
                  </Link>
                </>
              )}

              {/* Notifications */}
              <Link
                to={isAdmin ? '/admin/notifications' : '/app/notifications'}
                className="btn-icon"
                title="Taarifa"
                style={{ position: 'relative' }}
              >
                <Bell size={18} />
              </Link>

              {/* User badge & logout */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'var(--space-2)', paddingLeft: 'var(--space-2)', borderLeft: '1px solid var(--border-color)' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--color-primary-navy-light)',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '12px'
                  }}
                  title={user?.fullName || user?.username}
                >
                  {(user?.fullName || user?.username || 'U')[0].toUpperCase()}
                </div>

                <button
                  onClick={handleLogout}
                  className="btn-icon"
                  title="Toka (Logout)"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <LogOut size={16} />
                </button>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <Link to="/login" className="btn btn-secondary btn-sm">
                Ingia (Login)
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Jiunge (Register)
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile menu button */}
        <button
          className="show-on-mobile btn-icon"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Fungua Menyu"
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div
          className="show-on-mobile"
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            borderBottom: '1px solid var(--border-color)',
            padding: 'var(--space-4) var(--space-6)',
            boxShadow: 'var(--shadow-md)'
          }}
        >
          {isAuthenticated ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <div style={{ paddingBottom: 'var(--space-2)', borderBottom: '1px solid var(--border-color-light)' }}>
                <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>Umeingia kama:</span>
                <div style={{ fontWeight: 700, color: 'var(--color-text-dark)' }}>{user?.fullName || user?.username}</div>
                <span className="badge badge-acknowledged" style={{ marginTop: '4px' }}>{user?.role}</span>
              </div>

              {!isAdmin && (
                <>
                  <Link
                    to="/app"
                    onClick={() => setMobileMenuOpen(false)}
                    style={{ padding: '8px 0', fontWeight: 600, color: 'var(--color-text-dark)' }}
                  >
                    Nyumbani
                  </Link>
                  <Link
                    to="/app/reports"
                    onClick={() => setMobileMenuOpen(false)}
                    style={{ padding: '8px 0', fontWeight: 600, color: 'var(--color-text-dark)' }}
                  >
                    Ripoti Zangu
                  </Link>
                  <Link
                    to="/app/report/new"
                    onClick={() => setMobileMenuOpen(false)}
                    className="btn btn-primary"
                    style={{ width: '100%', marginTop: 'var(--space-2)' }}
                  >
                    <PlusCircle size={16} />
                    Ripoti Tukio Sasa
                  </Link>
                </>
              )}

              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                >
                  <LayoutDashboard size={16} />
                  Dashibodi Kuu ya Admin
                </Link>
              )}

              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="btn btn-secondary"
                style={{ width: '100%', marginTop: 'var(--space-2)' }}
              >
                <LogOut size={16} />
                Toka Kwenye Mfumo (Logout)
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="btn btn-secondary" style={{ width: '100%' }}>
                Ingia (Login)
              </Link>
              <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="btn btn-primary" style={{ width: '100%' }}>
                Jiunge (Register)
              </Link>
              <Link to="/admin/login" onClick={() => setMobileMenuOpen(false)} style={{ textAlign: 'center', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: 'var(--space-2)' }}>
                Mlango wa Wasimamizi (Admin Portal)
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
