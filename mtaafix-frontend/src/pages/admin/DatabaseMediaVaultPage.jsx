import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Database,
  Image as ImageIcon,
  Video,
  Trash2,
  ExternalLink,
  Search,
  RefreshCw,
  Copy,
  Check,
  MapPin,
  Calendar,
  Layers,
  Code,
  Eye,
  AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { incidentService } from '../../services/incidentService';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { formatDate } from '../../utils/formatters';

const BACKEND_ORIGIN = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');

function buildMediaUrl(pathStr) {
  if (!pathStr) return '';
  if (pathStr.startsWith('http://') || pathStr.startsWith('https://')) return pathStr;
  return `${BACKEND_ORIGIN}${pathStr.startsWith('/') ? '' : '/'}${pathStr}`;
}

export function DatabaseMediaVaultPage() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('visual'); // 'visual' | 'inspector'
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const fetchIncidents = async () => {
    setLoading(true);
    try {
      const res = await incidentService.getIncidents({ limit: 100, sortBy: 'createdAt', sortOrder: 'desc' });
      if (res.success && res.data?.incidents) {
        setIncidents(res.data.incidents);
      }
    } catch (err) {
      toast.error('Imeshindwa kupakia data za MongoDB: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIncidents();
  }, []);

  const handleDelete = async (doc) => {
    if (!window.confirm(`Je, una uhakika unataka kufuta document hii ya MongoDB (${doc.trackingNumber})? Picha na data zote zitafutwa kabisa.`)) {
      return;
    }

    setDeletingId(doc._id);
    try {
      await incidentService.deleteIncident(doc._id);
      toast.success(`Document #${doc.trackingNumber} imefutwa kwenye MongoDB!`);
      setIncidents((prev) => prev.filter((i) => i._id !== doc._id));
      if (selectedDoc?._id === doc._id) setSelectedDoc(null);
    } catch (err) {
      toast.error(err.message || 'Imeshindwa kufuta document');
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Imenakiliwa!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredIncidents = incidents.filter((inc) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      inc.trackingNumber?.toLowerCase().includes(q) ||
      inc._id?.toLowerCase().includes(q) ||
      inc.title?.toLowerCase().includes(q) ||
      inc.incidentType?.toLowerCase().includes(q) ||
      inc.landmark?.toLowerCase().includes(q) ||
      inc.ward?.toLowerCase().includes(q)
    );
  });

  // Calculate total evidence
  const totalEvidenceCount = incidents.reduce((acc, curr) => acc + (curr.evidence?.length || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
          borderRadius: '14px',
          padding: '22px 26px',
          color: '#FFFFFF',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <span
              style={{
                backgroundColor: 'rgba(37, 99, 235, 0.25)',
                color: '#60A5FA',
                border: '1px solid rgba(96, 165, 250, 0.4)',
                padding: '2px 8px',
                borderRadius: '4px',
                fontSize: '10px',
                fontWeight: 800,
                textTransform: 'uppercase'
              }}
            >
              MONGODB DATABASE &amp; VISUAL MEDIA VAULT
            </span>
            <span style={{ fontSize: '11px', color: '#94A3B8' }}>Collection: incidents</span>
          </div>

          <h1 style={{ fontSize: '22px', fontWeight: 900, color: '#F8FAFC', margin: 0 }}>
            Uchunguzi wa MongoDB wenye Picha &amp; Video Halisi
          </h1>
          <p style={{ fontSize: '12px', color: '#94A3B8', margin: '4px 0 0', maxWidth: '780px' }}>
            Hapa unaona data zote zilizopo kwenye database ya MongoDB zikiwa na <strong>picha na video halisi zilizofunguka</strong> badala ya kuona maandishi ya JSON pekee!
          </p>
        </div>

        {/* View Mode & Refresh */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', backgroundColor: 'rgba(255, 255, 255, 0.1)', padding: '3px', borderRadius: '8px' }}>
            <button
              type="button"
              onClick={() => setViewMode('visual')}
              style={{
                padding: '5px 12px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: viewMode === 'visual' ? '#2563EB' : 'transparent',
                color: '#FFFFFF',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              🖼️ Mwonekano wa Picha
            </button>
            <button
              type="button"
              onClick={() => setViewMode('inspector')}
              style={{
                padding: '5px 12px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: viewMode === 'inspector' ? '#2563EB' : 'transparent',
                color: '#FFFFFF',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              📄 Document Inspector
            </button>
          </div>

          <button
            onClick={fetchIncidents}
            disabled={loading}
            className="btn btn-sm"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.1)', color: 'white', borderColor: 'rgba(255, 255, 255, 0.2)', fontSize: '11px' }}
          >
            <RefreshCw size={13} className={loading ? 'spin' : ''} />
            <span>Sasisha DB</span>
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid-3" style={{ gap: '16px' }}>
        <div className="card" style={{ padding: '16px', borderLeft: '4px solid #2563EB' }}>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            MongoDB Documents
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>
            {incidents.length}
          </div>
          <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
            Rekodi zilizohifadhiwa kwenye database
          </div>
        </div>

        <div className="card" style={{ padding: '16px', borderLeft: '4px solid #10B981' }}>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#065F46', textTransform: 'uppercase' }}>
            Faili za Picha &amp; Video Zilizopo
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#065F46', marginTop: '4px' }}>
            {totalEvidenceCount}
          </div>
          <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
            Ushahidi wa picha na video unaoonekana
          </div>
        </div>

        <div className="card" style={{ padding: '16px', borderLeft: '4px solid #8B5CF6' }}>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#6D28D9', textTransform: 'uppercase' }}>
            Hali ya Database
          </div>
          <div style={{ fontSize: '20px', fontWeight: 900, color: '#6D28D9', marginTop: '6px' }}>
            ONLINE &amp; SYNCED
          </div>
          <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
            mongodb://127.0.0.1:27017/mtaafix
          </div>
        </div>
      </div>

      {/* Search Toolbar */}
      <div className="card" style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94A3B8' }} />
          <input
            type="text"
            placeholder="Tafuta kwa ObjectId, tracking number, au jina la tukio..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-input"
            style={{ fontSize: '12px', paddingLeft: '32px', height: '34px' }}
          />
        </div>

        <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 600 }}>
          Inaonyesha documents <strong>{filteredIncidents.length}</strong> kati ya <strong>{incidents.length}</strong>
        </div>
      </div>

      {/* Content Rendering: Visual Cards vs Document Inspector */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#64748B' }}>
          <RefreshCw size={24} className="spin" style={{ margin: '0 auto 8px', color: '#2563EB' }} />
          <div>Inapakia data na picha za MongoDB...</div>
        </div>
      ) : filteredIncidents.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px', backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
          <AlertCircle size={32} style={{ color: '#94A3B8', margin: '0 auto 8px' }} />
          <div style={{ fontWeight: 800, fontSize: '14px', color: '#0F172A' }}>Hakuna document iliyopatikana.</div>
        </div>
      ) : viewMode === 'visual' ? (
        /* ========================================================================= */
        /* VISUAL GALLERY VIEW: RENDERS MONGODB DOCS WITH REAL PHOTOS & VIDEOS      */
        /* ========================================================================= */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '20px' }}>
          {filteredIncidents.map((doc) => {
            const coords = doc.incidentLocation?.coordinates || [];
            const lat = coords[1];
            const lng = coords[0];
            const evidence = doc.evidence || [];

            return (
              <div
                key={doc._id}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '12px',
                  border: '1.5px solid #E2E8F0',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                }}
              >
                {/* Document Top Bar */}
                <div
                  style={{
                    backgroundColor: '#F8FAFC',
                    padding: '12px 14px',
                    borderBottom: '1px solid #E2E8F0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontFamily: 'var(--font-family-mono)', fontWeight: 800, fontSize: '12px', color: '#2563EB' }}>
                        {doc.trackingNumber}
                      </span>
                      <StatusBadge status={doc.status} />
                    </div>
                    <div style={{ fontSize: '10px', color: '#94A3B8', fontFamily: 'var(--font-family-mono)', marginTop: '2px' }}>
                      ObjectId(&quot;{doc._id}&quot;)
                    </div>
                  </div>

                  {/* Actions: Copy ID & Delete */}
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      type="button"
                      onClick={() => handleCopy(doc._id, doc._id)}
                      className="btn btn-sm"
                      style={{ padding: '3px 8px', fontSize: '10px', backgroundColor: '#FFFFFF', border: '1px solid #CBD5E1' }}
                      title="Nakili MongoDB _id"
                    >
                      {copiedId === doc._id ? <Check size={11} style={{ color: '#10B981' }} /> : <Copy size={11} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(doc)}
                      disabled={deletingId === doc._id}
                      className="btn btn-sm"
                      style={{ padding: '3px 8px', fontSize: '10px', backgroundColor: '#FEE2E2', border: '1px solid #FCA5A5', color: '#DC2626' }}
                      title="Futa document hii kabisa kwenye MongoDB"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>

                {/* Document Body */}
                <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div>
                    <span className="badge" style={{ fontSize: '9px', backgroundColor: '#F1F5F9', color: '#334155', marginBottom: '4px' }}>
                      {doc.incidentType}
                    </span>
                    <h4 style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', margin: 0, lineHeight: 1.3 }}>
                      {doc.title}
                    </h4>
                    <p style={{ fontSize: '12px', color: '#475569', margin: '4px 0 0', lineHeight: 1.4, maxHeight: '48px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {doc.description}
                    </p>
                  </div>

                  {/* Location Info */}
                  <div style={{ backgroundColor: '#F8FAFC', padding: '8px 10px', borderRadius: '6px', fontSize: '11px' }}>
                    <div style={{ fontWeight: 700, color: '#DC2626', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <MapPin size={12} />
                      <span>{doc.selectedTargetLocation?.name || doc.landmark || doc.ward || 'Eneo la Tukio'}</span>
                    </div>
                    {lat != null && lng != null && (
                      <div style={{ fontFamily: 'var(--font-family-mono)', fontSize: '10px', color: '#64748B', marginTop: '2px' }}>
                        Lat: {lat.toFixed(5)}, Lng: {lng.toFixed(5)}
                      </div>
                    )}
                  </div>

                  {/* ========================================================================= */}
                  {/* REAL PHOTOS & VIDEOS RENDERING CONTAINER (NOT RAW JSON STRINGS!)         */}
                  {/* ========================================================================= */}
                  <div
                    style={{
                      border: '1.5px solid #CBD5E1',
                      borderRadius: '8px',
                      backgroundColor: '#F1F5F9',
                      padding: '10px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 800, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <ImageIcon size={13} style={{ color: '#2563EB' }} />
                        <span>Picha &amp; Video ({evidence.length})</span>
                      </span>
                      <span style={{ fontSize: '10px', color: '#64748B' }}>
                        {evidence.length === 0 ? 'Hakuna faili' : 'Bofya kutazama'}
                      </span>
                    </div>

                    {evidence.length === 0 ? (
                      <div style={{ padding: '16px', textAlign: 'center', fontSize: '11px', color: '#94A3B8', backgroundColor: '#FFFFFF', borderRadius: '6px', border: '1px dashed #CBD5E1' }}>
                        Mwananchi hakupakia faili la picha/video
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: '8px' }}>
                        {evidence.map((ev, i) => {
                          const url = buildMediaUrl(ev.path);
                          const isVideo = ev.mediaType === 'video' || ev.mimeType?.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(ev.filename || '');

                          return (
                            <div
                              key={i}
                              style={{
                                borderRadius: '6px',
                                overflow: 'hidden',
                                border: '1px solid #94A3B8',
                                backgroundColor: '#000000',
                                position: 'relative',
                                height: '72px'
                              }}
                            >
                              {isVideo ? (
                                <video
                                  src={url}
                                  controls
                                  preload="metadata"
                                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                />
                              ) : (
                                <img
                                  src={url}
                                  alt={ev.originalName || 'Evidence'}
                                  onClick={() => setLightboxImage(url)}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'zoom-in' }}
                                />
                              )}
                              <span
                                style={{
                                  position: 'absolute',
                                  bottom: '2px',
                                  left: '2px',
                                  backgroundColor: 'rgba(0, 0, 0, 0.75)',
                                  color: 'white',
                                  fontSize: '8px',
                                  fontWeight: 800,
                                  padding: '1px 3px',
                                  borderRadius: '3px'
                                }}
                              >
                                {isVideo ? '🎥' : '📸'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Bar */}
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    padding: '10px 14px',
                    borderTop: '1px solid #E2E8F0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '11px'
                  }}
                >
                  <span style={{ color: '#94A3B8' }}>{formatDate(doc.createdAt)}</span>
                  <Link
                    to={`/admin/incidents/${doc.trackingNumber}`}
                    style={{ color: '#2563EB', fontWeight: 700, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <span>Fungua Kwenye Eneo la Kazi</span>
                    <ExternalLink size={11} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ========================================================================= */
        /* MONGO DOCUMENT INSPECTOR (JSON BSON VIEWER WITH EMBEDDED REAL MEDIA)      */
        /* ========================================================================= */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {filteredIncidents.map((doc) => {
            const evidence = doc.evidence || [];
            return (
              <div
                key={doc._id}
                style={{
                  backgroundColor: '#0F172A',
                  color: '#F8FAFC',
                  borderRadius: '12px',
                  padding: '20px',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.2)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Database size={16} style={{ color: '#38BDF8' }} />
                    <span style={{ fontFamily: 'var(--font-family-mono)', fontSize: '13px', fontWeight: 800, color: '#38BDF8' }}>
                      db.incidents.find(&#123; trackingNumber: &quot;{doc.trackingNumber}&quot; &#125;)
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => handleCopy(JSON.stringify(doc, null, 2), doc._id)}
                      className="btn btn-sm"
                      style={{ backgroundColor: 'rgba(255, 255, 255, 0.1)', color: 'white', borderColor: 'rgba(255,255,255,0.2)', fontSize: '11px' }}
                    >
                      <Copy size={12} />
                      <span>{copiedId === doc._id ? 'Imenakiliwa' : 'Nakili JSON'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(doc)}
                      className="btn btn-sm"
                      style={{ backgroundColor: 'rgba(239, 68, 68, 0.2)', color: '#FCA5A5', borderColor: 'rgba(239, 68, 68, 0.4)', fontSize: '11px' }}
                    >
                      <Trash2 size={12} />
                      <span>Futa Document</span>
                    </button>
                  </div>
                </div>

                {/* Rendered Visual Media Strip right above JSON */}
                {evidence.length > 0 && (
                  <div
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      borderRadius: '8px',
                      padding: '12px',
                      marginBottom: '14px',
                      border: '1px solid rgba(255, 255, 255, 0.1)'
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#38BDF8', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <ImageIcon size={14} />
                      <span>Picha &amp; Video Zilizohifadhiwa Kwenye Document Hii ({evidence.length}):</span>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      {evidence.map((ev, i) => {
                        const url = buildMediaUrl(ev.path);
                        const isVideo = ev.mediaType === 'video' || ev.mimeType?.startsWith('video/');
                        return (
                          <div
                            key={i}
                            style={{
                              width: '100px',
                              height: '80px',
                              borderRadius: '6px',
                              overflow: 'hidden',
                              border: '1.5px solid #38BDF8',
                              backgroundColor: '#000',
                              position: 'relative'
                            }}
                          >
                            {isVideo ? (
                              <video src={url} controls style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                            ) : (
                              <img
                                src={url}
                                alt="ev"
                                onClick={() => setLightboxImage(url)}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'zoom-in' }}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Formatted JSON Box */}
                <pre
                  style={{
                    backgroundColor: '#0B132B',
                    padding: '14px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    fontFamily: 'var(--font-family-mono)',
                    fontSize: '11px',
                    color: '#93C5FD',
                    maxHeight: '220px',
                    overflowY: 'auto',
                    margin: 0,
                    lineHeight: 1.45
                  }}
                >
                  {JSON.stringify(doc, null, 2)}
                </pre>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxImage && (
        <div
          className="modal-overlay"
          onClick={() => setLightboxImage(null)}
          style={{ zIndex: 3200 }}
        >
          <img
            src={lightboxImage}
            alt="Preview"
            style={{ maxWidth: '92vw', maxHeight: '88vh', borderRadius: '12px' }}
          />
        </div>
      )}
    </div>
  );
}