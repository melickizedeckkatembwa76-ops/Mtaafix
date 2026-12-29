import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { geolocationService } from '../services/geolocationService';
import {
  ACCURACY_CLASSES,
  classifyAccuracy,
  haversineMeters,
  validateDeviceReading
} from '../utils/coordinates';

const GeolocationContext = createContext(null);

export const ACCURACY_THRESHOLDS = {
  HIGH_MAX: ACCURACY_CLASSES.HIGH_MAX,
  GOOD_MAX: ACCURACY_CLASSES.GOOD_MAX,
  LIMITED_MAX: ACCURACY_CLASSES.LIMITED_MAX
};

export function classifyAccuracyQuality(accuracyMeters) {
  return classifyAccuracy(accuracyMeters, ACCURACY_THRESHOLDS);
}

const INITIAL_GEO_DETAILS = {
  country: null,
  region: null,
  district: null,
  ward: null,
  formattedAddress: '',
  isGeocoded: false,
  isApproximateAreaOnly: false
};

const INITIAL_DEVICE_LOCATION = {
  latitude: null,
  longitude: null,
  accuracy: null,
  accuracyClass: 'UNKNOWN',
  timestamp: null,
  isFresh: false,
  isStable: false,
  sampleCount: 0,
  lowAccuracyWarning: null,
  validation: null,
  geoDetails: INITIAL_GEO_DETAILS,
  nearestLandmark: null,
  nearbyPlaces: [],
  status: 'LOCATION_PERMISSION_REQUIRED',
  statusMessage: 'Bonyeza "Tambua Eneo (GPS)" kutambua eneo lako halisi la kifaa.',
  errorMessage: ''
};

const INITIAL_TARGET_LOCATION = {
  latitude: null,
  longitude: null,
  name: '',
  officialName: '',
  displayLabel: '',
  category: '',
  region: '',
  district: '',
  ward: '',
  formattedAddress: '',
  source: null,
  externalId: null,
  landmarkId: null,
  isVerified: false,
  hasBoundary: false,
  boundary: null,
  isApproximateArea: false,
  score: null,
  matchReasons: []
};

