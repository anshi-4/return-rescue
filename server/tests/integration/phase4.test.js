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
  ReturnEvent,
  Intervention,
  RecoveryRecord,
} = await import('../../src/models/index.js');

describe('Phase 4 Workflows: Interventions, Seller Review, Recovery & Transitions', () => {
  let app;
  let testDbName;
  const runId = crypto.randomBytes(4).toString('hex');
  const password = 'TestPassword#2026';

  let seller;
  let otherSeller;
  let buyer;
  let otherBuyer;
  let lampProduct;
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

    seller = await register('P4 Seller', `p4_seller_${runId}@example.com`, 'SELLER');
    otherSeller = await register('P4 Other Seller', `p4_oseller_${runId}@example.com`, 'SELLER');
    buyer = await register('P4 Buyer', `p4_buyer_${runId}@example.com`, 'BUYER');
    otherBuyer = await register('P4 Other Buyer', `p4_obuyer_${runId}@example.com`, 'BUYER');

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({
        name: 'Workshop Desk Lamp',
        description: 'Warm LED brass lamp',
        category: 'ELECTRONICS',
        pricePaise: 249900,
        inventory: 5,
        variants: [{ sku: 'LAMP-BLK', variant: 'Black', stock: 0 }],
      });
    assert.equal(prodRes.status, 201);
    lampProduct = prodRes.body.data.product;
  });

  after(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === testDbName) {
      const orderIds = (await Order.find({ buyerId: { $in: createdUserIds } }).select('_id').lean()).map((o) => o._id);
      const returnIds = (await Return.find({ buyerId: { $in: createdUserIds } }).select('_id').lean()).map((r) => r._id);
      await ReturnEvent.deleteMany({ returnId: { $in: returnIds } });
      await Intervention.deleteMany({ returnId: { $in: returnIds } });
      await RecoveryRecord.deleteMany({ returnId: { $in: returnIds } });
      await Return.deleteMany({ _id: { $in: returnIds } });
      await Order.deleteMany({ _id: { $in: orderIds } });
      await Product.deleteMany({ sellerId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await mongoose.disconnect();
  });

  it('handles failed troubleshooting -> seller review (requires reason) -> inspection -> failed recovery -> fallback recycling', async () => {
    const orderRes = await request(app)
      .post('/api/v1/orders/demo')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({ productId: lampProduct._id, quantity: 1, deliveredDaysAgo: 1 });
    assert.equal(orderRes.status, 201);
    const order = orderRes.body.data.order;

    // 1. Submit NOT_WORKING return without hazard -> proposes TROUBLESHOOTING
    const retRes = await request(app)
      .post('/api/v1/returns')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({
        orderId: order._id,
        orderItemId: order.items[0]._id,
        reason: 'NOT_WORKING',
        description: 'Lamp flickers then turns off.',
        answers: { turnsOn: true, troubleshootingAttempted: false },
        reportedCondition: 'DEFECTIVE',
        safetyFlags: [],
      });
    assert.equal(retRes.status, 201);
    const retId = retRes.body.data.return._id;
    assert.equal(retRes.body.data.decision.suggestedRoute, 'TROUBLESHOOTING');
    assert.equal(retRes.body.data.decision.isProposal, true);
    assert.equal(retRes.body.data.interventions.length, 1);
    const interventionId = retRes.body.data.interventions[0]._id;

    // Other buyer cannot respond to intervention
    const wrongBuyer = await request(app)
      .post(`/api/v1/returns/${retId}/interventions/${interventionId}/respond`)
      .set('Cookie', otherBuyer.cookie)
      .set('X-CSRF-Token', otherBuyer.csrf)
      .send({ response: 'DECLINED' });
    assert.equal(wrongBuyer.status, 403);

    // 2. Buyer accepts troubleshooting, then reports it FAILED -> moves to UNDER_REVIEW
    const acceptRes = await request(app)
      .post(`/api/v1/returns/${retId}/interventions/${interventionId}/respond`)
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({ response: 'ACCEPTED' });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.body.data.intervention.status, 'ACCEPTED');

    const failRes = await request(app)
      .post(`/api/v1/returns/${retId}/interventions/${interventionId}/outcome`)
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({ successful: false, note: 'Tried another outlet, still flickering.' });
    assert.equal(failRes.status, 200);
    assert.equal(failRes.body.data.intervention.status, 'FAILED');
    assert.equal(failRes.body.data.return.status, 'UNDER_REVIEW');

    // 3. Seller decision without reason -> 400 VALIDATION_ERROR
    const noReason = await request(app)
      .post(`/api/v1/returns/${retId}/decision`)
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({ action: 'APPROVE', reason: '' });
    assert.equal(noReason.status, 400);

    // Other seller cannot decide -> 403 FORBIDDEN
    const wrongSeller = await request(app)
      .post(`/api/v1/returns/${retId}/decision`)
      .set('Cookie', otherSeller.cookie)
      .set('X-CSRF-Token', otherSeller.csrf)
      .send({ action: 'APPROVE', reason: 'Wrong seller attempt' });
    assert.equal(wrongSeller.status, 403);

    // Invalid direct jump UNDER_REVIEW -> INSPECTED blocked
    const invalidJump = await request(app)
      .post(`/api/v1/returns/${retId}/assess`)
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({ verifiedCondition: 'DAMAGED_FIXABLE' });
    assert.equal(invalidJump.status, 400);
    assert.equal(invalidJump.body.error.code, 'INVALID_TRANSITION');

    // 4. Valid flow: APPROVE -> ITEM_RECEIVED -> INSPECTED (DAMAGED_FIXABLE -> REPAIR)
    const approveRes = await request(app)
      .post(`/api/v1/returns/${retId}/decision`)
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({ action: 'APPROVE', reason: 'Troubleshooting failed, approved for inspection.' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.return.status, 'APPROVED');

    const recvRes = await request(app)
      .patch(`/api/v1/returns/${retId}/status`)
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({ newStatus: 'ITEM_RECEIVED', note: 'Parcel arrived at repair desk.' });
    assert.equal(recvRes.status, 200);

    const inspectRes = await request(app)
      .post(`/api/v1/returns/${retId}/assess`)
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({ verifiedCondition: 'DAMAGED_FIXABLE', note: 'Loose solder joint.' });
    assert.equal(inspectRes.status, 200);
    assert.equal(inspectRes.body.data.return.status, 'INSPECTED');
    assert.equal(inspectRes.body.data.decision.suggestedRoute, 'REPAIR');
    assert.equal(inspectRes.body.data.decision.isProposal, false);

    // 5. Create REPAIR recovery -> ACCEPTED -> IN_PROGRESS -> FAILED, then fallback RECYCLING -> COMPLETED
    const recRes = await request(app)
      .post('/api/v1/recovery')
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({
        returnId: retId,
        route: 'REPAIR',
        recoveredValuePaise: 150000,
        estimatedCostPaise: 40000,
      });
    assert.equal(recRes.status, 201);
    const repairId = recRes.body.data.recoveryRecord._id;

    // Invalid jump SUGGESTED -> COMPLETED blocked
    const badRecJump = await request(app)
      .patch(`/api/v1/recovery/${repairId}/status`)
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({ recoveryStatus: 'COMPLETED' });
    assert.equal(badRecJump.status, 400);

    await request(app)
      .patch(`/api/v1/recovery/${repairId}/status`)
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({ recoveryStatus: 'ACCEPTED' });
    await request(app)
      .patch(`/api/v1/recovery/${repairId}/status`)
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({ recoveryStatus: 'IN_PROGRESS' });
    const failRepair = await request(app)
      .patch(`/api/v1/recovery/${repairId}/status`)
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({ recoveryStatus: 'FAILED', notes: 'PCB burnt during bench test.' });
    assert.equal(failRepair.status, 200);
    assert.equal(failRepair.body.data.recoveryRecord.recoveryStatus, 'FAILED');

    const fallbackRec = await request(app)
      .post('/api/v1/recovery')
      .set('Cookie', seller.cookie)
      .set('X-CSRF-Token', seller.csrf)
      .send({ returnId: retId, route: 'RECYCLING', estimatedCostPaise: 10000 });
    assert.equal(fallbackRec.status, 201);

    // 6. Verify every transition was recorded in returnEvents timeline
    const timelineRes = await request(app)
      .get(`/api/v1/returns/${retId}/timeline`)
      .set('Cookie', buyer.cookie);
    assert.equal(timelineRes.status, 200);
    assert.ok(timelineRes.body.data.events.length >= 10);
  });

  it('never creates troubleshooting intervention when safety hazard is flagged', async () => {
    const orderRes = await request(app)
      .post('/api/v1/orders/demo')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({ productId: lampProduct._id, quantity: 1, deliveredDaysAgo: 1 });
    const order = orderRes.body.data.order;

    const hazardRes = await request(app)
      .post('/api/v1/returns')
      .set('Cookie', buyer.cookie)
      .set('X-CSRF-Token', buyer.csrf)
      .send({
        orderId: order._id,
        orderItemId: order.items[0]._id,
        reason: 'NOT_WORKING',
        description: 'Smells burnt and overheating',
        answers: { turnsOn: false, troubleshootingAttempted: false },
        reportedCondition: 'DEFECTIVE',
        safetyFlags: ['OVERHEATING'],
      });

    assert.equal(hazardRes.status, 201);
    assert.equal(hazardRes.body.data.return.hasSafetyHazard, true);
    assert.equal(hazardRes.body.data.decision.ruleId, 'R00_SAFETY_HAZARD');
    assert.equal(hazardRes.body.data.return.status, 'UNDER_REVIEW');
    assert.equal(hazardRes.body.data.interventions.length, 0);
  });
});
