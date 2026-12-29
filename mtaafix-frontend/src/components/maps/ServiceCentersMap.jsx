import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import {
  Navigation,
  Phone,
  ExternalLink,
  Clock,
  Route as RouteIcon,
  ArrowRight,
  Crosshair,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ListChecks,
  Radio
} from 'lucide-react';
import { geolocationService } from '../../services/geolocationService';
import { formatTravelTime } from '../../utils/formatters';

// Tanzania bbox used strictly to detect probable [lng, lat] swaps (never alters coordinates)
const TZ_BBOX = { minLon: 29.3, minLat: -11.8, maxLon: 40.6, maxLat: -0.95 };

function isWithinTz(lat, lng) {
  return lat >= TZ_BBOX.minLat && lat <= TZ_BBOX.maxLat && lng >= TZ_BBOX.minLon && lng <= TZ_BBOX.maxLon;
}

function validatePoint(point, role) {
  if (!point) return { valid: false, error: `Missing ${role} coordinates` };
  const lat = Number(point.lat);
  const lng = Number(point.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { valid: false, error: `Invalid ${role} coordinates (must be finite numbers)` };
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { valid: false, error: `${role} coordinates out of valid WGS84 range` };
  }
  if (lat === 0 && lng === 0) {
    return { valid: false, error: `${role} coordinates (0, 0) are invalid` };
  }
  if (!isWithinTz(lat, lng) && Math.abs(lng) <= 90 && isWithinTz(lng, lat)) {
    return { valid: false, error: `${role} latitude/longitude appear swapped (${lat}, ${lng})` };
  }
  return {
    valid: true,
    point: {
      label: (point.label && String(point.label).trim()) || (role === 'source' ? 'Source' : 'Destination'),
      lat,
      lng
    }
  };
}

function createBadgeMarkerIcon(letter, bgColor, label = '') {
  const shortLabel = label ? (label.length > 26 ? `${label.slice(0, 24)}…` : label) : '';
  return L.divIcon({
    className: `route-pin-${letter}`,
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        <div style="
          width:34px;height:34px;border-radius:50% 50% 50% 0;
          transform:rotate(-45deg);
          background:${bgColor};
          border:2.5px solid #FFFFFF;
          box-shadow:0 4px 12px rgba(0,0,0,0.35);
          display:flex;align-items:center;justify-content:center;
        ">
          <span style="transform:rotate(45deg);color:#FFFFFF;font-weight:900;font-size:14px;line-height:1;">${letter}</span>
        </div>
        ${shortLabel ? `
          <div style="
            margin-top:4px;background:rgba(15,23,42,0.9);color:#FFFFFF;
            padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;
            white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.25);
          ">${shortLabel}</div>
        ` : ''}
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  });
}

