import React, { useState, useEffect } from 'react';
import {
  Activity,
  MapPin,
  Compass,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Building2,
  Search,
  Database,
  Cpu
} from 'lucide-react';
import { useGeolocation } from '../../context/GeolocationContext';
import { geolocationService } from '../../services/geolocationService';
import { LocationPickerMap } from '../../components/maps/LocationPickerMap';

const PRESET_TEST_SITES = [
  { name: 'National Institute of Transport (NIT)', lat: -6.8029725, lng: 39.2218501, expectedStatus: 'INSIDE' },
  { name: 'Loyola High School (Mabibo Farasi)', lat: -6.8148511, lng: 39.2317281, expectedStatus: 'INSIDE' },
  { name: 'Mabibo Ward Center', lat: -6.808352, lng: 39.2273417, expectedStatus: 'AREA' },
  { name: 'Outside NIT (~250m North)', lat: -6.7985, lng: 39.22185, expectedStatus: 'NEAR' },
  { name: 'Muhimbili National Hospital', lat: -6.8065, lng: 39.2748, expectedStatus: 'INSIDE' },
  { name: 'Morogoro Regional Referral Hospital', lat: -6.8211, lng: 37.6656, expectedStatus: 'MOROGORO' }
];

const QUICK_SEARCH_QUERIES = [
  'Mabibo',
  'Mabibo Ubungo',
  'NIT',
  'National Institute of Transport',
  'National Institute Transport',
  'Loyola',
  'Loyola High School'
];

