import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import request from 'supertest';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

process.env.NODE_ENV = 'test';
// Explicitly keep ENABLE_DEMO_FEATURES=false for this suite to test demo endpoint gating!
process.env.ENABLE_DEMO_FEATURES = 'false';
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
  RecoveryRecord,
} = await import('../../src/models/index.js');

describe('Phase 7 Security Gaps: Demo Gating, Ownership, CSRF, Max Images & Upload Roles', () => {
  let app;
  let testDbName;
  const runId = crypto.randomBytes(4).toString('hex');
  const password = 'TestPassword#2026';

  let sellerA;
  let sellerB;
  let buyerA;
  let buyerB;
  let product;
  let order;
  let ret;
  let recoveryRecord;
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

    sellerA = await register('P7 Seller A', `p7_sa_${runId}@example.com`, 'SELLER');
    sellerB = await register('P7 Seller B', `p7_sb_${runId}@example.com`, 'SELLER');
    buyerA = await register('P7 Buyer A', `p7_ba_${runId}@example.com`, 'BUYER');
    buyerB = await register('P7 Buyer B', `p7_bb_${runId}@example.com`, 'BUYER');

    product = await Product.create({
      sellerId: sellerA.user.id,
      name: 'Security Test Mug',
      description: 'Ceramic mug',
      category: 'HOME_KITCHEN',
      pricePaise: 59900,
      inventory: 10,
    });

    order = await Order.create({
      orderNumber: `RR-P7-${runId}`,
      buyerId: buyerA.user.id,
      sellerId: sellerA.user.id,
      items: [
        {
          productId: product._id,
          productNameSnapshot: product.name,
          categorySnapshot: product.category,
          quantity: 1,
          unitPricePaise: product.pricePaise,
        },
      ],
      totalPaise: product.pricePaise,
      deliveredAt: new Date(),
      status: 'DELIVERED',
      isDemo: true,
    });

    ret = await Return.create({
      orderId: order._id,
      orderItemId: order.items[0]._id,
      buyerId: buyerA.user.id,
      sellerId: sellerA.user.id,
      productId: product._id,
      quantity: 1,
      unitPricePaise: product.pricePaise,
      reason: 'OTHER',
      answers: { details: 'Test return' },
      reportedCondition: 'UNKNOWN',
      eligibility: {
        windowDays: 7,
        deliveredAt: order.deliveredAt,
        evaluatedAt: new Date(),
        status: 'ELIGIBLE',
      },
      status: 'UNDER_REVIEW',
      isActive: true,
      isDemo: true,
    });

    recoveryRecord = await RecoveryRecord.create({
      returnId: ret._id,
      productId: product._id,
      sellerId: sellerA.user.id,
      route: 'RESALE',
      recoveryStatus: 'SUGGESTED',
    });
  });

  after(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === testDbName) {
      const orderIds = (await Order.find({ buyerId: { $in: createdUserIds } }).select('_id').lean()).map((o) => o._id);
      const returnIds = (await Return.find({ buyerId: { $in: createdUserIds } }).select('_id').lean()).map((r) => r._id);
      await ReturnEvent.deleteMany({ returnId: { $in: returnIds } });
      await RecoveryRecord.deleteMany({ returnId: { $in: returnIds } });
      await Return.deleteMany({ _id: { $in: returnIds } });
      await Order.deleteMany({ _id: { $in: orderIds } });
      await Product.deleteMany({ sellerId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await mongoose.disconnect();
  });

  it('blocks demo endpoints when ENABLE_DEMO_FEATURES=false (403 DEMO_FEATURES_DISABLED)', async () => {
    const createRes = await request(app)
      .post('/api/v1/orders/demo')
      .set('Cookie', buyerA.cookie)
      .set('X-CSRF-Token', buyerA.csrf)
      .send({ productId: String(product._id), quantity: 1 });
    assert.equal(createRes.status, 403);
    assert.equal(createRes.body.error.code, 'DEMO_FEATURES_DISABLED');

    const deliverRes = await request(app)
      .patch(`/api/v1/orders/${order._id}/demo-deliver`)
      .set('Cookie', buyerA.cookie)
      .set('X-CSRF-Token', buyerA.csrf)
      .send({});
    assert.equal(deliverRes.status, 403);
    assert.equal(deliverRes.body.error.code, 'DEMO_FEATURES_DISABLED');
  });

  it('enforces ownership on return details, timeline, decision/evaluate, and recovery endpoints', async () => {
    // Another buyer cannot read return details or timeline
    const otherBuyerDetail = await request(app)
      .get(`/api/v1/returns/${ret._id}`)
      .set('Cookie', buyerB.cookie);
    assert.equal(otherBuyerDetail.status, 403);

    const otherBuyerTimeline = await request(app)
      .get(`/api/v1/returns/${ret._id}/timeline`)
      .set('Cookie', buyerB.cookie);
    assert.equal(otherBuyerTimeline.status, 403);

    // Another seller cannot evaluate decision, create recovery, or update recovery
    const otherSellerEval = await request(app)
      .post('/api/v1/decision/evaluate')
      .set('Cookie', sellerB.cookie)
      .set('X-CSRF-Token', sellerB.csrf)
      .send({ returnId: String(ret._id) });
    assert.equal(otherSellerEval.status, 403);

    const otherSellerCreateRec = await request(app)
      .post('/api/v1/recovery')
      .set('Cookie', sellerB.cookie)
      .set('X-CSRF-Token', sellerB.csrf)
      .send({ returnId: String(ret._id), route: 'REPAIR' });
    assert.equal(otherSellerCreateRec.status, 403);

    const otherSellerPatchRec = await request(app)
      .patch(`/api/v1/recovery/${recoveryRecord._id}/status`)
      .set('Cookie', sellerB.cookie)
      .set('X-CSRF-Token', sellerB.csrf)
      .send({ recoveryStatus: 'ACCEPTED' });
    assert.equal(otherSellerPatchRec.status, 403);

    // Scoped list endpoints never leak other users' returns
    const buyerBList = await request(app).get('/api/v1/returns/my').set('Cookie', buyerB.cookie);
    assert.equal(buyerBList.status, 200);
    assert.equal(buyerBList.body.data.items.length, 0);

    const sellerBList = await request(app).get('/api/v1/returns/seller').set('Cookie', sellerB.cookie);
    assert.equal(sellerBList.status, 200);
    assert.equal(sellerBList.body.data.items.length, 0);
  });

  it('enforces CSRF on state-changing routes and rejects SELLER / missing file on upload', async () => {
    const noCsrfProduct = await request(app)
      .post('/api/v1/products')
      .set('Cookie', sellerA.cookie)
      .send({
        name: 'No CSRF Item',
        description: 'Should be blocked',
        category: 'OTHER',
        pricePaise: 1000,
        inventory: 1,
      });
    assert.equal(noCsrfProduct.status, 403);
    assert.equal(noCsrfProduct.body.error.code, 'CSRF_INVALID');

    const sellerUpload = await request(app)
      .post('/api/v1/uploads/return-image')
      .set('Cookie', sellerA.cookie)
      .set('X-CSRF-Token', sellerA.csrf);
    assert.equal(sellerUpload.status, 403);

    const missingFile = await request(app)
      .post('/api/v1/uploads/return-image')
      .set('Cookie', buyerA.cookie)
      .set('X-CSRF-Token', buyerA.csrf);
    assert.equal(missingFile.status, 400);
    assert.equal(missingFile.body.error.code, 'INVALID_FILE');
  });

  it('rejects more than 3 return photos in images[]', async () => {
    const makeImg = (i) => ({
      url: `https://res.cloudinary.com/demo/image/upload/photo${i}.png`,
      publicId: `return-rescue/p${i}`,
      mimeType: 'image/png',
      sizeBytes: 1234,
    });

    const res = await request(app)
      .post('/api/v1/returns')
      .set('Cookie', buyerA.cookie)
      .set('X-CSRF-Token', buyerA.csrf)
      .send({
        orderId: String(order._id),
        orderItemId: String(order.items[0]._id),
        reason: 'OTHER',
        answers: { details: 'Four photos test' },
        reportedCondition: 'UNKNOWN',
        images: [makeImg(1), makeImg(2), makeImg(3), makeImg(4)],
      });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });
});
