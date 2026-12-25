import { getDatabaseStatus } from '../config/db.js';
import { env } from '../config/env.js';
import { RETURN_WINDOW_TIMEZONE } from '../config/constants.js';

export function getHealthStatus() {
  const db = getDatabaseStatus();

  return {
    serverStatus: 'ok',
    dbStatus: db.status,
    dbConnected: db.connected,
    databaseName: db.name,
    environment: env.nodeEnv,
    demoFeaturesEnabled: env.enableDemoFeatures,
    returnWindowDays: env.defaultReturnWindowDays,
    returnWindowTimezone: RETURN_WINDOW_TIMEZONE,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
