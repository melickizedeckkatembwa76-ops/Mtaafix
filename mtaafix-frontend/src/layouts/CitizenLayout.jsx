import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/common/Navbar';
import { LocationBanner } from '../components/common/LocationBanner';
import { ShieldCheck, PhoneCall, Heart } from 'lucide-react';

export function CitizenLayout() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', backgroundColor: 'var(--color-bg-page)' }}>
      <Navbar />

      <main style={{ flex: 1, maxWidth: '1280px', width: '100%', margin: '0 auto', padding: 'var(--space-6)' }}>
        <LocationBanner />
        <Outlet />
      </main>

      <footer
        style={{
          backgroundColor: 'var(--color-primary-navy)',
          color: 'var(--color-text-white)',
          padding: 'var(--space-8) var(--space-6)',
          borderTop: '1px solid rgba(255, 255, 255, 0.1)',
          marginTop: 'auto'
        }}
      >
        <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 'var(--space-8)', marginBottom: 'var(--space-8)' }}>
            <div style={{ maxWidth: '380px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: 'var(--space-2)' }}>
                <ShieldCheck size={24} style={{ color: 'var(--color-primary-blue)' }} />
                <span style={{ fontSize: 'var(--font-size-xl)', fontWeight: 800 }}>
                  MTAA<span style={{ color: 'var(--color-primary-blue)' }}>FIX</span>
                </span>
              </div>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'rgba(255, 255, 255, 0.7)', lineHeight: 1.6 }}>
                Mfumo wa Kitaifa wa Kidijitali wa Kuripoti Miundombinu, Usalama na Huduma za Jamii Tanzania.
                Ripoti Leo. Boresha Kesho.
              </p>
            </div>

            <div>
              <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, color: 'white', marginBottom: 'var(--space-3)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <PhoneCall size={16} style={{ color: 'var(--color-primary-blue)' }} />
                Namba za Dharura Tanzania (Emergency Contacts)
              </h4>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: 'var(--font-size-sm)', color: 'rgba(255, 255, 255, 0.8)', lineHeight: 1.8 }}>
                <li>🚨 Jeshi la Polisi: <strong>112</strong></li>
                <li>🚒 Zimamoto na Uokoaji: <strong>114</strong></li>
                <li>🏥 Huduma za Afya / Ambulance: <strong>115</strong></li>
                <li>💧 DAWASA (Maji Dar es Salaam): <strong>0800 110 064</strong></li>
              </ul>
            </div>
          </div>

          <div
            style={{
              borderTop: '1px solid rgba(255, 255, 255, 0.1)',
              paddingTop: 'var(--space-4)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 'var(--font-size-xs)',
              color: 'rgba(255, 255, 255, 0.5)'
            }}
          >
            <div>&copy; {new Date().getFullYear()} MTAAFIX Platform. Haki zote zimehifadhiwa. Jamhuri ya Muungano wa Tanzania.</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              Imejengwa kwa <Heart size={12} fill="#EF4444" color="#EF4444" /> kwa ajili ya Jamii ya Watanzania
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
