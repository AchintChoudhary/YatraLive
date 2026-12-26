import { Server } from 'socket.io';
import { corsOrigins } from '../config/env.js';
import { socketAuthMiddleware } from './socketAuth.js';
import { registerTripHandlers } from './tripHandlers.js';
import logger from '../utils/logger.js';

export function createSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOrigins,
      credentials: true,
    },
    pingInterval: 20000,
    pingTimeout: 20000,
  });

  io.use(socketAuthMiddleware);

  io.on('connection', (socket) => {
    if (socket.user) {
      const userRoom = `user:${socket.user.userId}`;
      socket.join(userRoom);
      logger.debug({ userId: socket.user.userId, role: socket.user.role }, 'Socket connected');
    } else {
      logger.debug({ socketId: socket.id }, 'Guest socket connected');
    }

    registerTripHandlers(io, socket);

    socket.on('disconnect', (reason) => {
      logger.debug({ userId: socket.user?.userId || 'guest', reason }, 'Socket disconnected');
    });
  });

  return io;
}
