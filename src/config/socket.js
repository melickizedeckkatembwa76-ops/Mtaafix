import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from './environment.js';
import { logger } from '../utils/logger.js';
import { User } from '../models/User.js';
import { validateLatLng, detectProbableSwap } from '../utils/coordinates.js';

let ioInstance = null;

export function initializeSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.FRONTEND_URL,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      credentials: true
    }
  });

  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];

      if (!token) {
        // Allow unauthenticated connection or flag as guest
        socket.user = null;
        return next();
      }

      const decoded = jwt.verify(token, env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id role fullName username email');

      if (!user) {
        socket.user = null;
        return next();
      }

      socket.user = user;
      next();
    } catch (err) {
      logger.warn(`[Socket.IO Auth] Invalid token: ${err.message}`);
      socket.user = null;
      next();
    }
  });

  io.on('connection', (socket) => {
    logger.info(`[Socket.IO] Client connected: ${socket.id} (User: ${socket.user ? socket.user.username : 'Anonymous'})`);

    if (socket.user) {
      // Join private user room
      socket.join(`user_${socket.user._id.toString()}`);

      // If administrator, join admin room
      if (socket.user.role === 'ADMIN') {
        socket.join('admin_room');
        logger.info(`[Socket.IO] Admin ${socket.user.username} joined admin_room`);
      }
    }

    // Live Dispatch Tracking: join/leave an incident-specific room
    socket.on('dispatch:join', (incidentId) => {
      if (incidentId && typeof incidentId === 'string') {
        socket.join(`dispatch_${incidentId}`);
      }
    });

    socket.on('dispatch:leave', (incidentId) => {
      if (incidentId && typeof incidentId === 'string') {
        socket.leave(`dispatch_${incidentId}`);
      }
    });

    // Live Responder GPS Position Updates (validated strictly before broadcast)
    socket.on('responder:location_update', (payload) => {
      if (!payload || !payload.incidentId) return;
      const v = validateLatLng(payload.lat, payload.lng);
      if (!v.isValid || detectProbableSwap(v.latitude, v.longitude)) {
        logger.warn(`[Socket.IO] Rejected invalid responder GPS update for ${payload.incidentId}`);
        return;
      }
      const update = {
        incidentId: String(payload.incidentId),
        responderId: socket.user ? socket.user._id.toString() : payload.responderId || 'field-unit',
        responderName: socket.user ? socket.user.fullName : payload.responderName || 'Response Team',
        lat: v.latitude,
        lng: v.longitude,
        heading: Number.isFinite(Number(payload.heading)) ? Number(payload.heading) : null,
        speedMps: Number.isFinite(Number(payload.speedMps)) ? Number(payload.speedMps) : null,
        accuracyMeters: Number.isFinite(Number(payload.accuracyMeters)) ? Number(payload.accuracyMeters) : null,
        timestamp: Date.now()
      };
      io.to(`dispatch_${update.incidentId}`).to('admin_room').emit('responder:location_update', update);
    });

    socket.on('disconnect', (reason) => {
      logger.info(`[Socket.IO] Client disconnected: ${socket.id} (Reason: ${reason})`);
    });
  });

  ioInstance = io;
  return io;
}

export function getSocketIO() {
  if (!ioInstance) {
    logger.warn('[Socket.IO] getSocketIO called before initialization');
  }
  return ioInstance;
}
