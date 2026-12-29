import React, { useState } from 'react';
import {
  Navigation,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Radio,
  Building2,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Sparkles,
  MapPin,
  X
} from 'lucide-react';
import { useGeolocation } from '../../context/GeolocationContext';
import { formatCoordinates } from '../../utils/formatters';

export function LocationBanner() {
  const {
    deviceLocation,
    selectedTargetLocation,
    coordinates,
    geoDetails,
    nearestLandmark,
    status,
    statusMessage,
    accuracyClass,
    accuracyMeters,
    readingsCount,
    isAcquiring,
    isLiveTracking,
    startPrecisionAcquisition,
    improveAccuracy,
    startLiveTracking,
    stopLiveTracking
  } = useGeolocation();

  const [expandedInfo, setExpandedInfo] = useState(false);
  const [dismissedTip, setDismissedTip] = useState(false);

  const hasSelectedTarget = selectedTargetLocation?.latitude != null && selectedTargetLocation?.longitude != null;
  const hasDeviceFix = deviceLocation.latitude !== null && deviceLocation.longitude !== null;
  const isPrecise = accuracyClass === 'HIGH' || accuracyClass === 'GOOD';

  const getAccuracyBadge = () => {
    if (hasSelectedTarget) {
      return {
        bg: 'var(--color-success-bg)',
        color: 'var(--color-success)',
        border: 'var(--color-success-border)',
        label: selectedTargetLocation.isVerified
          ? '✓ Eneo Lililothibitishwa (Verified Place)'
          : '✓ Eneo Limechaguliwa Kwenye Ramani'
      };
    }
    if (accuracyClass === 'HIGH') {
      return {
        bg: 'var(--color-success-bg)',
        color: 'var(--color-success)',
        border: 'var(--color-success-border)',
        label: `Usahihi wa Juu: ±${Math.round(accuracyMeters || 0)}m`
      };
    }
    if (accuracyClass === 'GOOD') {
      return {
        bg: 'var(--color-info-bg)',
        color: 'var(--color-info)',
        border: 'var(--color-info-border)',
        label: `Usahihi Mzuri: ±${Math.round(accuracyMeters || 0)}m`
      };
    }
    if (hasDeviceFix) {
      return {
        bg: '#EFF6FF',
        color: '#1D4ED8',
        border: '#BFDBFE',
        label: `GPS Imepatikana (±${Math.round(accuracyMeters || 50)}m)`
      };
    }
    return {
      bg: '#F3F4F6',
      color: '#4B5563',
      border: '#D1D5DB',
      label: 'Chagua Eneo au Washa GPS'
    };
  };

  const badge = getAccuracyBadge();
  const isHealthy = hasSelectedTarget || hasDeviceFix;

  return (
    <div
      style={{
        backgroundColor: 'var(--color-bg-surface)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--radius-lg)',
        padding: 'var(--space-4) var(--space-6)',
        marginBottom: 'var(--space-6)',
        boxShadow: 'var(--shadow-sm)'
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-4)'
        }}
      >
        {/* Left Side: Confirmed Location / GPS Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: isHealthy
                ? 'var(--color-success-bg)'
                : isAcquiring
                ? 'var(--color-primary-blue-light)'
                : status === 'LOCATION_PERMISSION_DENIED'
                ? 'var(--color-danger-bg)'
                : '#EFF6FF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isHealthy
                ? 'var(--color-success)'
                : isAcquiring
                ? 'var(--color-primary-blue)'
                : status === 'LOCATION_PERMISSION_DENIED'
                ? 'var(--color-danger)'
                : 'var(--color-primary-blue)',
              flexShrink: 0
            }}
          >
            {isHealthy ? (
              <CheckCircle2 size={24} />
            ) : isAcquiring ? (
              <Navigation size={24} className="spin" />
            ) : status === 'LOCATION_PERMISSION_DENIED' ? (
              <ShieldAlert size={24} />
            ) : (
              <MapPin size={24} />
            )}
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 'var(--font-size-xs)',
                  fontWeight: 700,
                  color: 'var(--color-text-secondary)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em'
                }}
              >
                {hasSelectedTarget ? 'Eneo Lililochaguliwa (Active Location)' : 'Eneo Lako la Sasa (GPS Location)'}
              </span>

              <span
                style={{
                  backgroundColor: badge.bg,
                  color: badge.color,
                  border: `1px solid ${badge.border}`,
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-full)'
                }}
              >
                {badge.label}
              </span>

              {isLiveTracking && (
                <span
                  style={{
                    backgroundColor: 'var(--color-danger-bg)',
                    color: 'var(--color-danger)',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-full)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <Radio size={12} className="pulse" />
                  Live GPS
                </span>
              )}
            </div>

            <div
              style={{
                fontWeight: 800,
                fontSize: 'var(--font-size-lg)',
                color: 'var(--color-text-dark)',
                marginTop: '2px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                flexWrap: 'wrap'
              }}
            >
              {hasSelectedTarget ? (
                <>
                  <MapPin size={18} style={{ color: 'var(--color-primary-blue)', flexShrink: 0 }} />
                  <span>{selectedTargetLocation.displayLabel || selectedTargetLocation.name}</span>
                </>
              ) : nearestLandmark ? (
                <>
                  <Building2 size={18} style={{ color: 'var(--color-primary-blue)', flexShrink: 0 }} />
                  <span>{nearestLandmark.displayLabel || nearestLandmark.name}</span>
                  <span
                    style={{
                      backgroundColor: nearestLandmark.locationStatus === 'INSIDE' ? '#DCFCE7' : '#FEF3C7',
                      color: nearestLandmark.locationStatus === 'INSIDE' ? '#166534' : '#92400E',
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: '4px'
                    }}
                  >
                    {nearestLandmark.locationStatus === 'INSIDE'
                      ? 'NDANI YA MPAKA'
                      : `KARIBU (${nearestLandmark.distanceMeters}m)`}
                  </span>
                </>
              ) : geoDetails.region || geoDetails.ward ? (
                <span>{[geoDetails.ward, geoDetails.district, geoDetails.region].filter(Boolean).join(', ')}</span>
              ) : isAcquiring ? (
                <span style={{ color: 'var(--color-text-muted)' }}>Inatafuta GPS ya kifaa...</span>
              ) : (
                <span>Tayari kutambua eneo kwa GPS au Utafutaji wa Ramani</span>
              )}
            </div>

            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
              {hasSelectedTarget ? (
                <span>
                  Kuratibu za Eneo: {formatCoordinates(selectedTargetLocation.latitude, selectedTargetLocation.longitude)}
                  {hasDeviceFix
                    ? ` • GPS ya Kifaa: ${formatCoordinates(coordinates.latitude, coordinates.longitude)}`
                    : ''}
                </span>
              ) : hasDeviceFix ? (
                <span>
                  GPS: {formatCoordinates(coordinates.latitude, coordinates.longitude)}
                  {readingsCount > 1 ? ` • ${readingsCount} vipimo` : ''}
                </span>
              ) : (
                <span>{statusMessage}</span>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
          <button
            onClick={() => startPrecisionAcquisition()}
            disabled={isAcquiring}
            className="btn btn-primary btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={14} className={isAcquiring ? 'spin' : ''} />
            <span>{isAcquiring ? 'Inasoma GPS...' : hasDeviceFix ? 'Sasisha GPS' : 'Tambua Eneo (GPS)'}</span>
          </button>

          {hasDeviceFix && !isPrecise && !hasSelectedTarget && (
            <button
              onClick={() => improveAccuracy()}
              disabled={isAcquiring}
              className="btn btn-secondary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              title="Boresha usahihi wa GPS"
            >
              <Sparkles size={14} style={{ color: 'var(--color-primary-blue)' }} />
              <span>Boresha GPS</span>
            </button>
          )}

          <button
            onClick={() => (isLiveTracking ? stopLiveTracking() : startLiveTracking())}
            className="btn btn-secondary btn-sm"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: isLiveTracking ? 'var(--color-danger-bg)' : 'transparent',
              color: isLiveTracking ? 'var(--color-danger)' : 'inherit',
              borderColor: isLiveTracking ? 'var(--color-danger-border)' : 'var(--border-color)'
            }}
          >
            <Radio size={14} className={isLiveTracking ? 'spin' : ''} />
            <span>{isLiveTracking ? 'Zima Live' : 'Live GPS'}</span>
          </button>

          <button
            onClick={() => setExpandedInfo(!expandedInfo)}
            className="btn-icon"
            title="Maelezo ya Ziada ya Eneo"
            style={{ padding: '6px' }}
          >
            {expandedInfo ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>
      </div>

      {/* Expanded Details */}
      {expandedInfo && (
        <div
          style={{
            marginTop: 'var(--space-4)',
            paddingTop: 'var(--space-4)',
            borderTop: '1px solid var(--border-color-light)',
            fontSize: 'var(--font-size-xs)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 'var(--space-3)'
          }}
        >
          <div>
            <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Anwani / Mahali:</span>
            <strong style={{ color: 'var(--color-text-dark)' }}>
              {hasSelectedTarget
                ? selectedTargetLocation.displayLabel || selectedTargetLocation.name
                : geoDetails.formattedAddress || '—'}
            </strong>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Hali ya Usahihi:</span>
            <strong style={{ color: badge.color }}>
              {hasSelectedTarget
                ? 'Verified Search / Map Pin'
                : accuracyMeters
                ? `±${Math.round(accuracyMeters)} m (${accuracyClass})`
                : 'Haijapimwa'}
            </strong>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Mamlaka ya Eneo:</span>
            <strong style={{ color: 'var(--color-text-dark)' }}>
              {hasSelectedTarget
                ? [selectedTargetLocation.ward, selectedTargetLocation.district, selectedTargetLocation.region].filter(Boolean).join(' • ') || 'Tanzania'
                : [geoDetails.ward, geoDetails.district, geoDetails.region, geoDetails.country].filter(Boolean).join(' • ') || 'Tanzania'}
            </strong>
          </div>
        </div>
      )}

      {/* Only show permission helper if permission was explicitly denied and no target place has been selected */}
      {!hasSelectedTarget && !dismissedTip && status === 'LOCATION_PERMISSION_DENIED' && (
        <div
          style={{
            marginTop: 'var(--space-3)',
            padding: 'var(--space-2) var(--space-3)',
            borderRadius: 'var(--radius-md)',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            fontSize: '11px',
            color: '#991B1B',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px'
          }}
        >
          <span>
            <AlertCircle size={13} style={{ display: 'inline', marginRight: '5px', verticalAlign: 'text-bottom' }} />
            Ruhusa ya GPS imezimwa kwenye kivinjari. Unaweza kuiruhusu kwenye alama ya kufuli (🔒) au kutumia utafutaji wa mahali kwenye ramani moja kwa moja.
          </span>
          <button
            type="button"
            onClick={() => setDismissedTip(true)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#991B1B' }}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
