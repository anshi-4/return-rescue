import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import request from 'supertest';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

process.env.NODE_ENV = 'test';
process.env.ENABLE_DEMO_FEATURES = 'true';
process.env.GEMINI_TIMEOUT_MS = '120';
process.env.GEMINI_MAX_RETRIES = '1';
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
}

function resolveSafeTestMongoUri() {
  const explicitTestUri = (process.env.MONGODB_TEST_URI || '').trim();
  const baseUri = explicitTestUri || (process.env.MONGODB_URI || '').trim();
  if (!baseUri) {
    throw new Error('Set MONGODB_TEST_URI (or MONGODB_URI) in server/.env to run tests.');
  }

  const match = /^((?:mongodb(?:\+srv)?):\/\/[^/]+)(?:\/([^?]*))?(\?.*)?$/.exec(baseUri);
  if (!match) throw new Error('Configured MongoDB URI is invalid.');

  const [, prefix, rawDbName = '', query = ''] = match;
  let dbName = rawDbName.trim();
  if (!explicitTestUri) dbName = dbName ? `${dbName}_test` : 'return_rescue_test';
  if (!dbName || dbName === 'return_rescue' || !dbName.toLowerCase().includes('test')) {
    throw new Error(`Refusing to run tests against unsafe database "${dbName || '(empty)'}".`);
  }
  return { uri: `${prefix}/${dbName}${query}`, dbName };
}

function getCookieValue(setCookieHeaders, cookieName) {
  if (!Array.isArray(setCookieHeaders)) return null;
  for (const header of setCookieHeaders) {
    const [pair] = header.split(';');
    const eqIndex = pair.indexOf('=');
    if (eqIndex > 0 && pair.slice(0, eqIndex).trim() === cookieName) {
      return pair.slice(eqIndex + 1).trim();
    }
  }
  return null;
}

function extractSession(setCookieHeaders) {
  const cookie = Array.isArray(setCookieHeaders)
    ? setCookieHeaders.map((h) => h.split(';')[0]).join('; ')
    : '';
  const csrf = getCookieValue(setCookieHeaders, 'rr_csrf');
  return { cookie, csrf };
}

const { createApp } = await import('../../src/app.js');
const { setGeminiGeneratorForTests, setForceNoApiKeyForTests } = await import('../../src/config/gemini.js');
const {
  User,
  Product,
  Order,
  Return,
  ReturnEvent,
  Intervention,
  AiAssessment,
} = await import('../../src/models/index.js');

