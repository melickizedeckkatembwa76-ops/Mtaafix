import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, Polygon, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import {
  MapPin,
  Search,
  Navigation,
  ExternalLink,
  X,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Compass
} from 'lucide-react';
import { geolocationService } from '../../services/geolocationService';
import { useGeolocation } from '../../context/GeolocationContext';
import { geoJSONRingToLeaflet, toLeafletLatLng, validateLatLng } from '../../utils/coordinates';
import { DEFAULT_MAP_CENTER } from '../../utils/constants';

const createCustomIcon = (color, label, isLive = false) => {
  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        transform: translate(-50%, -100%);
      ">
        <div style="
          background-color: ${color};
          color: white;
          width: 36px;
          height: 36px;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(0,0,0,0.35);
          border: 2px solid white;
          ${isLive ? 'animation: pulse-ring 1.5s infinite;' : ''}
        ">
          <div style="transform: rotate(45deg); font-size: 15px;">${isLive ? '📡' : '📍'}</div>
        </div>
        ${
          label
            ? `<span style="background: rgba(23, 32, 51, 0.92); color: white; font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 4px; box-shadow: 0 2px 6px rgba(0,0,0,0.25); margin-top: 3px; white-space: nowrap;">${label}</span>`
            : ''
        }
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36]
  });
};

function MapClickHandler({ onLocationSelect }) {
  useMapEvents({
    click(e) {
      if (onLocationSelect) {
        onLocationSelect(e.latlng.lat, e.latlng.lng, null);
      }
    }
  });
  return null;
}

function MapRecenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && Number.isFinite(center[0]) && Number.isFinite(center[1])) {
      map.flyTo(center, 15, { duration: 0.9 });
    }
  }, [center?.[0], center?.[1], map]);
  return null;
}

function renderBoundaryPolygons(boundary) {
  if (!boundary?.coordinates) return [];
  if (boundary.type === 'Polygon') {
    const outer = boundary.coordinates[0];
    return outer?.length ? [geoJSONRingToLeaflet(outer)] : [];
  }
  if (boundary.type === 'MultiPolygon') {
    return boundary.coordinates
      .map((poly) => (poly?.[0]?.length ? geoJSONRingToLeaflet(poly[0]) : null))
      .filter(Boolean);
  }
  return [];
}

