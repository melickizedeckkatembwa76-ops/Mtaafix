import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Inbox, Clock, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { notificationService } from '../../services/notificationService';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { formatTimeAgo } from '../../utils/formatters';

export function CitizenNotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await notificationService.getNotifications();
      if (res.success && res.data?.notifications) {
        setNotifications(res.data.notifications);
      }
    } catch (err) {
      console.warn('Failed to load notifications:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      toast.success('Taarifa zote zimetiwa alama ya kusomwa.');
      fetchNotifications();
    } catch (err) {
      toast.error('Hitilafu: ' + err.message);
    }
  };

  const handleNotificationClick = async (notif) => {
    if (!notif.isRead) {
      try {
        await notificationService.markAsRead(notif._id);
      } catch (err) {
        console.warn('Could not mark read:', err.message);
      }
    }
    if (notif.incidentId) {
      navigate(`/app/reports/${notif.incidentId}`);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <div>
          <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, color: 'var(--color-primary-navy)' }}>
            Taarifa Zangu (Notifications)
          </h1>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', margin: '2px 0 0' }}>
            Majibu ya wasimamizi, mabadiliko ya hali ya ripoti, na taarifa za dharura
          </p>
        </div>

        {notifications.length > 0 && (
          <button onClick={handleMarkAllRead} className="btn btn-secondary btn-sm">
            <CheckCheck size={16} />
            <span>Tia Alama Zote Zimesomwa</span>
          </button>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="Hakuna Taarifa Mpya"
          description="Huna taarifa yoyote mpya kwa sasa. Ukiripoti tukio, majibu ya mamlaka yataonekana hapa."
          icon={Bell}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {notifications.map((n) => (
            <div
              key={n._id}
              onClick={() => handleNotificationClick(n)}
              className="card card-hover"
              style={{
                cursor: 'pointer',
                padding: 'var(--space-4) var(--space-5)',
                backgroundColor: n.isRead ? 'var(--color-bg-surface)' : 'var(--color-primary-blue-light)',
                borderLeft: n.isRead ? '1px solid var(--border-color)' : '4px solid var(--color-primary-blue)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 'var(--space-4)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    backgroundColor: n.isRead ? 'var(--color-bg-surface-muted)' : 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--color-primary-blue)',
                    flexShrink: 0
                  }}
                >
                  <Bell size={18} />
                </div>
                <div>
                  <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: n.isRead ? 600 : 800, color: 'var(--color-text-dark)', marginBottom: '2px' }}>
                    {n.title}
                  </h4>
                  <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-body)', margin: 0 }}>
                    {n.message}
                  </p>
                  <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                    <Clock size={11} /> {formatTimeAgo(n.createdAt)}
                  </span>
                </div>
              </div>

              <ChevronRight size={18} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
