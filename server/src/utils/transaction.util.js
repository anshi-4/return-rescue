import mongoose from 'mongoose';
import { env } from '../config/env.js';

function isReplicaSetTransactionError(err) {
  const msg = String(err?.message || '');
  return (
    msg.includes('Transaction numbers are only allowed on a replica set member') ||
    msg.includes('does not support retryable writes') ||
    err?.code === 20
  );
}

/**
 * Runs multi-document writes inside a MongoDB transaction when available
 * (Atlas / replica set), with graceful fallback on standalone local MongoDB.
 */
export async function withOptionalTransaction(work) {
  if (!env.mongoTransactionsEnabled) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    if (isReplicaSetTransactionError(err)) {
      if (!env.isProduction) {
        console.warn('[db] Transactions unavailable on this MongoDB instance; falling back without session.');
      }
      return work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