function createResponderIcon(name = 'Unit') {
  return L.divIcon({
    className: 'active-responder-pin',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
        <div style="
          width:20px;height:20px;border-radius:50%;
          background:#2563EB;border:3px solid #FFFFFF;
          box-shadow:0 0 0 6px rgba(37,99,235,0.28), 0 4px 10px rgba(0,0,0,0.35);
        "></div>
        <div style="
          margin-top:3px;background:#1D4ED8;color:#FFFFFF;
          padding:1px 6px;border-radius:999px;font-size:9px;font-weight:800;white-space:nowrap;
        ">${name.slice(0, 18)}</div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  });
}

function MapCameraController({ viewMode, sourcePt, destPt, responderPt, allPoints, triggerSeq }) {
  const map = useMap();
  const pointsKey = JSON.stringify(allPoints || []);

  useEffect(() => {
    if (viewMode === 'SOURCE' && sourcePt) {
      map.flyTo(sourcePt, 16, { duration: 0.7 });
    } else if (viewMode === 'DESTINATION' && destPt) {
      map.flyTo(destPt, 16, { duration: 0.7 });
    } else if (viewMode === 'RESPONDER' && responderPt) {
      map.flyTo(responderPt, 16, { duration: 0.7 });
    } else if (allPoints && allPoints.length >= 2) {
      const bounds = L.latLngBounds(allPoints);
      map.fitBounds(bounds, { padding: [64, 64], maxZoom: 15, animate: true });
    } else if (allPoints && allPoints.length === 1) {
      map.flyTo(allPoints[0], 15, { duration: 0.7 });
    }
  }, [viewMode, triggerSeq, pointsKey, map]);

  return null;
}

export function ServiceCentersMap({
  // New explicit single-source-of-truth props
  source = null,
  destination = null,
  routeData = null,
  responderLocation = null,
  // Backward-compatible props
  incidentLat,
  incidentLng,
  incidentLabel = 'Source',
  serviceCenters = [],
  height = '380px',
  showHud = true,
  showSteps = true
}) {
  const [viewMode, setViewMode] = useState('ROUTE'); // ROUTE | SOURCE | DESTINATION | RESPONDER
  const [triggerSeq, setTriggerSeq] = useState(0);
  const [fetchedRoute, setFetchedRoute] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeFetchError, setRouteFetchError] = useState(null);
  const [stepsOpen, setStepsOpen] = useState(false);

  // Normalize & validate source endpoint
  const rawSource = useMemo(() => {
    if (source) return source;
    if (incidentLat !== undefined && incidentLng !== undefined) {
      return { label: incidentLabel, lat: incidentLat, lng: incidentLng };
    }
    return null;
  }, [source, incidentLat, incidentLng, incidentLabel]);

  // Normalize & validate destination endpoint
  const primaryCenterItem = (serviceCenters && serviceCenters[0]) || null;
  const primaryCenterDoc = primaryCenterItem?.serviceCenter || primaryCenterItem || null;

  const rawDestination = useMemo(() => {
    if (destination) return destination;
    const coords = primaryCenterDoc?.location?.coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      return {
        label: primaryCenterDoc.name || 'Destination',
        lat: coords[1], // GeoJSON [lng, lat] -> { lat, lng }
        lng: coords[0]
      };
    }
    return null;
  }, [destination, primaryCenterDoc]);

  const srcValidation = useMemo(() => validatePoint(rawSource, 'source'), [rawSource]);
  const dstValidation = useMemo(() => (rawDestination ? validatePoint(rawDestination, 'destination') : { valid: false, error: null }), [rawDestination]);
  const responderValidation = useMemo(
    () => (responderLocation ? validatePoint(responderLocation, 'responder') : { valid: false, error: null }),
    [responderLocation]
  );

  const validSource = srcValidation.valid ? srcValidation.point : null;
  const validDest = dstValidation.valid ? dstValidation.point : null;
  const validResponder = responderValidation.valid ? responderValidation.point : null;

  // Fetch real road route whenever source & destination change and no pre-fetched real geometry exists
  const routeKey = validSource && validDest
    ? `${validSource.lat.toFixed(6)},${validSource.lng.toFixed(6)}->${validDest.lat.toFixed(6)},${validDest.lng.toFixed(6)}`
    : null;

  const hasValidPrefetchedRoute =
    routeData &&
    !routeData.isApproximate &&
    routeData.geometry?.type === 'LineString' &&
    Array.isArray(routeData.geometry.coordinates) &&
    routeData.geometry.coordinates.length >= 2;

  useEffect(() => {
    if (!routeKey || !validSource || !validDest) {
      setFetchedRoute(null);
      setRouteFetchError(null);
      return;
    }
    if (hasValidPrefetchedRoute) {
      setFetchedRoute(routeData);
      setRouteFetchError(null);
      return;
    }

    let cancelled = false;
    setLoadingRoute(true);
    setRouteFetchError(null);

    geolocationService
      .computeRoute({ source: validSource, destination: validDest })
      .then((res) => {
        if (cancelled) return;
        if (res?.success && res?.data) {
          setFetchedRoute(res.data);
          if (res.data.isApproximate) {
            setRouteFetchError(res.data.routingError || 'Routing service unavailable');
          }
        } else {
          setFetchedRoute(null);
          setRouteFetchError(res?.message || 'Routing service unavailable');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setFetchedRoute(null);
        setRouteFetchError(err?.response?.data?.message || err?.message || 'Routing API request failed');
      })
      .finally(() => {
        if (!cancelled) setLoadingRoute(false);
      });

    return () => {
      cancelled = true;
    };
  }, [routeKey, hasValidPrefetchedRoute]);

  const activeRoute = fetchedRoute || (hasValidPrefetchedRoute ? routeData : null);
  const hasRealGeometry =
    activeRoute &&
    !activeRoute.isApproximate &&
    activeRoute.geometry?.type === 'LineString' &&
    Array.isArray(activeRoute.geometry.coordinates) &&
    activeRoute.geometry.coordinates.length >= 2;

  const isApproximate = Boolean(validSource && validDest && !loadingRoute && !hasRealGeometry);

  // Polyline positions: real road GeoJSON [lng, lat] -> Leaflet [lat, lng], OR clearly flagged straight-line fallback
  const routePositions = useMemo(() => {
    if (hasRealGeometry) {
      return activeRoute.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
    }
    if (validSource && validDest) {
      return [
        [validSource.lat, validSource.lng],
        [validDest.lat, validDest.lng]
      ];
    }
    return [];
  }, [hasRealGeometry, activeRoute, validSource, validDest]);

  const fitPoints = useMemo(() => {
    const pts = [];
    if (validSource) pts.push([validSource.lat, validSource.lng]);
    if (validDest) pts.push([validDest.lat, validDest.lng]);
    if (validResponder) pts.push([validResponder.lat, validResponder.lng]);
    if (hasRealGeometry) {
      const coords = activeRoute.geometry.coordinates;
      pts.push([coords[0][1], coords[0][0]]);
      pts.push([coords[coords.length - 1][1], coords[coords.length - 1][0]]);
    }
    return pts;
  }, [validSource, validDest, validResponder, hasRealGeometry, activeRoute]);

  const sourceIcon = useMemo(
    () => (validSource ? createBadgeMarkerIcon('A', '#16A34A', validSource.label) : null),
    [validSource?.label]
  );
  const destIcon = useMemo(
    () => (validDest ? createBadgeMarkerIcon('B', '#DC2626', validDest.label) : null),
    [validDest?.label]
  );
  const responderIcon = useMemo(
    () => (validResponder ? createResponderIcon(responderLocation?.responderName || 'Team') : null),
    [validResponder, responderLocation?.responderName]
  );

  // Verified Google Maps deep link strictly from validSource -> validDest
  const googleMapsUrl =
    validSource && validDest
      ? activeRoute?.googleMapsUrl ||
        `https://www.google.com/maps/dir/?api=1&origin=${validSource.lat},${validSource.lng}&destination=${validDest.lat},${validDest.lng}&travelmode=driving`
      : validSource
      ? `https://www.google.com/maps/search/?api=1&query=${validSource.lat},${validSource.lng}`
      : null;

  const steps = Array.isArray(activeRoute?.steps) ? activeRoute.steps : [];
  const distanceKmDisplay = hasRealGeometry && activeRoute?.distanceKm != null ? activeRoute.distanceKm : null;
  const durationSecondsDisplay = hasRealGeometry && activeRoute?.durationSeconds != null ? activeRoute.durationSeconds : null;

  // Hard coordinate validation error state (never render swapped/missing coords silently)
  if (!validSource) {
    return (
      <div
        style={{
          height,
          borderRadius: '14px',
          border: '1.5px solid #FCA5A5',
          backgroundColor: '#FEF2F2',
          color: '#991B1B',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          padding: '20px',
          textAlign: 'center'
        }}
      >
        <AlertTriangle size={26} />
        <div style={{ fontWeight: 800, fontSize: '14px' }}>Cannot render map: Invalid source coordinates</div>
        <div style={{ fontSize: '12px' }}>{srcValidation.error || 'Missing latitude / longitude'}</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {/* Explicit validation/routing warning banners */}
      {rawDestination && !dstValidation.valid && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FCA5A5',
            color: '#991B1B',
            borderRadius: '10px',
            padding: '8px 12px',
            fontSize: '12px',
            fontWeight: 600
          }}
        >
          <AlertTriangle size={15} style={{ flexShrink: 0 }} />
          <span>Destination coordinate error: {dstValidation.error}</span>
        </div>
      )}

      {isApproximate && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            backgroundColor: '#FFFBEB',
            border: '1px solid #FCD34D',
            color: '#92400E',
            borderRadius: '10px',
            padding: '8px 12px',
            fontSize: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={15} style={{ flexShrink: 0 }} />
            <span>
              <strong>Approximate (routing unavailable)</strong> — dashed line shown between A and B.{' '}
              {routeFetchError ? `(${routeFetchError})` : ''}
            </span>
          </div>
          {googleMapsUrl && (
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: '#92400E', fontWeight: 800, textDecoration: 'underline', whiteSpace: 'nowrap' }}
            >
              Open in Google Maps
            </a>
          )}
        </div>
      )}

      {/* Map Container */}
      <div
        style={{
          position: 'relative',
          height,
          width: '100%',
          borderRadius: '14px',
          overflow: 'hidden',
          border: '1px solid #DCE3E0',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.08)'
        }}
      >
        {/* Top Interactive Switcher HUD */}
        {showHud && (
          <div
            style={{
              position: 'absolute',
              top: '10px',
              left: '10px',
              right: '10px',
              zIndex: 500,
              display: 'flex',
              flexWrap: 'wrap',
              gap: '6px',
              pointerEvents: 'none'
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', pointerEvents: 'auto' }}>
              <button
                type="button"
                onClick={() => { setViewMode('ROUTE'); setTriggerSeq((s) => s + 1); }}
                style={{
                  backgroundColor: viewMode === 'ROUTE' ? '#1F2F2C' : 'rgba(255,255,255,0.96)',
                  color: viewMode === 'ROUTE' ? '#E2B456' : '#1F2F2C',
                  border: '1px solid rgba(31,47,44,0.2)',
                  borderRadius: '999px',
                  padding: '5px 12px',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.18)'
                }}
              >
                <RouteIcon size={12} />
                <span>Fit All</span>
              </button>

              <button
                type="button"
                onClick={() => { setViewMode('SOURCE'); setTriggerSeq((s) => s + 1); }}
                style={{
                  backgroundColor: viewMode === 'SOURCE' ? '#16A34A' : 'rgba(255,255,255,0.96)',
                  color: viewMode === 'SOURCE' ? '#FFFFFF' : '#166534',
                  border: '1px solid #86EFAC',
                  borderRadius: '999px',
                  padding: '5px 10px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.14)'
                }}
              >
                <Crosshair size={12} />
                <span>A: Source</span>
              </button>

              {validDest && (
                <button
                  type="button"
                  onClick={() => { setViewMode('DESTINATION'); setTriggerSeq((s) => s + 1); }}
                  style={{
                    backgroundColor: viewMode === 'DESTINATION' ? '#DC2626' : 'rgba(255,255,255,0.96)',
                    color: viewMode === 'DESTINATION' ? '#FFFFFF' : '#991B1B',
                    border: '1px solid #FCA5A5',
                    borderRadius: '999px',
                    padding: '5px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.14)'
                  }}
                >
                  <Navigation size={12} />
                  <span>B: Destination</span>
                </button>
              )}

              {validResponder && (
                <button
                  type="button"
                  onClick={() => { setViewMode('RESPONDER'); setTriggerSeq((s) => s + 1); }}
                  style={{
                    backgroundColor: viewMode === 'RESPONDER' ? '#2563EB' : 'rgba(255,255,255,0.96)',
                    color: viewMode === 'RESPONDER' ? '#FFFFFF' : '#1D4ED8',
                    border: '1px solid #93C5FD',
                    borderRadius: '999px',
                    padding: '5px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.14)'
                  }}
                >
                  <Radio size={12} />
                  <span>Live Team</span>
                </button>
              )}
            </div>
          </div>
        )}

        <MapContainer center={[validSource.lat, validSource.lng]} zoom={14} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapCameraController
            viewMode={viewMode}
            sourcePt={[validSource.lat, validSource.lng]}
            destPt={validDest ? [validDest.lat, validDest.lng] : null}
            responderPt={validResponder ? [validResponder.lat, validResponder.lng] : null}
            allPoints={fitPoints}
            triggerSeq={triggerSeq}
          />

          {/* Road Route Polyline (solid when real road API; dashed only when clearly labeled Approximate) */}
          {routePositions.length >= 2 && (
            <>
              {hasRealGeometry && (
                <Polyline
                  positions={routePositions}
                  pathOptions={{ color: '#2563EB', weight: 10, opacity: 0.2, lineCap: 'round', lineJoin: 'round' }}
                />
              )}
              <Polyline
                positions={routePositions}
                pathOptions={{
                  color: hasRealGeometry ? '#2563EB' : '#D97706',
                  weight: hasRealGeometry ? 4.5 : 3.5,
                  opacity: 0.95,
                  dashArray: hasRealGeometry ? undefined : '9, 8',
                  lineCap: 'round',
                  lineJoin: 'round'
                }}
              />
            </>
          )}

          {/* SOURCE Marker (A - Green) */}
          <Circle
            center={[validSource.lat, validSource.lng]}
            radius={90}
            pathOptions={{ color: '#16A34A', fillColor: '#16A34A', fillOpacity: 0.1, weight: 1.5 }}
          />
          <Marker position={[validSource.lat, validSource.lng]} icon={sourceIcon}>
            <Popup>
              <div style={{ fontSize: '12px' }}>
                <strong style={{ color: '#16A34A' }}>A • SOURCE: {validSource.label}</strong>
                <div style={{ color: '#64748B', fontSize: '11px', marginTop: '2px', fontFamily: 'monospace' }}>
                  {validSource.lat.toFixed(6)}, {validSource.lng.toFixed(6)}
                </div>
              </div>
            </Popup>
          </Marker>

          {/* DESTINATION Marker (B - Red) */}
          {validDest && (
            <Marker position={[validDest.lat, validDest.lng]} icon={destIcon}>
              <Popup>
                <div style={{ fontSize: '12px', minWidth: '190px' }}>
                  <strong style={{ color: '#DC2626' }}>B • DESTINATION: {validDest.label}</strong>
                  <div style={{ color: '#64748B', fontSize: '11px', marginTop: '2px', fontFamily: 'monospace' }}>
                    {validDest.lat.toFixed(6)}, {validDest.lng.toFixed(6)}
                  </div>
                  {distanceKmDisplay != null && (
                    <div style={{ marginTop: '6px', fontSize: '11px', color: '#0F172A' }}>
                      Road: <strong>{distanceKmDisplay} km</strong>
                      {durationSecondsDisplay != null ? ` • ETA ${formatTravelTime(durationSecondsDisplay)}` : ''}
                      <div style={{ fontSize: '10px', color: '#64748B' }}>Provider: {activeRoute.provider}</div>
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          )}

          {/* LIVE RESPONDER Marker */}
          {validResponder && (
            <Marker position={[validResponder.lat, validResponder.lng]} icon={responderIcon}>
              <Popup>
                <div style={{ fontSize: '12px' }}>
                  <strong style={{ color: '#2563EB' }}>Active Team: {responderLocation?.responderName || 'Response Unit'}</strong>
                  <div style={{ color: '#64748B', fontSize: '11px', fontFamily: 'monospace' }}>
                    {validResponder.lat.toFixed(6)}, {validResponder.lng.toFixed(6)}
                  </div>
                  {responderLocation?.accuracyMeters != null && (
                    <div style={{ fontSize: '10px', color: '#64748B' }}>
                      Accuracy: ±{Math.round(responderLocation.accuracyMeters)}m
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          )}
        </MapContainer>

        {/* Bottom HUD showing exact Source -> Destination & single-call metrics */}
        {showHud && (
          <div
            style={{
              position: 'absolute',
              bottom: '10px',
              left: '10px',
              right: '10px',
              zIndex: 500,
              backgroundColor: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(8px)',
              borderRadius: '12px',
              padding: '9px 13px',
              border: '1px solid #DCE3E0',
              boxShadow: '0 6px 20px rgba(15,23,42,0.16)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px'
            }}
          >
            <div style={{ flex: '1 1 200px', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '12px', fontWeight: 800 }}>
                <span style={{ color: '#16A34A' }}>A: {validSource.label}</span>
                {validDest && (
                  <>
                    <ArrowRight size={13} style={{ color: '#64748B' }} />
                    <span style={{ color: '#DC2626' }}>B: {validDest.label}</span>
                  </>
                )}
              </div>
              <div style={{ fontSize: '10px', color: '#64748B', marginTop: '2px' }}>
                {loadingRoute
                  ? 'Fetching live road route...'
                  : hasRealGeometry
                  ? `Live road route via ${activeRoute.provider}`
                  : isApproximate
                  ? 'Approximate (routing unavailable)'
                  : 'Waiting for destination'}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {distanceKmDisplay != null && (
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 800,
                    color: '#1D4ED8',
                    backgroundColor: '#EFF6FF',
                    padding: '4px 9px',
                    borderRadius: '8px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <RouteIcon size={13} />
                  {distanceKmDisplay} km
                </span>
              )}

              {durationSecondsDisplay != null && (
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#1F302D',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <Clock size={12} />
                  {formatTravelTime(durationSecondsDisplay)}
                </span>
              )}

              {primaryCenterDoc?.phoneNumber && (
                <a
                  href={`tel:${primaryCenterDoc.phoneNumber}`}
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#0F172A',
                    backgroundColor: '#F1F5F9',
                    padding: '4px 8px',
                    borderRadius: '8px',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <Phone size={11} />
                  {primaryCenterDoc.phoneNumber}
                </a>
              )}

              {googleMapsUrl && (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#FFFFFF',
                    backgroundColor: '#2A3F3B',
                    padding: '5px 10px',
                    borderRadius: '8px',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <Navigation size={11} />
                  <span>Open in Google Maps</span>
                  <ExternalLink size={10} />
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Turn-by-Turn Directions Summary */}
      {showSteps && steps.length > 0 && (
        <div
          style={{
            borderRadius: '12px',
            border: '1px solid #DCE3E0',
            backgroundColor: '#FFFFFF',
            overflow: 'hidden'
          }}
        >
          <button
            type="button"
            onClick={() => setStepsOpen((o) => !o)}
            style={{
              width: '100%',
              padding: '9px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '12px',
              fontWeight: 700,
              color: '#1F302D',
              cursor: 'pointer'
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <ListChecks size={14} style={{ color: '#D9A74A' }} />
              Turn-by-Turn Directions ({steps.length} steps)
            </span>
            {stepsOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {stepsOpen && (
            <div style={{ maxHeight: '190px', overflowY: 'auto', borderTop: '1px solid #EDF1EF', padding: '6px 14px' }}>
              {steps.map((step, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '6px 0',
                    borderBottom: i < steps.length - 1 ? '1px solid #F1F5F3' : 'none',
                    fontSize: '12px'
                  }}
                >
                  <span style={{ color: '#1F302D' }}>
                    <strong style={{ color: '#6E7F7B', marginRight: '6px' }}>{i + 1}.</strong>
                    {step.instruction}
                  </span>
                  <span style={{ color: '#6E7F7B', whiteSpace: 'nowrap', fontSize: '11px' }}>
                    {step.distanceMeters >= 1000 ? `${(step.distanceMeters / 1000).toFixed(1)} km` : `${step.distanceMeters} m`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
