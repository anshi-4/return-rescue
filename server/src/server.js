import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';

async function startServer() {
  await connectDatabase(env.mongoUri);

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(
      `[server] Return Rescue API running on http://localhost:${env.port}/api/v1/health (${env.nodeEnv})`
    );
  });

  async function shutdown(signal) {
    console.log(`[server] Received ${signal}. Closing server...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err.message);
  process.exit(1);
});
