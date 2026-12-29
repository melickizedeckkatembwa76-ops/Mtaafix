import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Flame,
  ShieldAlert,
  Lock,
  Droplets,
  Trash2,
  Car,
  Activity,
  AlertTriangle,
  HelpCircle,
  MapPin,
  Building2,
  Navigation,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  X,
  Copy,
  Clock,
  Camera,
  Video,
  RefreshCw,
  Phone,
  ExternalLink,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useGeolocation } from '../../context/GeolocationContext';
import { incidentService } from '../../services/incidentService';
import { geolocationService } from '../../services/geolocationService';
import { departmentService } from '../../services/departmentService';
import { LocationPickerMap } from '../maps/LocationPickerMap';
import { ServiceCentersMap } from '../maps/ServiceCentersMap';
import { INCIDENT_TYPES, INCIDENT_PRIORITIES, TANZANIA_REGIONS, REGION_COORDINATES, DEFAULT_MAP_CENTER } from '../../utils/constants';
import { formatDistanceKm, formatTravelTime } from '../../utils/formatters';

const ICON_MAP = {
  Flame,
  ShieldAlert,
  Lock,
  Droplets,
  Trash2,
  Car,
  Activity,
  AlertTriangle,
  HelpCircle
};

const QUICK_TEMPLATES = {
  WATER_LEAKAGE: [
    { label: 'Bomba kuu limepasuka', title: 'Bomba kuu la maji limepasuka barabarani', desc: 'Maji safi yanamwagika kwa wingi barabarani na kusababisha uharibifu wa njia na upotevu wa maji.' },
    { label: 'Maji yamekatika mtaani', title: 'Huduma ya maji imekatika eneo lote', desc: 'Hakuna maji yanayotoka kwenye mabomba ya mtaa kwa zaidi ya saa 24 sasa.' }
  ],
  FIRE: [
    { label: 'Moto kwenye jengo', title: 'Mlipuko wa moto kwenye jengo la makazi/biashara', desc: 'Moshi mzito na moto mkubwa unaonekana ukienea kwa kasi. Msaada wa haraka wa zimamoto unahitajika.' },
    { label: 'Moto wa umeme/nguzo', title: 'Hitilafu na moto kwenye nguzo ya umeme', desc: 'Cheche na moto unaonekana kwenye nyaya za umeme, hatari kwa wapita njia na nyumba za jirani.' }
  ],
  ROAD_ACCIDENT: [
    { label: 'Ajali ya magari', title: 'Ajali ya barabarani inayohusisha vyombo vya moto', desc: 'Ajali imetokea barabarani, barabara imeziba na msaada wa polisi na huduma ya kwanza unahitajika.' },
    { label: 'Barabara imefungwa', title: 'Gari limeharibika na kuziba njia kuu', desc: 'Msongamano mkubwa wa magari umetokea baada ya chombo cha moto kuziba njia.' }
  ],
  THEFT: [
    { label: 'Wizi / Uvunjaji', title: 'Tukio la wizi na uvunjaji mtaani', desc: 'Kuna tukio la wizi lililotokea katika eneo hili; uwepo wa doria ya polisi unahitajika haraka.' }
  ],
  VIOLENCE: [
    { label: 'Vurugu mtaani', title: 'Vurugu na uvunjifu wa amani', desc: 'Kuna fujo na tishio la usalama kwa raia katika eneo hili. Polisi wanahitika kutuliza hali.' }
  ],
  MEDICAL_EMERGENCY: [
    { label: 'Dharura ya mgonjwa', title: 'Uhitaji wa haraka wa gari la wagonjwa', desc: 'Kuna mgonjwa wa dharura anayehitaji msaada wa haraka wa kitabibu na usafiri kwenda hospitali.' }
  ],
  WASTE_MANAGEMENT: [
    { label: 'Rundo la taka', title: 'Mlundikano wa taka na harufu mbaya', desc: 'Taka hazijazolewa kwa muda mrefu na zinahatarisha afya ya wakazi pamoja na kuziba mitaro.' }
  ],
  DAMAGED_INFRASTRUCTURE: [
    { label: 'Shimo kubwa barabarani', title: 'Uharibifu mkubwa wa barabara / daraja', desc: 'Barabara imeharibika vibaya na kutengeneza mashimo hatarishi kwa magari na watembea kwa miguu.' }
  ],
  OTHER: [
    { label: 'Kero ya kijamii', title: 'Taarifa ya kero ya huduma za jamii', desc: 'Tafadhali fika katika eneo hili kutathmini na kutatua tatizo lililoripotiwa na wananchi.' }
  ]
};

