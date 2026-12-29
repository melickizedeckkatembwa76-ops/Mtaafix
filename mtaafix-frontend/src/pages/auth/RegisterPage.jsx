import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldAlert,
  ShieldCheck,
  ArrowRight,
  Lock,
  User,
  Mail,
  Phone,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Camera,
  MapPin,
  BellRing,
  HelpCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

export function RegisterPage() {
  const [formData, setFormData] = useState({
    fullName: '',
    username: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const { register } = useAuth();
  const navigate = useNavigate();

  // Password strength calculation
  const passwordStrength = useMemo(() => {
    const pwd = formData.password;
    if (!pwd) return { score: 0, label: 'Bado hujaweka nenosiri', color: '#94A3B8', width: '0%' };
    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (/[A-Z]/.test(pwd)) score += 1;
    if (/[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

    switch (score) {
      case 1:
        return { score: 1, label: 'Dhaifu sana (Weak)', color: '#EF4444', width: '25%' };
      case 2:
        return { score: 2, label: 'Wastani (Fair)', color: '#F59E0B', width: '50%' };
      case 3:
        return { score: 3, label: 'Nzuri (Good)', color: '#3B82F6', width: '75%' };
      case 4:
        return { score: 4, label: 'Imara sana (Strong)', color: '#10B981', width: '100%' };
      default:
        return { score: 0, label: 'Dhaifu mno', color: '#EF4444', width: '15%' };
    }
  }, [formData.password]);

  const passwordsMatch = useMemo(() => {
    if (!formData.confirmPassword) return null;
    return formData.password === formData.confirmPassword;
  }, [formData.password, formData.confirmPassword]);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (errorMsg) setErrorMsg('');
  };

  const handleQuickFill = () => {
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    setFormData({
      fullName: 'Amani Mtenga',
      username: `amani_${randomSuffix}`,
      email: `amani${randomSuffix}@mfano.co.tz`,
      phoneNumber: `+255754${randomSuffix}21`,
      password: 'MtaaFix#2026',
      confirmPassword: 'MtaaFix#2026'
    });
    setAgreedTerms(true);
    setErrorMsg('');
    toast.success('Data za majaribio zimejazwa tayari!');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!agreedTerms) {
      setErrorMsg('Tafadhali kubali Masharti ya Huduma na Sera ya Faragha kuendelea.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setErrorMsg('Manenosiri hayafanani. Tafadhali hakikisha manenosiri yako yote mawili yanafanana.');
      return;
    }
    if (formData.password.length < 8) {
      setErrorMsg('Nenosiri linapaswa kuwa na herufi na namba zisizopungua 8.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await register({
        fullName: formData.fullName.trim(),
        username: formData.username.trim().toLowerCase(),
        email: formData.email.trim().toLowerCase(),
        phoneNumber: formData.phoneNumber.trim(),
        password: formData.password
      });

      if (res.success) {
        toast.success('Akaunti yako ya MTAAFIX imetengenezwa kikamilifu!');
        navigate('/app');
      } else {
        setErrorMsg(res.message || 'Hitilafu ya kusajili akaunti.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Hitilafu ya mtandao wakati wa usajili.');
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
      {/* LEFT SIDE: Citizen Empowerment & Civic Superpowers Showcase (Desktop) */}
      <div
        className="hide-on-mobile"
        style={{
          flex: '1 1 45%',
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
        {/* Glow circles */}
        <div
          style={{
            position: 'absolute',
            top: '-100px',
            right: '-80px',
            width: '360px',
            height: '360px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(16, 185, 129, 0.25) 0%, transparent 70%)',
            pointerEvents: 'none'
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: '-120px',
            left: '-100px',
            width: '400px',
            height: '400px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(37, 99, 235, 0.3) 0%, transparent 70%)',
            pointerEvents: 'none'
          }}
        />

        {/* Top Civic Header */}
        <div style={{ position: 'relative', zIndex: 2 }}>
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
                color: '#34D399',
                letterSpacing: '0.08em',
                textTransform: 'uppercase'
              }}
            >
              MTAAFIX CITIZEN ENGAGEMENT NETWORK
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: 'var(--space-4)' }}>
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
                USAJILI WA RAIA (CITIZEN PORTAL)
              </div>
            </div>
          </div>

          <h2
            style={{
              fontSize: '24px',
              fontWeight: 800,
              color: '#FFFFFF',
              letterSpacing: '-0.02em',
              lineHeight: 1.3,
              marginBottom: 'var(--space-3)'
            }}
          >
            Kuwa Sauti ya Mtaa Wako. Boresha Huduma za Jamii.
          </h2>
          <p style={{ color: '#94A3B8', fontSize: '14px', lineHeight: 1.6, maxWidth: '440px' }}>
            Usiruhusu tatizo la barabara au maji lidumu kwa miezi. Ripoti moja kwa moja kwa sekunde chache na ufuatilie
            kila hatua ya ukarabati.
          </p>
        </div>

        {/* 3 Pillars of MTAAFIX for Citizens */}
        <div style={{ position: 'relative', zIndex: 2, margin: 'var(--space-6) 0' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div
              style={{
                display: 'flex',
                gap: '14px',
                alignItems: 'flex-start',
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '14px',
                backdropFilter: 'blur(8px)'
              }}
            >
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(37, 99, 235, 0.2)',
                  color: '#60A5FA',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Camera size={20} />
              </div>
              <div>
                <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#FFFFFF', margin: '0 0 2px' }}>
                  Piga Picha & Ufuatiliaji wa Papo Hapo
                </h4>
                <p style={{ fontSize: '12px', color: '#94A3B8', margin: 0, lineHeight: 1.4 }}>
                  Kamera na GPS ya simu yako vinatuma kuratibu kamili ili mafundi wasipoteze muda kuuliza maelekezo ya mtaa.
                </p>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                gap: '14px',
                alignItems: 'flex-start',
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '14px',
                backdropFilter: 'blur(8px)'
              }}
            >
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(16, 185, 129, 0.2)',
                  color: '#34D399',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <BellRing size={20} />
              </div>
              <div>
                <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#FFFFFF', margin: '0 0 2px' }}>
                  Arifa za WhatsApp na SMS
                </h4>
                <p style={{ fontSize: '12px', color: '#94A3B8', margin: 0, lineHeight: 1.4 }}>
                  Pokea taarifa punde kikosi cha DAWASA, TANESCO au TARURA kinapopewa kazi na kuanza safari.
                </p>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                gap: '14px',
                alignItems: 'flex-start',
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '14px',
                backdropFilter: 'blur(8px)'
              }}
            >
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(168, 85, 247, 0.2)',
                  color: '#C084FC',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <ShieldCheck size={20} />
              </div>
              <div>
                <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#FFFFFF', margin: '0 0 2px' }}>
                  Ulinzi Kamili na Chaguo la Usiri
                </h4>
                <p style={{ fontSize: '12px', color: '#94A3B8', margin: 0, lineHeight: 1.4 }}>
                  Una uwezo wa kuripoti kwa jina lako au bila kuweka jina lako wazi (Anonymous) kulingana na usalama wako.
                </p>
              </div>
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
            <CheckCircle2 size={14} style={{ color: '#34D399' }} />
            <span>Usajili ni Bure kwa Wananchi Wote wa Tanzania</span>
          </div>
          <div>MTAAFIX v2.4</div>
        </div>
      </div>

      {/* RIGHT SIDE: Clean & Powerful Registration Console */}
      <div
        style={{
          flex: '1 1 55%',
          backgroundColor: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 'var(--space-8) var(--space-6)',
          overflowY: 'auto'
        }}
      >
        <div style={{ maxWidth: '500px', width: '100%' }}>
          {/* Mobile Top Brand Header */}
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
                marginBottom: '8px'
              }}
            >
              <ShieldAlert size={26} />
            </div>
            <h1 style={{ fontSize: '24px', fontWeight: 900, color: 'var(--color-primary-navy)', margin: 0 }}>
              MTAA<span style={{ color: 'var(--color-primary-blue)' }}>FIX</span>
            </h1>
            <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
              Fungua Akaunti Mpya ya Raia
            </p>
          </div>

          {/* Form Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              marginBottom: 'var(--space-5)'
            }}
          >
            <div>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: '#16A34A',
                  backgroundColor: '#DCFCE7',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  marginBottom: '8px'
                }}
              >
                Usajili wa Raia (Citizen Registration)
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
                Fungua Akaunti Yako
              </h2>
              <p style={{ fontSize: '13px', color: '#64748B', marginTop: '4px', lineHeight: 1.4 }}>
                Jiunge leo na anza kuripoti na kufuatilia matatizo ya mtaa wako.
              </p>
            </div>

            {/* Quick Demo Fill button */}
            <button
              type="button"
              onClick={handleQuickFill}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: '#F1F5F9',
                border: '1px solid #CBD5E1',
                borderRadius: '8px',
                padding: '6px 10px',
                fontSize: '11px',
                fontWeight: 600,
                color: '#334155',
                cursor: 'pointer',
                flexShrink: 0
              }}
              title="Jaza fomu kwa data za mfano haraka kwa ajili ya majaribio"
            >
              <Sparkles size={13} style={{ color: '#2563EB' }} />
              <span>Demo Fill</span>
            </button>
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

          {/* Registration Form */}
          <form onSubmit={handleSubmit}>
            {/* Full Name */}
            <div className="form-group" style={{ marginBottom: 'var(--space-3)' }}>
              <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#1E293B', marginBottom: '4px', display: 'block' }}>
                Jina Kamili (Full Name) *
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  name="fullName"
                  className="form-input"
                  style={{
                    paddingLeft: '38px',
                    height: '42px',
                    borderRadius: '8px',
                    border: '1.5px solid #CBD5E1',
                    fontSize: '14px',
                    width: '100%',
                    boxSizing: 'border-box'
                  }}
                  placeholder="mf. Amani Mtenga"
                  value={formData.fullName}
                  onChange={handleChange}
                  required
                />
                <User size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B', pointerEvents: 'none' }} />
              </div>
            </div>

            {/* Username & Phone side-by-side */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', marginBottom: 'var(--space-3)' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#1E293B', marginBottom: '4px', display: 'block' }}>
                  Jina la Mtumiaji *
                </label>
                <input
                  type="text"
                  name="username"
                  className="form-input"
                  style={{
                    height: '42px',
                    borderRadius: '8px',
                    border: '1.5px solid #CBD5E1',
                    fontSize: '14px',
                    width: '100%',
                    boxSizing: 'border-box'
                  }}
                  placeholder="mf. amani_m"
                  value={formData.username}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#1E293B', marginBottom: '4px', display: 'block' }}>
                  Namba ya Simu *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="tel"
                    name="phoneNumber"
                    className="form-input"
                    style={{
                      paddingLeft: '36px',
                      height: '42px',
                      borderRadius: '8px',
                      border: '1.5px solid #CBD5E1',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                    placeholder="+255712345678"
                    value={formData.phoneNumber}
                    onChange={handleChange}
                    required
                  />
                  <Phone size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B', pointerEvents: 'none' }} />
                </div>
              </div>
            </div>

            {/* Email Address */}
            <div className="form-group" style={{ marginBottom: 'var(--space-3)' }}>
              <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#1E293B', marginBottom: '4px', display: 'block' }}>
                Barua Pepe (Email Address) *
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="email"
                  name="email"
                  className="form-input"
                  style={{
                    paddingLeft: '38px',
                    height: '42px',
                    borderRadius: '8px',
                    border: '1.5px solid #CBD5E1',
                    fontSize: '14px',
                    width: '100%',
                    boxSizing: 'border-box'
                  }}
                  placeholder="amani@mfano.co.tz"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
                <Mail size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B', pointerEvents: 'none' }} />
              </div>
            </div>

            {/* Password & Confirm Password */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', marginBottom: 'var(--space-2)' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#1E293B', marginBottom: '4px', display: 'block' }}>
                  Nenosiri *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    className="form-input"
                    style={{
                      paddingLeft: '36px',
                      paddingRight: '36px',
                      height: '42px',
                      borderRadius: '8px',
                      border: '1.5px solid #CBD5E1',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Angalau herufi 8"
                    value={formData.password}
                    onChange={handleChange}
                    required
                  />
                  <Lock size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B', pointerEvents: 'none' }} />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: '#64748B',
                      cursor: 'pointer'
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#1E293B', marginBottom: '4px', display: 'block' }}>
                  Thibitisha Nenosiri *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    className="form-input"
                    style={{
                      paddingLeft: '36px',
                      height: '42px',
                      borderRadius: '8px',
                      border: `1.5px solid ${passwordsMatch === false ? '#EF4444' : passwordsMatch === true ? '#10B981' : '#CBD5E1'}`,
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Rudia nenosiri"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    required
                  />
                  <Lock size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748B', pointerEvents: 'none' }} />
                </div>
              </div>
            </div>

            {/* Real-time Password Strength Meter */}
            {formData.password && (
              <div style={{ marginBottom: 'var(--space-4)', marginTop: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <span style={{ fontSize: '11px', color: '#64748B' }}>
                    Ubora wa Nenosiri: <strong style={{ color: passwordStrength.color }}>{passwordStrength.label}</strong>
                  </span>
                  {passwordsMatch === true && (
                    <span style={{ fontSize: '11px', color: '#16A34A', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <CheckCircle2 size={12} /> Yanafanana
                    </span>
                  )}
                  {passwordsMatch === false && (
                    <span style={{ fontSize: '11px', color: '#DC2626', fontWeight: 600 }}>
                      Hayafanani bado
                    </span>
                  )}
                </div>
                <div style={{ width: '100%', height: '5px', backgroundColor: '#E2E8F0', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: passwordStrength.width,
                      backgroundColor: passwordStrength.color,
                      transition: 'all 0.25s ease'
                    }}
                  />
                </div>
              </div>
            )}

            {/* Terms of service checkbox */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                marginTop: 'var(--space-4)',
                marginBottom: 'var(--space-5)'
              }}
            >
              <input
                type="checkbox"
                id="agreedTerms"
                checked={agreedTerms}
                onChange={(e) => setAgreedTerms(e.target.checked)}
                style={{ width: '16px', height: '16px', accentColor: '#2563EB', marginTop: '2px', cursor: 'pointer' }}
              />
              <label
                htmlFor="agreedTerms"
                style={{ fontSize: '12px', color: '#475569', lineHeight: 1.5, cursor: 'pointer', userSelect: 'none' }}
              >
                Ninakubali <strong>Masharti ya Huduma</strong> na <strong>Sera ya Faragha</strong> ya MTAAFIX ya kuripoti
                matukio ya kijamii kwa uaminifu.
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
              <span>{loading ? 'Inatengeneza akaunti yako...' : 'Kamilisha Usajili (Create Citizen Account)'}</span>
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          {/* Switch to Login */}
          <div
            style={{
              marginTop: 'var(--space-6)',
              paddingTop: 'var(--space-4)',
              borderTop: '1px solid #E2E8F0',
              textAlign: 'center',
              fontSize: '13px',
              color: '#64748B'
            }}
          >
            <span>Tayari una akaunti ya MTAAFIX? </span>
            <Link
              to="/login"
              style={{
                color: '#2563EB',
                fontWeight: 700,
                textDecoration: 'none'
              }}
            >
              Ingia Hapa (Login) &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
