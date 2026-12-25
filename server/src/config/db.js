import mongoose from 'mongoose';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

function redactDbMessage(message) {
  return String(message || '').replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[REDACTED]');
}

export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    readyState,
    status: READY_STATE_LABELS[readyState] || 'unknown',
    connected: readyState === 1,
    host: readyState === 1 ? mongoose.connection.host : null,
    name: readyState === 1 ? mongoose.connection.name : null,
  };
}

export async function connectDatabase(mongoUri) {
  if (!mongoUri) {
    return getDatabaseStatus();
  }

  mongoose.connection.on('error', (err) => {
    console.error('[db] MongoDB connection error:', redactDbMessage(err.message));
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[db] MongoDB disconnected.');
  });

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    const status = getDatabaseStatus();
    console.log(`[db] Connected to MongoDB database "${status.name}".`);
    return status;
  } catch (err) {
    console.error('[db] Could not connect to MongoDB:', redactDbMessage(err.message));
    return getDatabaseStatus();
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
