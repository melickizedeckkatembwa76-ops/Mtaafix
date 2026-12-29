import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export function SocketProvider({ children }) {
  const { token, user, isAdmin } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!token) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setIsConnected(false);
      }
      return;
    }

    const newSocket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000
    });

    newSocket.on('connect', () => {
      setIsConnected(true);
      console.log('[MTAAFIX Socket] Connected:', newSocket.id);
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
      console.log('[MTAAFIX Socket] Disconnected');
    });

    // Real-time notifications for incoming reports (Admin)
    newSocket.on('incident:new', (data) => {
      if (isAdmin) {
        toast.custom(
          (t) => (
            <div className={`card ${t.visible ? 'animate-enter' : 'animate-leave'}`} style={{ borderLeft: '4px solid var(--color-danger)', maxWidth: '380px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span className="badge badge-priority-critical">TUKIO JIPYA</span>
                <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>{data.trackingNumber}</span>
              </div>
              <strong style={{ display: 'block', fontSize: '14px', color: 'var(--color-text-dark)' }}>{data.title || data.incidentType}</strong>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--color-text-body)' }}>{data.region || 'Tanzania'} • {data.district || ''}</p>
            </div>
          ),
          { duration: 6000, position: 'top-right' }
        );
      }
    });

    // Real-time incident updates
    newSocket.on('incident:updated', (data) => {
      toast.success(`Hali ya ripoti ${data.trackingNumber} imebadilika: ${data.newStatus || data.status}`, {
        duration: 5000,
        position: 'top-right'
      });
    });

    // Real-time admin response
    newSocket.on('response:new', (data) => {
      toast(`Jibu rasmi limetolewa kwa ripoti yako`, {
        icon: '💬',
        duration: 5000,
        position: 'top-right'
      });
    });

    // Direct notification
    newSocket.on('notification:new', (data) => {
      toast(data.title || 'Taarifa Mpya', {
        icon: '🔔',
        duration: 5000,
        position: 'top-right'
      });
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [token, isAdmin]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  return context || { socket: null, isConnected: false };
}
