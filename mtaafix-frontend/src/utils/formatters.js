import { format, formatDistanceToNow, parseISO } from 'date-fns';

export function formatDate(dateString) {
  if (!dateString) return '—';
  try {
    const date = typeof dateString === 'string' ? parseISO(dateString) : dateString;
    return format(date, 'dd MMM yyyy, HH:mm');
  } catch {
    return String(dateString);
  }
}

export function formatTimeAgo(dateString) {
  if (!dateString) return '—';
  try {
    const date = typeof dateString === 'string' ? parseISO(dateString) : dateString;
    return formatDistanceToNow(date, { addSuffix: true });
  } catch {
    return String(dateString);
  }
}

export function formatDistanceKm(meters) {
  if (meters === undefined || meters === null) return '—';
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatTravelTime(seconds) {
  if (!seconds || seconds <= 0) return '—';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `dakika ~${minutes}`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours} saa ${remainingMinutes} dk`;
}

export function formatCoordinates(lat, lng) {
  if (lat === undefined || lng === undefined) return '—';
  return `${Number(lat).toFixed(4)}°, ${Number(lng).toFixed(4)}°`;
}