describe('Phase 5 Gemini AI Assist (Mocked Gemini, Fallback, Timeout, Outage & Privacy)', () => {
  let app;
  let testDbName;
  const runId = crypto.randomBytes(4).toString('hex');
  const password = 'TestPassword#2026';

  let seller;
  let buyer;
  let product;
  let safeReturnId;
  let hazardReturnId;
  const buyerName = 'SecretBuyerName';
  const buyerEmail = `p5_buyer_${runId}@example.com`;
  const createdUserIds = [];
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  before(async () => {
    const resolved = resolveSafeTestMongoUri();
    testDbName = resolved.dbName;

    await mongoose.connect(resolved.uri, { serverSelectionTimeoutMS: 8000 });
    assert.equal(mongoose.connection.name, testDbName);
    assert.notEqual(mongoose.connection.name, 'return_rescue');
    await Return.syncIndexes();

    app = createApp();

    const register = async (name, email, role) => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({ name, email, password, role });
      assert.equal(res.status, 201);
      createdUserIds.push(res.body.data.user.id);
      return { user: res.body.data.user, ...extractSession(res.headers['set-cookie']) };
    };

    seller = await register('P5 Seller', `p5_seller_${runId}@example.com`, 'SELLER');
    buyer = await register(buyerName, buyerEmail, 'BUYER');

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({
        name: 'Table Fan',
        description: 'Portable desk fan',
        category: 'ELECTRONICS',
        pricePaise: 199900,
        inventory: 8,
      });
    product = prodRes.body.data.product;

    // 1. Safe return
    const order1 = (
      await request(app)
        .post('/api/v1/orders/demo')
        .set('Cookie', buyer.cookie)
        .set('X-CSRF-Token', buyer.csrf)
        .send({ productId: product._id, quantity: 1, deliveredDaysAgo: 2 })
    ).body.data.order;

    const ret1 = await request(app)
      .post('/api/v1/returns')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({
        orderId: order1._id,
        orderItemId: order1.items[0]._id,
        reason: 'NOT_WORKING',
        description: `Fan does not start. Please email ${buyerEmail}`,
        answers: { turnsOn: false, troubleshootingAttempted: false },
        reportedCondition: 'DEFECTIVE',
        safetyFlags: [],
      });
    safeReturnId = ret1.body.data.return._id;

    // 2. Hazardous return
    const order2 = (
      await request(app)
        .post('/api/v1/orders/demo')
        .set('Cookie', buyer.cookie)
        .set('X-CSRF-Token', buyer.csrf)
        .send({ productId: product._id, quantity: 1, deliveredDaysAgo: 2 })
    ).body.data.order;

    const ret2 = await request(app)
      .post('/api/v1/returns')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({
        orderId: order2._id,
        orderItemId: order2.items[0]._id,
        reason: 'NOT_WORKING',
        description: 'Smoke came out of the motor.',
        answers: { turnsOn: false, troubleshootingAttempted: false },
        reportedCondition: 'DEFECTIVE',
        safetyFlags: ['SMOKE'],
      });
    hazardReturnId = ret2.body.data.return._id;
  });

  after(async () => {
    setForceNoApiKeyForTests(false);
    setGeminiGeneratorForTests(null);
    process.env.GEMINI_API_KEY = originalGeminiKey;
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === testDbName) {
      const orderIds = (await Order.find({ buyerId: { $in: createdUserIds } }).select('_id').lean()).map((o) => o._id);
      const returnIds = (await Return.find({ buyerId: { $in: createdUserIds } }).select('_id').lean()).map((r) => r._id);
      await AiAssessment.deleteMany({ returnId: { $in: returnIds } });
      await ReturnEvent.deleteMany({ returnId: { $in: returnIds } });
      await Intervention.deleteMany({ returnId: { $in: returnIds } });
      await Return.deleteMany({ _id: { $in: returnIds } });
      await Order.deleteMany({ _id: { $in: orderIds } });
      await Product.deleteMany({ sellerId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await mongoose.disconnect();
  });

  it('works cleanly with fallback when GEMINI_API_KEY is missing', async () => {
    setForceNoApiKeyForTests(true);

    const res = await request(app)
      .post('/api/v1/decision/classify')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({ returnId: safeReturnId });

    setForceNoApiKeyForTests(false);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.fallbackUsed, true);
    assert.equal(res.body.data.assessment.status, 'NO_API_KEY');
    assert.equal(res.body.data.assessment.usedAi, false);
  });

  it('handles INVALID_JSON from mocked Gemini with deterministic fallback', async () => {
    setGeminiGeneratorForTests(async () => '<<<broken json>>>');

    const res = await request(app)
      .post('/api/v1/decision/classify')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({ returnId: safeReturnId });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.fallbackUsed, true);
    assert.equal(res.body.data.assessment.status, 'INVALID_JSON');
    assert.equal(res.body.data.assessment.usedAi, false);
    assert.equal(res.body.data.assessment.fallbackReason, 'INVALID_JSON');
  });

  it('handles TIMEOUT from mocked Gemini with deterministic fallback', async () => {
    setGeminiGeneratorForTests(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return '{}';
    });

    const res = await request(app)
      .post('/api/v1/decision/classify')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({ returnId: safeReturnId });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.fallbackUsed, true);
    assert.equal(res.body.data.assessment.status, 'TIMEOUT');
    assert.equal(res.body.data.assessment.usedAi, false);
  });

  it('retries once on provider outage (503) then falls back cleanly', async () => {
    let calls = 0;
    setGeminiGeneratorForTests(async () => {
      calls += 1;
      const err = new Error('Service unavailable');
      err.status = 503;
      throw err;
    });

    const res = await request(app)
      .post('/api/v1/decision/classify')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({ returnId: safeReturnId });

    assert.equal(res.status, 200);
    assert.equal(calls, 2); // 1 initial + 1 retry
    assert.equal(res.body.data.fallbackUsed, true);
    assert.equal(res.body.data.assessment.status, 'FAILED');
    assert.equal(res.body.data.assessment.attempts, 2);
  });

  it('handles 429 rate limit without retrying', async () => {
    let calls = 0;
    setGeminiGeneratorForTests(async () => {
      calls += 1;
      const err = new Error('429 rate limit exceeded');
      err.status = 429;
      throw err;
    });

    const res = await request(app)
      .post('/api/v1/decision/classify')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({ returnId: safeReturnId });

    assert.equal(res.status, 200);
    assert.equal(calls, 1);
    assert.equal(res.body.data.assessment.status, 'RATE_LIMITED');
    assert.equal(res.body.data.fallbackUsed, true);
  });

  it('skips AI troubleshooting when a safety hazard is flagged', async () => {
    let called = false;
    setGeminiGeneratorForTests(async () => {
      called = true;
      return '{}';
    });

    const res = await request(app)
      .post('/api/v1/decision/classify')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({ returnId: hazardReturnId });

    assert.equal(res.status, 200);
    assert.equal(called, false);
    assert.equal(res.body.data.assessment.status, 'SKIPPED_SAFETY_HAZARD');
    assert.deepEqual(res.body.data.assessment.troubleshootingSuggestions, []);
  });

  it('sends NO names or emails to Gemini, saves valid output, and lets seller mark reviewed', async () => {
    let capturedPrompt = '';
    setGeminiGeneratorForTests(async ({ contents }) => {
      capturedPrompt = typeof contents === 'string' ? contents : JSON.stringify(contents);
      return JSON.stringify({
        predictedReason: 'NOT_WORKING',
        suggestedRoute: 'TROUBLESHOOTING',
        confidence: 0.84,
        summary: 'Table fan does not start after delivery.',
        troubleshootingSuggestions: ['Check power socket with another device'],
        imageObservations: ['No photo attached'],
        refundApproved: true, // must be ignored/dropped!
      });
    });

    const res = await request(app)
      .post('/api/v1/decision/classify')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({ returnId: safeReturnId });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.fallbackUsed, false);
    assert.equal(res.body.data.assessment.status, 'SUCCEEDED');
    assert.equal(res.body.data.assessment.usedAi, true);
    assert.ok(!capturedPrompt.includes(buyerName), 'Buyer name must never be sent to Gemini');
    assert.ok(!capturedPrompt.includes(buyerEmail), 'Buyer email must never be sent to Gemini');
    assert.equal(res.body.data.assessment.refundApproved, undefined);

    const assessmentId = res.body.data.assessment._id;

    // Seller marks assessment as reviewed
    const reviewRes = await request(app)
      .patch(`/api/v1/decision/assessments/${assessmentId}/review`)
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({ acceptedBySeller: true, reviewNote: 'Summary matches buyer ticket.' });

    assert.equal(reviewRes.status, 200);
    assert.equal(reviewRes.body.data.assessment.humanReviewed, true);
    assert.equal(reviewRes.body.data.assessment.acceptedBySeller, true);
  });
});