export function GeolocationProvider({ children }) {
  // STRICTLY SEPARATED LOCATION STATES:
  // A. Physical Device GPS Location (never overwritten by search or manual pins)
  const [deviceLocation, setDeviceLocation] = useState(INITIAL_DEVICE_LOCATION);
  // B. Selected Target Place from Search / Map Selection
  const [selectedTargetLocation, setSelectedTargetLocation] = useState(INITIAL_TARGET_LOCATION);

  const [isLiveTracking, setIsLiveTracking] = useState(false);
  const [isAcquiring, setIsAcquiring] = useState(false);
  const [diagnosticsPayload, setDiagnosticsPayload] = useState(null);

  const watchIdRef = useRef(null);
  const acquisitionTimerRef = useRef(null);
  const bestReadingRef = useRef(null);
  const previousReadingRef = useRef(null);
  const startTimeRef = useRef(null);
  const lastResolveMetaRef = useRef({ lat: null, lon: null, acc: null, at: 0 });
  const resolveSeqRef = useRef(0);

  // Resolve device GPS coordinates on the backend without letting delayed responses overwrite newer readings
  const resolveDeviceLocationBackend = useCallback(async (lat, lon, acc, time) => {
    const seq = ++resolveSeqRef.current;
    lastResolveMetaRef.current = { lat, lon, acc, at: Date.now() };
    try {
      const resp = await geolocationService.resolveCurrentLocation({
        latitude: lat,
        longitude: lon,
        accuracyMeters: acc,
        timestamp: time || Date.now()
      });
      if (seq !== resolveSeqRef.current) return; // Discard delayed stale response

      if (resp.success && resp.data) {
        const d = resp.data;
        setDeviceLocation((prev) => ({
          ...prev,
          geoDetails: {
            country: d.administrativeLocation?.country || null,
            region: d.administrativeLocation?.region || null,
            district: d.administrativeLocation?.district || null,
            ward: d.administrativeLocation?.ward || null,
            formattedAddress: d.administrativeLocation?.formattedAddress || '',
            isGeocoded: Boolean(d.diagnostics?.geocoded),
            isApproximateAreaOnly: Boolean(d.administrativeLocation?.isApproximateAreaOnly)
          },
          nearestLandmark: d.nearestLandmark || null,
          nearbyPlaces: Array.isArray(d.nearbyPlaces) ? d.nearbyPlaces : [],
          lowAccuracyWarning: d.lowAccuracyWarning || prev.lowAccuracyWarning,
          validation: d.validation || null
        }));
        setDiagnosticsPayload(d);
      }
    } catch (err) {
      if (seq === resolveSeqRef.current) {
        console.warn('[GeolocationContext] Backend current-location resolution error:', err.message);
      }
    }
  }, []);

  const stopWatchers = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (acquisitionTimerRef.current !== null) {
      clearTimeout(acquisitionTimerRef.current);
      acquisitionTimerRef.current = null;
    }
    setIsAcquiring(false);
  }, []);

  // Suspend GPS tracking when tab goes hidden to save battery & avoid stale background drift
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden && (isAcquiring || isLiveTracking)) {
        stopWatchers();
        setIsLiveTracking(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [isAcquiring, isLiveTracking, stopWatchers]);

  useEffect(() => () => stopWatchers(), [stopWatchers]);

  /**
   * Decide whether we should call the backend reverse/landmark resolver for this GPS update.
   * Avoids spamming external geocoders on tiny GPS jitter.
   */
  const shouldResolveBackend = (lat, lon, acc) => {
    const last = lastResolveMetaRef.current;
    if (last.lat === null || last.lon === null) return true;
    const movedMeters = haversineMeters(last.lat, last.lon, lat, lon);
    const accuracyImprovedSignificantly = last.acc !== null && acc < last.acc * 0.65;
    const elapsedMs = Date.now() - last.at;
    return movedMeters >= 25 || (accuracyImprovedSignificantly && elapsedMs >= 3000);
  };

  /**
   * Advanced Device GPS Engine using watchPosition({ enableHighAccuracy: true, maximumAge: 0, timeout: 25000 }).
   */
  const startPrecisionAcquisition = useCallback(
    (options = {}) => {
      const windowDurationMs = options.windowDurationMs || 20000;

      if (!navigator.geolocation) {
        setDeviceLocation((prev) => ({
          ...prev,
          status: 'LOCATION_UNAVAILABLE',
          statusMessage: 'Kivinjari hiki hakitumii GPS ya kifaa (Geolocation unsupported).',
          errorMessage: 'Geolocation API not supported'
        }));
        return;
      }

      if (!window.isSecureContext && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
        setDeviceLocation((prev) => ({
          ...prev,
          status: 'LOCATION_UNAVAILABLE',
          statusMessage: 'GPS ya kivinjari inahitaji muunganisho salama (HTTPS au localhost).',
          errorMessage: 'Secure context (HTTPS/localhost) required for Geolocation API'
        }));
        return;
      }

      stopWatchers();
      setIsLiveTracking(false);
      setIsAcquiring(true);

      const startTime = Date.now();
      startTimeRef.current = startTime;
      bestReadingRef.current = null;
      previousReadingRef.current = null;

      setDeviceLocation((prev) => ({
        ...prev,
        status: 'SEARCHING_FOR_LOCATION',
        statusMessage: 'Inapokea mawimbi mapya ya GPS kutoka kwenye kifaa...',
        errorMessage: '',
        sampleCount: 0,
        isStable: false,
        lowAccuracyWarning: null
      }));

      const id = navigator.geolocation.watchPosition(
        (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          const readingTime = position.timestamp || Date.now();

          // Reject cached readings older than acquisition start - 2s or older than 60s
          if (readingTime < startTime - 2000) {
            console.debug('[GeolocationEngine] Discarded cached GPS reading before watch started');
            return;
          }

          const validation = validateDeviceReading(
            { latitude, longitude, accuracyMeters: accuracy, timestamp: readingTime },
            { maxAgeMs: 60000, now: Date.now() }
          );
          if (!validation.isValid) {
            console.debug('[GeolocationEngine] Rejected invalid/stale reading:', validation.errors);
            return;
          }

          // Stability check against previous fresh sample
          let isStable = false;
          if (previousReadingRef.current) {
            const jumpM = haversineMeters(
              previousReadingRef.current.latitude,
              previousReadingRef.current.longitude,
              latitude,
              longitude
            );
            // Ignore sudden degraded-accuracy outlier jumps > 250m when we already have a tighter fix
            if (bestReadingRef.current && accuracy > bestReadingRef.current.accuracy * 2 && jumpM > 250) {
              console.debug('[GeolocationEngine] Ignored lower-accuracy outlier jump:', jumpM);
              return;
            }
            if (jumpM <= 50) isStable = true;
          }
          previousReadingRef.current = { latitude, longitude, accuracy, timestamp: readingTime };

          const currentBest = bestReadingRef.current;
          const accClass = classifyAccuracyQuality(accuracy);
          const isBetter =
            !currentBest ||
            accuracy < currentBest.accuracy ||
            (readingTime - currentBest.timestamp > 5000 && accuracy <= currentBest.accuracy * 1.1);

          setDeviceLocation((prev) => ({
            ...prev,
            sampleCount: prev.sampleCount + 1,
            isStable: prev.isStable || isStable
          }));

          if (isBetter) {
            bestReadingRef.current = { latitude, longitude, accuracy, timestamp: readingTime, isStable };
            const isLow = accuracy > ACCURACY_THRESHOLDS.GOOD_MAX;

            setDeviceLocation((prev) => ({
              ...prev,
              latitude,
              longitude,
              accuracy,
              accuracyClass: accClass,
              timestamp: readingTime,
              isFresh: true,
              isStable: prev.isStable || isStable,
              validation,
              lowAccuracyWarning:
                accuracy > 250
                  ? `Usahihi wa GPS ya kifaa ni ±${Math.round(accuracy)}m. Unaweza pia kutafuta jina la mahali (mf. Loyola, NIT, Mabibo) kwenye ramani.`
                  : null,
              status: 'LOCATION_DETECTED',
              statusMessage:
                accClass === 'HIGH' || accClass === 'GOOD'
                  ? `Eneo la GPS limetambuliwa kwa usahihi (±${Math.round(accuracy)}m)`
                  : `Eneo la GPS limepatikana (±${Math.round(accuracy)}m)`
            }));

            if (accClass === 'HIGH') {
              resolveDeviceLocationBackend(latitude, longitude, accuracy, readingTime);
              stopWatchers();
            } else if (shouldResolveBackend(latitude, longitude, accuracy)) {
              resolveDeviceLocationBackend(latitude, longitude, accuracy, readingTime);
            }
          }
        },
        (error) => {
          console.warn('[GeolocationEngine] Watch error:', error.message);
          stopWatchers();
          let status = 'LOCATION_UNAVAILABLE';
          let userMsg = 'Hitilafu ya kupata eneo lako la GPS.';
          if (error.code === error.PERMISSION_DENIED) {
            status = 'LOCATION_PERMISSION_DENIED';
            userMsg = 'Ruhusa ya eneo imekataliwa. Washa Precise Location kwenye Chrome/simu kisha ujaribu tena.';
          } else if (error.code === error.POSITION_UNAVAILABLE) {
            userMsg = 'Mawimbi ya GPS hayapatikani. Washa Location Services au tumia utafutaji wa mahali / pini ya ramani.';
          } else if (error.code === error.TIMEOUT) {
            userMsg = 'Muda wa kusubiri GPS umekwisha (25s). Unaweza kujaribu tena au kuchagua mahali kwenye ramani.';
          }
          setDeviceLocation((prev) => ({
            ...prev,
            status,
            statusMessage: userMsg,
            errorMessage: userMsg
          }));
        },
        {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 25000
        }
      );

      watchIdRef.current = id;

      acquisitionTimerRef.current = setTimeout(() => {
        stopWatchers();
        const best = bestReadingRef.current;
        if (best) {
          const accClass = classifyAccuracyQuality(best.accuracy);
          setDeviceLocation((prev) => ({
            ...prev,
            latitude: best.latitude,
            longitude: best.longitude,
            accuracy: best.accuracy,
            accuracyClass: accClass,
            timestamp: best.timestamp,
            isFresh: true,
            status: 'LOCATION_DETECTED',
            lowAccuracyWarning:
              best.accuracy > 250
                ? `Usahihi wa GPS ya kifaa ni ±${Math.round(best.accuracy)}m. Kama uko ndani ya jengo au kwenye kompyuta, tafuta jina la eneo (mf. Loyola, NIT, Mabibo) kwenye ramani.`
                : null,
            statusMessage: `Eneo la GPS limetambuliwa (±${Math.round(best.accuracy)}m)`
          }));
          resolveDeviceLocationBackend(best.latitude, best.longitude, best.accuracy, best.timestamp);
        } else if (navigator.geolocation) {
          // Desktop fallback: try network/Wi-Fi location (enableHighAccuracy: false) if hardware GNSS produced no reading
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const { latitude, longitude, accuracy } = pos.coords;
              const ts = pos.timestamp || Date.now();
              const accClass = classifyAccuracyQuality(accuracy);
              setDeviceLocation((prev) => ({
                ...prev,
                latitude,
                longitude,
                accuracy,
                accuracyClass: accClass,
                timestamp: ts,
                isFresh: true,
                status: 'LOCATION_DETECTED',
                lowAccuracyWarning: null,
                statusMessage: `Eneo limetambuliwa (±${Math.round(accuracy)}m)`
              }));
              resolveDeviceLocationBackend(latitude, longitude, accuracy, ts);
            },
            () => {
              setDeviceLocation((prev) => ({
                ...prev,
                status: 'LOCATION_PERMISSION_REQUIRED',
                lowAccuracyWarning: null,
                statusMessage: 'Tafuta mahali kwenye ramani au bonyeza "Tambua Eneo (GPS)".'
              }));
            },
            { enableHighAccuracy: false, maximumAge: 30000, timeout: 10000 }
          );
        }
      }, windowDurationMs);
    },
    [stopWatchers, resolveDeviceLocationBackend]
  );

  // Continuous live tracking
  const startLiveTracking = useCallback(() => {
    if (!navigator.geolocation) return;
    stopWatchers();
    setIsLiveTracking(true);
    const startTime = Date.now();

    setDeviceLocation((prev) => ({
      ...prev,
      status: 'IMPROVING_ACCURACY',
      statusMessage: 'Ufuatiliaji wa GPS moja kwa moja (Live GPS) unawaka...'
    }));

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const ts = pos.timestamp || Date.now();
        if (ts < startTime - 2000) return;

        const accClass = classifyAccuracyQuality(accuracy);
        setDeviceLocation((prev) => ({
          ...prev,
          latitude,
          longitude,
          accuracy,
          accuracyClass: accClass,
          timestamp: ts,
          isFresh: true,
          status: accClass === 'HIGH' || accClass === 'GOOD' ? 'LOCATION_DETECTED' : 'LOCATION_ACCURACY_LOW',
          lowAccuracyWarning:
            accuracy > ACCURACY_THRESHOLDS.GOOD_MAX
              ? `Usahihi wa Live GPS ni ±${Math.round(accuracy)}m (${accClass})`
              : null,
          statusMessage: `Live GPS inafuatilia (±${Math.round(accuracy)}m)`
        }));

        if (shouldResolveBackend(latitude, longitude, accuracy)) {
          resolveDeviceLocationBackend(latitude, longitude, accuracy, ts);
        }
      },
      (err) => {
        console.warn('Live tracking error:', err.message);
        setIsLiveTracking(false);
        stopWatchers();
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 25000 }
    );

    watchIdRef.current = id;
  }, [stopWatchers, resolveDeviceLocationBackend]);

  const stopLiveTracking = useCallback(() => {
    stopWatchers();
    setIsLiveTracking(false);
    if (deviceLocation.latitude !== null && deviceLocation.longitude !== null) {
      resolveDeviceLocationBackend(
        deviceLocation.latitude,
        deviceLocation.longitude,
        deviceLocation.accuracy,
        deviceLocation.timestamp
      );
    }
  }, [stopWatchers, deviceLocation.latitude, deviceLocation.longitude, deviceLocation.accuracy, deviceLocation.timestamp, resolveDeviceLocationBackend]);

  // Select a searched place as the TARGET location (NEVER overwrites deviceLocation!)
  const selectTargetPlace = useCallback((place) => {
    if (!place || place.latitude == null || place.longitude == null) return;
    setSelectedTargetLocation({
      latitude: Number(place.latitude),
      longitude: Number(place.longitude),
      name: place.name || '',
      officialName: place.officialName || place.name || '',
      displayLabel: place.displayLabel || place.name || '',
      category: place.category || 'OTHER',
      region: place.region || '',
      district: place.district || '',
      ward: place.ward || '',
      formattedAddress: place.address || place.displayLabel || '',
      source: place.source || null,
      externalId: place.externalId || null,
      landmarkId: place.landmarkId || null,
      isVerified: Boolean(place.isVerified),
      hasBoundary: Boolean(place.hasBoundary),
      boundary: place.boundary || null,
      isApproximateArea: Boolean(place.isApproximateArea),
      score: place.score ?? null,
      matchReasons: place.matchReasons || []
    });
  }, []);

  const clearTargetPlace = useCallback(() => {
    setSelectedTargetLocation(INITIAL_TARGET_LOCATION);
  }, []);

  // Manual map pin update sets selectedTargetLocation (source: MANUAL_PIN), NOT device GPS!
  const setManualPinLocation = useCallback(async (lat, lng) => {
    setSelectedTargetLocation((prev) => ({
      ...prev,
      latitude: lat,
      longitude: lng,
      name: 'Manual Map Pin',
      displayLabel: `Manual Map Pin (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      source: 'MANUAL_PIN',
      isVerified: false,
      hasBoundary: false,
      boundary: null
    }));
    try {
      const resp = await geolocationService.resolveLocation({
        latitude: lat,
        longitude: lng,
        accuracyMeters: null,
        timestamp: Date.now()
      });
      if (resp.success && resp.data) {
        const d = resp.data;
        setSelectedTargetLocation((prev) => ({
          ...prev,
          name: d.nearestLandmark?.rawName || d.nearestLandmark?.name || d.displayTitle || prev.name,
          displayLabel: d.displayTitle || prev.displayLabel,
          region: d.administrativeLocation?.region || '',
          district: d.administrativeLocation?.district || '',
          ward: d.administrativeLocation?.ward || '',
          formattedAddress: d.administrativeLocation?.formattedAddress || '',
          landmarkId: d.nearestLandmark?.landmarkId || null,
          isVerified: Boolean(d.nearestLandmark?.verifiedBoundary),
          isApproximateArea: Boolean(d.administrativeLocation?.isApproximateAreaOnly)
        }));
      }
    } catch {
      // keep manual coordinates even if offline
    }
  }, []);

  // Backward-compatible aliases
  const legacyAccuracyStatus =
    deviceLocation.accuracyClass === 'GOOD' ? 'ACCEPTABLE' : deviceLocation.accuracyClass === 'UNKNOWN' ? 'LOW' : deviceLocation.accuracyClass;

  return (
    <GeolocationContext.Provider
      value={{
        // Primary separated location systems
        deviceLocation,
        selectedTargetLocation,
        selectTargetPlace,
        clearTargetPlace,
        setManualPinLocation,

        // Device GPS controls
        startPrecisionAcquisition,
        detectLocation: startPrecisionAcquisition,
        refreshLocation: () => startPrecisionAcquisition(),
        improveAccuracy: () => startPrecisionAcquisition({ windowDurationMs: 25000 }),
        startLiveTracking,
        stopLiveTracking,
        stopWatchers,
        isAcquiring,
        isLiveTracking,
        diagnosticsPayload,

        // Backward-compatible getters mapped cleanly to deviceLocation (never fabricated defaults)
        coordinates: {
          latitude: deviceLocation.latitude,
          longitude: deviceLocation.longitude,
          accuracy: deviceLocation.accuracy,
          timestamp: deviceLocation.timestamp
        },
        geoDetails: deviceLocation.geoDetails,
        nearestLandmark: deviceLocation.nearestLandmark,
        nearbyPlaces: deviceLocation.nearbyPlaces,
        status: deviceLocation.status,
        statusMessage: deviceLocation.statusMessage,
        errorMessage: deviceLocation.errorMessage,
        accuracyStatus: legacyAccuracyStatus,
        accuracyClass: deviceLocation.accuracyClass,
        accuracyMeters: deviceLocation.accuracy,
        readingsCount: deviceLocation.sampleCount,
        setCoordinatesManual: setManualPinLocation,
        hasLocation: deviceLocation.latitude !== null && deviceLocation.longitude !== null
      }}
    >
      {children}
    </GeolocationContext.Provider>
  );
}

export function useGeolocation() {
  const context = useContext(GeolocationContext);
  if (!context) {
    throw new Error('useGeolocation must be used within a GeolocationProvider');
  }
  return context;
}
