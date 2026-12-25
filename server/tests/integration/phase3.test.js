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

  // Safe regex parser that never passes secrets into URL() error messages
  const match = /^((?:mongodb(?:\+srv)?):\/\/[^/]+)(?:\/([^?]*))?(\?.*)?$/.exec(baseUri);
  if (!match) {
    throw new Error('Configured MongoDB URI is invalid.');
  }

  const [, prefix, rawDbName = '', query = ''] = match;
  let dbName = rawDbName.trim();
  if (!explicitTestUri) {
    dbName = dbName ? `${dbName}_test` : 'return_rescue_test';
  }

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
const { setUploadHandlerForTests } = await import('../../src/config/cloudinary.js');
const { User, Product, Order, Return, ReturnEvent } = await import('../../src/models/index.js');
const { createReturnRequest } = await import('../../src/services/return.service.js');

// Valid minimal 1x1-style PNG magic bytes header
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe('Phase 3 Products, Demo Orders, Returns, Boundary Dates & Mocked Uploads', () => {
  let app;
  let testDbName;
  const runId = crypto.randomBytes(4).toString('hex');
  const password = 'TestPassword#2026';

  let sellerA;
  let sellerB;
  let buyerA;
  let buyerB;
  let product;
  let demoOrder;
  let noDeliveryOrder;

  const createdUserIds = [];

  before(async () => {
    const resolved = resolveSafeTestMongoUri();
    testDbName = resolved.dbName;

    await mongoose.connect(resolved.uri, { serverSelectionTimeoutMS: 8000 });
    assert.equal(mongoose.connection.name, testDbName);
    assert.notEqual(mongoose.connection.name, 'return_rescue');

    // Sync partial unique index on return_rescue_test
    await Return.syncIndexes();

    // Mock Cloudinary uploader (never contacts external Cloudinary in tests)
    setUploadHandlerForTests(async (buffer, mimeType) => ({
      url: `https://res.cloudinary.com/demo-mock/image/upload/v1/return-rescue/${runId}.png`,
      publicId: `return-rescue/mock_${runId}`,
      mimeType,
      sizeBytes: buffer.length,
    }));

    app = createApp();

    const registerAccount = async (name, email, role) => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({ name, email, password, role });
      assert.equal(res.status, 201);
      createdUserIds.push(res.body.data.user.id);
      return {
        user: res.body.data.user,
        ...extractSession(res.headers['set-cookie']),
      };
    };

    sellerA = await registerAccount('Seller A', `p3_sellera_${runId}@example.com`, 'SELLER');
    sellerB = await registerAccount('Seller B', `p3_sellerb_${runId}@example.com`, 'SELLER');
    buyerA = await registerAccount('Buyer A', `p3_buyera_${runId}@example.com`, 'BUYER');
    buyerB = await registerAccount('Buyer B', `p3_buyerb_${runId}@example.com`, 'BUYER');
  });

  after(async () => {
    setUploadHandlerForTests(null);
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === testDbName) {
      const orderIds = (await Order.find({ buyerId: { $in: createdUserIds } }).select('_id').lean()).map((o) => o._id);
      const returnIds = (await Return.find({ buyerId: { $in: createdUserIds } }).select('_id').lean()).map((r) => r._id);
      await ReturnEvent.deleteMany({ returnId: { $in: returnIds } });
      await Return.deleteMany({ _id: { $in: returnIds } });
      await Order.deleteMany({ _id: { $in: orderIds } });
      await Product.deleteMany({ sellerId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await mongoose.disconnect();
  });

  it('lets owning seller create/edit/archive product and blocks other seller', async () => {
    const createRes = await request(app)
      .post('/api/v1/products')
      .set('Cookie', sellerA.cookie)
      .set('X-CSRF-Token', sellerA.csrf)
      .send({
        name: 'Cotton Kurta',
        description: 'Breathable handloom kurta',
        category: 'APPAREL',
        pricePaise: 149900,
        inventory: 12,
        variants: [
          { sku: 'KURTA-M', size: 'M', stock: 7 },
          { sku: 'KURTA-L', size: 'L', stock: 5 },
        ],
      });

    assert.equal(createRes.status, 201);
    product = createRes.body.data.product;
    assert.equal(product.pricePaise, 149900);
    assert.equal(product.isActive, true);

    // Other seller cannot edit
    const blockedEdit = await request(app)
      .patch(`/api/v1/products/${product._id}`)
      .set('Cookie', sellerB.cookie)
      .set('X-CSRF-Token', sellerB.csrf)
      .send({ pricePaise: 100 });
    assert.equal(blockedEdit.status, 403);

    // Archive hides from public listing, then restore for order tests
    const archiveRes = await request(app)
      .patch(`/api/v1/products/${product._id}/archive`)
      .set('Cookie', sellerA.cookie)
      .set('X-CSRF-Token', sellerA.csrf)
      .send({ isActive: false });
    assert.equal(archiveRes.status, 200);
    assert.equal(archiveRes.body.data.product.isActive, false);

    const publicAfterArchive = await request(app).get(`/api/v1/products/${product._id}`);
    assert.equal(publicAfterArchive.status, 404);

    const restoreRes = await request(app)
      .patch(`/api/v1/products/${product._id}/archive`)
      .set('Cookie', sellerA.cookie)
      .set('X-CSRF-Token', sellerA.csrf)
      .send({ isActive: true });
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.body.data.product.isActive, true);
  });

  it('creates demo order from real product, ignores spoofed price, and blocks someone else accessing it', async () => {
    const orderRes = await request(app)
      .post('/api/v1/orders/demo')
      .set('Cookie', buyerA.cookie)
      .set('X-CSRF-Token', buyerA.csrf)
      .send({
        productId: product._id,
        quantity: 2,
        pricePaise: 1, // spoof attempt must be ignored
        unitPricePaise: 1,
        sellerId: buyerA.user.id,
        deliveredDaysAgo: 2,
      });

    assert.equal(orderRes.status, 201);
    demoOrder = orderRes.body.data.order;
    assert.equal(demoOrder.isDemo, true);
    assert.equal(demoOrder.items[0].unitPricePaise, 149900);
    assert.equal(demoOrder.totalPaise, 299800);
    assert.equal(String(demoOrder.sellerId), sellerA.user.id);

    // Someone else's order -> 403 FORBIDDEN
    const otherBuyerRead = await request(app)
      .get(`/api/v1/orders/${demoOrder._id}`)
      .set('Cookie', buyerB.cookie);
    assert.equal(otherBuyerRead.status, 403);
    assert.equal(otherBuyerRead.body.error.code, 'FORBIDDEN');

    const otherBuyerReturn = await request(app)
      .post('/api/v1/returns')
      .set('Cookie', buyerB.cookie)
      .set('X-CSRF-Token', buyerB.csrf)
      .send({
        orderId: demoOrder._id,
        orderItemId: demoOrder.items[0]._id,
        reason: 'NO_LONGER_NEEDED',
        answers: { opened: false, originalPackaging: true },
        reportedCondition: 'UNOPENED',
      });
    assert.equal(otherBuyerReturn.status, 403);
  });

  it('handles exact last second of day 7 (ELIGIBLE), first second of day 8 (EXCEPTION_REVIEW), and missing delivery date', async () => {
    // 1. Order with NO delivery date -> WINDOW_NOT_STARTED / UNDER_REVIEW
    const noDelivRes = await request(app)
      .post('/api/v1/orders/demo')
      .set('Cookie', buyerA.cookie)
      .set('X-CSRF-Token', buyerA.csrf)
      .send({ productId: product._id, quantity: 1, deliveredDaysAgo: null });
    assert.equal(noDelivRes.status, 201);
    noDeliveryOrder = noDelivRes.body.data.order;

    const noDelivReturn = await createReturnRequest(buyerA.user.id, {
      orderId: noDeliveryOrder._id,
      orderItemId: noDeliveryOrder.items[0]._id,
      reason: 'OTHER',
      description: 'Checking missing delivery date.',
      answers: { details: 'No delivery timestamp yet.' },
      reportedCondition: 'UNKNOWN',
      safetyFlags: [],
      images: [],
    });
    assert.equal(noDelivReturn.returnDoc.eligibility.status, 'WINDOW_NOT_STARTED');
    assert.equal(noDelivReturn.returnDoc.status, 'UNDER_REVIEW');

    // 2. Exact boundary order delivered 2026-12-10 15:30 IST
    const boundaryOrder = await Order.create({
      orderNumber: `RR-TEST-${runId}`,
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
      deliveredAt: new Date('2026-12-10T10:00:00.000Z'),
      status: 'DELIVERED',
      isDemo: true,
    });

    // Last second of day 7 (2026-12-17 23:59:59 IST = 18:29:59Z) -> ELIGIBLE
    const day7Result = await createReturnRequest(
      buyerA.user.id,
      {
        orderId: boundaryOrder._id,
        orderItemId: boundaryOrder.items[0]._id,
        reason: 'WRONG_SIZE_OR_VARIANT',
        description: 'Need larger size',
        answers: { receivedSize: 'M', requestedSize: 'L', tagsAttached: true },
        reportedCondition: 'UNUSED_OPENED',
        safetyFlags: [],
        images: [],
      },
      new Date('2026-12-17T18:29:59.000Z')
    );
    assert.equal(day7Result.returnDoc.eligibility.status, 'ELIGIBLE');
    assert.equal(day7Result.returnDoc.status, 'REQUESTED');

    // Duplicate active return on same orderItemId -> 409 DUPLICATE_RETURN (partial unique index)
    await assert.rejects(
      () =>
        createReturnRequest(
          buyerA.user.id,
          {
            orderId: boundaryOrder._id,
            orderItemId: boundaryOrder.items[0]._id,
            reason: 'NO_LONGER_NEEDED',
            description: 'Duplicate attempt',
            answers: { opened: false, originalPackaging: true },
            reportedCondition: 'UNOPENED',
            safetyFlags: [],
            images: [],
          },
          new Date('2026-12-17T18:29:59.000Z')
        ),
      (err) => err.code === 'DUPLICATE_RETURN' && err.statusCode === 409
    );

    // Cancel sets isActive: false so buyer can re-open on the same orderItemId
    const cancelRes = await request(app)
      .post(`/api/v1/returns/${day7Result.returnDoc._id}/cancel`)
      .set('Cookie', buyerA.cookie)
      .set('X-CSRF-Token', buyerA.csrf)
      .send({ note: 'Cancelling to test re-open' });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.return.status, 'CANCELLED');
    assert.equal(cancelRes.body.data.return.isActive, false);

    // Re-open at first second of day 8 (2026-12-17 18:30:00Z = 2026-12-18 00:00:00 IST) -> EXCEPTION_REVIEW
    const day8Reopen = await createReturnRequest(
      buyerA.user.id,
      {
        orderId: boundaryOrder._id,
        orderItemId: boundaryOrder.items[0]._id,
        reason: 'DAMAGED',
        description: 'Small tear on seam',
        answers: { damageSeverity: 'MINOR', packagingCondition: 'INTACT', isFixable: true },
        reportedCondition: 'DAMAGED_FIXABLE',
        safetyFlags: [],
        images: [],
      },
      new Date('2026-12-17T18:30:00.000Z')
    );
    assert.equal(day8Reopen.returnDoc.eligibility.status, 'EXPIRED_EXCEPTION_REVIEW');
    assert.equal(day8Reopen.returnDoc.status, 'EXCEPTION_REVIEW');
    assert.equal(day8Reopen.returnDoc.isActive, true);
  });

  it('rejects invalid uploads (spoofed MIME, >5MB) and accepts valid PNG via mocked Cloudinary', async () => {
    // 1. Spoofed .jpg containing plain text bytes -> 400 INVALID_FILE
    const spoofed = await request(app)
      .post('/api/v1/uploads/return-image')
      .set('Cookie', buyerA.cookie)
      .set('X-CSRF-Token', buyerA.csrf)
      .attach('image', Buffer.from('not really an image file'), {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      });
    assert.equal(spoofed.status, 400);
    assert.equal(spoofed.body.error.code, 'INVALID_FILE');

    // 2. Oversized file (>5 MB) -> 413 FILE_TOO_LARGE
    const tooBig = Buffer.alloc(5 * 1024 * 1024 + 10);
    VALID_PNG_BUFFER.copy(tooBig);
    const oversized = await request(app)
      .post('/api/v1/uploads/return-image')
      .set('Cookie', buyerA.cookie)
      .set('X-CSRF-Token', buyerA.csrf)
      .attach('image', tooBig, {
        filename: 'huge.png',
        contentType: 'image/png',
      });
    assert.equal(oversized.status, 413);
    assert.equal(oversized.body.error.code, 'FILE_TOO_LARGE');

    // 3. Valid PNG bytes -> 201 with mocked Cloudinary URL
    const valid = await request(app)
      .post('/api/v1/uploads/return-image')
      .set('Cookie', buyerA.cookie)
      .set('X-CSRF-Token', buyerA.csrf)
      .attach('image', VALID_PNG_BUFFER, {
        filename: 'photo.png',
        contentType: 'image/png',
      });
    assert.equal(valid.status, 201);
    assert.equal(valid.body.success, true);
    assert.match(valid.body.data.url, /^https:\/\/res\.cloudinary\.com\/demo-mock\//);
    assert.equal(valid.body.data.mimeType, 'image/png');
  });
});
