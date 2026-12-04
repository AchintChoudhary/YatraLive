import http from 'http';
import env from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import app from './app.js';
import { createSocketServer } from './sockets/socketServer.js';
import { recoverActiveTripsOnStartup } from './services/tripService.js';
import { startTrackingMonitor } from './jobs/trackingMonitor.js';
import logger from './utils/logger.js';

let httpServer;
let io;
let monitorTimer;

async function start() {
  await connectDB();
  await recoverActiveTripsOnStartup();

  httpServer = http.createServer(app);
  io = createSocketServer(httpServer);
  app.set('io', io);
  monitorTimer = startTrackingMonitor(io);

  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Backend server listening');
  });
}

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down server gracefully');
  if (monitorTimer) clearInterval(monitorTimer);
  if (io) io.close();
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch((err) => {
  logger.error({ err }, 'Failed to start backend server');
  process.exit(1);
});
