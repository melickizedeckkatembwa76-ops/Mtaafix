import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldAlert,
  ShieldCheck,
  ArrowRight,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  MapPin,
  Zap,
  Activity,
  PhoneCall,
  Flame
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

export function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleQuickDemo = (type) => {
    if (type === 'citizen') {
      setIdentifier('juma@example.com');
      setPassword('password123');
      setErrorMsg('');
      toast('Taarifa za majaribio za Mwananchi (Juma) zimewekwa!', { icon: '👤' });
    } else if (type === 'admin') {
      setIdentifier('admin@mtaafix.go.tz');
      setPassword('admin123');
      setErrorMsg('');
      toast('Taarifa za Msimamizi (Admin) zimewekwa!', { icon: '🛡️' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setErrorMsg('Tafadhali jaza barua pepe au jina la mtumiaji, na nenosiri lako.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await login(identifier.trim(), password);
      if (res.success) {
        toast.success(`Karibu tena, ${res.user?.fullName || res.user?.username || 'Mwananchi'}!`);
        if (res.user?.role === 'ADMIN') {
          navigate('/admin');
        } else {
          navigate('/app');
        }
      } else {
        setErrorMsg(res.message || 'Barua pepe au nenosiri si sahihi. Tafadhali jaribu tena.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Hitilafu ya mtandao wakati wa kuingia kwenye mfumo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        backgroundColor: '#0F172A',
        fontFamily: 'var(--font-family-sans)'
      }}
    >
      {/* LEFT SIDE: Brand Showcase & Civic Operations Intelligence (Desktop / Large Screens) */}
      <div
        className="hide-on-mobile"
        style={{
          flex: '1 1 50%',
          background: 'linear-gradient(145deg, #0A1624 0%, #0F253E 50%, #15395B 100%)',
          padding: 'var(--space-10) var(--space-12)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          overflow: 'hidden',
          borderRight: '1px solid rgba(255, 255, 255, 0.08)'
        }}
      >
        {/* Ambient background glow accents */}
        <div
          style={{
            position: 'absolute',
            top: '-120px',
            left: '-100px',
            width: '380px',
            height: '380px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(37, 99, 235, 0.28) 0%, transparent 70%)',
            pointerEvents: 'none'
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: '-100px',
            right: '-100px',
            width: '420px',
            height: '420px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(16, 185, 129, 0.18) 0%, transparent 70%)',
            pointerEvents: 'none'
          }}
        />

        {/* Top: Official Sovereign Civic Header */}
        <div style={{ position: 'relative', zIndex: 2 }}>
          {/* National Identity Pill */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '999px',
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              backdropFilter: 'blur(10px)',
              marginBottom: 'var(--space-6)'
            }}
          >
            <span style={{ fontSize: '14px' }}>🇹🇿</span>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#93C5FD',
                letterSpacing: '0.08em',
                textTransform: 'uppercase'
              }}
            >
              Jamhuri ya Muungano wa Tanzania • Mfumo wa Taarifa za Miundombinu
            </span>
          </div>

          {/* Large Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: 'var(--space-3)' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                backgroundColor: 'var(--color-primary-blue)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                boxShadow: '0 8px 20px rgba(37, 99, 235, 0.45)'
              }}
            >
              <ShieldAlert size={28} />
            </div>
            <div>
              <div
                style={{
                  fontSize: '28px',
                  fontWeight: 900,
                  letterSpacing: '-0.5px',
                  color: '#FFFFFF',
                  lineHeight: 1.1
                }}
              >
                MTAA<span style={{ color: '#38BDF8' }}>FIX</span>
              </div>
              <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600, letterSpacing: '0.05em' }}>
                CIVIC REPORTING & OPERATIONS NETWORK
              </div>
            </div>
          </div>

          <p
            style={{
              color: '#CBD5E1',
              fontSize: 'var(--font-size-base)',
              lineHeight: 1.6,
              maxWidth: '460px',
              marginTop: 'var(--space-4)'
            }}
          >
            Unganisha jamii yako moja kwa moja na wahandisi wa halmashauri. Ripoti barabara zilizoharibika, maji
            yanayovuja, na nyaya za umeme kwa sekunde chache ukitumia picha na eneo halisi.
          </p>
        </div>

        {/* Middle: Live Operational Impact Grid */}
        <div style={{ position: 'relative', zIndex: 2, margin: 'var(--space-8) 0' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 800,
              color: '#64748B',
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              marginBottom: 'var(--space-3)'
            }}
          >
            Ufanisi wa Mfumo Katika Mitaa (Live Metrics)
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: 'var(--space-3)'
            }}
          >
            <div
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '14px',
                backdropFilter: 'blur(8px)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#34D399', marginBottom: '4px' }}>
                <CheckCircle2 size={16} />
                <span style={{ fontSize: '18px', fontWeight: 800, color: '#FFFFFF' }}>12,450+</span>
              </div>
              <div style={{ fontSize: '12px', color: '#94A3B8' }}>Matukio Yaliyotatuliwa</div>
            </div>

            <div
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '14px',
                backdropFilter: 'blur(8px)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#38BDF8', marginBottom: '4px' }}>
                <Zap size={16} />
                <span style={{ fontSize: '18px', fontWeight: 800, color: '#FFFFFF' }}>&lt; 45 min</span>
              </div>
              <div style={{ fontSize: '12px', color: '#94A3B8' }}>Muda wa Kwanza wa Mwitikio</div>
            </div>

            <div
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '14px',
                backdropFilter: 'blur(8px)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#FBBF24', marginBottom: '4px' }}>
                <MapPin size={16} />
                <span style={{ fontSize: '18px', fontWeight: 800, color: '#FFFFFF' }}>100% Geotag</span>
              </div>
              <div style={{ fontSize: '12px', color: '#94A3B8' }}>Usahihi wa Ramani & Picha</div>
            </div>

            <div
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '14px',
                backdropFilter: 'blur(8px)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#A78BFA', marginBottom: '4px' }}>
                <Activity size={16} />
                <span style={{ fontSize: '18px', fontWeight: 800, color: '#FFFFFF' }}>24/7 Live</span>
              </div>
              <div style={{ fontSize: '12px', color: '#94A3B8' }}>Mwitikio wa Vikosi vya Dharura</div>
            </div>
          </div>

          {/* Testimonial Quote Banner */}
          <div
            style={{
              marginTop: 'var(--space-6)',
              padding: '16px',
              backgroundColor: 'rgba(37, 99, 235, 0.1)',
              border: '1px solid rgba(37, 99, 235, 0.25)',
              borderRadius: '12px',
              display: 'flex',
              gap: '12px',
              alignItems: 'flex-start'
            }}
          >
            <Sparkles size={20} style={{ color: '#60A5FA', flexShrink: 0, marginTop: '2px' }} />
            <div style={{ fontSize: '12px', color: '#CBD5E1', lineHeight: 1.5 }}>
              <em style={{ fontStyle: 'italic', display: 'block', marginBottom: '4px' }}>
                "Mfumo huu ulinisaidia kuripoti bomba lililopasuka mtaani kwetu Kariakoo. Ndani ya saa mbili kikosi cha DAWASA kilikuwa kimeshafika kurekebisha."
              </em>
              <strong style={{ color: '#93C5FD' }}>— Juma B. (Mwananchi, Dar es Salaam)</strong>
            </div>
          </div>
        </div>

        {/* Bottom Trust & Compliance */}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldCheck size={14} style={{ color: '#34D399' }} />
            <span>256-Bit SSL Encryption • Ulinzi wa Faragha</span>
          </div>
          <div>MTAAFIX v2.4 (Enterprise)</div>
        </div>
      </div>

      {/* RIGHT SIDE: High-Performance Authentication Console */}
      <div
        style={{
          flex: '1 1 50%',
          backgroundColor: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 'var(--space-8) var(--space-6)',
          overflowY: 'auto'
        }}
      >
        <div style={{ maxWidth: '440px', width: '100%' }}>
          {/* Mobile Top Brand Header (Visible only on mobile/tablet) */}
          <div
            className="show-on-mobile"
            style={{ textAlign: 'center', marginBottom: 'var(--space-6)' }}
          >
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '12px',
                backgroundColor: 'var(--color-primary-navy)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#38BDF8',
                marginBottom: '8px',
                boxShadow: 'var(--shadow-sm)'
              }}
            >
              <ShieldAlert size={26} />
            </div>
            <h1 style={{ fontSize: '24px', fontWeight: 900, color: 'var(--color-primary-navy)', margin: 0 }}>
              MTAA<span style={{ color: 'var(--color-primary-blue)' }}>FIX</span>
            </h1>
            <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
              Mfumo wa Taarifa za Miundombinu
            </p>
          </div>

          {/* Form Header */}
          <div style={{ marginBottom: 'var(--space-6)' }}>
            <span
              style={{
                display: 'inline-block',
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'var(--color-primary-blue)',
                backgroundColor: '#EFF6FF',
                padding: '4px 10px',
                borderRadius: '999px',
                marginBottom: '8px'
              }}
            >
              Citizen & Staff Portal
            </span>
            <h2
              style={{
                fontSize: '26px',
                fontWeight: 800,
                color: '#0F172A',
                letterSpacing: '-0.02em',
                lineHeight: 1.2
              }}
            >
              Karibu Kwenye Mfumo
            </h2>
            <p style={{ fontSize: '13px', color: '#64748B', marginTop: '6px', lineHeight: 1.5 }}>
              Weka barua pepe au jina lako la mtumiaji ili kuingia kwenye akaunti yako.
            </p>
          </div>

          {/* 1-Click Quick Demo Presets */}
          <div
            style={{
              backgroundColor: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '12px',
              padding: '12px 14px',
              marginBottom: 'var(--space-6)'
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#64748B',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                marginBottom: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <span>Majaribio ya Haraka (1-Click Demo Fill):</span>
              <span style={{ fontSize: '10px', color: '#94A3B8' }}>Bofya kujaza</span>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => handleQuickDemo('citizen')}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #CBD5E1',
                  borderRadius: '8px',
                  padding: '7px 10px',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#1E293B',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#2563EB';
                  e.currentTarget.style.backgroundColor = '#EFF6FF';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#CBD5E1';
                  e.currentTarget.style.backgroundColor = '#FFFFFF';
                }}
              >
                <span>👤 Mwananchi (Juma)</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickDemo('admin')}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #CBD5E1',
                  borderRadius: '8px',
                  padding: '7px 10px',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#1E293B',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#0F172A';
                  e.currentTarget.style.backgroundColor = '#F1F5F9';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#CBD5E1';
                  e.currentTarget.style.backgroundColor = '#FFFFFF';
                }}
              >
                <span>🛡️ Msimamizi (Admin)</span>
              </button>
            </div>
          </div>

          {/* Error Message Callout */}
          {errorMsg && (
            <div
              style={{
                backgroundColor: '#FEF2F2',
                border: '1px solid #FCA5A5',
                borderRadius: '10px',
                padding: '12px 14px',
                marginBottom: 'var(--space-5)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                color: '#B91C1C',
                fontSize: '13px'
              }}
            >
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span style={{ lineHeight: 1.4 }}>{errorMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit}>
            {/* Identifier Field */}
            <div className="form-group" style={{ marginBottom: 'var(--space-4)' }}>
              <label
                className="form-label"
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#1E293B',
                  marginBottom: '6px',
                  display: 'block'
                }}
              >
                Barua Pepe au Jina la Mtumiaji (Email / Username)
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="form-input"
                  style={{
                    paddingLeft: '40px',
                    height: '46px',
                    borderRadius: '10px',
                    border: '1.5px solid #CBD5E1',
                    fontSize: '14px',
                    backgroundColor: '#FFFFFF',
                    width: '100%',
                    boxSizing: 'border-box'
                  }}
                  placeholder="mf. juma@example.com au juma_b"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                  required
                />
                <User
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#64748B',
                    pointerEvents: 'none'
                  }}
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="form-group" style={{ marginBottom: 'var(--space-4)' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '6px'
                }}
              >
                <label
                  className="form-label"
                  style={{
                    fontSize: '13px',
                    fontWeight: 600,
                    color: '#1E293B',
                    margin: 0
                  }}
                >
                  Nenosiri (Password)
                </label>
                <span
                  style={{
                    fontSize: '12px',
                    color: '#2563EB',
                    cursor: 'pointer',
                    fontWeight: 600
                  }}
                  onClick={() => toast('Wasiliana na msimamizi au chagua 1-Click Demo.', { icon: 'ℹ️' })}
                >
                  Umesahau Nenosiri?
                </span>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  style={{
                    paddingLeft: '40px',
                    paddingRight: '40px',
                    height: '46px',
                    borderRadius: '10px',
                    border: '1.5px solid #CBD5E1',
                    fontSize: '14px',
                    backgroundColor: '#FFFFFF',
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
                    color: '#64748B',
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
                    color: '#64748B',
                    cursor: 'pointer'
                  }}
                  title={showPassword ? 'Ficha nenosiri' : 'Onyesha nenosiri'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Remember Me Checkbox */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: 'var(--space-6)'
              }}
            >
              <input
                type="checkbox"
                id="rememberMe"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={{ width: '16px', height: '16px', accentColor: '#2563EB', cursor: 'pointer' }}
              />
              <label
                htmlFor="rememberMe"
                style={{ fontSize: '13px', color: '#475569', cursor: 'pointer', userSelect: 'none' }}
              >
                Nikumbuke kwenye kifaa hiki kwa siku 30
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                height: '48px',
                backgroundColor: '#2563EB',
                backgroundImage: 'linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)',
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
                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.35)',
                transition: 'all 0.2s ease',
                opacity: loading ? 0.75 : 1
              }}
            >
              <span>{loading ? 'Inathibitisha na Kuingia...' : 'Ingia Kwenye Akaunti (Continue)'}</span>
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          {/* Switch to Register */}
          <div
            style={{
              marginTop: 'var(--space-6)',
              paddingTop: 'var(--space-5)',
              borderTop: '1px solid #E2E8F0',
              textAlign: 'center',
              fontSize: '13px',
              color: '#64748B'
            }}
          >
            <span>Huna akaunti bado? </span>
            <Link
              to="/register"
              style={{
                color: '#2563EB',
                fontWeight: 700,
                textDecoration: 'none'
              }}
            >
              Sajili Akaunti Mpya (Citizen Sign Up) &rarr;
            </Link>
          </div>

          {/* Direct Admin Operations Gateway link */}
          <div
            style={{
              marginTop: 'var(--space-5)',
              textAlign: 'center',
              backgroundColor: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '10px',
              padding: '10px 14px'
            }}
          >
            <Link
              to="/admin/login"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 600,
                color: '#0F172A',
                textDecoration: 'none'
              }}
            >
              <ShieldCheck size={16} style={{ color: '#2563EB' }} />
              <span>Mlango Rasmi wa Wasimamizi (Admin Operations Portal) &rarr;</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
