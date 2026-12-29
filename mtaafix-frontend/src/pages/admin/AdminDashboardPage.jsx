import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useParams, useLocation, useNavigate } from 'react-router-dom';
import {
  Clock,
  CheckCircle2,
  Building2,
  ArrowRight,
  RefreshCw,
  MapPin,
  Image as ImageIcon,
  Video,
  ExternalLink,
  X,
  Send,
  Navigation,
  MessageSquare,
  ShieldCheck,
  Check,
  Copy,
  User,
  AlertCircle,
  Compass,
  Search,
  Share2,
  Trash2,
  Calendar,
  Database,
  SlidersHorizontal,
  Radio
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import toast from 'react-hot-toast';
import { dashboardService } from '../../services/dashboardService';
import { incidentService } from '../../services/incidentService';
import { useSocket } from '../../context/SocketContext';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { ServiceCentersMap } from '../../components/maps/ServiceCentersMap';
import { formatDate, formatTravelTime } from '../../utils/formatters';

const BACKEND_ORIGIN = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');

// Palette matching the Forest Green + Cream + Gold dashboard aesthetic
const THEME = {
  forest: '#2A3F3B',
  forestDark: '#1F2F2C',
  forestSoft: '#354F4A',
  gold: '#E2B456',
  goldHover: '#D4A441',
  canvas: '#F3F5F4',
  surface: '#FFFFFF',
  border: '#E2E7E5',
  textDark: '#1F302D',
  textMuted: '#6E7F7B',
  sage: '#5E8078',
  emerald: '#22C55E',
  amber: '#F59E0B',
  cyan: '#0EA5E9',
  danger: '#DC2626'
};

const STATUS_COLORS = {
  PENDING: '#E2B456',
  ACKNOWLEDGED: '#3B82F6',
  UNDER_REVIEW: '#8B5CF6',
  IN_PROGRESS: '#0EA5E9',
  RESOLVED: '#22C55E',
  REJECTED: '#94A3B8'
};

function buildMediaUrl(pathStr) {
  if (!pathStr) return '';
  if (pathStr.startsWith('http://') || pathStr.startsWith('https://')) return pathStr;
  return `${BACKEND_ORIGIN}${pathStr.startsWith('/') ? '' : '/'}${pathStr}`;
}

const QUICK_REPLIES = [
  {
    label: 'Team En Route',
    text: 'Kikosi cha dharura cha mafundi na wataalamu kimepelekwa eneo la tukio hivi sasa.',
    status: 'IN_PROGRESS'
  },
  {
    label: 'Under Review',
    text: 'Taarifa yako inapitiwa na kutathminiwa na wahandisi wa idara husika ya manispaa.',
    status: 'UNDER_REVIEW'
  },
  {
    label: 'In Progress',
    text: 'Mafundi wapo eneo la tukio na kazi ya marekebisho inaendelea kwa kasi.',
    status: 'IN_PROGRESS'
  },
  {
    label: 'Resolved',
    text: 'Changamoto hii imetatuliwa kikamilifu na miundombinu iko salama. Asante kwa kutoa taarifa!',
    status: 'RESOLVED'
  }
];

const STATUS_STEPS = [
  { key: 'PENDING', label: 'Received', icon: Clock },
  { key: 'ACKNOWLEDGED', label: 'Verified', icon: ShieldCheck },
  { key: 'IN_PROGRESS', label: 'Dispatched', icon: Navigation },
  { key: 'RESOLVED', label: 'Resolved', icon: CheckCircle2 }
];

function buildRouteUrls(incident) {
  const savedRoute = incident?.dispatchRoute;
  const targetCoords = incident?.selectedTargetLocation?.location?.coordinates;
  const incCoords = incident?.incidentLocation?.coordinates;

  const hasSavedSource =
    Number.isFinite(Number(savedRoute?.source?.lat)) && Number.isFinite(Number(savedRoute?.source?.lng));
  const srcLat = hasSavedSource
    ? Number(savedRoute.source.lat)
    : Array.isArray(incCoords) && incCoords.length === 2
    ? Number(incCoords[1])
    : Array.isArray(targetCoords) && targetCoords.length === 2
    ? Number(targetCoords[1])
    : NaN;
  const srcLng = hasSavedSource
    ? Number(savedRoute.source.lng)
    : Array.isArray(incCoords) && incCoords.length === 2
    ? Number(incCoords[0])
    : Array.isArray(targetCoords) && targetCoords.length === 2
    ? Number(targetCoords[0])
    : NaN;

  const hasSavedDest =
    Number.isFinite(Number(savedRoute?.destination?.lat)) && Number.isFinite(Number(savedRoute?.destination?.lng));
  const destCoords = incident?.nearestServiceCenter?.location?.coordinates;
  const hasCenterDest =
    Array.isArray(destCoords) &&
    destCoords.length === 2 &&
    Number.isFinite(Number(destCoords[0])) &&
    Number.isFinite(Number(destCoords[1]));

  const hasDest = hasSavedDest || hasCenterDest;
  const destLat = hasSavedDest ? Number(savedRoute.destination.lat) : hasCenterDest ? Number(destCoords[1]) : NaN;
  const destLng = hasSavedDest ? Number(savedRoute.destination.lng) : hasCenterDest ? Number(destCoords[0]) : NaN;

  const googleMapsRouteUrl =
    Number.isFinite(srcLat) && Number.isFinite(srcLng) && hasDest
      ? `https://www.google.com/maps/dir/?api=1&origin=${srcLat},${srcLng}&destination=${destLat},${destLng}&travelmode=driving`
      : Number.isFinite(srcLat) && Number.isFinite(srcLng)
      ? `https://www.google.com/maps/search/?api=1&query=${srcLat},${srcLng}`
      : null;

  const googleMapsIncidentPinUrl =
    Number.isFinite(srcLat) && Number.isFinite(srcLng)
      ? `https://www.google.com/maps/search/?api=1&query=${srcLat},${srcLng}`
      : null;

  return { srcLat, srcLng, destLat, destLng, hasDest, googleMapsRouteUrl, googleMapsIncidentPinUrl };
}

function generateWhatsAppDispatchText(incident) {
  if (!incident) return '';
  const { srcLat, srcLng, googleMapsRouteUrl, googleMapsIncidentPinUrl } = buildRouteUrls(incident);

  const sourceName =
    incident.selectedTargetLocation?.name ||
    incident.landmark ||
    [incident.ward, incident.district, incident.region].filter(Boolean).join(', ') ||
    'Eneo la Tukio';

  const destName = incident.nearestServiceCenter?.name || incident.assignedDepartments?.[0]?.name || 'Makao Makuu ya Manispaa';
  const roadKm = incident.roadDistanceMeters
    ? (incident.roadDistanceMeters / 1000).toFixed(2)
    : incident.distanceMeters
    ? ((incident.distanceMeters * 1.28) / 1000).toFixed(2)
    : '2.5';

  return `*MTAAFIX DISPATCH TICKET*
Tiketi: #${incident.trackingNumber}
Aina: ${incident.incidentType}
Kichwa: ${incident.title}
Kipaumbele: ${incident.priority}
Hali: ${incident.status}

Source (Eneo la Tukio): ${sourceName}
Kata/Wilaya: ${[incident.ward, incident.district, incident.region].filter(Boolean).join(', ')}
GPS: ${srcLat.toFixed(6)}, ${srcLng.toFixed(6)}
Pin ya Tukio: ${googleMapsIncidentPinUrl}

Destination (Kituo): ${destName}
Umbali: ${roadKm} km
Muda (ETA): ${incident.estimatedTravelTimeSeconds ? formatTravelTime(incident.estimatedTravelTimeSeconds) : '~12 dk'}

Route (Source -> Destination): ${googleMapsRouteUrl}

Mtoa Taarifa: ${incident.reporterId?.fullName || 'Mwananchi'} (${incident.reporterId?.phoneNumber || '-'})
Maelezo: "${incident.description}"`;
}

export function AdminDashboardPage() {
  const { trackingNumber: routeTrackingNumber } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const inspectorRef = useRef(null);
  const chatEndRef = useRef(null);

  const [overview, setOverview] = useState(null);
  const [categoriesData, setCategoriesData] = useState([]);
  const [recentIncidents, setRecentIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Selected Incident (Mission Cockpit)
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [responses, setResponses] = useState([]);
  const [loadingResponses, setLoadingResponses] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);

  // WhatsApp Dispatch Modal
  const [whatsAppModalIncident, setWhatsAppModalIncident] = useState(null);
  const [whatsAppCustomPhone, setWhatsAppCustomPhone] = useState('');
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  // Delete state
  const [deletingIncidentId, setDeletingIncidentId] = useState(null);
  const [batchDeleting, setBatchDeleting] = useState(false);

  // Messaging & Status state
  const [newStatus, setNewStatus] = useState('ACKNOWLEDGED');
  const [adminMessageText, setAdminMessageText] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [copiedCoord, setCopiedCoord] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Live responder tracking (Socket.IO + optional browser watchPosition broadcaster)
  const { socket } = useSocket();
  const [responderLocation, setResponderLocation] = useState(null);
  const [sharingLiveGps, setSharingLiveGps] = useState(false);
  const watchIdRef = useRef(null);

  useEffect(() => {
    if (!socket || !selectedIncident?._id) return undefined;
    socket.emit('dispatch:join', selectedIncident._id);
    const onResponderUpdate = (payload) => {
      if (payload?.incidentId === selectedIncident._id) {
        setResponderLocation(payload);
      }
    };
    socket.on('responder:location_update', onResponderUpdate);
    return () => {
      socket.emit('dispatch:leave', selectedIncident._id);
      socket.off('responder:location_update', onResponderUpdate);
    };
  }, [socket, selectedIncident?._id]);

  useEffect(() => {
    if (!sharingLiveGps || !selectedIncident?._id) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return undefined;
    }
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser');
      setSharingLiveGps(false);
      return undefined;
    }
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const update = {
          incidentId: selectedIncident._id,
          responderName: 'Dispatch Unit',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          heading: pos.coords.heading,
          speedMps: pos.coords.speed,
          accuracyMeters: pos.coords.accuracy,
          timestamp: Date.now()
        };
        setResponderLocation(update);
        if (socket) socket.emit('responder:location_update', update);
      },
      (err) => {
        toast.error(`GPS error: ${err.message}`);
        setSharingLiveGps(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [sharingLiveGps, selectedIncident?._id, socket]);

  const isLiveMapRoute = location.pathname.includes('/admin/live-map');

  const fetchDashboardData = async (shouldPreserveSelected = true) => {
    setLoading(true);
    try {
      const [ovRes, catRes, incRes] = await Promise.allSettled([
        dashboardService.getOverview(),
        dashboardService.getIncidentsByCategory(),
        incidentService.getIncidents({ limit: 60, sortBy: 'createdAt', sortOrder: 'desc' })
      ]);

      if (ovRes.status === 'fulfilled' && ovRes.value?.success) {
        setOverview(ovRes.value.data);
      }
      if (catRes.status === 'fulfilled' && catRes.value?.success) {
        setCategoriesData(catRes.value.data?.categories || catRes.value.data?.breakdown || []);
      }
      if (incRes.status === 'fulfilled' && incRes.value?.success) {
        const list = incRes.value.data?.incidents || [];
        setRecentIncidents(list);

        if (routeTrackingNumber) {
          const found = list.find((i) => i.trackingNumber === routeTrackingNumber || i._id === routeTrackingNumber);
          if (found) handleSelectIncident(found, false);
        } else if (shouldPreserveSelected && selectedIncident) {
          const fresh = list.find((i) => i._id === selectedIncident._id);
          if (fresh) setSelectedIncident(fresh);
        }
      }
    } catch (err) {
      console.warn('Dashboard fetch error:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData(true);
  }, [routeTrackingNumber]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (whatsAppModalIncident) setWhatsAppModalIncident(null);
        else if (lightboxImage) setLightboxImage(null);
        else if (selectedIncident) handleCloseInspector();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIncident, whatsAppModalIncident, lightboxImage]);

  const loadIncidentResponses = async (incidentId) => {
    if (!incidentId) return;
    setLoadingResponses(true);
    try {
      const res = await incidentService.getResponses(incidentId);
      setResponses(res.success && res.data?.responses ? res.data.responses : []);
    } catch {
      setResponses([]);
    } finally {
      setLoadingResponses(false);
    }
  };

  const handleSelectIncident = (inc, shouldScroll = true) => {
    setSelectedIncident(inc);
    setNewStatus(inc.status || 'ACKNOWLEDGED');
    setAdminMessageText('');
    loadIncidentResponses(inc._id);

    if (shouldScroll) {
      setTimeout(() => {
        if (inspectorRef.current) {
          inspectorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 60);
    }
  };

  const handleCloseInspector = () => {
    setSelectedIncident(null);
    setResponses([]);
    if (routeTrackingNumber) navigate('/admin');
  };

  const handleDeleteIncident = async (incidentToDelete) => {
    if (!incidentToDelete) return;
    const msg =
      incidentToDelete.status === 'RESOLVED'
        ? `Delete resolved report #${incidentToDelete.trackingNumber}?`
        : `Report #${incidentToDelete.trackingNumber} is ${incidentToDelete.status}. Delete permanently?`;
    if (!window.confirm(msg)) return;

    setDeletingIncidentId(incidentToDelete._id);
    try {
      await incidentService.deleteIncident(incidentToDelete._id);
      toast.success(`Deleted #${incidentToDelete.trackingNumber}`);
      setRecentIncidents((prev) => prev.filter((i) => i._id !== incidentToDelete._id));
      if (selectedIncident?._id === incidentToDelete._id) setSelectedIncident(null);
      dashboardService.getOverview().then((r) => r?.success && setOverview(r.data)).catch(() => {});
    } catch (err) {
      toast.error(err.message || 'Failed to delete incident');
    } finally {
      setDeletingIncidentId(null);
    }
  };

  const handleDeleteAllResolved = async () => {
    const resolvedList = recentIncidents.filter((i) => i.status === 'RESOLVED');
    if (resolvedList.length === 0) {
      toast('No resolved reports to clear.');
      return;
    }
    if (!window.confirm(`Delete all ${resolvedList.length} resolved reports permanently?`)) return;

    setBatchDeleting(true);
    try {
      for (const inc of resolvedList) {
        await incidentService.deleteIncident(inc._id).catch(() => {});
      }
      toast.success(`Cleared ${resolvedList.length} resolved reports`);
      if (selectedIncident?.status === 'RESOLVED') setSelectedIncident(null);
      await fetchDashboardData(true);
    } catch (err) {
      toast.error('Batch delete failed: ' + err.message);
    } finally {
      setBatchDeleting(false);
    }
  };

  const handleOpenWhatsAppModal = (incident) => {
    const defaultPhone = incident.assignedDepartments?.[0]?.contactPhone || incident.nearestServiceCenter?.contactPhone || '';
    setWhatsAppCustomPhone(defaultPhone);
    setWhatsAppModalIncident(incident);
  };

  const handleSendWhatsApp = (targetPhone = '') => {
    if (!whatsAppModalIncident) return;
    const text = generateWhatsAppDispatchText(whatsAppModalIncident);
    const cleanPhone = (targetPhone || whatsAppCustomPhone || '').replace(/[^0-9]/g, '');
    const url = cleanPhone
      ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const handleCopyWhatsAppText = () => {
    if (!whatsAppModalIncident) return;
    navigator.clipboard.writeText(generateWhatsAppDispatchText(whatsAppModalIncident));
    setCopiedWhatsApp(true);
    toast.success('Dispatch message copied');
    setTimeout(() => setCopiedWhatsApp(false), 2000);
  };

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    if (!selectedIncident) return;
    if (!adminMessageText.trim() || adminMessageText.trim().length < 2) {
      toast.error('Write a short message first');
      return;
    }

    setSendingMessage(true);
    const msg = adminMessageText.trim();
    const statusToUpdate = newStatus !== selectedIncident.status ? newStatus : null;

    try {
      const res = await incidentService.sendResponse(selectedIncident._id, msg, 'DISPATCH_UPDATE', statusToUpdate);
      toast.success('Message sent to citizen');
      const createdResp = res.data?.response || {
        _id: 'temp-' + Date.now(),
        adminId: { fullName: 'Admin Officer' },
        message: msg,
        newStatus: statusToUpdate,
        createdAt: new Date().toISOString()
      };
      setResponses((prev) => [...prev, createdResp]);
      setAdminMessageText('');

      if (statusToUpdate) {
        setSelectedIncident((prev) => (prev ? { ...prev, status: statusToUpdate } : null));
        setRecentIncidents((prev) => prev.map((i) => (i._id === selectedIncident._id ? { ...i, status: statusToUpdate } : i)));
      }
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } catch (err) {
      toast.error(err.message || 'Could not send message');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleQuickStatus = async (statusKey) => {
    if (!selectedIncident || selectedIncident.status === statusKey) return;
    setSendingMessage(true);
    try {
      await incidentService.updateStatus(selectedIncident._id, statusKey, `Status updated to ${statusKey}`);
      const noteMap = {
        ACKNOWLEDGED: 'Ripoti yako imethibitishwa rasmi.',
        IN_PROGRESS: 'Timu ya mafundi imetumwa eneo la tukio.',
        RESOLVED: 'Tatizo hili limetatuliwa kikamilifu. Asante!',
        REJECTED: 'Ripoti hii imekataliwa baada ya ukaguzi.'
      };
      const respRes = await incidentService
        .sendResponse(selectedIncident._id, noteMap[statusKey] || `Status: ${statusKey}`, 'STATUS_UPDATE', statusKey)
        .catch(() => null);
      if (respRes?.data?.response) setResponses((prev) => [...prev, respRes.data.response]);

      setSelectedIncident((prev) => (prev ? { ...prev, status: statusKey } : null));
      setNewStatus(statusKey);
      setRecentIncidents((prev) => prev.map((i) => (i._id === selectedIncident._id ? { ...i, status: statusKey } : i)));
      toast.success(`Status updated to ${statusKey}`);
      dashboardService.getOverview().then((r) => r?.success && setOverview(r.data)).catch(() => {});
    } catch (err) {
      toast.error(err.message || 'Status update failed');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleCopyCoords = (lat, lng) => {
    navigator.clipboard.writeText(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    setCopiedCoord(true);
    toast.success('GPS coordinates copied');
    setTimeout(() => setCopiedCoord(false), 1800);
  };

  // Metrics & KPI calculations
  const incStats = overview?.incidents || {};
  const totalReports = incStats.total ?? overview?.totalIncidents ?? recentIncidents.length;
  const pendingReports = incStats.pending ?? overview?.byStatus?.PENDING ?? recentIncidents.filter((i) => i.status === 'PENDING').length;
  const acknowledgedReports = overview?.byStatus?.ACKNOWLEDGED ?? recentIncidents.filter((i) => i.status === 'ACKNOWLEDGED').length;
  const underReviewReports = overview?.byStatus?.UNDER_REVIEW ?? recentIncidents.filter((i) => i.status === 'UNDER_REVIEW').length;
  const inProgressReports = incStats.inProgress ?? overview?.byStatus?.IN_PROGRESS ?? recentIncidents.filter((i) => i.status === 'IN_PROGRESS').length;
  const resolvedReports = incStats.resolved ?? overview?.byStatus?.RESOLVED ?? recentIncidents.filter((i) => i.status === 'RESOLVED').length;
  const rejectedReports = overview?.byStatus?.REJECTED ?? recentIncidents.filter((i) => i.status === 'REJECTED').length;
  const resolutionRate = totalReports > 0 ? Math.round((resolvedReports / totalReports) * 100) : 0;

  // Filtered incidents
  const filteredIncidents = useMemo(() => {
    return recentIncidents.filter((inc) => {
      if (statusFilter !== 'ALL' && inc.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && inc.priority !== priorityFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTrack = inc.trackingNumber?.toLowerCase().includes(q);
        const matchTitle = inc.title?.toLowerCase().includes(q);
        const matchLoc = (inc.landmark || inc.ward || inc.district || inc.region || '').toLowerCase().includes(q);
        const matchReporter = (inc.reporterId?.fullName || inc.reporterId?.phoneNumber || '').toLowerCase().includes(q);
        return matchTrack || matchTitle || matchLoc || matchReporter;
      }
      return true;
    });
  }, [recentIncidents, statusFilter, priorityFilter, searchQuery]);

  // Smooth Trend Area Chart data built from real incident timestamps
  const trendData = useMemo(() => {
    const counts = {};
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      counts[key] = { name: label, total: 0, resolved: 0 };
      days.push(key);
    }
    recentIncidents.forEach((inc) => {
      const raw = inc.createdAt || inc.submittedAt;
      if (!raw) return;
      const key = new Date(raw).toISOString().slice(0, 10);
      if (counts[key]) {
        counts[key].total += 1;
        if (inc.status === 'RESOLVED') counts[key].resolved += 1;
      }
    });
    const series = days.map((k) => counts[k]);
    // If all incidents are older than 7 days, group by actual dates so chart is always informative
    const hasRecent = series.some((s) => s.total > 0);
    if (!hasRecent && recentIncidents.length > 0) {
      const grouped = {};
      recentIncidents.forEach((inc) => {
        const d = new Date(inc.createdAt || inc.submittedAt || Date.now());
        const key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        if (!grouped[key]) grouped[key] = { name: key, total: 0, resolved: 0 };
        grouped[key].total += 1;
        if (inc.status === 'RESOLVED') grouped[key].resolved += 1;
      });
      return Object.values(grouped).slice(-7);
    }
    return series;
  }, [recentIncidents]);

  // Donut Chart status distribution
  const statusChartData = useMemo(() => {
    return [
      { name: 'Pending', value: pendingReports, color: '#E2B456' },
      { name: 'In Progress', value: inProgressReports + acknowledgedReports + underReviewReports, color: '#0EA5E9' },
      { name: 'Resolved', value: resolvedReports, color: '#22C55E' },
      { name: 'Rejected', value: rejectedReports, color: '#94A3B8' }
    ].filter((s) => s.value > 0);
  }, [pendingReports, inProgressReports, acknowledgedReports, underReviewReports, resolvedReports, rejectedReports]);

  // Map center computed from real incident points
  const mapIncidents = useMemo(() => {
    return recentIncidents.filter((i) => {
      const c = i.incidentLocation?.coordinates;
      return Array.isArray(c) && c.length === 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]);
    });
  }, [recentIncidents]);

  const mapCenter = useMemo(() => {
    if (mapIncidents.length > 0) {
      const [lng, lat] = mapIncidents[0].incidentLocation.coordinates;
      return [lat, lng];
    }
    return [-6.814851, 39.231728]; // Dar es Salaam
  }, [mapIncidents]);

  // Cleaned category chart data
  const cleanCategories = useMemo(() => {
    return categoriesData.slice(0, 6).map((c) => ({
      name: (c.category || c._id || 'Other').replace(/_/g, ' ').slice(0, 12),
      count: c.count || 0
    }));
  }, [categoriesData]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* ===================================================================== */}
      {/* 1. CLEAN TOP PILL SEARCH & FILTER BAR (Inspired by Video Top Rail)    */}
      {/* ===================================================================== */}
      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: '18px',
          padding: '10px 14px',
          border: `1px solid ${THEME.border}`,
          boxShadow: '0 2px 10px rgba(31, 48, 45, 0.04)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '10px'
        }}
      >
        {/* Search Input Pill */}
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '200px' }}>
          <Search
            size={15}
            style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: THEME.textMuted }}
          />
          <input
            type="text"
            placeholder="Search ID, title, area or reporter..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              height: '40px',
              paddingLeft: '38px',
              paddingRight: '14px',
              borderRadius: '999px',
              border: '1px solid #E5EAE8',
              backgroundColor: '#F7F9F8',
              fontSize: '13px',
              color: THEME.textDark,
              outline: 'none'
            }}
          />
        </div>

        {/* Status Pill */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{
            height: '40px',
            padding: '0 14px',
            borderRadius: '999px',
            border: '1px solid #E5EAE8',
            backgroundColor: '#F7F9F8',
            fontSize: '12px',
            fontWeight: 600,
            color: THEME.textDark,
            cursor: 'pointer'
          }}
        >
          <option value="ALL">All Statuses ({totalReports})</option>
          <option value="PENDING">Pending ({pendingReports})</option>
          <option value="ACKNOWLEDGED">Verified ({acknowledgedReports})</option>
          <option value="UNDER_REVIEW">Under Review ({underReviewReports})</option>
          <option value="IN_PROGRESS">In Progress ({inProgressReports})</option>
          <option value="RESOLVED">Resolved ({resolvedReports})</option>
          <option value="REJECTED">Rejected ({rejectedReports})</option>
        </select>

        {/* Priority Pill */}
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          style={{
            height: '40px',
            padding: '0 14px',
            borderRadius: '999px',
            border: '1px solid #E5EAE8',
            backgroundColor: '#F7F9F8',
            fontSize: '12px',
            fontWeight: 600,
            color: THEME.textDark,
            cursor: 'pointer'
          }}
        >
          <option value="ALL">All Priorities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>

        {/* Refresh Pill */}
        <button
          type="button"
          onClick={() => fetchDashboardData(true)}
          disabled={loading}
          style={{
            height: '40px',
            padding: '0 14px',
            borderRadius: '999px',
            border: '1px solid #E5EAE8',
            backgroundColor: '#FFFFFF',
            color: THEME.forest,
            fontSize: '12px',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            cursor: 'pointer'
          }}
        >
          <RefreshCw size={14} className={loading ? 'spin' : ''} />
          <span>Refresh</span>
        </button>

        {/* Primary Gold Pill CTA */}
        {resolvedReports > 0 ? (
          <button
            type="button"
            onClick={handleDeleteAllResolved}
            disabled={batchDeleting}
            style={{
              height: '40px',
              padding: '0 18px',
              borderRadius: '999px',
              backgroundColor: THEME.gold,
              color: THEME.forestDark,
              border: 'none',
              fontSize: '12px',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(226, 180, 86, 0.3)'
            }}
          >
            <Trash2 size={14} />
            <span>{batchDeleting ? 'Clearing...' : `Clear Resolved (${resolvedReports})`}</span>
          </button>
        ) : (
          <Link
            to="/admin/database-media"
            style={{
              height: '40px',
              padding: '0 18px',
              borderRadius: '999px',
              backgroundColor: THEME.gold,
              color: THEME.forestDark,
              fontSize: '12px',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              textDecoration: 'none',
              boxShadow: '0 4px 12px rgba(226, 180, 86, 0.3)'
            }}
          >
            <Database size={14} />
            <span>Media Vault</span>
          </Link>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 2. ACTIVE INCIDENT COCKPIT (Appears at Top when Incident is Clicked)  */}
      {/* ===================================================================== */}
      {selectedIncident && (
        <div
          ref={inspectorRef}
          style={{
            borderRadius: '20px',
            backgroundColor: THEME.surface,
            border: `2px solid ${THEME.forest}`,
            boxShadow: '0 16px 40px rgba(31, 48, 45, 0.14)',
            overflow: 'hidden'
          }}
        >
          {(() => {
            const {
              srcLat: incLat,
              srcLng: incLng,
              destLat,
              destLng,
              googleMapsRouteUrl
            } = buildRouteUrls(selectedIncident);
            const sourceLabel =
              selectedIncident.selectedTargetLocation?.name ||
              selectedIncident.landmark ||
              [selectedIncident.ward, selectedIncident.district, selectedIncident.region].filter(Boolean).join(', ') ||
              'Incident Location';

            const destCenter = selectedIncident.nearestServiceCenter;
            const destName = destCenter?.name || selectedIncident.assignedDepartments?.[0]?.name || 'Municipal HQ';

            const destCenterList = [
              {
                serviceCenter: destCenter || {
                  _id: 'default-center',
                  name: destName,
                  address: `${selectedIncident.district || 'Dar es Salaam'}, Tanzania`,
                  location: { type: 'Point', coordinates: [destLng, destLat] },
                  contactPhone: selectedIncident.assignedDepartments?.[0]?.contactPhone || '112'
                },
                directDistanceMeters: selectedIncident.distanceMeters,
                directDistanceKm: selectedIncident.distanceMeters ? Number((selectedIncident.distanceMeters / 1000).toFixed(2)) : null,
                roadDistanceMeters: selectedIncident.roadDistanceMeters,
                roadDistanceKm: selectedIncident.roadDistanceMeters ? Number((selectedIncident.roadDistanceMeters / 1000).toFixed(2)) : null,
                estimatedTravelTimeSeconds: selectedIncident.estimatedTravelTimeSeconds
              }
            ];

            const googleMapsUrl = googleMapsRouteUrl;
            const currentStepIdx = STATUS_STEPS.findIndex((s) => s.key === selectedIncident.status);
            const evidenceList = selectedIncident.evidence || [];

            return (
              <div>
                {/* Dark Forest Header Strip */}
                <div
                  style={{
                    backgroundColor: THEME.forest,
                    color: '#FFFFFF',
                    padding: '16px 22px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        backgroundColor: THEME.gold,
                        color: THEME.forestDark,
                        fontFamily: 'var(--font-family-mono)',
                        fontWeight: 900,
                        fontSize: '13px',
                        padding: '4px 10px',
                        borderRadius: '999px'
                      }}
                    >
                      {selectedIncident.trackingNumber}
                    </span>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#FFFFFF' }}>{selectedIncident.title}</span>
                    <StatusBadge status={selectedIncident.status} />
                    <PriorityBadge priority={selectedIncident.priority} />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setSharingLiveGps((v) => !v)}
                      style={{
                        padding: '7px 12px',
                        borderRadius: '999px',
                        backgroundColor: sharingLiveGps ? '#2563EB' : 'rgba(255,255,255,0.12)',
                        color: '#FFFFFF',
                        fontSize: '12px',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        cursor: 'pointer'
                      }}
                      title="Broadcast live team GPS via watchPosition"
                    >
                      <Radio size={13} />
                      <span>{sharingLiveGps ? 'Stop GPS' : 'Share Live GPS'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenWhatsAppModal(selectedIncident)}
                      style={{
                        padding: '7px 14px',
                        borderRadius: '999px',
                        backgroundColor: '#22C55E',
                        color: '#FFFFFF',
                        fontSize: '12px',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: 'pointer'
                      }}
                    >
                      <Share2 size={13} />
                      <span>WhatsApp</span>
                    </button>

                    <a
                      href={googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        padding: '7px 14px',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(255,255,255,0.12)',
                        color: '#FFFFFF',
                        fontSize: '12px',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        textDecoration: 'none'
                      }}
                    >
                      <Compass size={13} style={{ color: THEME.gold }} />
                      <span>Route (Maps)</span>
                      <ExternalLink size={11} />
                    </a>

                    <button
                      type="button"
                      onClick={() => handleDeleteIncident(selectedIncident)}
                      disabled={deletingIncidentId === selectedIncident._id}
                      style={{
                        padding: '7px 12px',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(220,38,38,0.2)',
                        color: '#FECACA',
                        fontSize: '12px',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        cursor: 'pointer'
                      }}
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCloseInspector}
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        backgroundColor: 'rgba(255,255,255,0.12)',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer'
                      }}
                      title="Close (Esc)"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* 1-Click Status Stepper */}
                <div
                  style={{
                    backgroundColor: '#F7F9F8',
                    padding: '12px 22px',
                    borderBottom: `1px solid ${THEME.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap'
                  }}
                >
                  <span style={{ fontSize: '11px', fontWeight: 700, color: THEME.textMuted, textTransform: 'uppercase', marginRight: '4px' }}>
                    Status:
                  </span>
                  {STATUS_STEPS.map((step, idx) => {
                    const Icon = step.icon;
                    const isCurrent = selectedIncident.status === step.key;
                    const isDone = currentStepIdx >= 0 && idx < currentStepIdx;
                    return (
                      <button
                        key={step.key}
                        type="button"
                        onClick={() => handleQuickStatus(step.key)}
                        disabled={sendingMessage}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          cursor: 'pointer',
                          border: `1.5px solid ${isCurrent ? THEME.forest : isDone ? '#86EFAC' : '#DCE2DF'}`,
                          backgroundColor: isCurrent ? THEME.forest : isDone ? '#DCFCE7' : '#FFFFFF',
                          color: isCurrent ? THEME.gold : isDone ? '#166534' : THEME.textDark
                        }}
                      >
                        <Icon size={13} />
                        <span>{step.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Body Grid: Left Map + Evidence | Right Citizen Chat */}
                <div
                  className="admin-cockpit-grid"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.25fr 1fr',
                    gap: '20px',
                    padding: '20px 22px'
                  }}
                >
                  {/* Left: Map, Details & Evidence */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ borderRadius: '14px', overflow: 'hidden', border: `1px solid ${THEME.border}` }}>
                      <ServiceCentersMap
                        source={{ label: sourceLabel, lat: incLat, lng: incLng }}
                        destination={
                          destCenter?.location?.coordinates?.length === 2
                            ? {
                                label: destName,
                                lat: Number(destCenter.location.coordinates[1]),
                                lng: Number(destCenter.location.coordinates[0])
                              }
                            : null
                        }
                        routeData={selectedIncident.dispatchRoute || null}
                        responderLocation={responderLocation}
                        serviceCenters={destCenterList}
                        height="340px"
                        showHud={true}
                        showSteps={true}
                      />
                    </div>

                    {/* Clean Key Facts Row */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                      <div style={{ backgroundColor: '#F7F9F8', borderRadius: '12px', padding: '12px 14px', border: `1px solid ${THEME.border}` }}>
                        <div style={{ fontSize: '10px', fontWeight: 700, color: THEME.textMuted, textTransform: 'uppercase' }}>Location</div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: THEME.textDark, marginTop: '3px' }}>{sourceLabel}</div>
                        <button
                          type="button"
                          onClick={() => handleCopyCoords(incLat, incLng)}
                          style={{
                            marginTop: '4px',
                            fontSize: '11px',
                            color: THEME.sage,
                            fontFamily: 'var(--font-family-mono)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            cursor: 'pointer'
                          }}
                        >
                          <span>{incLat.toFixed(5)}, {incLng.toFixed(5)}</span>
                          {copiedCoord ? <Check size={11} style={{ color: THEME.emerald }} /> : <Copy size={11} />}
                        </button>
                      </div>

                      <div style={{ backgroundColor: '#F7F9F8', borderRadius: '12px', padding: '12px 14px', border: `1px solid ${THEME.border}` }}>
                        <div style={{ fontSize: '10px', fontWeight: 700, color: THEME.textMuted, textTransform: 'uppercase' }}>Reporter &amp; Agency</div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: THEME.textDark, marginTop: '3px' }}>
                          {selectedIncident.reporterId?.fullName || 'Citizen'}
                        </div>
                        <div style={{ fontSize: '11px', color: THEME.textMuted, marginTop: '2px' }}>
                          {selectedIncident.reporterId?.phoneNumber || 'No phone'} • {destName}
                        </div>
                      </div>
                    </div>

                    {/* Description */}
                    <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', padding: '12px 14px', border: `1px solid ${THEME.border}` }}>
                      <div style={{ fontSize: '10px', fontWeight: 700, color: THEME.textMuted, textTransform: 'uppercase', marginBottom: '4px' }}>
                        Description
                      </div>
                      <p style={{ margin: 0, fontSize: '13px', color: THEME.textDark, lineHeight: 1.5 }}>
                        {selectedIncident.description || 'No description provided.'}
                      </p>
                    </div>

                    {/* Evidence Gallery */}
                    <div>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: THEME.textMuted, textTransform: 'uppercase', marginBottom: '8px' }}>
                        Evidence ({evidenceList.length})
                      </div>
                      {evidenceList.length === 0 ? (
                        <div style={{ fontSize: '12px', color: THEME.textMuted, fontStyle: 'italic' }}>No photos or videos attached.</div>
                      ) : (
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                          {evidenceList.map((ev, idx) => {
                            const url = buildMediaUrl(ev.path);
                            const isVid = ev.mediaType === 'video' || ev.mimeType?.startsWith('video/');
                            return isVid ? (
                              <video
                                key={idx}
                                src={url}
                                controls
                                style={{ width: '160px', height: '100px', borderRadius: '10px', backgroundColor: '#000', objectFit: 'cover' }}
                              />
                            ) : (
                              <img
                                key={idx}
                                src={url}
                                alt={`Evidence ${idx + 1}`}
                                onClick={() => setLightboxImage(url)}
                                style={{
                                  width: '100px',
                                  height: '100px',
                                  objectFit: 'cover',
                                  borderRadius: '10px',
                                  border: `1.5px solid ${THEME.border}`,
                                  cursor: 'zoom-in'
                                }}
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Citizen Message Thread & Fast Replies */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      backgroundColor: '#F7F9F8',
                      borderRadius: '14px',
                      border: `1px solid ${THEME.border}`,
                      padding: '16px',
                      maxHeight: '560px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px', color: THEME.textDark }}>
                        <MessageSquare size={16} style={{ color: THEME.gold }} />
                        <span>Citizen Response</span>
                      </div>
                      <span style={{ fontSize: '11px', color: THEME.textMuted }}>{responses.length} updates</span>
                    </div>

                    {/* Message Feed */}
                    <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '4px', minHeight: '180px' }}>
                      {loadingResponses ? (
                        <div style={{ fontSize: '12px', color: THEME.textMuted, textAlign: 'center', padding: '24px 0' }}>Loading...</div>
                      ) : responses.length === 0 ? (
                        <div style={{ fontSize: '12px', color: THEME.textMuted, textAlign: 'center', padding: '24px 0' }}>
                          No messages sent yet. Use a quick reply below.
                        </div>
                      ) : (
                        responses.map((r) => (
                          <div
                            key={r._id}
                            style={{
                              backgroundColor: '#FFFFFF',
                              border: `1px solid ${THEME.border}`,
                              borderRadius: '12px',
                              padding: '10px 12px'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: THEME.textMuted, marginBottom: '4px' }}>
                              <strong style={{ color: THEME.forest }}>{r.adminId?.fullName || 'Admin'}</strong>
                              <span>{formatDate(r.createdAt)}</span>
                            </div>
                            <div style={{ fontSize: '12px', color: THEME.textDark, lineHeight: 1.45 }}>{r.message}</div>
                          </div>
                        ))
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    {/* Quick Reply Pills */}
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '12px', marginBottom: '10px' }}>
                      {QUICK_REPLIES.map((qr) => (
                        <button
                          key={qr.label}
                          type="button"
                          onClick={() => {
                            setAdminMessageText(qr.text);
                            if (qr.status) setNewStatus(qr.status);
                          }}
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '4px 10px',
                            borderRadius: '999px',
                            backgroundColor: '#FFFFFF',
                            border: `1px solid ${THEME.border}`,
                            color: THEME.forest,
                            cursor: 'pointer'
                          }}
                        >
                          {qr.label}
                        </button>
                      ))}
                    </div>

                    {/* Composer */}
                    <form onSubmit={handleSendMessage} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <textarea
                        rows={2}
                        placeholder="Write an update for the citizen..."
                        value={adminMessageText}
                        onChange={(e) => setAdminMessageText(e.target.value)}
                        style={{
                          width: '100%',
                          borderRadius: '12px',
                          border: `1px solid ${THEME.border}`,
                          padding: '10px 12px',
                          fontSize: '12px',
                          resize: 'none',
                          outline: 'none',
                          backgroundColor: '#FFFFFF'
                        }}
                      />
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <select
                          value={newStatus}
                          onChange={(e) => setNewStatus(e.target.value)}
                          style={{
                            flex: 1,
                            height: '38px',
                            borderRadius: '999px',
                            border: `1px solid ${THEME.border}`,
                            padding: '0 12px',
                            fontSize: '12px',
                            fontWeight: 600,
                            backgroundColor: '#FFFFFF'
                          }}
                        >
                          <option value="PENDING">Pending</option>
                          <option value="ACKNOWLEDGED">Verified</option>
                          <option value="UNDER_REVIEW">Under Review</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="RESOLVED">Resolved</option>
                          <option value="REJECTED">Rejected</option>
                        </select>
                        <button
                          type="submit"
                          disabled={sendingMessage}
                          style={{
                            height: '38px',
                            padding: '0 18px',
                            borderRadius: '999px',
                            backgroundColor: THEME.gold,
                            color: THEME.forestDark,
                            fontSize: '12px',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            cursor: 'pointer'
                          }}
                        >
                          <Send size={13} />
                          <span>{sendingMessage ? 'Sending...' : 'Send'}</span>
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. VISUAL ANALYTICS HERO GRID (Matches Video Frame 00:00!)            */}
      {/* ===================================================================== */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isLiveMapRoute ? '1fr' : 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '18px'
        }}
      >
        {/* CARD A: Deep Forest Green Live Operations Map Card (Span wider on desktop) */}
        <div
          style={{
            backgroundColor: THEME.forest,
            borderRadius: '20px',
            padding: '18px',
            color: '#FFFFFF',
            boxShadow: '0 8px 24px rgba(31, 48, 45, 0.12)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            gridColumn: isLiveMapRoute ? 'auto' : 'span 1',
            minHeight: isLiveMapRoute ? '460px' : '310px'
          }}
        >
          {/* Card Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#9EB3AE', fontWeight: 700 }}>
                Live Map Overview
              </div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#FFFFFF', marginTop: '2px' }}>
                {mapIncidents.length} Mapped Incidents
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '4px 10px', borderRadius: '999px', backgroundColor: 'rgba(226,180,86,0.2)', color: THEME.gold }}>
                {pendingReports} Pending
              </span>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '4px 10px', borderRadius: '999px', backgroundColor: 'rgba(34,197,94,0.2)', color: '#86EFAC' }}>
                {resolvedReports} Resolved
              </span>
            </div>
          </div>

          {/* Interactive Dark-Styled Map */}
          <div
            style={{
              flex: 1,
              minHeight: isLiveMapRoute ? '370px' : '210px',
              borderRadius: '14px',
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.1)'
            }}
          >
            <MapContainer
              center={mapCenter}
              zoom={11}
              scrollWheelZoom={false}
              style={{ width: '100%', height: '100%' }}
            >
              <TileLayer
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                attribution="&copy; CARTO"
              />
              {mapIncidents.map((inc) => {
                const [lng, lat] = inc.incidentLocation.coordinates;
                const color = STATUS_COLORS[inc.status] || THEME.gold;
                return (
                  <CircleMarker
                    key={inc._id}
                    center={[lat, lng]}
                    radius={inc.priority === 'CRITICAL' ? 9 : 7}
                    pathOptions={{ color: '#FFFFFF', weight: 1.5, fillColor: color, fillOpacity: 0.92 }}
                    eventHandlers={{
                      click: () => handleSelectIncident(inc)
                    }}
                  >
                    <Popup>
                      <div style={{ fontSize: '12px', minWidth: '160px' }}>
                        <strong style={{ color: THEME.forest }}>{inc.trackingNumber}</strong>
                        <div style={{ fontWeight: 600, marginTop: '2px' }}>{inc.title}</div>
                        <div style={{ color: '#64748B', fontSize: '11px', marginTop: '2px' }}>{inc.status} • {inc.priority}</div>
                        <button
                          type="button"
                          onClick={() => handleSelectIncident(inc)}
                          style={{
                            marginTop: '6px',
                            padding: '4px 10px',
                            borderRadius: '999px',
                            backgroundColor: THEME.forest,
                            color: THEME.gold,
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          Inspect Incident
                        </button>
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
        </div>

        {/* CARD B: Incident Trend Curve (White Card, Gold AreaChart) */}
        {!isLiveMapRoute && (
          <div
            style={{
              backgroundColor: THEME.surface,
              borderRadius: '20px',
              padding: '20px',
              border: `1px solid ${THEME.border}`,
              boxShadow: '0 2px 12px rgba(31, 48, 45, 0.04)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              minHeight: '310px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: THEME.textMuted }}>
                  Total Incidents
                </div>
                <div style={{ fontSize: '34px', fontWeight: 900, color: THEME.textDark, lineHeight: 1.1, marginTop: '4px' }}>
                  {totalReports}
                </div>
              </div>
              <div
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  backgroundColor: '#ECFDF5',
                  color: '#15803D',
                  fontSize: '12px',
                  fontWeight: 800
                }}
              >
                {resolutionRate}% Resolved
              </div>
            </div>

            <div style={{ height: '165px', width: '100%', marginTop: '12px' }}>
              {trendData.length === 0 ? (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textMuted, fontSize: '12px' }}>
                  No trend data yet
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={THEME.gold} stopOpacity={0.45} />
                        <stop offset="95%" stopColor={THEME.gold} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EDF1EF" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: THEME.textMuted }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: THEME.textMuted }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: `1px solid ${THEME.border}`,
                        fontSize: '12px',
                        boxShadow: '0 6px 20px rgba(0,0,0,0.08)'
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      name="Reports"
                      stroke={THEME.gold}
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#goldArea)"
                    />
                    <Area
                      type="monotone"
                      dataKey="resolved"
                      name="Resolved"
                      stroke={THEME.forest}
                      strokeWidth={2}
                      fillOpacity={0}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Compact mini KPI row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: `1px solid ${THEME.border}`, paddingTop: '12px', marginTop: '8px', fontSize: '12px' }}>
              <div>
                <span style={{ color: THEME.textMuted }}>Pending: </span>
                <strong style={{ color: THEME.textDark }}>{pendingReports}</strong>
              </div>
              <div>
                <span style={{ color: THEME.textMuted }}>Active: </span>
                <strong style={{ color: '#0284C7' }}>{inProgressReports + acknowledgedReports}</strong>
              </div>
              <div>
                <span style={{ color: THEME.textMuted }}>Resolved: </span>
                <strong style={{ color: '#15803D' }}>{resolvedReports}</strong>
              </div>
            </div>
          </div>
        )}

        {/* CARD C: Categories Bar + Status Donut (White Card) */}
        {!isLiveMapRoute && (
          <div
            style={{
              backgroundColor: THEME.surface,
              borderRadius: '20px',
              padding: '20px',
              border: `1px solid ${THEME.border}`,
              boxShadow: '0 2px 12px rgba(31, 48, 45, 0.04)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              minHeight: '310px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: THEME.textMuted }}>
                  Distribution
                </div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: THEME.textDark, marginTop: '2px' }}>
                  By Category &amp; Status
                </div>
              </div>
            </div>

            {/* Category Bar Chart */}
            <div style={{ height: '140px', width: '100%', marginTop: '8px' }}>
              {cleanCategories.length === 0 ? (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: THEME.textMuted, fontSize: '12px' }}>
                  No category data yet
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cleanCategories} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: THEME.textMuted }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: THEME.textMuted }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: '10px', border: `1px solid ${THEME.border}`, fontSize: '12px' }}
                    />
                    <Bar dataKey="count" name="Reports" fill={THEME.forest} radius={[8, 8, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Mini Donut Status Split */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', borderTop: `1px solid ${THEME.border}`, paddingTop: '12px', marginTop: '6px' }}>
              <div style={{ width: '68px', height: '68px', flexShrink: 0 }}>
                {statusChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statusChartData} dataKey="value" innerRadius={20} outerRadius={31} paddingAngle={2}>
                        {statusChartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ width: '100%', height: '100%', borderRadius: '50%', border: '6px solid #E5EAE8' }} />
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 12px', flex: 1, fontSize: '11px' }}>
                {statusChartData.map((s) => (
                  <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: THEME.textDark }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: s.color, flexShrink: 0 }} />
                    <span style={{ color: THEME.textMuted }}>{s.name}:</span>
                    <strong>{s.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 4. RESULTS LIST + DARK FOREST FILTER PANEL (Video Frames 00:02–00:04) */}
      {/* ===================================================================== */}
      <div
        className="admin-cockpit-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 280px',
          gap: '20px',
          alignItems: 'start'
        }}
      >
        {/* LEFT: Clean Spacious Result List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: THEME.textDark, margin: 0 }}>
              Recent Incidents <span style={{ color: THEME.textMuted, fontWeight: 600, fontSize: '13px' }}>({filteredIncidents.length})</span>
            </h2>
            {(statusFilter !== 'ALL' || priorityFilter !== 'ALL' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setPriorityFilter('ALL');
                  setSearchQuery('');
                }}
                style={{ fontSize: '12px', fontWeight: 700, color: THEME.forest, cursor: 'pointer', textDecoration: 'underline' }}
              >
                Reset filters
              </button>
            )}
          </div>

          {loading ? (
            <div style={{ backgroundColor: THEME.surface, borderRadius: '16px', padding: '16px', border: `1px solid ${THEME.border}` }}>
              <TableSkeleton rows={4} />
            </div>
          ) : filteredIncidents.length === 0 ? (
            <div
              style={{
                backgroundColor: THEME.surface,
                borderRadius: '18px',
                padding: '44px 20px',
                textAlign: 'center',
                border: `1px solid ${THEME.border}`
              }}
            >
              <AlertCircle size={28} style={{ color: THEME.textMuted, margin: '0 auto 8px' }} />
              <div style={{ fontWeight: 700, fontSize: '14px', color: THEME.textDark }}>No incidents match your filter</div>
              <div style={{ fontSize: '12px', color: THEME.textMuted, marginTop: '4px' }}>Try clearing search or changing status.</div>
            </div>
          ) : (
            filteredIncidents.map((inc) => {
              const sourceName =
                inc.selectedTargetLocation?.name ||
                inc.landmark ||
                [inc.ward, inc.district, inc.region].filter(Boolean).join(', ') ||
                'Tanzania';
              const roadKm = inc.roadDistanceMeters
                ? (inc.roadDistanceMeters / 1000).toFixed(1)
                : inc.distanceMeters
                ? ((inc.distanceMeters * 1.28) / 1000).toFixed(1)
                : null;
              const evidenceList = inc.evidence || [];
              const firstImg = evidenceList.find((e) => e.mediaType !== 'video' && !e.mimeType?.startsWith('video/'));
              const firstVid = evidenceList.find((e) => e.mediaType === 'video' || e.mimeType?.startsWith('video/'));
              const isSelected = selectedIncident?._id === inc._id;
              const isResolved = inc.status === 'RESOLVED';

              return (
                <div
                  key={inc._id}
                  onClick={() => handleSelectIncident(inc)}
                  style={{
                    backgroundColor: THEME.surface,
                    borderRadius: '16px',
                    padding: '14px 18px',
                    border: `1.5px solid ${isSelected ? THEME.forest : THEME.border}`,
                    boxShadow: isSelected
                      ? '0 8px 24px rgba(31, 48, 45, 0.12)'
                      : '0 2px 8px rgba(31, 48, 45, 0.03)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    flexWrap: 'wrap'
                  }}
                >
                  {/* ISOLATED MEDIA BOX (Never overlaps text!) */}
                  <div
                    onClick={(e) => {
                      if (firstImg) {
                        e.stopPropagation();
                        setLightboxImage(buildMediaUrl(firstImg.path));
                      }
                    }}
                    style={{
                      width: '66px',
                      height: '66px',
                      borderRadius: '12px',
                      backgroundColor: '#F1F5F3',
                      border: `1px solid ${THEME.border}`,
                      overflow: 'hidden',
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      cursor: firstImg ? 'zoom-in' : 'pointer'
                    }}
                  >
                    {firstImg ? (
                      <img
                        src={buildMediaUrl(firstImg.path)}
                        alt={inc.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : firstVid ? (
                      <Video size={22} style={{ color: THEME.forest }} />
                    ) : (
                      <ImageIcon size={20} style={{ color: '#A3B2AE' }} />
                    )}
                    {evidenceList.length > 1 && (
                      <span
                        style={{
                          position: 'absolute',
                          bottom: '4px',
                          right: '4px',
                          backgroundColor: 'rgba(31,48,45,0.82)',
                          color: '#FFFFFF',
                          fontSize: '9px',
                          fontWeight: 800,
                          padding: '1px 5px',
                          borderRadius: '6px'
                        }}
                      >
                        +{evidenceList.length - 1}
                      </span>
                    )}
                  </div>

                  {/* MAIN INFO */}
                  <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '3px' }}>
                      <span style={{ fontFamily: 'var(--font-family-mono)', fontSize: '12px', fontWeight: 800, color: THEME.forest }}>
                        {inc.trackingNumber}
                      </span>
                      <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#F1F5F3', color: THEME.sage }}>
                        {(inc.incidentType || '').replace(/_/g, ' ')}
                      </span>
                      <span style={{ fontSize: '11px', color: THEME.textMuted, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <Calendar size={11} />
                        {formatDate(inc.createdAt || inc.submittedAt)}
                      </span>
                    </div>

                    <div
                      style={{
                        fontSize: '14px',
                        fontWeight: 800,
                        color: THEME.textDark,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                    >
                      {inc.title}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px', fontSize: '12px', color: THEME.textMuted, flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <MapPin size={12} style={{ color: THEME.gold }} />
                        <span>{sourceName}</span>
                      </span>
                      {roadKm && <span>• {roadKm} km</span>}
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <User size={12} />
                        <span>{inc.reporterId?.fullName || 'Citizen'}</span>
                      </span>
                    </div>
                  </div>

                  {/* STATUS & PRIORITY */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '5px', minWidth: '105px' }}>
                    <StatusBadge status={inc.status} />
                    <PriorityBadge priority={inc.priority} />
                  </div>

                  {/* ACTION PILLS */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectIncident(inc);
                      }}
                      style={{
                        height: '34px',
                        padding: '0 14px',
                        borderRadius: '999px',
                        backgroundColor: isSelected ? THEME.forest : THEME.gold,
                        color: isSelected ? THEME.gold : THEME.forestDark,
                        fontSize: '12px',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        cursor: 'pointer'
                      }}
                    >
                      <span>{isSelected ? 'Active' : 'Inspect'}</span>
                      <ArrowRight size={12} />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenWhatsAppModal(inc);
                      }}
                      title="Share on WhatsApp"
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        backgroundColor: '#DCFCE7',
                        color: '#15803D',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <Share2 size={14} />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteIncident(inc);
                      }}
                      disabled={deletingIncidentId === inc._id}
                      title="Delete incident"
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        backgroundColor: isResolved ? '#DC2626' : '#FEE2E2',
                        color: isResolved ? '#FFFFFF' : '#DC2626',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* RIGHT: Dark Forest Green Filter & Summary Panel (Matches Video!) */}
        <div
          style={{
            backgroundColor: THEME.forest,
            borderRadius: '20px',
            padding: '20px',
            color: '#FFFFFF',
            boxShadow: '0 8px 24px rgba(31, 48, 45, 0.14)',
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
            position: 'sticky',
            top: '84px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 800 }}>
              <SlidersHorizontal size={15} style={{ color: THEME.gold }} />
              <span>Quick Filters</span>
            </div>
            <span style={{ fontSize: '11px', color: '#A7B8B4' }}>{totalReports} total</span>
          </div>

          {/* Resolution Progress Bar */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '6px' }}>
              <span style={{ color: '#C9D5D2' }}>Resolution Rate</span>
              <strong style={{ color: THEME.gold }}>{resolutionRate}%</strong>
            </div>
            <div style={{ width: '100%', height: '8px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${resolutionRate}%`,
                  height: '100%',
                  borderRadius: '999px',
                  background: `linear-gradient(90deg, ${THEME.gold}, #4ADE80)`,
                  transition: 'width 0.3s ease'
                }}
              />
            </div>
          </div>

          {/* Status Filter Chips */}
          <div>
            <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#9EB3AE', marginBottom: '8px' }}>
              Status
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {[
                { key: 'ALL', label: 'All Reports', count: totalReports },
                { key: 'PENDING', label: 'Pending', count: pendingReports },
                { key: 'ACKNOWLEDGED', label: 'Verified', count: acknowledgedReports },
                { key: 'IN_PROGRESS', label: 'In Progress', count: inProgressReports },
                { key: 'RESOLVED', label: 'Resolved', count: resolvedReports },
                { key: 'REJECTED', label: 'Rejected', count: rejectedReports }
              ].map((s) => {
                const active = statusFilter === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setStatusFilter(s.key)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      backgroundColor: active ? THEME.gold : 'rgba(255,255,255,0.06)',
                      color: active ? THEME.forestDark : '#E2E8E6',
                      fontSize: '12px',
                      fontWeight: active ? 800 : 500,
                      cursor: 'pointer'
                    }}
                  >
                    <span>{s.label}</span>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 800,
                        padding: '1px 7px',
                        borderRadius: '999px',
                        backgroundColor: active ? 'rgba(31,48,45,0.14)' : 'rgba(255,255,255,0.1)'
                      }}
                    >
                      {s.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Priority Chips */}
          <div>
            <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#9EB3AE', marginBottom: '8px' }}>
              Priority
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((p) => {
                const active = priorityFilter === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriorityFilter(p)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '999px',
                      fontSize: '10px',
                      fontWeight: 700,
                      backgroundColor: active ? THEME.gold : 'rgba(255,255,255,0.08)',
                      color: active ? THEME.forestDark : '#DCE5E3',
                      cursor: 'pointer'
                    }}
                  >
                    {p === 'ALL' ? 'All' : p}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Links */}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <Link
              to="/admin/database-media"
              style={{
                padding: '9px 12px',
                borderRadius: '10px',
                backgroundColor: 'rgba(255,255,255,0.08)',
                color: '#FFFFFF',
                fontSize: '12px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                textDecoration: 'none'
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <Database size={14} style={{ color: THEME.gold }} />
                Media Vault
              </span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 5. WHATSAPP DISPATCH MODAL                                            */}
      {/* ===================================================================== */}
      {whatsAppModalIncident && (
        <div
          className="modal-overlay"
          onClick={() => setWhatsAppModalIncident(null)}
          style={{ zIndex: 3100 }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '580px', padding: '24px', borderRadius: '20px' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '17px', fontWeight: 800, margin: 0, color: THEME.textDark }}>
                  WhatsApp Dispatch
                </h3>
                <div style={{ fontSize: '12px', color: THEME.textMuted }}>
                  #{whatsAppModalIncident.trackingNumber} • {whatsAppModalIncident.title}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWhatsAppModalIncident(null)}
                className="btn btn-icon"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              <input
                type="text"
                placeholder="Phone (e.g. 255712345678) or leave empty"
                value={whatsAppCustomPhone}
                onChange={(e) => setWhatsAppCustomPhone(e.target.value)}
                className="form-input"
                style={{ flex: 1, borderRadius: '999px', paddingLeft: '14px', fontSize: '13px' }}
              />
              <button
                type="button"
                onClick={() => handleSendWhatsApp(whatsAppCustomPhone)}
                style={{
                  padding: '0 18px',
                  borderRadius: '999px',
                  backgroundColor: '#16A34A',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer'
                }}
              >
                <Share2 size={14} />
                <span>Send</span>
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '6px' }}>
              <button
                type="button"
                onClick={handleCopyWhatsAppText}
                style={{ fontSize: '11px', fontWeight: 700, color: THEME.forest, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
              >
                {copiedWhatsApp ? <Check size={12} style={{ color: '#16A34A' }} /> : <Copy size={12} />}
                <span>{copiedWhatsApp ? 'Copied' : 'Copy text'}</span>
              </button>
            </div>

            <pre
              style={{
                backgroundColor: '#F3F7F5',
                border: `1px solid ${THEME.border}`,
                borderRadius: '12px',
                padding: '14px',
                fontSize: '12px',
                fontFamily: 'var(--font-family-sans)',
                whiteSpace: 'pre-wrap',
                color: THEME.textDark,
                maxHeight: '240px',
                overflowY: 'auto',
                margin: 0
              }}
            >
              {generateWhatsAppDispatchText(whatsAppModalIncident)}
            </pre>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 6. LIGHTBOX IMAGE MODAL                                               */}
      {/* ===================================================================== */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(18, 28, 26, 0.9)',
            zIndex: 3200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            cursor: 'zoom-out',
            backdropFilter: 'blur(4px)'
          }}
        >
          <div style={{ position: 'relative', maxWidth: '92vw', maxHeight: '88vh' }}>
            <img
              src={lightboxImage}
              alt="Evidence preview"
              style={{
                maxWidth: '92vw',
                maxHeight: '88vh',
                borderRadius: '14px',
                boxShadow: '0 25px 60px rgba(0,0,0,0.6)'
              }}
            />
            <button
              onClick={() => setLightboxImage(null)}
              style={{
                position: 'absolute',
                top: '12px',
                right: '12px',
                backgroundColor: 'rgba(0,0,0,0.6)',
                color: '#FFFFFF',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