export function LocationDiagnosticsPage() {
  const {
    deviceLocation,
    selectedTargetLocation,
    selectTargetPlace,
    isAcquiring,
    startPrecisionAcquisition,
    diagnosticsPayload
  } = useGeolocation();

  const [activeLat, setActiveLat] = useState(deviceLocation.latitude ?? -6.8029725);
  const [activeLng, setActiveLng] = useState(deviceLocation.longitude ?? 39.2218501);
  const [activeAcc, setActiveAcc] = useState(deviceLocation.accuracy ?? 12);
  const [resolutionResult, setResolutionResult] = useState(diagnosticsPayload);
  const [systemDiag, setSystemDiag] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Search & ML Ranking Diagnostics state
  const [testQuery, setTestQuery] = useState('National Institute of Transport');
  const [searchResult, setSearchResult] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [trainReport, setTrainReport] = useState(null);

  const loadSystemDiagnostics = async () => {
    try {
      const resp = await geolocationService.getDiagnostics();
      if (resp.success) setSystemDiag(resp.data);
    } catch (err) {
      console.warn('System diagnostics error:', err.message);
    }
  };

  const runResolution = async (lat, lon, acc) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const resp = await geolocationService.resolveLocation({
        latitude: lat,
        longitude: lon,
        accuracyMeters: acc,
        timestamp: Date.now()
      });
      if (resp.success && resp.data) {
        setResolutionResult(resp.data);
      } else {
        setErrorMsg(resp.message || 'Resolution failed');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Request error');
    } finally {
      setLoading(false);
    }
  };

  const runSearchDiagnostic = async (qOverride = null) => {
    const q = (qOverride ?? testQuery).trim();
    if (q.length < 2) return;
    if (qOverride) setTestQuery(qOverride);
    setSearchLoading(true);
    try {
      const resp = await geolocationService.searchPlaces({
        q,
        lat: deviceLocation.latitude ?? activeLat,
        lon: deviceLocation.longitude ?? activeLng,
        limit: 8
      });
      if (resp.success) setSearchResult(resp.data);
    } catch (err) {
      setErrorMsg(err.message || 'Search diagnostic failed');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleTrainRanker = async () => {
    try {
      const resp = await geolocationService.trainPlaceRanker({ minExamples: 20 });
      if (resp.success) setTrainReport(resp.data);
    } catch (err) {
      setErrorMsg(err.message || 'Train ranker error');
    }
  };

  useEffect(() => {
    runResolution(activeLat, activeLng, activeAcc);
    loadSystemDiagnostics();
    runSearchDiagnostic('National Institute of Transport');
  }, []);

  useEffect(() => {
    if (deviceLocation.latitude != null && deviceLocation.longitude != null) {
      setActiveLat(deviceLocation.latitude);
      setActiveLng(deviceLocation.longitude);
      setActiveAcc(deviceLocation.accuracy ?? 15);
    }
  }, [deviceLocation.latitude, deviceLocation.longitude, deviceLocation.accuracy]);

  const handlePresetSelect = (site) => {
    setActiveLat(site.lat);
    setActiveLng(site.lng);
    setActiveAcc(10);
    runResolution(site.lat, site.lng, 10);
  };

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 'var(--space-6)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="badge badge-acknowledged" style={{ fontSize: '11px' }}>
            ADMIN LOCATION DIAGNOSTICS
          </span>
        </div>
        <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, color: 'var(--color-primary-navy)', marginTop: '4px' }}>
          Location Intelligence, GPS &amp; ML Ranking Diagnostics
        </h1>
        <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', margin: '4px 0 0' }}>
          Protected diagnostic view for verifying device GPS readings, Photon search, Python ML ranking, MongoDB 2dsphere queries, and verified polygon containment.
        </p>
      </div>

      {errorMsg && (
        <div className="card" style={{ borderLeft: '4px solid var(--color-danger)', marginBottom: 'var(--space-4)', padding: 'var(--space-3)' }}>
          <strong style={{ color: 'var(--color-danger)' }}>Error:</strong> {errorMsg}
        </div>
      )}

      {/* System Health Row: Python FastAPI ML & MongoDB Geospatial */}
      <div className="grid-2" style={{ gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <div className="card" style={{ borderLeft: `4px solid ${systemDiag?.pythonService?.reachable ? 'var(--color-success)' : '#F59E0B'}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <Cpu size={18} style={{ color: 'var(--color-primary-blue)' }} />
              Python Geospatial &amp; ML Service
            </h3>
            <button type="button" onClick={loadSystemDiagnostics} className="btn btn-secondary btn-sm">
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', marginTop: '12px', fontSize: '12px' }}>
            <div>
              Status: <strong>{systemDiag?.pythonService?.reachable ? 'UP (127.0.0.1:8001)' : 'OFFLINE (Node Fallback)'}</strong>
            </div>
            <div>
              Model Mode: <strong>{systemDiag?.pythonService?.modelMode || '—'}</strong>
            </div>
            <div>
              Projection: <strong>{resolutionResult?.diagnostics?.engineDetails?.metricProjection || 'UTM Zone 37S / WGS84'}</strong>
            </div>
            <div>
              Uptime: <strong>{systemDiag?.pythonService?.uptimeSeconds != null ? `${systemDiag.pythonService.uptimeSeconds}s` : '—'}</strong>
            </div>
          </div>
          <div style={{ marginTop: '10px', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button type="button" onClick={handleTrainRanker} className="btn btn-secondary btn-sm">
              Evaluate / Train Place Ranker
            </button>
            {trainReport && (
              <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                {trainReport.status}: {trainReport.reason || `P@1=${trainReport.trainedEvaluation?.precisionAt1}`}
              </span>
            )}
          </div>
        </div>

        <div className="card" style={{ borderLeft: `4px solid ${systemDiag?.mongodb?.geospatialQueryHealth === 'HEALTHY' ? 'var(--color-success)' : '#F59E0B'}` }}>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
            <Database size={18} style={{ color: 'var(--color-primary-blue)' }} />
            MongoDB Geospatial &amp; Provider Health
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', marginTop: '12px', fontSize: '12px' }}>
            <div>
              MongoDB Geo Health: <strong>{systemDiag?.mongodb?.geospatialQueryHealth || '—'}</strong>
            </div>
            <div>
              2dsphere Indexes:{' '}
              <strong>
                {systemDiag?.mongodb?.has2dSphereLocationIndex ? 'location ✓' : 'location ✗'} /{' '}
                {systemDiag?.mongodb?.has2dSphereBoundaryIndex ? 'boundary ✓' : 'boundary ✗'}
              </strong>
            </div>
            <div>
              Landmarks (Verified / Total):{' '}
              <strong>
                {systemDiag?.mongodb?.landmarksVerified ?? '—'} / {systemDiag?.mongodb?.landmarksTotal ?? '—'}
              </strong>
            </div>
            <div>
              With Boundaries / Feedback:{' '}
              <strong>
                {systemDiag?.mongodb?.landmarksWithBoundary ?? '—'} / {systemDiag?.mongodb?.feedbackRecordsCount ?? '—'}
              </strong>
            </div>
            <div style={{ gridColumn: 'span 2', color: 'var(--color-text-secondary)', fontSize: '11px' }}>
              Search Provider: <strong>{systemDiag?.providers?.photonBaseUrl || 'https://photon.komoot.io'}</strong> • Reverse:{' '}
              <strong>{systemDiag?.providers?.reverseGeocoder || 'NOMINATIM'}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Preset Calibration Sites */}
      <div className="card" style={{ padding: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <div style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, color: 'var(--color-text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>
          Calibration &amp; Boundary Verification Sites:
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {PRESET_TEST_SITES.map((site, i) => (
            <button
              key={i}
              type="button"
              onClick={() => handlePresetSelect(site)}
              className="btn btn-secondary btn-sm"
              style={{
                backgroundColor: Math.abs(activeLat - site.lat) < 0.0001 && Math.abs(activeLng - site.lng) < 0.0001 ? 'var(--color-primary-blue-light)' : 'var(--color-bg-surface)',
                borderColor: Math.abs(activeLat - site.lat) < 0.0001 && Math.abs(activeLng - site.lng) < 0.0001 ? 'var(--color-primary-blue)' : 'var(--border-color)'
              }}
            >
              <MapPin size={13} style={{ color: 'var(--color-primary-blue)' }} />
              <span>{site.name}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => startPrecisionAcquisition()}
            className="btn btn-primary btn-sm"
            style={{ marginLeft: 'auto' }}
          >
            <Compass size={14} className={isAcquiring ? 'spin' : ''} />
            <span>{isAcquiring ? 'Acquiring GPS...' : 'Read Actual Device GPS'}</span>
          </button>
        </div>
      </div>

      {/* Device Telemetry + Map Grid */}
      <div className="grid-2" style={{ gap: 'var(--space-6)', marginBottom: 'var(--space-6)', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {/* Device GPS Reading */}
          <div className="card" style={{ borderLeft: '4px solid var(--color-primary-blue)' }}>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Activity size={18} style={{ color: 'var(--color-primary-blue)' }} />
              Device GPS &amp; Coordinate Validation
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginTop: '10px', fontSize: '12px' }}>
              <div>
                <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Device Latitude:</span>
                <strong>{deviceLocation.latitude != null ? deviceLocation.latitude.toFixed(6) : 'Not acquired'}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Device Longitude:</span>
                <strong>{deviceLocation.longitude != null ? deviceLocation.longitude.toFixed(6) : 'Not acquired'}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>GPS Accuracy:</span>
                <strong>
                  {deviceLocation.accuracy != null
                    ? `±${Math.round(deviceLocation.accuracy)}m (${deviceLocation.accuracyClass})`
                    : '—'}
                </strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Position Timestamp:</span>
                <strong>{deviceLocation.timestamp ? new Date(deviceLocation.timestamp).toLocaleTimeString() : '—'}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Inspected Point (Active):</span>
                <strong>
                  {activeLat.toFixed(6)}, {activeLng.toFixed(6)}
                </strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Coordinate Validation:</span>
                <strong style={{ color: resolutionResult?.validation?.isValid !== false ? 'var(--color-success)' : 'var(--color-danger)' }}>
                  {resolutionResult?.validation?.isValid !== false ? 'VALID WGS84' : 'INVALID'}
                  {resolutionResult?.validation?.withinTanzania === false ? ' (Outside TZ)' : ''}
                </strong>
              </div>
            </div>
          </div>

          {/* Boundary & Landmark Containment */}
          <div className="card" style={{ borderLeft: resolutionResult?.nearestLandmark?.locationStatus === 'INSIDE' ? '4px solid var(--color-success)' : '4px solid #F59E0B' }}>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Building2 size={18} style={{ color: 'var(--color-primary-blue)' }} />
              Verified Boundary Containment ({loading ? 'Evaluating...' : resolutionResult?.diagnostics?.spatialEngine || '—'})
            </h3>

            {resolutionResult?.nearestLandmark ? (
              <div style={{ marginTop: '10px' }}>
                <span
                  style={{
                    backgroundColor: resolutionResult.nearestLandmark.locationStatus === 'INSIDE' ? '#DCFCE7' : '#FEF3C7',
                    color: resolutionResult.nearestLandmark.locationStatus === 'INSIDE' ? '#166534' : '#92400E',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: 'var(--radius-full)'
                  }}
                >
                  {resolutionResult.nearestLandmark.displayLabel || resolutionResult.nearestLandmark.name}
                </span>
                <div style={{ fontSize: '15px', fontWeight: 800, marginTop: '6px' }}>{resolutionResult.nearestLandmark.name}</div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                  Distance: <strong>{resolutionResult.nearestLandmark.distanceMeters} m</strong> • Verified Boundary:{' '}
                  <strong>{resolutionResult.nearestLandmark.verifiedBoundary ? 'YES' : 'NO'}</strong>
                </div>
              </div>
            ) : (
              <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '8px' }}>
                No landmark within proximity radius at these coordinates.
              </p>
            )}

            <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border-color-light)', fontSize: '12px' }}>
              <strong>Admin Hierarchy:</strong>{' '}
              {[
                resolutionResult?.administrativeLocation?.ward,
                resolutionResult?.administrativeLocation?.district,
                resolutionResult?.administrativeLocation?.region,
                resolutionResult?.administrativeLocation?.country
              ]
                .filter(Boolean)
                .join(', ') || '—'}
              <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                Final Selected Target: <strong>{selectedTargetLocation?.displayLabel || 'None selected'}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Map Visualizer */}
        <div className="card" style={{ padding: 'var(--space-4)' }}>
          <h3 className="card-title" style={{ marginBottom: '8px' }}>
            Visual Boundary &amp; Search Verification
          </h3>
          <LocationPickerMap
            latitude={activeLat}
            longitude={activeLng}
            onLocationSelect={(lat, lon, meta) => {
              setActiveLat(lat);
              setActiveLng(lon);
              if (meta && meta.name) selectTargetPlace(meta);
              runResolution(lat, lon, 12);
            }}
            reporterLat={deviceLocation.latitude}
            reporterLng={deviceLocation.longitude}
            reporterAccuracy={deviceLocation.accuracy}
            height="430px"
            interactive={true}
          />
        </div>
      </div>

      {/* Photon + Python ML Search Ranking Inspector */}
      <div className="card" style={{ marginBottom: 'var(--space-6)' }}>
        <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Search size={18} style={{ color: 'var(--color-primary-blue)' }} />
          Photon Search &amp; Python ML Candidate Ranking Inspector
        </h3>

        <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
          <input
            type="text"
            className="form-input"
            style={{ flex: '1 1 260px' }}
            value={testQuery}
            onChange={(e) => setTestQuery(e.target.value)}
            placeholder="Enter place query (e.g. Mabibo, NIT, National Institute of Transport, Loyola)"
          />
          <button type="button" onClick={() => runSearchDiagnostic()} className="btn btn-primary btn-sm" disabled={searchLoading}>
            {searchLoading ? 'Searching...' : 'Run Search + ML Rank'}
          </button>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
          {QUICK_SEARCH_QUERIES.map((q) => (
            <button key={q} type="button" onClick={() => runSearchDiagnostic(q)} className="btn btn-secondary btn-sm" style={{ fontSize: '11px' }}>
              {q}
            </button>
          ))}
        </div>

        {searchResult && (
          <div style={{ marginTop: '14px' }}>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '12px', marginBottom: '10px' }}>
              <span>
                Normalized: <code>{searchResult.normalizedQuery}</code>
              </span>
              <span>
                MongoDB: <strong>{searchResult.sources?.mongodbCount ?? 0}</strong>
              </span>
              <span>
                Photon: <strong>{searchResult.sources?.photonCount ?? 0}</strong>{' '}
                {searchResult.sources?.photonFromCache ? '(cached)' : ''}
                {searchResult.sources?.photonError ? ` (${searchResult.sources.photonError})` : ''}
              </span>
              <span>
                ML Engine: <strong>{searchResult.mlDiagnostics?.mlEngineStatus}</strong> ({searchResult.mlDiagnostics?.modelMode})
              </span>
              <span>
                Ambiguous: <strong>{searchResult.isAmbiguous ? 'YES' : 'NO'}</strong>
              </span>
            </div>

            {searchResult.candidates?.length > 0 ? (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Rank &amp; Name</th>
                      <th>Coordinates [Lat, Lon]</th>
                      <th>Admin (Ward, District, Region)</th>
                      <th>Source &amp; Verification</th>
                      <th>ML Score</th>
                      <th>Match Reasons</th>
                    </tr>
                  </thead>
                  <tbody>
                    {searchResult.candidates.map((c, idx) => (
                      <tr key={c.candidateId || idx}>
                        <td>
                          <strong>
                            #{idx + 1} {c.name}
                          </strong>
                          <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>{c.category}</div>
                        </td>
                        <td style={{ fontFamily: 'var(--font-family-mono)', fontSize: '11px' }}>
                          {Number(c.latitude).toFixed(6)}, {Number(c.longitude).toFixed(6)}
                        </td>
                        <td style={{ fontSize: '12px' }}>{[c.ward, c.district, c.region].filter(Boolean).join(', ') || '—'}</td>
                        <td>
                          <span className="badge badge-acknowledged" style={{ fontSize: '10px' }}>
                            {c.source}
                          </span>{' '}
                          {c.isVerified ? (
                            <span className="badge badge-resolved" style={{ fontSize: '10px' }}>
                              <CheckCircle2 size={10} /> Verified
                            </span>
                          ) : (
                            <span style={{ fontSize: '10px', color: 'var(--color-text-secondary)' }}>Unverified</span>
                          )}
                        </td>
                        <td>
                          <strong>{c.score != null ? (c.score * 100).toFixed(1) + '%' : '—'}</strong>
                        </td>
                        <td style={{ fontSize: '11px' }}>{(c.matchReasons || []).join('; ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>{searchResult.emptyResultMessage}</p>
            )}
          </div>
        )}
      </div>

      {/* Evaluated Boundary Candidates Table */}
      {resolutionResult?.candidates && resolutionResult.candidates.length > 0 && (
        <div className="card">
          <h3 className="card-title">Evaluated Nearby Landmarks &amp; Polygons ({resolutionResult.candidates.length})</h3>
          <div className="table-container" style={{ marginTop: '10px' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Landmark</th>
                  <th>Source</th>
                  <th>Category</th>
                  <th>Distance</th>
                  <th>Boundary Status</th>
                </tr>
              </thead>
              <tbody>
                {resolutionResult.candidates.slice(0, 12).map((c, i) => (
                  <tr key={i}>
                    <td>
                      <strong>{c.name}</strong>
                    </td>
                    <td>
                      <span className="badge badge-acknowledged" style={{ fontSize: '10px' }}>
                        {c.source}
                      </span>
                    </td>
                    <td>{c.category}</td>
                    <td>{c.distanceMeters != null ? `${c.distanceMeters} m` : '—'}</td>
                    <td>
                      {c.isInside ? (
                        <span className="badge badge-resolved" style={{ fontSize: '10px' }}>
                          INSIDE VERIFIED BOUNDARY
                        </span>
                      ) : (
                        <span style={{ color: 'var(--color-text-muted)', fontSize: '12px' }}>Outside</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
