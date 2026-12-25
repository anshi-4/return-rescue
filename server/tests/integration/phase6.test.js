import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import request from 'supertest';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

process.env.NODE_ENV = 'test';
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
const {
  User,
  Product,
  Order,
  Return,
  Intervention,
  RecoveryRecord,
} = await import('../../src/models/index.js');

describe('Phase 6 Analytics Calculations (Small Known Data in return_rescue_test)', () => {
  let app;
  let testDbName;
  const runId = crypto.randomBytes(4).toString('hex');
  const password = 'TestPassword#2026';

  let sellerA;
  let sellerB;
  let buyer;
  const createdUserIds = [];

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

    sellerA = await register('Seller A', `p6_sellera_${runId}@example.com`, 'SELLER');
    sellerB = await register('Seller B', `p6_sellerb_${runId}@example.com`, 'SELLER');
    buyer = await register('Buyer', `p6_buyer_${runId}@example.com`, 'BUYER');

    // Create 3 products for Seller A (prodC has 0 orders -> returnRatePercent must be null)
    const [prodA, prodB] = await Product.create([
      {
        sellerId: sellerA.user.id,
        name: 'Alpha Lamp',
        description: 'Lamp',
        category: 'ELECTRONICS',
        pricePaise: 200000,
        inventory: 10,
      },
      {
        sellerId: sellerA.user.id,
        name: 'Beta Kurta',
        description: 'Kurta',
        category: 'APPAREL',
        pricePaise: 150000,
        inventory: 10,
      },
      {
        sellerId: sellerA.user.id,
        name: 'Gamma Unordered',
        description: 'No orders yet',
        category: 'OTHER',
        pricePaise: 50000,
        inventory: 5,
      },
    ]);

    // 2 orders with 2 items each (2 for Alpha, 2 for Beta)
    const order1 = await Order.create({
      orderNumber: `RR-P6-1-${runId}`,
      buyerId: buyer.user.id,
      sellerId: sellerA.user.id,
      items: [
        {
          productId: prodA._id,
          productNameSnapshot: prodA.name,
          categorySnapshot: prodA.category,
          quantity: 1,
          unitPricePaise: prodA.pricePaise,
        },
        {
          productId: prodB._id,
          productNameSnapshot: prodB.name,
          categorySnapshot: prodB.category,
          quantity: 1,
          unitPricePaise: prodB.pricePaise,
        },
      ],
      totalPaise: 350000,
      deliveredAt: new Date('2026-12-01T10:00:00.000Z'),
      status: 'DELIVERED',
      isDemo: true,
    });

    const order2 = await Order.create({
      orderNumber: `RR-P6-2-${runId}`,
      buyerId: buyer.user.id,
      sellerId: sellerA.user.id,
      items: [
        {
          productId: prodA._id,
          productNameSnapshot: prodA.name,
          categorySnapshot: prodA.category,
          quantity: 1,
          unitPricePaise: prodA.pricePaise,
        },
        {
          productId: prodB._id,
          productNameSnapshot: prodB.name,
          categorySnapshot: prodB.category,
          quantity: 1,
          unitPricePaise: prodB.pricePaise,
        },
      ],
      totalPaise: 350000,
      deliveredAt: new Date('2026-12-02T10:00:00.000Z'),
      status: 'DELIVERED',
      isDemo: true,
    });

    const baseTime = new Date('2026-12-03T10:00:00.000Z');
    const hoursAfter = (h) => new Date(baseTime.getTime() + h * 60 * 60 * 1000);

    // Return 1 (prodA item 1): VERIFIED PREVENTED (completed + successful, no recovery, no later return)
    const ret1 = await Return.create({
      orderId: order1._id,
      orderItemId: order1.items[0]._id,
      buyerId: buyer.user.id,
      sellerId: sellerA.user.id,
      productId: prodA._id,
      quantity: 1,
      unitPricePaise: prodA.pricePaise,
      reason: 'NOT_WORKING',
      reportedCondition: 'DEFECTIVE',
      eligibility: {
        windowDays: 7,
        evaluatedAt: baseTime,
        status: 'ELIGIBLE',
      },
      status: 'CLOSED',
      resolutionType: 'PREVENTED_BY_INTERVENTION',
      isActive: true,
      isDemo: true,
      createdAt: baseTime,
    });
    await Intervention.create({
      returnId: ret1._id,
      type: 'TROUBLESHOOTING',
      description: 'Outlet check worked',
      status: 'COMPLETED',
      buyerResponse: 'ACCEPTED',
      successful: true,
    });

    // Return 2 (prodB item 1): ACCEPTED ONLY -> MUST NOT count as prevented!
    const ret2 = await Return.create({
      orderId: order1._id,
      orderItemId: order1.items[1]._id,
      buyerId: buyer.user.id,
      sellerId: sellerA.user.id,
      productId: prodB._id,
      quantity: 1,
      unitPricePaise: prodB.pricePaise,
      reason: 'WRONG_SIZE_OR_VARIANT',
      reportedCondition: 'UNUSED_OPENED',
      eligibility: {
        windowDays: 7,
        evaluatedAt: baseTime,
        status: 'ELIGIBLE',
      },
      status: 'REQUESTED',
      resolutionType: 'PENDING',
      isActive: true,
      isDemo: true,
      createdAt: baseTime,
    });
    await Intervention.create({
      returnId: ret2._id,
      type: 'EXCHANGE',
      description: 'Accepted but not completed yet',
      status: 'ACCEPTED',
      buyerResponse: 'ACCEPTED',
      successful: null,
    });

    // Return 3 (prodA item 2): Claimed prevented earlier, CANCELLED/inactive, THEN Return 4 followed!
    // Return 3 must NOT count as prevented!
    const ret3 = await Return.create({
      orderId: order2._id,
      orderItemId: order2.items[0]._id,
      buyerId: buyer.user.id,
      sellerId: sellerA.user.id,
      productId: prodA._id,
      quantity: 1,
      unitPricePaise: prodA.pricePaise,
      reason: 'NOT_WORKING',
      reportedCondition: 'DEFECTIVE',
      eligibility: {
        windowDays: 7,
        evaluatedAt: baseTime,
        status: 'ELIGIBLE',
      },
      status: 'CLOSED',
      resolutionType: 'PREVENTED_BY_INTERVENTION',
      isActive: false, // allowed second return below on same orderItemId
      isDemo: true,
      createdAt: baseTime,
      decidedAt: hoursAfter(2), // 2 hours
    });
    await Intervention.create({
      returnId: ret3._id,
      type: 'TROUBLESHOOTING',
      description: 'Temporary fix',
      status: 'COMPLETED',
      buyerResponse: 'ACCEPTED',
      successful: true,
    });

    // Return 4 (prodA item 2, later return!) -> decided in 6 hours -> avg decision time = (2 + 6)/2 = 4h
    const ret4 = await Return.create({
      orderId: order2._id,
      orderItemId: order2.items[0]._id,
      buyerId: buyer.user.id,
      sellerId: sellerA.user.id,
      productId: prodA._id,
      quantity: 1,
      unitPricePaise: prodA.pricePaise,
      reason: 'DAMAGED',
      reportedCondition: 'DAMAGED_FIXABLE',
      eligibility: {
        windowDays: 7,
        evaluatedAt: hoursAfter(10),
        status: 'ELIGIBLE',
      },
      status: 'INSPECTED',
      resolutionType: 'PENDING',
      isActive: true,
      isDemo: true,
      createdAt: hoursAfter(10),
      decidedAt: hoursAfter(16), // 6 hours
    });

    // Return 5 (prodB item 2): RESALE completed
    const ret5 = await Return.create({
      orderId: order2._id,
      orderItemId: order2.items[1]._id,
      buyerId: buyer.user.id,
      sellerId: sellerA.user.id,
      productId: prodB._id,
      quantity: 1,
      unitPricePaise: prodB.pricePaise,
      reason: 'NO_LONGER_NEEDED',
      reportedCondition: 'UNOPENED',
      eligibility: {
        windowDays: 7,
        evaluatedAt: baseTime,
        status: 'ELIGIBLE',
      },
      status: 'CLOSED',
      resolutionType: 'RETURN_COMPLETED',
      isActive: true,
      isDemo: true,
      createdAt: baseTime,
    });

    // Recovery records:
    // RESALE COMPLETED: recovered 120000, cost 10000
    // REPAIR COMPLETED: recovered 80000, cost 25000
    // RECYCLING FAILED: recovered 999999, cost 5000 (MUST BE IGNORED from completed savings!)
    await RecoveryRecord.create([
      {
        returnId: ret5._id,
        productId: prodB._id,
        sellerId: sellerA.user.id,
        route: 'RESALE',
        recoveryStatus: 'COMPLETED',
        recoveredValuePaise: 120000,
        estimatedCostPaise: 10000,
        completedAt: hoursAfter(20),
      },
      {
        returnId: ret4._id,
        productId: prodA._id,
        sellerId: sellerA.user.id,
        route: 'REPAIR',
        recoveryStatus: 'COMPLETED',
        recoveredValuePaise: 80000,
        estimatedCostPaise: 25000,
        completedAt: hoursAfter(22),
      },
      {
        returnId: ret4._id,
        productId: prodA._id,
        sellerId: sellerA.user.id,
        route: 'RECYCLING',
        recoveryStatus: 'FAILED',
        recoveredValuePaise: 999999,
        estimatedCostPaise: 5000,
      },
    ]);
  });

  after(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === testDbName) {
      const orderIds = (await Order.find({ buyerId: { $in: createdUserIds } }).select('_id').lean()).map((o) => o._id);
      const returnIds = (await Return.find({ buyerId: { $in: createdUserIds } }).select('_id').lean()).map((r) => r._id);
      await RecoveryRecord.deleteMany({ returnId: { $in: returnIds } });
      await Intervention.deleteMany({ returnId: { $in: returnIds } });
      await Return.deleteMany({ _id: { $in: returnIds } });
      await Order.deleteMany({ _id: { $in: orderIds } });
      await Product.deleteMany({ sellerId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await mongoose.disconnect();
  });

  it('computes exact overview KPIs, verified prevention, avg decision time, and estimated net savings', async () => {
    const res = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Cookie', sellerA.cookie);

    assert.equal(res.status, 200);
    const d = res.body.data;

    assert.equal(d.totalReturns, 5);
    // Only ret1 qualifies! ret2 was accepted-only, ret3 had a later return (ret4)!
    assert.equal(d.preventedReturns, 1);
    assert.equal(d.avgDecisionTimeHours, 4);
    assert.equal(d.completedRecoveryCount, 2);
    assert.equal(d.estimatedRecoveredPaise, 200000);
    assert.equal(d.estimatedCostPaise, 35000);
    assert.equal(d.estimatedNetSavingsPaise, 165000);
    assert.equal(d.labels.containsDemoData, true);
    assert.equal(d.labels.includesEstimates, true);
  });

  it('isolates Seller B completely and leaves figures null when no basis exists', async () => {
    const res = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Cookie', sellerB.cookie);

    assert.equal(res.status, 200);
    const d = res.body.data;

    assert.equal(d.totalReturns, 0);
    assert.equal(d.preventedReturns, 0);
    assert.equal(d.avgDecisionTimeHours, null);
    assert.equal(d.estimatedNetSavingsPaise, null);
    assert.equal(d.labels.includesEstimates, false);

    // Buyers cannot access seller analytics
    const buyerBlocked = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Cookie', buyer.cookie);
    assert.equal(buyerBlocked.status, 403);
  });

  it('computes exact reasons, product return rates (null when 0 orders), recovery counts, interventions & river balance', async () => {
    const [reasonsRes, productsRes, recoveryRes, intRes, riverRes] = await Promise.all([
      request(app).get('/api/v1/analytics/reasons').set('Cookie', sellerA.cookie),
      request(app).get('/api/v1/analytics/products').set('Cookie', sellerA.cookie),
      request(app).get('/api/v1/analytics/recovery').set('Cookie', sellerA.cookie),
      request(app).get('/api/v1/analytics/interventions').set('Cookie', sellerA.cookie),
      request(app).get('/api/v1/analytics/river').set('Cookie', sellerA.cookie),
    ]);

    // Reasons: NOT_WORKING = 2/5 (40%)
    const notWorking = reasonsRes.body.data.items.find((i) => i.reason === 'NOT_WORKING');
    assert.equal(notWorking.count, 2);
    assert.equal(notWorking.percentage, 40);

    // Product return rates: Alpha Lamp = 3/2 (150%), Beta Kurta = 2/2 (100%), Gamma = null
    const alpha = productsRes.body.data.items.find((i) => i.name === 'Alpha Lamp');
    const beta = productsRes.body.data.items.find((i) => i.name === 'Beta Kurta');
    const gamma = productsRes.body.data.items.find((i) => i.name === 'Gamma Unordered');
    assert.equal(alpha.returnRatePercent, 150);
    assert.equal(beta.returnRatePercent, 100);
    assert.equal(gamma.orderItemCount, 0);
    assert.equal(gamma.returnRatePercent, null);

    // Recovery completed counts exclude FAILED
    assert.equal(recoveryRes.body.data.completedCounts.RESALE, 1);
    assert.equal(recoveryRes.body.data.completedCounts.REPAIR, 1);
    assert.equal(recoveryRes.body.data.completedCounts.DONATION, 0);
    assert.equal(recoveryRes.body.data.completedCounts.RECYCLING, 0);
    assert.equal(recoveryRes.body.data.failedCount, 1);

    // Interventions: 3 accepted, 2 completed successful, but ONLY 1 verified prevented!
    assert.equal(intRes.body.data.acceptedCount, 3);
    assert.equal(intRes.body.data.completedSuccessfulCount, 2);
    assert.equal(intRes.body.data.preventedReturnsCount, 1);

    // River of Returns sums cleanly to totalReturns = 5
    const river = riverRes.body.data;
    const riverSum =
      Object.values(river.routes).reduce((a, b) => a + b, 0) +
      river.pendingOrReview +
      river.rejectedOrCancelled;
    assert.equal(river.totalReturns, 5);
    assert.equal(riverSum, 5);
  });
});