export function LocationPickerMap({
  latitude,
  longitude,
  onLocationSelect,
  reporterLat = null,
  reporterLng = null,
  reporterAccuracy = null,
  height = '440px',
  interactive = true,
  showSearchBar = true
}) {
  const {
    deviceLocation,
    selectedTargetLocation,
    selectTargetPlace,
    startPrecisionAcquisition,
    isAcquiring
  } = useGeolocation();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchMeta, setSearchMeta] = useState({ isAmbiguous: false, ambiguityReason: null, emptyResultMessage: null, mlEngineStatus: null });
  const [isSearching, setIsSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [landmarks, setLandmarks] = useState([]);

  const searchCacheRef = useRef(new Map());
  const abortControllerRef = useRef(null);
  const debounceTimerRef = useRef(null);

  // Load landmarks (boundaries) from backend once
  useEffect(() => {
    let active = true;
    async function loadLandmarks() {
      try {
        const resp = await geolocationService.getLandmarks();
        if (active && resp.success && resp.data?.landmarks) {
          setLandmarks(resp.data.landmarks);
        }
      } catch (err) {
        console.debug('[LocationPickerMap] Landmark fetch error:', err.message);
      }
    }
    loadLandmarks();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  const targetCoordCheck = validateLatLng(latitude, longitude);
  const effectiveDeviceLat = reporterLat ?? deviceLocation.latitude;
  const effectiveDeviceLng = reporterLng ?? deviceLocation.longitude;
  const effectiveDeviceAcc = reporterAccuracy ?? deviceLocation.accuracy;
  const deviceCoordCheck = validateLatLng(effectiveDeviceLat, effectiveDeviceLng);

  const mapCenter = useMemo(() => {
    if (targetCoordCheck.isValid) return toLeafletLatLng(targetCoordCheck.latitude, targetCoordCheck.longitude);
    if (deviceCoordCheck.isValid) return toLeafletLatLng(deviceCoordCheck.latitude, deviceCoordCheck.longitude);
    return DEFAULT_MAP_CENTER;
  }, [targetCoordCheck.isValid, targetCoordCheck.latitude, targetCoordCheck.longitude, deviceCoordCheck.isValid, deviceCoordCheck.latitude, deviceCoordCheck.longitude]);

  const targetLabel = selectedTargetLocation?.name
    ? selectedTargetLocation.name.slice(0, 26)
    : 'Eneo Lililochaguliwa';
  const targetIcon = useMemo(() => createCustomIcon('#EF4444', targetLabel, false), [targetLabel]);
  const deviceIcon = useMemo(() => createCustomIcon('#2563EB', 'GPS Yako Halisi', true), []);

  const executeSearch = useCallback(
    async (rawQuery) => {
      const q = rawQuery.trim();
      if (q.length < 2) {
        setSearchResults([]);
        setSearchMeta({ isAmbiguous: false, ambiguityReason: null, emptyResultMessage: null, mlEngineStatus: null });
        setIsSearching(false);
        return;
      }

      const biasKey = deviceCoordCheck.isValid
        ? `${deviceCoordCheck.latitude.toFixed(2)},${deviceCoordCheck.longitude.toFixed(2)}`
        : 'nobias';
      const cacheKey = `${q.toLowerCase()}|${biasKey}`;
      const cached = searchCacheRef.current.get(cacheKey);
      if (cached) {
        setSearchResults(cached.candidates || []);
        setSearchMeta({
          isAmbiguous: Boolean(cached.isAmbiguous),
          ambiguityReason: cached.ambiguityReason || null,
          emptyResultMessage: cached.emptyResultMessage || null,
          mlEngineStatus: cached.mlDiagnostics?.mlEngineStatus || null
        });
        setDropdownOpen(true);
        setIsSearching(false);
        return;
      }

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsSearching(true);
      try {
        const resp = await geolocationService.searchPlaces(
          {
            q,
            lat: deviceCoordCheck.isValid ? deviceCoordCheck.latitude : null,
            lon: deviceCoordCheck.isValid ? deviceCoordCheck.longitude : null,
            limit: 8
          },
          { signal: controller.signal }
        );

        if (resp.success && resp.data) {
          searchCacheRef.current.set(cacheKey, resp.data);
          setSearchResults(resp.data.candidates || []);
          setSearchMeta({
            isAmbiguous: Boolean(resp.data.isAmbiguous),
            ambiguityReason: resp.data.ambiguityReason || null,
            emptyResultMessage: resp.data.emptyResultMessage || null,
            mlEngineStatus: resp.data.mlDiagnostics?.mlEngineStatus || null
          });
          setDropdownOpen(true);
        }
      } catch (err) {
        if (err.originalError?.name !== 'CanceledError' && err.originalError?.code !== 'ERR_CANCELED') {
          console.warn('[LocationPickerMap] Search error:', err.message);
        }
      } finally {
        if (abortControllerRef.current === controller) {
          setIsSearching(false);
        }
      }
    },
    [deviceCoordCheck.isValid, deviceCoordCheck.latitude, deviceCoordCheck.longitude]
  );

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (val.trim().length < 2) {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      setSearchResults([]);
      setDropdownOpen(false);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    debounceTimerRef.current = setTimeout(() => {
      executeSearch(val);
    }, 320);
  };

  const handleSelectPlace = (place) => {
    if (!place || !validateLatLng(place.latitude, place.longitude).isValid) return;

    // 1. Store as target place (never overwrites device GPS)
    selectTargetPlace(place);
    setSearchQuery(place.displayLabel || place.name);
    setDropdownOpen(false);

    // 2. Notify parent form / diagnostics
    if (onLocationSelect) {
      onLocationSelect(place.latitude, place.longitude, place);
    }

    // 3. Record continuous-learning feedback asynchronously
    const rejected = searchResults
      .filter((r) => r.candidateId !== place.candidateId)
      .slice(0, 6)
      .map((r) => ({
        candidateId: r.candidateId,
        name: r.name,
        category: r.category,
        region: r.region,
        district: r.district,
        ward: r.ward,
        source: r.source,
        score: r.score ?? null
      }));

    geolocationService
      .submitSearchFeedback({
        query: searchQuery.trim() || place.name,
        selectedLandmarkId: place.landmarkId || null,
        selectedExternalId: place.externalId || null,
        selectedCandidate: {
          candidateId: place.candidateId,
          name: place.name,
          officialName: place.officialName,
          category: place.category,
          region: place.region,
          district: place.district,
          ward: place.ward,
          latitude: place.latitude,
          longitude: place.longitude,
          source: place.source,
          score: place.score ?? null,
          isVerified: Boolean(place.isVerified)
        },
        rejectedCandidates: rejected,
        searchContext: {
          biasLocation: deviceCoordCheck.isValid
            ? {
                latitude: deviceCoordCheck.latitude,
                longitude: deviceCoordCheck.longitude,
                accuracyMeters: effectiveDeviceAcc
              }
            : null,
          candidateCount: searchResults.length,
          ambiguous: searchMeta.isAmbiguous,
          modelMode: searchMeta.mlEngineStatus || 'COLD_START_HYBRID'
        },
        feedbackType: 'USER_SELECTION'
      })
      .catch(() => {});
  };

  const handleUseMyCurrentLocation = () => {
    if (deviceCoordCheck.isValid && onLocationSelect) {
      onLocationSelect(deviceCoordCheck.latitude, deviceCoordCheck.longitude, { source: 'DEVICE_GPS' });
    }
    startPrecisionAcquisition();
  };

  const googleMapsUrl = targetCoordCheck.isValid
    ? `https://www.google.com/maps?q=${targetCoordCheck.latitude},${targetCoordCheck.longitude}`
    : deviceCoordCheck.isValid
    ? `https://www.google.com/maps?q=${deviceCoordCheck.latitude},${deviceCoordCheck.longitude}`
    : `https://www.google.com/maps?q=${DEFAULT_MAP_CENTER[0]},${DEFAULT_MAP_CENTER[1]}`;

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-sm)'
      }}
    >
      {/* Top Separated Action Bar: A. Device GPS  vs  B. Place Search */}
      {interactive && showSearchBar && (
        <div
          style={{
            position: 'absolute',
            top: '10px',
            left: '10px',
            right: '10px',
            zIndex: 1000,
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            alignItems: 'flex-start'
          }}
        >
          {/* B. Place Search Bar (Photon + MongoDB + Python ML) */}
          <div style={{ position: 'relative', flex: '1 1 280px', minWidth: '230px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                backgroundColor: 'rgba(255, 255, 255, 0.98)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-md)',
                padding: '0 10px',
                border: '1px solid var(--border-color)'
              }}
            >
              {isSearching ? (
                <RefreshCw size={15} className="spin" style={{ color: 'var(--color-primary-blue)', marginRight: '6px' }} />
              ) : (
                <Search size={15} style={{ color: 'var(--color-primary-blue)', marginRight: '6px' }} />
              )}
              <input
                type="text"
                placeholder="Tafuta mahali (mf. Mabibo, NIT, Loyola High School, Muhimbili)..."
                value={searchQuery}
                onChange={handleSearchChange}
                onFocus={() => {
                  if (searchResults.length > 0 || searchMeta.emptyResultMessage) setDropdownOpen(true);
                }}
                style={{
                  width: '100%',
                  padding: '9px 4px',
                  border: 'none',
                  outline: 'none',
                  fontSize: '12px',
                  fontWeight: 600,
                  backgroundColor: 'transparent',
                  color: 'var(--color-text-dark)'
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults([]);
                    setDropdownOpen(false);
                  }}
                  style={{ color: 'var(--color-text-muted)', cursor: 'pointer', background: 'none', border: 'none' }}
                  title="Futa utafutaji"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Search Candidates Dropdown */}
            {dropdownOpen && (searchResults.length > 0 || searchMeta.emptyResultMessage) && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  marginTop: '4px',
                  backgroundColor: 'white',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-lg)',
                  border: '1px solid var(--border-color)',
                  maxHeight: '290px',
                  overflowY: 'auto',
                  zIndex: 1100
                }}
              >
                {searchMeta.isAmbiguous && (
                  <div
                    style={{
                      padding: '6px 12px',
                      backgroundColor: '#FEF3C7',
                      color: '#92400E',
                      fontSize: '11px',
                      fontWeight: 600,
                      borderBottom: '1px solid #FDE68A',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <AlertTriangle size={13} />
                    <span>Matokeo mengi yanafanana — chagua mahali halisi unakotaka:</span>
                  </div>
                )}

                {searchResults.length === 0 ? (
                  <div style={{ padding: '12px', fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    {searchMeta.emptyResultMessage || 'Hakuna eneo lililopatikana.'}
                  </div>
                ) : (
                  searchResults.map((place, idx) => (
                    <div
                      key={place.candidateId || idx}
                      onClick={() => handleSelectPlace(place)}
                      style={{
                        padding: '9px 12px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        borderBottom: '1px solid var(--border-color-light)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: '8px'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-primary-blue-light)')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'white')}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', flex: 1 }}>
                        <MapPin size={14} style={{ color: 'var(--color-primary-blue)', flexShrink: 0, marginTop: '2px' }} />
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={{ color: 'var(--color-text-dark)' }}>{place.name}</strong>
                            <span
                              style={{
                                fontSize: '9px',
                                fontWeight: 700,
                                padding: '1px 5px',
                                borderRadius: '4px',
                                backgroundColor: '#EFF6FF',
                                color: '#1D4ED8'
                              }}
                            >
                              {place.category}
                            </span>
                            {place.isVerified ? (
                              <span
                                style={{
                                  fontSize: '9px',
                                  fontWeight: 700,
                                  padding: '1px 5px',
                                  borderRadius: '4px',
                                  backgroundColor: '#DCFCE7',
                                  color: '#166534',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '2px'
                                }}
                              >
                                <CheckCircle2 size={10} /> Verified
                              </span>
                            ) : (
                              <span
                                style={{
                                  fontSize: '9px',
                                  fontWeight: 600,
                                  padding: '1px 5px',
                                  borderRadius: '4px',
                                  backgroundColor: '#F3F4F6',
                                  color: '#4B5563'
                                }}
                              >
                                OSM Unverified
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                            {[place.ward, place.district, place.region].filter(Boolean).join(', ') || 'Tanzania'}
                            {place.isApproximateArea ? ' • Eneo la kati pekee (Approximate center)' : ''}
                          </div>
                          {place.matchReasons?.length > 0 && (
                            <div style={{ fontSize: '10px', color: '#64748B', marginTop: '2px' }}>
                              {place.matchReasons[0]}
                            </div>
                          )}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right', whiteSpace: 'nowrap', fontSize: '10px', color: '#475569' }}>
                        {place.distanceMeters != null && effectiveDeviceAcc != null && effectiveDeviceAcc <= 150 ? (
                          <div style={{ fontWeight: 700, color: 'var(--color-primary-blue)' }}>
                            {place.distanceMeters < 1000
                              ? `${Math.round(place.distanceMeters)} m`
                              : `${(place.distanceMeters / 1000).toFixed(2)} km`}
                          </div>
                        ) : (
                          <div style={{ fontFamily: 'var(--font-family-mono)', fontSize: '9px', color: '#64748B' }}>
                            {Number(place.latitude).toFixed(4)}, {Number(place.longitude).toFixed(4)}
                          </div>
                        )}
                        {place.score != null && <div>Match: {(place.score * 100).toFixed(0)}%</div>}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* A. Separate Device GPS Action */}
          <button
            type="button"
            onClick={handleUseMyCurrentLocation}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: 'white',
              color: 'var(--color-primary-navy)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              padding: '8px 12px',
              fontSize: '12px',
              fontWeight: 700,
              boxShadow: 'var(--shadow-md)',
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
            title="Tumia GPS halisi ya kifaa chako (haitabadilisha jina ulilotafuta)"
          >
            {isAcquiring ? <RefreshCw size={14} className="spin" /> : <Compass size={14} style={{ color: '#2563EB' }} />}
            <span>{isAcquiring ? 'Inasoma GPS...' : 'Tumia GPS Yangu'}</span>
          </button>

          {/* External Compare Link */}
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: 'white',
              color: 'var(--color-text-dark)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              padding: '8px 10px',
              fontSize: '12px',
              fontWeight: 600,
              boxShadow: 'var(--shadow-md)',
              textDecoration: 'none',
              whiteSpace: 'nowrap'
            }}
            title="Linganisha alama hii kwenye Google Maps"
          >
            <span>Google Maps</span>
            <ExternalLink size={12} />
          </a>
        </div>
      )}

      {/* Map View */}
      <div style={{ height, width: '100%' }}>
        <MapContainer center={mapCenter} zoom={15} scrollWheelZoom={interactive} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {interactive && <MapClickHandler onLocationSelect={onLocationSelect} />}
          <MapRecenter center={mapCenter} />

          {/* Device GPS Accuracy Circle */}
          {deviceCoordCheck.isValid && effectiveDeviceAcc && (
            <Circle
              center={toLeafletLatLng(deviceCoordCheck.latitude, deviceCoordCheck.longitude)}
              radius={effectiveDeviceAcc}
              pathOptions={{ fillColor: '#2563EB', fillOpacity: 0.14, color: '#2563EB', weight: 1.5 }}
            />
          )}

          {/* Landmark Boundary Polygons & MultiPolygons */}
          {landmarks.map((lm) => {
            const rings = renderBoundaryPolygons(lm.boundary);
            if (rings.length === 0) return null;
            return rings.map((leafletPositions, ringIdx) => (
              <Polygon
                key={`${lm._id || lm.name}-${ringIdx}`}
                positions={leafletPositions}
                pathOptions={{
                  color: lm.isVerified ? '#2563EB' : '#94A3B8',
                  fillColor: lm.isVerified ? '#3B82F6' : '#CBD5E1',
                  fillOpacity: lm.isVerified ? 0.12 : 0.08,
                  weight: lm.isVerified ? 2 : 1.5,
                  dashArray: '5, 5'
                }}
              >
                <Popup>
                  <div style={{ fontSize: '12px' }}>
                    <strong>{lm.name}</strong>
                    <div style={{ color: '#64748B', fontSize: '11px', marginTop: '2px' }}>
                      {lm.description || `${lm.ward || ''} ${lm.district || ''}`}
                    </div>
                    <span style={{ fontSize: '10px', fontWeight: 700, color: lm.isVerified ? '#16A34A' : '#64748B', marginTop: '4px', display: 'inline-block' }}>
                      {lm.isVerified ? '✓ Mpaka Uliothibitishwa (Verified Boundary)' : 'OSM Boundary (Unverified)'}
                    </span>
                  </div>
                </Popup>
              </Polygon>
            ));
          })}

          {/* Selected Target / Incident Marker */}
          {targetCoordCheck.isValid && (
            <Marker
              position={toLeafletLatLng(targetCoordCheck.latitude, targetCoordCheck.longitude)}
              icon={targetIcon}
              draggable={interactive}
              eventHandlers={{
                dragend: (e) => {
                  const pos = e.target.getLatLng();
                  if (onLocationSelect) {
                    onLocationSelect(pos.lat, pos.lng, { source: 'MANUAL_PIN' });
                  }
                }
              }}
            >
              <Popup>
                <div style={{ fontSize: '12px' }}>
                  <strong>{selectedTargetLocation?.name || 'Eneo Lililochaguliwa'}</strong>
                  <br />
                  <span>
                    Lat: {targetCoordCheck.latitude.toFixed(6)}, Lng: {targetCoordCheck.longitude.toFixed(6)}
                  </span>
                  {interactive && (
                    <>
                      <br />
                      <small style={{ color: '#64748B' }}>Buruta pini nyekundu au bofya ramani kurekebisha.</small>
                    </>
                  )}
                </div>
              </Popup>
            </Marker>
          )}

          {/* Physical Device GPS Marker (kept distinct from searched target) */}
          {deviceCoordCheck.isValid && (
            <Marker position={toLeafletLatLng(deviceCoordCheck.latitude, deviceCoordCheck.longitude)} icon={deviceIcon}>
              <Popup>
                <div style={{ fontSize: '12px' }}>
                  <strong>Eneo la GPS la Kifaa Chako</strong>
                  <br />
                  <span>
                    Lat: {deviceCoordCheck.latitude.toFixed(6)}, Lng: {deviceCoordCheck.longitude.toFixed(6)}
                  </span>
                  {effectiveDeviceAcc != null && (
                    <>
                      <br />
                      <span>Usahihi umeripotiwa: ±{Math.round(effectiveDeviceAcc)}m</span>
                    </>
                  )}
                </div>
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>

      {/* Map Footer */}
      {interactive && (
        <div
          style={{
            position: 'absolute',
            bottom: '10px',
            left: '10px',
            right: '10px',
            zIndex: 400,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            padding: '6px 12px',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-sm)',
            fontSize: '11px',
            fontWeight: 600,
            color: 'var(--color-text-dark)'
          }}
        >
          <span>Tafuta mahali juu, tumia GPS ya kifaa, au bofya/buruta pini nyekundu (Manual Map Pin).</span>
          <span style={{ color: 'var(--color-primary-blue)' }}>
            {targetCoordCheck.isValid
              ? `Target: ${targetCoordCheck.latitude.toFixed(5)}, ${targetCoordCheck.longitude.toFixed(5)}`
              : deviceCoordCheck.isValid
              ? `GPS: ${deviceCoordCheck.latitude.toFixed(5)}, ${deviceCoordCheck.longitude.toFixed(5)}`
              : 'Hakuna pini bado'}
          </span>
        </div>
      )}
    </div>
  );
}
