import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { runScheduledRemindersSweep } from './services/notificationService.js';

let server;
let reminderInterval;

async function start() {
  try {
    await connectDatabase();
    console.log(`[MSEReady] Connected to MongoDB (${env.nodeEnv})`);

    const app = createApp();
    server = app.listen(env.port, () => {
      console.log(`[MSEReady] API server listening on port ${env.port}`);
    });

    if (!env.isTest) {
      // Evaluate due-date and missing-doc reminders periodically (every 6 hours)
      reminderInterval = setInterval(runScheduledRemindersSweep, 6 * 60 * 60 * 1000);
    }
  } catch (err) {
    console.error('[MSEReady] Failed to start server:', err);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`[MSEReady] Received ${signal}. Shutting down gracefully...`);
  if (reminderInterval) clearInterval(reminderInterval);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
