import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Sparkles,
  Server,
  Terminal,
  Activity,
  Layers
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

export function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const { adminLogin, user, isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleQuickAdmin = () => {
    setEmail('admin@mtaafix.go.tz');
    setPassword('admin123');
    setErrorMsg('');
    toast('Taarifa za Msimamizi (Admin) zimewekwa tayari!', { icon: '🛡️' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg('Tafadhali jaza barua pepe ya msimamizi na nenosiri la mfumo.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await adminLogin(email.trim(), password);
      if (res.success) {
        toast.success(`Karibu kwenye Dashibodi Kuu ya Msimamizi, ${res.user?.fullName || 'Admin'}!`);
        navigate('/admin/overview', { replace: true });
      } else {
        setErrorMsg(res.message || 'Taarifa za msimamizi si sahihi au huna kibali cha ngazi hii.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Hitilafu ya kufungua dashibodi ya msimamizi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        backgroundColor: '#090D16',
        fontFamily: 'var(--font-family-sans)'
      }}
    >
      {/* LEFT SIDE: Operations Radar & Emergency Grid Info (Desktop) */}
      <div
        className="hide-on-mobile"
        style={{
          flex: '1 1 50%',
          background: 'linear-gradient(145deg, #050B14 0%, #0B1728 50%, #0E2442 100%)',
          padding: 'var(--space-10) var(--space-12)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          overflow: 'hidden',
          borderRight: '1px solid rgba(255, 255, 255, 0.08)'
        }}
      >
        {/* Glow lights */}
        <div
          style={{
            position: 'absolute',
            top: '-100px',
            left: '-100px',
            width: '400px',
            height: '400px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(59, 130, 246, 0.22) 0%, transparent 70%)',
            pointerEvents: 'none'
          }}
        />

        {/* Top Header */}
        <div style={{ position: 'relative', zIndex: 2 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '999px',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              marginBottom: 'var(--space-6)'
            }}
          >
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#EF4444' }} />
            <span
              style={{
                fontSize: '11px',
                fontWeight: 800,
                color: '#F87171',
                letterSpacing: '0.08em',
                textTransform: 'uppercase'
              }}
            >
              Restricted Operations Gateway • Tier-1 Authorization
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: 'var(--space-4)' }}>
            <div
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '14px',
                backgroundColor: '#2563EB',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                boxShadow: '0 8px 24px rgba(37, 99, 235, 0.45)'
              }}
            >
              <ShieldCheck size={32} />
            </div>
            <div>
              <div style={{ fontSize: '28px', fontWeight: 900, color: '#FFFFFF', letterSpacing: '-0.5px' }}>
                MTAA<span style={{ color: '#38BDF8' }}>FIX</span> <span style={{ fontSize: '18px', color: '#93C5FD', fontWeight: 600 }}>ADMIN</span>
              </div>
              <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600, letterSpacing: '0.08em' }}>
                COMMAND & CONTROL DISPATCH CENTER
              </div>
            </div>
          </div>

          <p style={{ color: '#94A3B8', fontSize: '14px', lineHeight: 1.6, maxWidth: '440px' }}>
            Kitovu cha uratibu wa matukio ya dharura, mgawanyo wa kazi kwa vikosi vya TARURA, DAWASA na TANESCO,
            pamoja na uchunguzi wa GPS na picha za MongoDB.
          </p>
        </div>

        {/* Tactical Terminal Feed Preview */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
            padding: '16px',
            fontFamily: 'var(--font-family-mono, monospace)',
            fontSize: '12px',
            color: '#A5B4FC'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#E2E8F0' }}>
              <Terminal size={14} />
              <span>LIVE_DISPATCH_DAEMON</span>
            </div>
            <span style={{ color: '#34D399', fontSize: '10px' }}>ONLINE [HTTP 200]</span>
          </div>
          <div style={{ lineHeight: 1.6, color: '#94A3B8' }}>
            <div>&gt; MongoDB Cluster: <span style={{ color: '#34D399' }}>CONNECTED</span></div>
            <div>&gt; ML Geocoding Engine: <span style={{ color: '#38BDF8' }}>PORT 8001 ACTIVE</span></div>
            <div>&gt; WhatsApp Dispatch Webhook: <span style={{ color: '#FBBF24' }}>READY</span></div>
            <div>&gt; Incident Queue: <span style={{ color: '#F43F5E' }}>SECURE ACCESS REQUIRED</span></div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            paddingTop: 'var(--space-4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: '#64748B'
          }}
        >
          <span>MTAAFIX Sovereign Infrastructure v2.4</span>
          <span>Dar es Salaam Regional Command</span>
        </div>
      </div>

      {/* RIGHT SIDE: Admin Authentication Console */}
      <div
        style={{
          flex: '1 1 50%',
          backgroundColor: '#0F172A',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 'var(--space-8) var(--space-6)',
          overflowY: 'auto'
        }}
      >
        <div style={{ maxWidth: '420px', width: '100%' }}>
          {/* Back to Citizen Login Link */}
          <div style={{ marginBottom: 'var(--space-6)' }}>
            <Link
              to="/login"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '13px',
                fontWeight: 600,
                color: '#94A3B8',
                textDecoration: 'none'
              }}
            >
              <ArrowLeft size={16} />
              <span>Rudi Kwenye Mlango wa Raia (Citizen Login)</span>
            </Link>
          </div>

          {/* Form Header */}
          <div style={{ marginBottom: 'var(--space-6)' }}>
            <span
              style={{
                display: 'inline-block',
                fontSize: '11px',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: '#EF4444',
                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                padding: '4px 10px',
                borderRadius: '999px',
                marginBottom: '8px'
              }}
            >
              Kibali cha Msimamizi
            </span>
            <h2
              style={{
                fontSize: '26px',
                fontWeight: 800,
                color: '#FFFFFF',
                letterSpacing: '-0.02em',
                lineHeight: 1.2
              }}
            >
              Ingia Kama Msimamizi
            </h2>
            <p style={{ fontSize: '13px', color: '#94A3B8', marginTop: '6px' }}>
              Ukurasa huu unaruhusu watumishi na wasimamizi wa mifumo ya mkoa pekee.
            </p>
          </div>

          {/* Citizen Alert if logged in as normal user */}
          {isAuthenticated && !isAdmin && (
            <div
              style={{
                backgroundColor: 'rgba(59, 130, 246, 0.15)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                borderRadius: '10px',
                padding: '12px 14px',
                marginBottom: 'var(--space-4)',
                color: '#93C5FD',
                fontSize: '13px',
                lineHeight: 1.5
              }}
            >
              Umeingia sasa kama raia (<strong>{user?.fullName || user?.email}</strong>). Ili kufungua dashibodi ya
              Admin, weka taarifa za msimamizi hapa chini:
            </div>
          )}

          {/* 1-Click Fill Demo Admin */}
          <div
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '10px',
              padding: '12px 14px',
              marginBottom: 'var(--space-5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#E2E8F0' }}>
                Akaunti ya Mfano (Demo Admin):
              </div>
              <div style={{ fontSize: '11px', color: '#94A3B8' }}>
                admin@mtaafix.go.tz • admin123
              </div>
            </div>
            <button
              type="button"
              onClick={handleQuickAdmin}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: 'rgba(37, 99, 235, 0.3)',
                border: '1px solid rgba(37, 99, 235, 0.6)',
                borderRadius: '6px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 600,
                color: '#93C5FD',
                cursor: 'pointer'
              }}
            >
              <Sparkles size={13} />
              <span>Jaza Haraka</span>
            </button>
          </div>

          {/* Error Callout */}
          {errorMsg && (
            <div
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                borderRadius: '10px',
                padding: '12px 14px',
                marginBottom: 'var(--space-5)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                color: '#FCA5A5',
                fontSize: '13px'
              }}
            >
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit}>
            {/* Admin Email */}
            <div className="form-group" style={{ marginBottom: 'var(--space-4)' }}>
              <label
                className="form-label"
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#E2E8F0',
                  marginBottom: '6px',
                  display: 'block'
                }}
              >
                Barua Pepe ya Msimamizi (Admin Email)
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="email"
                  className="form-input"
                  style={{
                    paddingLeft: '40px',
                    height: '46px',
                    borderRadius: '10px',
                    border: '1.5px solid #334155',
                    fontSize: '14px',
                    backgroundColor: '#1E293B',
                    color: '#FFFFFF',
                    width: '100%',
                    boxSizing: 'border-box'
                  }}
                  placeholder="admin@mtaafix.go.tz"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
                <Mail
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#94A3B8',
                    pointerEvents: 'none'
                  }}
                />
              </div>
            </div>

            {/* Master Password */}
            <div className="form-group" style={{ marginBottom: 'var(--space-6)' }}>
              <label
                className="form-label"
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#E2E8F0',
                  marginBottom: '6px',
                  display: 'block'
                }}
              >
                Nenosiri Kuu (Master Password)
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  style={{
                    paddingLeft: '40px',
                    paddingRight: '40px',
                    height: '46px',
                    borderRadius: '10px',
                    border: '1.5px solid #334155',
                    fontSize: '14px',
                    backgroundColor: '#1E293B',
                    color: '#FFFFFF',
                    width: '100%',
                    boxSizing: 'border-box'
                  }}
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <Lock
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#94A3B8',
                    pointerEvents: 'none'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: '#94A3B8',
                    cursor: 'pointer'
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                height: '48px',
                backgroundColor: '#2563EB',
                backgroundImage: 'linear-gradient(180deg, #3B82F6 0%, #1D4ED8 100%)',
                color: '#FFFFFF',
                borderRadius: '10px',
                fontWeight: 700,
                fontSize: '15px',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                cursor: loading ? 'not-allowed' : 'pointer',
                boxShadow: '0 4px 16px rgba(37, 99, 235, 0.4)',
                transition: 'all 0.2s ease',
                opacity: loading ? 0.75 : 1
              }}
            >
              <span>{loading ? 'Inathibitisha Kibali cha Usimamizi...' : 'Fungua Dashibodi ya Admin'}</span>
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