export function IncidentWizard({ initialType = null }) {
  const navigate = useNavigate();
  const {
    deviceLocation,
    selectedTargetLocation,
    selectTargetPlace,
    setManualPinLocation,
    geoDetails,
    isAcquiring,
    startPrecisionAcquisition
  } = useGeolocation();

  // Wizard Steps: 1 to 4 (Step 5 = Submission Receipt)
  const [currentStep, setCurrentStep] = useState(initialType ? 2 : 1);

  // Form State
  const [incidentType, setIncidentType] = useState(initialType || 'WATER_LEAKAGE');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [landmark, setLandmark] = useState('');
  const [locationDetails, setLocationDetails] = useState('');

  // Three strictly separated location concepts:
  // 1) reporterLocation: deviceLocation (physical device GPS)
  // 2) selectedTargetLocation: from context when searched
  // 3) incidentLocation: active incident coordinates (GPS, Place Search, or Manual Map Pin)
  const [locationMode, setLocationMode] = useState(
    deviceLocation.latitude != null ? 'DEVICE_GPS' : 'DEFAULT'
  );
  const [incidentLat, setIncidentLat] = useState(deviceLocation.latitude ?? DEFAULT_MAP_CENTER[0]);
  const [incidentLng, setIncidentLng] = useState(deviceLocation.longitude ?? DEFAULT_MAP_CENTER[1]);
  const [region, setRegion] = useState(geoDetails.region || 'Dar es Salaam');
  const [district, setDistrict] = useState(geoDetails.district || '');
  const [ward, setWard] = useState(geoDetails.ward || '');

  // Media files & previews
  const [mediaFiles, setMediaFiles] = useState([]);
  const [mediaPreviews, setMediaPreviews] = useState([]);

  // Auto-classified departments & single nearest matching service center
  const [classifiedDepartments, setClassifiedDepartments] = useState([]);
  const [nearbyCenters, setNearbyCenters] = useState([]);
  const [isLoadingNearby, setIsLoadingNearby] = useState(false);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedIncident, setSubmittedIncident] = useState(null);

  // Only sync device GPS into incidentLocation when user explicitly wants DEVICE_GPS (or has not picked another mode yet)
  useEffect(() => {
    if (deviceLocation.latitude != null && deviceLocation.longitude != null && (locationMode === 'DEVICE_GPS' || locationMode === 'DEFAULT')) {
      setIncidentLat(deviceLocation.latitude);
      setIncidentLng(deviceLocation.longitude);
      if (locationMode === 'DEFAULT') setLocationMode('DEVICE_GPS');
    }
  }, [deviceLocation.latitude, deviceLocation.longitude, locationMode]);

  useEffect(() => {
    if (locationMode === 'DEVICE_GPS' || locationMode === 'DEFAULT') {
      if (geoDetails.region) setRegion(geoDetails.region);
      if (geoDetails.district) setDistrict(geoDetails.district);
      if (geoDetails.ward) setWard(geoDetails.ward);
    }
  }, [geoDetails, locationMode]);

  const [isGeocoding, setIsGeocoding] = useState(false);

  // Handle selection from Place Search, Manual Map Click/Drag, or GPS button inside map
  const handleMapLocationSelect = async (lat, lng, placeMeta = null) => {
    setIncidentLat(lat);
    setIncidentLng(lng);

    if (placeMeta?.source === 'DEVICE_GPS') {
      setLocationMode('DEVICE_GPS');
    } else if (placeMeta && placeMeta.name && placeMeta.source !== 'MANUAL_PIN') {
      setLocationMode('PLACE_SEARCH');
      selectTargetPlace(placeMeta);
      if (placeMeta.region) setRegion(placeMeta.region);
      if (placeMeta.district) setDistrict(placeMeta.district);
      if (placeMeta.ward) setWard(placeMeta.ward);
      setLandmark(placeMeta.name);
      return;
    } else {
      setLocationMode('MANUAL_PIN');
      setManualPinLocation(lat, lng);
    }

    setIsGeocoding(true);
    try {
      const res = await geolocationService.resolveLocation({
        latitude: lat,
        longitude: lng,
        accuracyMeters: null,
        timestamp: Date.now()
      });
      if (res.success && res.data) {
        if (res.data.administrativeLocation) {
          if (res.data.administrativeLocation.region) setRegion(res.data.administrativeLocation.region);
          if (res.data.administrativeLocation.district) setDistrict(res.data.administrativeLocation.district);
          if (res.data.administrativeLocation.ward) setWard(res.data.administrativeLocation.ward);
        }
        if (res.data.nearestLandmark?.name) {
          setLandmark(res.data.nearestLandmark.name);
        }
      }
    } catch {
      // Keep existing manual inputs if resolve times out
    } finally {
      setIsGeocoding(false);
    }
  };

  // Changing Region updates administrative label; NEVER overwrites confirmed GPS or searched coordinates
  const handleRegionChange = (newRegion) => {
    setRegion(newRegion);
    if (locationMode === 'DEFAULT' && REGION_COORDINATES?.[newRegion]) {
      const [rLat, rLng] = REGION_COORDINATES[newRegion];
      setIncidentLat(rLat);
      setIncidentLng(rLng);
    }
  };

  // Explicitly use physical device GPS for incidentLocation
  const handleUseGps = () => {
    setLocationMode('DEVICE_GPS');
    startPrecisionAcquisition();
    if (deviceLocation.latitude != null && deviceLocation.longitude != null) {
      setIncidentLat(deviceLocation.latitude);
      setIncidentLng(deviceLocation.longitude);
      toast.success('GPS ya kifaa imewekwa kwenye eneo la tukio!');
    }
  };

  // Step 3 & 4 data loader: Fetch classified department + its SINGLE nearest matching service center
  useEffect(() => {
    let cancelled = false;
    async function fetchDepartmentsAndServices() {
      if (currentStep >= 3) {
        setIsLoadingNearby(true);
        try {
          let primaryDeptId = null;
          const deptRes = await departmentService.getDepartments({
            incidentType,
            region: region || 'Dar es Salaam'
          });
          if (!cancelled && deptRes.success && deptRes.data?.departments) {
            setClassifiedDepartments(deptRes.data.departments);
            primaryDeptId = deptRes.data.departments[0]?._id || null;
          }

          let nearbyRes = await geolocationService.getNearbyServices({
            latitude: incidentLat,
            longitude: incidentLng,
            departmentId: primaryDeptId,
            maxDistanceMeters: 50000,
            limit: 1
          });

          if ((!nearbyRes.success || !nearbyRes.data?.serviceCenters?.length) && primaryDeptId) {
            nearbyRes = await geolocationService.getNearbyServices({
              latitude: incidentLat,
              longitude: incidentLng,
              maxDistanceMeters: 50000,
              limit: 1
            });
          }

          if (!cancelled && nearbyRes.success && nearbyRes.data?.serviceCenters) {
            setNearbyCenters(nearbyRes.data.serviceCenters.slice(0, 1));
          }
        } catch (err) {
          console.warn('Failed to load nearby services or departments:', err.message);
        } finally {
          if (!cancelled) setIsLoadingNearby(false);
        }
      }
    }

    fetchDepartmentsAndServices();
    return () => {
      cancelled = true;
    };
  }, [currentStep, incidentType, incidentLat, incidentLng, region]);

  // Handle media selection
  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (mediaFiles.length + files.length > 5) {
      toast.error('Unaweza kupakia hadi picha/video 5 pekee.');
      return;
    }

    const newFiles = [...mediaFiles, ...files];
    setMediaFiles(newFiles);

    const newPreviews = files.map((file) => ({
      name: file.name,
      type: file.type,
      size: file.size,
      url: URL.createObjectURL(file)
    }));
    setMediaPreviews((prev) => [...prev, ...newPreviews]);
  };

  const removeFile = (index) => {
    const updatedFiles = mediaFiles.filter((_, i) => i !== index);
    const updatedPreviews = mediaPreviews.filter((_, i) => i !== index);
    setMediaFiles(updatedFiles);
    setMediaPreviews(updatedPreviews);
  };

  // Submit incident
  const handleSubmit = async () => {
    if (!title.trim() || title.length < 3) {
      toast.error('Tafadhali weka kichwa cha habari cha ripoti (Title is required)');
      return;
    }
    if (!description.trim() || description.length < 5) {
      toast.error('Tafadhali toa maelezo ya kina kuhusu tukio (Description is required)');
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('incidentType', incidentType);
      formData.append('title', title);
      formData.append('description', description);
      formData.append('priority', priority);
      formData.append('latitude', String(incidentLat));
      formData.append('longitude', String(incidentLng));
      if (deviceLocation.latitude != null && deviceLocation.longitude != null) {
        formData.append('reporterLatitude', String(deviceLocation.latitude));
        formData.append('reporterLongitude', String(deviceLocation.longitude));
      }
      if (selectedTargetLocation?.latitude != null && selectedTargetLocation?.longitude != null) {
        formData.append(
          'selectedTargetLocation',
          JSON.stringify({
            name: selectedTargetLocation.name,
            category: selectedTargetLocation.category,
            externalId: selectedTargetLocation.externalId,
            landmarkId: selectedTargetLocation.landmarkId,
            source: selectedTargetLocation.source,
            isVerified: selectedTargetLocation.isVerified,
            latitude: selectedTargetLocation.latitude,
            longitude: selectedTargetLocation.longitude
          })
        );
      }
      formData.append('region', region || 'Dar es Salaam');
      if (district) formData.append('district', district);
      if (ward) formData.append('ward', ward);
      if (landmark) formData.append('landmark', landmark);
      if (locationDetails) formData.append('locationDetails', locationDetails);

      mediaFiles.forEach((file) => {
        formData.append('media', file);
      });

      const response = await incidentService.createIncident(formData);
      if (response.success && response.data?.incident) {
        setSubmittedIncident(response.data.incident);
        setCurrentStep(5);
        toast.success('Ripoti, eneo na picha/video vimetumwa kwa Admin kikamilifu!');
      } else {
        toast.error(response.message || 'Hitilafu ya kuwasilisha ripoti');
      }
    } catch (err) {
      toast.error(err.message || 'Hitilafu ya kuwasilisha ripoti kwenye seva');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedTypeObj = useMemo(
    () => INCIDENT_TYPES.find((t) => t.id === incidentType) || INCIDENT_TYPES[0],
    [incidentType]
  );

  const primaryCenter = nearbyCenters.length > 0 ? nearbyCenters[0] : null;
  const primaryCenterSc = primaryCenter ? primaryCenter.serviceCenter || primaryCenter : null;
  const primaryCenterList = useMemo(() => (primaryCenter ? [primaryCenter] : []), [primaryCenter]);
  const primaryDept = classifiedDepartments[0] || null;
  const incidentDisplayLabel = landmark || [ward, district].filter(Boolean).join(', ') || region || 'Eneo la Tukio';
  const totalMediaMb = useMemo(
    () => (mediaFiles.reduce((acc, f) => acc + (f.size || 0), 0) / (1024 * 1024)).toFixed(2),
    [mediaFiles]
  );
  const templates = QUICK_TEMPLATES[incidentType] || QUICK_TEMPLATES.OTHER;
  const isTitleReady = title.trim().length >= 3;
  const isDescReady = description.trim().length >= 5;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto' }}>
      {/* Step Progress Bar (4 Streamlined Steps) */}
      {currentStep < 5 && (
        <div style={{ marginBottom: 'var(--space-6)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, color: 'var(--color-primary-blue)', textTransform: 'uppercase' }}>
              Hatua ya {currentStep} kati ya 4
            </span>
            <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
              {currentStep === 1 && '1. Chagua Aina ya Tukio'}
              {currentStep === 2 && '2. Eneo la Tukio (Source Location)'}
              {currentStep === 3 && '3. Idara & Ramani ya Njia (Source ➔ Destination)'}
              {currentStep === 4 && '4. Maelezo, Picha/Video & Tuma Kwa Admin'}
            </span>
          </div>

          <div style={{ height: '7px', backgroundColor: 'var(--color-bg-surface-muted)', borderRadius: 'var(--radius-full)', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${(currentStep / 4) * 100}%`,
                background: 'linear-gradient(90deg, var(--color-primary-blue), #16A34A)',
                transition: 'width var(--transition-normal)'
              }}
            />
          </div>
        </div>
      )}

      {/* STEP 1: Select Incident Type */}
      {currentStep === 1 && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Chagua Aina ya Tukio (Select Category)</h2>
              <p style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
                Bofya kitengo kinachohusiana na dharura au uharibifu unaotaka kuripoti:
              </p>
            </div>
          </div>

          <div className="grid-3" style={{ gap: 'var(--space-4)', margin: 'var(--space-4) 0' }}>
            {INCIDENT_TYPES.map((type) => {
              const Icon = ICON_MAP[type.icon] || AlertTriangle;
              const isSelected = incidentType === type.id;

              return (
                <div
                  key={type.id}
                  onClick={() => setIncidentType(type.id)}
                  style={{
                    padding: 'var(--space-4)',
                    borderRadius: 'var(--radius-lg)',
                    border: `2px solid ${isSelected ? type.color : 'var(--border-color)'}`,
                    backgroundColor: isSelected ? type.bg : 'var(--color-bg-surface)',
                    cursor: 'pointer',
                    transition: 'all var(--transition-fast)',
                    boxShadow: isSelected ? 'var(--shadow-md)' : 'var(--shadow-xs)'
                  }}
                >
                  <div
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: type.bg,
                      color: type.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: 'var(--space-3)'
                    }}
                  >
                    <Icon size={24} />
                  </div>
                  <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, color: 'var(--color-text-dark)', marginBottom: '4px' }}>
                    {type.nameSwahili}
                  </h4>
                  <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.4 }}>
                    {type.description}
                  </p>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-6)' }}>
            <button onClick={() => setCurrentStep(2)} className="btn btn-primary btn-lg">
              <span>Endelea na Eneo</span>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Location Details (SOURCE) */}
      {currentStep === 2 && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Eneo la Tukio — SOURCE (Incident Location)</h2>
              <p style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
                Tafuta jina la mahali (mf. Loyola, NIT, Mabibo), tumia GPS, au sogeza pini nyekundu kwenye ramani:
              </p>
            </div>
            <span
              style={{
                fontSize: 'var(--font-size-xs)',
                fontWeight: 700,
                color: selectedTypeObj.color,
                backgroundColor: selectedTypeObj.bg,
                padding: '4px 10px',
                borderRadius: 'var(--radius-sm)'
              }}
            >
              {selectedTypeObj.nameSwahili}
            </span>
          </div>

          {/* Quick Location Tools Bar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 'var(--space-3)',
              backgroundColor: 'var(--color-bg-surface-muted)',
              padding: 'var(--space-3) var(--space-4)',
              borderRadius: 'var(--radius-md)',
              marginBottom: 'var(--space-3)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleUseGps}
                className="btn btn-secondary btn-sm"
                title="Tumia GPS halisi ya kifaa chako"
              >
                <Navigation size={14} className={isAcquiring ? 'spin' : ''} />
                <span>{isAcquiring ? 'Inatafuta GPS...' : 'Tumia GPS Yangu'}</span>
              </button>

              <span className="badge badge-acknowledged" style={{ fontSize: '10px' }}>
                {locationMode === 'DEVICE_GPS'
                  ? 'Chanzo: GPS ya Kifaa'
                  : locationMode === 'PLACE_SEARCH'
                  ? `Chanzo: Utafutaji (${selectedTargetLocation?.name || 'Target'})`
                  : locationMode === 'MANUAL_PIN'
                  ? 'Chanzo: Pini ya Ramani'
                  : 'Chanzo: Ramani ya Awali'}
              </span>

              {isGeocoding && (
                <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-primary-blue)', fontWeight: 600 }}>
                  <RefreshCw size={12} className="spin" style={{ display: 'inline', marginRight: '4px' }} />
                  Inatambua anwani ya eneo...
                </span>
              )}
            </div>

            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', textAlign: 'right' }}>
              <div>
                📍 <strong>Tukio (Source):</strong> {incidentLat?.toFixed(5)}, {incidentLng?.toFixed(5)}
              </div>
              {deviceLocation.latitude != null && (
                <div style={{ fontSize: '10px' }}>
                  📡 <strong>GPS ya Mtoa Taarifa:</strong> {deviceLocation.latitude.toFixed(5)}, {deviceLocation.longitude.toFixed(5)}
                  {deviceLocation.accuracy != null ? ` (±${Math.round(deviceLocation.accuracy)}m)` : ''}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Leaflet Map */}
          <div style={{ margin: 'var(--space-2) 0 var(--space-4)' }}>
            <LocationPickerMap
              latitude={incidentLat}
              longitude={incidentLng}
              onLocationSelect={handleMapLocationSelect}
              reporterLat={deviceLocation.latitude}
              reporterLng={deviceLocation.longitude}
              reporterAccuracy={deviceLocation.accuracy}
              height="400px"
              interactive={true}
            />
          </div>

          {/* Location details input fields */}
          <div className="grid-3" style={{ gap: 'var(--space-4)', marginTop: 'var(--space-4)' }}>
            <div className="form-group">
              <label className="form-label">Mkoa (Region) *</label>
              <select
                className="form-select"
                value={region}
                onChange={(e) => handleRegionChange(e.target.value)}
              >
                {TANZANIA_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Wilaya (District)</label>
              <input
                type="text"
                className="form-input"
                placeholder="mf. Ubungo, Ilala, Kinondoni"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Kata (Ward)</label>
              <input
                type="text"
                className="form-input"
                placeholder="mf. Mabibo, Kimara, Mwenge"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
              />
            </div>
          </div>

          <div className="grid-2" style={{ gap: 'var(--space-4)' }}>
            <div className="form-group">
              <label className="form-label">Kituo Maarufu / Alama ya Eneo (Landmark)</label>
              <input
                type="text"
                className="form-input"
                placeholder="mf. Loyola High School, NIT, Kituo cha Mafuta"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Maelekezo ya Ziada ya Eneo</label>
              <input
                type="text"
                className="form-input"
                placeholder="Mtaa, namba ya nyumba au njia ya kufika"
                value={locationDetails}
                onChange={(e) => setLocationDetails(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'var(--space-6)' }}>
            <button onClick={() => setCurrentStep(1)} className="btn btn-secondary">
              <ArrowLeft size={16} />
              <span>Rudi Nyuma</span>
            </button>
            <button onClick={() => setCurrentStep(3)} className="btn btn-primary btn-lg">
              <span>Unganisha na Idara &amp; Ramani</span>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3 (MERGED): Responsible Department + Single Nearest Station + SOURCE -> DESTINATION Route Map */}
      {currentStep === 3 && (
        <div className="card">
          <div className="card-header">
            <div>
              <span className="badge badge-acknowledged" style={{ fontSize: '10px', marginBottom: '4px' }}>
                HATUA YA 3 • SOURCE ➔ DESTINATION ROUTE INTELLIGENCE
              </span>
              <h2 className="card-title">Idara Husika &amp; Kituo Kilichoteuliwa Karibu Zaidi</h2>
              <p style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
                Ramani inaunganisha moja kwa moja eneo ulilochagua (<strong>Source</strong>) na kituo kimoja kilicho karibu cha idara husika (<strong>Destination</strong>):
              </p>
            </div>
            <span
              style={{
                fontSize: 'var(--font-size-xs)',
                fontWeight: 700,
                color: selectedTypeObj.color,
                backgroundColor: selectedTypeObj.bg,
                padding: '4px 10px',
                borderRadius: 'var(--radius-sm)'
              }}
            >
              {selectedTypeObj.nameSwahili}
            </span>
          </div>

          {/* Prominent SOURCE -> DESTINATION Connection Banner */}
          <div
            style={{
              margin: 'var(--space-4) 0',
              padding: '14px 18px',
              borderRadius: 'var(--radius-lg)',
              background: 'linear-gradient(135deg, #0F172A, #1E3A8A)',
              color: 'white',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              boxShadow: '0 8px 20px rgba(15, 23, 42, 0.22)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: '1 1 320px' }}>
              <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.22)', border: '1px solid #F87171', padding: '6px 12px', borderRadius: '8px' }}>
                <div style={{ fontSize: '9px', fontWeight: 800, color: '#FCA5A5', textTransform: 'uppercase' }}>📍 SOURCE (Eneo la Tukio)</div>
                <div style={{ fontSize: '13px', fontWeight: 800 }}>{incidentDisplayLabel}</div>
                <div style={{ fontSize: '10px', color: '#E2E8F0' }}>{[ward, district, region].filter(Boolean).join(', ')}</div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 4px' }}>
                <ArrowRight size={20} style={{ color: '#38BDF8' }} />
                {primaryCenter && (
                  <span style={{ fontSize: '10px', fontWeight: 800, color: '#38BDF8' }}>
                    {primaryCenter.roadDistanceKm ?? primaryCenter.directDistanceKm} km
                  </span>
                )}
              </div>

              <div style={{ backgroundColor: 'rgba(34, 197, 94, 0.18)', border: '1px solid #4ADE80', padding: '6px 12px', borderRadius: '8px' }}>
                <div style={{ fontSize: '9px', fontWeight: 800, color: '#86EFAC', textTransform: 'uppercase' }}>🏛️ DESTINATION (Kituo cha Idara)</div>
                <div style={{ fontSize: '13px', fontWeight: 800 }}>
                  {isLoadingNearby ? 'Inatafuta kituo...' : primaryCenterSc ? primaryCenterSc.name : primaryDept?.name || selectedTypeObj.departmentSwahili}
                </div>
                <div style={{ fontSize: '10px', color: '#E2E8F0' }}>
                  {primaryDept ? primaryDept.name : selectedTypeObj.departmentSwahili}
                </div>
              </div>
            </div>

            {primaryCenter && (
              <div style={{ textAlign: 'right', backgroundColor: 'rgba(255,255,255,0.1)', padding: '8px 14px', borderRadius: '8px' }}>
                <div style={{ fontSize: '10px', color: '#93C5FD', fontWeight: 700, textTransform: 'uppercase' }}>Umbali Sahihi &amp; Muda</div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#FFFFFF' }}>
                  🛣️ Barabara: {primaryCenter.roadDistanceKm ?? primaryCenter.directDistanceKm} km
                </div>
                <div style={{ fontSize: '11px', color: '#CBD5E1' }}>
                  📏 GPS Mstari Mnyoofu: {primaryCenter.directDistanceKm ?? formatDistanceKm(primaryCenter.directDistanceMeters)} km • ⏱️ ~
                  {formatTravelTime(primaryCenter.estimatedTravelTimeSeconds)}
                </div>
              </div>
            )}
          </div>

          {/* Live Map showing Connected SOURCE -> DESTINATION Route */}
          <div style={{ margin: 'var(--space-4) 0' }}>
            <ServiceCentersMap
              incidentLat={incidentLat}
              incidentLng={incidentLng}
              incidentLabel={incidentDisplayLabel}
              serviceCenters={primaryCenterList}
              height="395px"
              showHud={true}
            />
          </div>

          {/* Unified Department & Single Selected Dispatch Center Card */}
          <div
            style={{
              marginTop: 'var(--space-4)',
              padding: 'var(--space-5)',
              border: '1.5px solid var(--color-primary-blue)',
              borderRadius: 'var(--radius-lg)',
              background: 'linear-gradient(135deg, #F8FAFC, #EFF6FF)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 'var(--space-4)'
            }}
          >
            {/* Left: Auto-Selected Department */}
            <div>
              <span className="badge badge-acknowledged" style={{ fontSize: '10px', marginBottom: '6px' }}>
                1. MAMLAKA HUSIKA (DEPARTMENT)
              </span>
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--color-text-dark)', margin: '4px 0' }}>
                {primaryDept ? primaryDept.name : selectedTypeObj.departmentSwahili}
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--color-text-body)', margin: '4px 0 10px' }}>
                {primaryDept?.description || `Inasimamia na kutatua ${selectedTypeObj.nameSwahili} katika eneo la ${region}.`}
              </p>
              <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <span>
                  📞 Dharura ya Idara: <strong>{primaryDept?.contactPhone || '112 / 114'}</strong>
                </span>
                <span>
                  ✉️ Barua Pepe: <strong>{primaryDept?.contactEmail || 'dispatch@mtaafix.go.tz'}</strong>
                </span>
              </div>
            </div>

            {/* Right: Single Nearest Selected Center */}
            <div style={{ borderLeft: '1px solid var(--border-color)', paddingLeft: 'var(--space-4)' }}>
              <span className="badge badge-resolved" style={{ fontSize: '10px', marginBottom: '6px' }}>
                2. KITUO KIMOJA KILICHOTEULIWA KARIBU ZAIDI
              </span>
              {isLoadingNearby ? (
                <p style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Inapima umbali wa kituo kilicho karibu...</p>
              ) : primaryCenterSc ? (
                <>
                  <h3 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--color-primary-blue)', margin: '4px 0' }}>
                    {primaryCenterSc.name}
                  </h3>
                  <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', margin: '2px 0 10px' }}>
                    📍 {primaryCenterSc.address || [primaryCenterSc.district, primaryCenterSc.region].filter(Boolean).join(', ')}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {primaryCenterSc.phoneNumber && (
                      <a href={`tel:${primaryCenterSc.phoneNumber}`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
                        <Phone size={13} />
                        <span>Piga: {primaryCenterSc.phoneNumber}</span>
                      </a>
                    )}
                    {primaryCenterSc.location?.coordinates?.length >= 2 && (
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&origin=${incidentLat},${incidentLng}&destination=${primaryCenterSc.location.coordinates[1]},${primaryCenterSc.location.coordinates[0]}&travelmode=driving`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary btn-sm"
                        style={{ textDecoration: 'none' }}
                      >
                        <Navigation size={13} />
                        <span>Njia (Source ➔ Destination)</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                  Ripoti itapokelewa moja kwa moja na Makao Makuu ya Idara ya Mkoa wa {region}.
                </p>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'var(--space-6)' }}>
            <button onClick={() => setCurrentStep(2)} className="btn btn-secondary">
              <ArrowLeft size={16} />
              <span>Rudi Kwenye Eneo</span>
            </button>
            <button onClick={() => setCurrentStep(4)} className="btn btn-primary btn-lg">
              <span>Endelea: Maelezo, Picha &amp; Video</span>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4 (FINAL): Attractive Details, Photo/Video Evidence & Direct Admin Dispatch */}
      {currentStep === 4 && (
        <div className="card">
          <div className="card-header">
            <div>
              <span className="badge badge-resolved" style={{ fontSize: '10px', marginBottom: '4px' }}>
                HATUA YA 4 (MWISHO) • TUMA RIPOTI, LOCATION, PICHA &amp; VIDEO KWA ADMIN
              </span>
              <h2 className="card-title">Maelezo ya Tukio na Ushahidi wa Picha / Video</h2>
              <p style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
                Kila kitu unachojaza hapa pamoja na ramani ya <strong>Source ➔ Destination</strong>, picha na video vinatumwa moja kwa moja kwa Admin:
              </p>
            </div>
          </div>

          {/* Attractive Visual Source -> Destination Route Summary Banner */}
          <div
            style={{
              margin: 'var(--space-4) 0',
              padding: '16px',
              borderRadius: 'var(--radius-lg)',
              background: 'linear-gradient(135deg, #EFF6FF, #F0FDF4)',
              border: '1.5px solid #BFDBFE',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '12px',
              alignItems: 'center'
            }}
          >
            <div style={{ backgroundColor: 'white', padding: '12px', borderRadius: '10px', borderLeft: '4px solid #EF4444', boxShadow: 'var(--shadow-xs)' }}>
              <div style={{ fontSize: '10px', fontWeight: 800, color: '#DC2626', textTransform: 'uppercase' }}>📍 SOURCE (Mahali pa Tukio)</div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--color-text-dark)', marginTop: '2px' }}>{incidentDisplayLabel}</div>
              <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                {[ward, district, region].filter(Boolean).join(', ')} •{' '}
                <span style={{ fontFamily: 'var(--font-family-mono)' }}>
                  {incidentLat?.toFixed(4)}, {incidentLng?.toFixed(4)}
                </span>
              </div>
            </div>

            <div style={{ backgroundColor: 'white', padding: '12px', borderRadius: '10px', borderLeft: '4px solid #2563EB', boxShadow: 'var(--shadow-xs)' }}>
              <div style={{ fontSize: '10px', fontWeight: 800, color: '#2563EB', textTransform: 'uppercase' }}>🏛️ DESTINATION (Idara &amp; Kituo)</div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--color-text-dark)', marginTop: '2px' }}>
                {primaryCenterSc ? primaryCenterSc.name : primaryDept?.name || selectedTypeObj.departmentSwahili}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                {primaryDept?.name || selectedTypeObj.departmentSwahili}
                {primaryCenter
                  ? ` • 🛣️ ${primaryCenter.roadDistanceKm ?? primaryCenter.directDistanceKm} km (~${formatTravelTime(primaryCenter.estimatedTravelTimeSeconds)})`
                  : ''}
              </div>
            </div>
          </div>

          {/* Quick-Fill Smart Templates */}
          <div style={{ marginBottom: 'var(--space-4)' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-text-secondary)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Sparkles size={13} style={{ color: 'var(--color-primary-blue)' }} />
              <span>Bofya Kujaza Haraka (Templates za {selectedTypeObj.nameSwahili}):</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {templates.map((tpl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setTitle(tpl.title);
                    setDescription(tpl.desc);
                    toast.success('Maelezo yamejazwa — unaweza kuongeza picha/video na kutuma!');
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '11px', padding: '5px 10px' }}
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ margin: 'var(--space-4) 0' }}>
            {/* Title */}
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label">Kichwa cha Habari (Incident Title) *</label>
                <span style={{ fontSize: '11px', color: title.length > 180 ? 'var(--color-danger)' : 'var(--color-text-muted)' }}>
                  {title.length}/200
                </span>
              </div>
              <input
                type="text"
                className="form-input"
                placeholder="mf. Bomba kuu limepasuka na maji yanamwagika barabarani, au Moto umeanza sokoni"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                required
              />
            </div>

            {/* Description */}
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label">Maelezo Kamili ya Tukio (Description) *</label>
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                  {description.length} herufi
                </span>
              </div>
              <textarea
                className="form-textarea"
                rows={4}
                placeholder="Eleza nini hasa kimetokea, muda ulioanza kuona, athari zilizopo, na kama kuna watu au mali ziko hatarini..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            {/* Priority Selection */}
            <div className="form-group">
              <label className="form-label">Kiwango cha Uharaka (Priority Level)</label>
              <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                {Object.entries(INCIDENT_PRIORITIES).map(([key, val]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPriority(key)}
                    className="btn btn-sm"
                    style={{
                      border: `2px solid ${priority === key ? 'var(--color-primary-blue)' : 'var(--border-color)'}`,
                      backgroundColor: priority === key ? 'var(--color-primary-blue-light)' : 'var(--color-bg-surface)',
                      color: 'var(--color-text-dark)',
                      fontWeight: priority === key ? 700 : 500,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor:
                          key === 'CRITICAL'
                            ? '#EF4444'
                            : key === 'HIGH'
                            ? '#F97316'
                            : key === 'MEDIUM'
                            ? '#F59E0B'
                            : '#10B981'
                      }}
                    />
                    <span>{val.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Media Upload (Photos & Video) */}
            <div className="form-group" style={{ marginTop: 'var(--space-6)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 'var(--space-2)' }}>
                <label className="form-label" style={{ margin: 0 }}>
                  Ushahidi wa Picha na Video (Photos &amp; Videos — Zitaonekana Kwa Admin)
                </label>
                <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                  {mediaFiles.length} kati ya 5 zimepakiwa ({totalMediaMb} MB)
                </span>
              </div>

              <div style={{ display: 'flex', gap: 'var(--space-3)', marginBottom: 'var(--space-3)', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => document.getElementById('photo-upload-input').click()}
                  className="btn btn-secondary btn-sm"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <Camera size={16} style={{ color: 'var(--color-primary-blue)' }} />
                  <span>Weka Picha (Add Photos)</span>
                </button>

                <button
                  type="button"
                  onClick={() => document.getElementById('video-upload-input').click()}
                  className="btn btn-secondary btn-sm"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <Video size={16} style={{ color: '#EF4444' }} />
                  <span>Weka Video (Add Video)</span>
                </button>

                <input
                  id="photo-upload-input"
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
                <input
                  id="video-upload-input"
                  type="file"
                  multiple
                  accept="video/mp4,video/webm"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </div>

              {/* Drag and Drop Zone */}
              <div
                style={{
                  border: '2px dashed var(--border-color)',
                  borderRadius: 'var(--radius-lg)',
                  padding: 'var(--space-6)',
                  textAlign: 'center',
                  backgroundColor: 'var(--color-bg-surface-muted)',
                  cursor: 'pointer',
                  transition: 'background-color var(--transition-fast)'
                }}
                onClick={() => document.getElementById('general-upload-input').click()}
              >
                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
                  <Camera size={24} style={{ color: 'var(--color-primary-blue)' }} />
                  <Video size={24} style={{ color: 'var(--color-danger)' }} />
                </div>
                <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)', color: 'var(--color-text-dark)' }}>
                  Bofya hapa au buruta faili zako (Picha na Video)
                </div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                  Picha: JPG, PNG, WEBP (hadi 5MB) • Video: MP4, WEBM (hadi 50MB) • Upeo: faili 5
                </div>
                <input
                  id="general-upload-input"
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </div>

              {/* Previews Grid with Playable Video and Images */}
              {mediaPreviews.length > 0 && (
                <div style={{ marginTop: 'var(--space-4)' }}>
                  <div style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, color: 'var(--color-text-dark)', marginBottom: 'var(--space-2)' }}>
                    Faili Zilizochaguliwa ({mediaPreviews.length}):
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 'var(--space-3)' }}>
                    {mediaPreviews.map((preview, i) => {
                      const isVideo = preview.type.startsWith('video/');
                      const sizeKb = Math.round(preview.size / 1024);
                      const sizeDisplay = sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;

                      return (
                        <div
                          key={i}
                          style={{
                            position: 'relative',
                            borderRadius: 'var(--radius-md)',
                            overflow: 'hidden',
                            border: '1px solid var(--border-color)',
                            backgroundColor: 'var(--color-bg-surface)',
                            boxShadow: 'var(--shadow-xs)',
                            display: 'flex',
                            flexDirection: 'column'
                          }}
                        >
                          <div style={{ height: '110px', width: '100%', backgroundColor: '#000', position: 'relative' }}>
                            {isVideo ? (
                              <video
                                src={preview.url}
                                controls
                                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                              />
                            ) : (
                              <img
                                src={preview.url}
                                alt={preview.name}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            )}

                            <span
                              style={{
                                position: 'absolute',
                                bottom: '4px',
                                left: '4px',
                                backgroundColor: isVideo ? 'rgba(220, 38, 38, 0.85)' : 'rgba(37, 99, 235, 0.85)',
                                color: 'white',
                                fontSize: '9px',
                                fontWeight: 700,
                                padding: '2px 6px',
                                borderRadius: '4px',
                                textTransform: 'uppercase'
                              }}
                            >
                              {isVideo ? '🎥 VIDEO' : '📸 PICHA'}
                            </span>
                          </div>

                          <div style={{ padding: '6px 8px', fontSize: '11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                maxWidth: '85px',
                                color: 'var(--color-text-body)'
                              }}
                              title={preview.name}
                            >
                              {preview.name}
                            </span>
                            <span style={{ color: 'var(--color-text-muted)', fontSize: '10px' }}>{sizeDisplay}</span>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFile(i);
                            }}
                            title="Ondoa faili hili"
                            style={{
                              position: 'absolute',
                              top: '4px',
                              right: '4px',
                              backgroundColor: 'rgba(0, 0, 0, 0.65)',
                              color: '#fff',
                              borderRadius: '50%',
                              width: '22px',
                              height: '22px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              border: 'none',
                              zIndex: 5
                            }}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Live Pre-Submission Readiness Checklist */}
            <div
              style={{
                marginTop: 'var(--space-5)',
                padding: '12px 16px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: isTitleReady && isDescReady ? '#F0FDF4' : '#FFFBEB',
                border: `1px solid ${isTitleReady && isDescReady ? '#BBF7D0' : '#FDE68A'}`,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                fontSize: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: isTitleReady && isDescReady ? '#166534' : '#92400E' }}>
                <ShieldCheck size={16} />
                <span>
                  {isTitleReady && isDescReady
                    ? 'Ripoti, Location na Picha/Video ziko tayari kutumwa kwa Admin'
                    : 'Kamilisha Kichwa (*) na Maelezo (*) kabla ya kutuma'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '11px', fontWeight: 600 }}>
                <span style={{ color: isTitleReady ? '#16A34A' : '#B45309' }}>{isTitleReady ? '✓' : '○'} Kichwa</span>
                <span style={{ color: isDescReady ? '#16A34A' : '#B45309' }}>{isDescReady ? '✓' : '○'} Maelezo</span>
                <span style={{ color: '#16A34A' }}>✓ Source ➔ Destination</span>
                <span style={{ color: 'var(--color-text-secondary)' }}>
                  Picha/Video: {mediaFiles.length}/5 ({totalMediaMb} MB)
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'var(--space-6)' }}>
            <button onClick={() => setCurrentStep(3)} className="btn btn-secondary">
              <ArrowLeft size={16} />
              <span>Rudi Nyuma</span>
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || !isTitleReady || !isDescReady}
              className="btn btn-primary btn-lg"
            >
              {isSubmitting ? 'Inatuma Ripoti, Picha & Video kwa Admin...' : 'Tuma Ripoti Sasa Kwa Admin'}
              {!isSubmitting && <CheckCircle2 size={18} />}
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: Advanced Executive Dispatch Confirmation & Tracking Receipt */}
      {currentStep === 5 && submittedIncident && (
        <div className="card" style={{ padding: 'var(--space-6)' }}>
          <div style={{ textAlign: 'center', paddingBottom: 'var(--space-5)', borderBottom: '1px solid var(--border-color-light)' }}>
            <div
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #22C55E, #16A34A)',
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto var(--space-4)',
                boxShadow: '0 8px 20px rgba(22, 163, 74, 0.3)'
              }}
            >
              <CheckCircle2 size={42} />
            </div>

            <span className="badge badge-resolved" style={{ marginBottom: '8px' }}>
              DISPATCH CONFIRMED • RIPOTI, LOCATION, PICHA &amp; VIDEO VIMEFIKA KWA ADMIN
            </span>
            <h2 style={{ fontSize: 'var(--font-size-2xl)', color: 'var(--color-text-dark)', margin: '4px 0 var(--space-2)' }}>
              Ripoti Yako Imepelekwa Kwa Admin &amp; Mamlaka Husika!
            </h2>
            <p style={{ maxWidth: '560px', margin: '0 auto var(--space-5)', color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)' }}>
              Taarifa zako za GPS (<strong>{incidentDisplayLabel}</strong>), kituo kilichoteuliwa, pamoja na picha/video zako zimehifadhiwa kwenye mfumo wa Admin:
            </p>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-3)',
                backgroundColor: '#F8FAFC',
                border: '2px dashed var(--color-primary-blue)',
                padding: 'var(--space-3) var(--space-5)',
                borderRadius: 'var(--radius-lg)'
              }}
            >
              <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, color: 'var(--color-text-secondary)' }}>
                NAMBA YA KUFUATILIA:
              </span>
              <span style={{ fontSize: 'var(--font-size-xl)', fontWeight: 800, color: 'var(--color-primary-blue)', fontFamily: 'var(--font-family-mono)' }}>
                {submittedIncident.trackingNumber}
              </span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(submittedIncident.trackingNumber);
                  toast.success('Namba ya ufuatiliaji imenakiliwa!');
                }}
                className="btn btn-secondary btn-sm"
                title="Nakili Namba"
              >
                <Copy size={14} />
                Nakili
              </button>
            </div>
          </div>

          {/* Executive Dispatch Summary Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '12px',
              margin: 'var(--space-5) 0',
              textAlign: 'left'
            }}
          >
            <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', backgroundColor: '#FEF2F2', border: '1px solid #FECACA' }}>
              <div style={{ fontSize: '10px', fontWeight: 800, color: '#DC2626', textTransform: 'uppercase' }}>📍 SOURCE (Eneo la Tukio)</div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--color-text-dark)', marginTop: '3px' }}>
                {incidentDisplayLabel}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontFamily: 'var(--font-family-mono)' }}>
                {incidentLat?.toFixed(5)}, {incidentLng?.toFixed(5)}
              </div>
            </div>

            <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE' }}>
              <div style={{ fontSize: '10px', fontWeight: 800, color: '#2563EB', textTransform: 'uppercase' }}>🏛️ DESTINATION (Kituo cha Idara)</div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--color-primary-blue)', marginTop: '3px' }}>
                {primaryCenterSc?.name || 'Kituo Kikuu cha Mkoa'}
              </div>
              {primaryCenter && (
                <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                  🛣️ {primaryCenter.roadDistanceKm ?? primaryCenter.directDistanceKm} km • ~{formatTravelTime(primaryCenter.estimatedTravelTimeSeconds)}
                </div>
              )}
            </div>

            <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', backgroundColor: '#F8FAFC', border: '1px solid var(--border-color-light)' }}>
              <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>Idara Iliyopokea</div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--color-text-dark)', marginTop: '3px' }}>
                {submittedIncident.assignedDepartments?.[0]?.name || primaryDept?.name || selectedTypeObj.departmentSwahili}
              </div>
            </div>

            <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', backgroundColor: '#F8FAFC', border: '1px solid var(--border-color-light)' }}>
              <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>Hali &amp; Ushahidi</div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--color-text-dark)', marginTop: '3px' }}>
                {INCIDENT_PRIORITIES[priority]?.label || priority}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                Faili {submittedIncident.evidence?.length ?? mediaFiles.length} za picha/video zimepokelewa
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-3)', flexWrap: 'wrap', marginTop: 'var(--space-5)' }}>
            <button
              onClick={() => navigate(`/app/reports/${submittedIncident.trackingNumber}`)}
              className="btn btn-primary btn-lg"
            >
              Fuatilia Ripoti &amp; Tazama Picha/Video
            </button>
            <a
              href={`https://www.google.com/maps?q=${incidentLat},${incidentLng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-lg"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={16} />
              <span>Tazama Google Maps</span>
            </a>
            <button
              onClick={() => {
                setCurrentStep(1);
                setTitle('');
                setDescription('');
                setMediaFiles([]);
                setMediaPreviews([]);
                setSubmittedIncident(null);
              }}
              className="btn btn-secondary btn-lg"
            >
              Ripoti Tukio Jingine
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
