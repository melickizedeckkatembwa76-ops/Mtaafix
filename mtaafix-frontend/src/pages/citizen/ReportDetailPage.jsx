import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Building2,
  Navigation,
  Image as ImageIcon,
  Copy,
  AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { incidentService } from '../../services/incidentService';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { LocationPickerMap } from '../../components/maps/LocationPickerMap';
import { IncidentTimeline } from '../../components/incidents/IncidentTimeline';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { formatDate, formatDistanceKm, formatTravelTime } from '../../utils/formatters';

const BASE_URL = 'http://localhost:5000';

export function ReportDetailPage() {
  const params = useParams();
  const id = params.trackingNumber || params.id;
  const [incident, setIncident] = useState(null);
  const [responses, setResponses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(null);

  useEffect(() => {
    async function loadIncidentDetails() {
      if (!id) return;
      setLoading(true);
      try {
        // Fetch incident by tracking number or ID
        const res = await incidentService.getByTrackingNumber(id);
        const inc = res.data?.incident || (res.data?.trackingNumber ? res.data : null);
        if (res.success && inc) {
          setIncident(inc);

          // If responses were returned in tracking payload, use them
          if (res.data?.responses) {
            setResponses(res.data.responses);
          } else if (inc._id) {
            // Otherwise fetch official admin responses
            try {
              const respRes = await incidentService.getResponses(inc._id);
              if (respRes.success && respRes.data?.responses) {
                setResponses(respRes.data.responses);
              }
            } catch {
              // Ignore response fetch error on public tracking
            }
          }
        }
      } catch (err) {
        toast.error('Imeshindwa kupakia taarifa za ripoti hii: ' + err.message);
      } finally {
        setLoading(false);
      }
    }

    loadIncidentDetails();
  }, [id]);

  if (loading) {
    return (
      <div>
        <div className="skeleton" style={{ height: '40px', width: '200px', marginBottom: 'var(--space-6)' }} />
        <CardSkeleton count={2} />
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 'var(--space-12)' }}>
        <AlertCircle size={48} style={{ color: 'var(--color-danger)', margin: '0 auto 16px' }} />
        <h3>Ripoti Haikupatikana</h3>
        <p style={{ color: 'var(--color-text-secondary)', marginTop: '8px' }}>
          Hatukuweza kupata ripoti yenye namba hii ({id}).
        </p>
        <Link to="/app/reports" className="btn btn-primary" style={{ marginTop: '16px' }}>
          Rudi Kwenye Orodha ya Ripoti
        </Link>
      </div>
    );
  }

  // Incident coordinates from GeoJSON: [longitude, latitude]
  const incidentCoords = incident.incidentLocation?.coordinates || [];
  const incidentLng = incidentCoords[0] || null;
  const incidentLat = incidentCoords[1] || null;

  return (
    <div>
      {/* Navigation & Header */}
      <div style={{ marginBottom: 'var(--space-6)' }}>
        <Link
          to="/app/reports"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: 'var(--font-size-xs)',
            fontWeight: 600,
            color: 'var(--color-text-secondary)',
            marginBottom: 'var(--space-3)'
          }}
        >
          <ArrowLeft size={14} />
          Rudi Kwenye Ripoti Zangu
        </Link>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-4)' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
              <span style={{ fontSize: 'var(--font-size-xl)', fontWeight: 800, fontFamily: 'var(--font-family-mono)', color: 'var(--color-primary-navy)' }}>
                {incident.trackingNumber}
              </span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(incident.trackingNumber);
                  toast.success('Namba ya ufuatiliaji imenakiliwa!');
                }}
                className="btn-icon"
                title="Nakili Namba"
              >
                <Copy size={16} />
              </button>
            </div>
            <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, color: 'var(--color-text-dark)', marginTop: '4px' }}>
              {incident.title}
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            <StatusBadge status={incident.status} />
            <PriorityBadge priority={incident.priority} />
          </div>
        </div>
      </div>

      {/* Main Grid: Left (Incident Details & Map) | Right (Assigned Authority & Timeline) */}
      <div className="grid-2" style={{ gap: 'var(--space-6)', alignItems: 'start' }}>
        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* Details Card */}
          <div className="card">
            <h3 className="card-title">Maelezo ya Tukio (Incident Details)</h3>
            <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-body)', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
              {incident.description}
            </p>

            <div style={{ borderTop: '1px solid var(--border-color-light)', paddingTop: 'var(--space-4)', marginTop: 'var(--space-4)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-3)', fontSize: 'var(--font-size-xs)' }}>
                <div>
                  <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Eneo / Mkoa:</span>
                  <strong>{incident.district ? `${incident.district}, ` : ''}{incident.region || 'Tanzania'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Kata / Mtaa:</span>
                  <strong>{incident.ward || '—'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Kituo Maarufu (Landmark):</span>
                  <strong>{incident.landmark || '—'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Tarehe ya Kuwasilishwa:</span>
                  <strong>{formatDate(incident.createdAt || incident.submittedAt)}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Evidence Media Gallery */}
          {incident.evidence && incident.evidence.length > 0 && (
            <div className="card">
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ImageIcon size={18} style={{ color: 'var(--color-primary-blue)' }} />
                Picha na Video za Ushahidi ({incident.evidence.length})
              </h3>

              <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', marginTop: 'var(--space-3)' }}>
                {incident.evidence.map((ev, idx) => {
                  const mediaUrl = `${BASE_URL}${ev.path}`;
                  const isVideo = ev.mimeType?.startsWith('video/') || ev.filename?.endsWith('.mp4');

                  return (
                    <div
                      key={idx}
                      style={{
                        position: 'relative',
                        width: '120px',
                        height: '100px',
                        borderRadius: 'var(--radius-md)',
                        overflow: 'hidden',
                        cursor: 'pointer',
                        border: '1px solid var(--border-color)'
                      }}
                      onClick={() => !isVideo && setSelectedImage(mediaUrl)}
                    >
                      {isVideo ? (
                        <video src={mediaUrl} controls style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <img src={mediaUrl} alt={ev.originalName || 'Evidence'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Incident Location Map */}
          {incidentLat && incidentLng && (
            <div className="card">
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MapPin size={18} style={{ color: 'var(--color-primary-blue)' }} />
                Ramani ya Eneo la Tukio
              </h3>
              <div style={{ marginTop: 'var(--space-3)' }}>
                <LocationPickerMap
                  latitude={incidentLat}
                  longitude={incidentLng}
                  interactive={false}
                  height="280px"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Authority, Nearest Center & Timeline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* Assigned Department Card */}
          {incident.assignedDepartments && incident.assignedDepartments.length > 0 && (
            <div className="card" style={{ borderLeft: '4px solid var(--color-primary-blue)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-primary-blue-light)', color: 'var(--color-primary-blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Building2 size={20} />
                </div>
                <div>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
                    Mamlaka Iliyopangiwa (Assigned Department)
                  </span>
                  <h4 style={{ fontSize: 'var(--font-size-base)', fontWeight: 700, color: 'var(--color-text-dark)', marginTop: '2px' }}>
                    {incident.assignedDepartments[0].name}
                  </h4>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                    📞 Simu ya Dharura: <strong>{incident.assignedDepartments[0].contactPhone || '112'}</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Nearest Service Center */}
          {incident.nearestServiceCenter && (
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--status-acknowledged-bg)', color: '#1D4ED8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Navigation size={20} />
                </div>
                <div>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
                    Kituo Kilicho Karibu Zaidi
                  </span>
                  <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, color: 'var(--color-text-dark)', marginTop: '2px' }}>
                    {incident.nearestServiceCenter.name}
                  </h4>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                    {incident.nearestServiceCenter.address || incident.region}
                  </div>
                  <div style={{ display: 'flex', gap: 'var(--space-4)', fontSize: 'var(--font-size-xs)', marginTop: '6px' }}>
                    {incident.roadDistanceKm ? (
                      <span>Umbali wa Barabara: <strong>{incident.roadDistanceKm} km</strong></span>
                    ) : incident.distanceMeters ? (
                      <span>Umbali: <strong>{formatDistanceKm(incident.distanceMeters)}</strong></span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Status Progression Timeline with Responses */}
          <IncidentTimeline incident={incident} responses={responses} />
        </div>
      </div>

      {/* Lightbox Modal */}
      {selectedImage && (
        <div className="modal-overlay" onClick={() => setSelectedImage(null)}>
          <div style={{ maxWidth: '800px', maxHeight: '85vh', overflow: 'hidden' }}>
            <img src={selectedImage} alt="Preview" style={{ width: '100%', height: 'auto', borderRadius: 'var(--radius-lg)' }} />
          </div>
        </div>
      )}
    </div>
  );
}
