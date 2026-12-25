import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import request from 'supertest';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

// Force test mode & generate ephemeral in-memory secret if not set (never printed or persisted)
process.env.NODE_ENV = 'test';
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
}

function resolveSafeTestMongoUri() {
  const explicitTestUri = (process.env.MONGODB_TEST_URI || '').trim();
  const baseUri = explicitTestUri || (process.env.MONGODB_URI || '').trim();

  if (!baseUri) {
    throw new Error(
      'Set MONGODB_TEST_URI (or MONGODB_URI so tests can switch to return_rescue_test) in server/.env.'
    );
  }

  // Safe regex parser supports both mongodb+srv:// and multi-host mongodb:// replica sets
  // without ever passing the secret URI into Node's URL() error message.
  const match = /^((?:mongodb(?:\+srv)?):\/\/[^/]+)(?:\/([^?]*))?(\?.*)?$/.exec(baseUri);
  if (!match) {
    throw new Error('Configured MongoDB URI is invalid. Check MONGODB_TEST_URI / MONGODB_URI.');
  }

  const [, prefix, rawDbName = '', query = ''] = match;
  let dbName = rawDbName.trim();

  if (!explicitTestUri) {
    // Derive a separate test DB automatically when only MONGODB_URI is configured
    dbName = dbName ? `${dbName}_test` : 'return_rescue_test';
  }

  if (!dbName || dbName === 'return_rescue' || !dbName.toLowerCase().includes('test')) {
    throw new Error(
      `Refusing to run tests against unsafe database "${dbName || '(empty)'}". Use a dedicated *_test database.`
    );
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

function extractCookieHeader(setCookieHeaders) {
  if (!Array.isArray(setCookieHeaders)) return '';
  return setCookieHeaders.map((h) => h.split(';')[0]).join('; ');
}

const { createApp } = await import('../../src/app.js');
const { User } = await import('../../src/models/User.js');
const { requireAuth, requireRole } = await import('../../src/middleware/auth.js');
const { errorHandler } = await import('../../src/middleware/errorHandler.js');

describe('Phase 2 Auth, Cookies, CSRF & RBAC (separate test DB)', () => {
  let app;
  let roleTestApp;
  let testDbName;
  const runId = crypto.randomBytes(4).toString('hex');
  const buyerEmail = `buyer_${runId}@example.com`;
  const sellerEmail = `seller_${runId}@example.com`;
  const validPassword = 'TestPassword#2026';

  before(async () => {
    const resolved = resolveSafeTestMongoUri();
    testDbName = resolved.dbName;

    await mongoose.connect(resolved.uri, { serverSelectionTimeoutMS: 8000 });
    assert.equal(mongoose.connection.name, testDbName);
    assert.notEqual(mongoose.connection.name, 'return_rescue');

    app = createApp();

    // Isolated test app verifying the real requireAuth + requireRole('SELLER') middleware
    roleTestApp = express();
    roleTestApp.use(cookieParser());
    roleTestApp.get('/seller-only', requireAuth, requireRole('SELLER'), (req, res) => {
      res.status(200).json({ success: true, data: { role: req.user.role } });
    });
    roleTestApp.use(errorHandler);
  });

  after(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === testDbName) {
      await User.deleteMany({ email: { $in: [buyerEmail, sellerEmail] } });
    }
    await mongoose.disconnect();
  });

  it('registers a buyer and sets httpOnly JWT + CSRF cookies without leaking passwordHash', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Test Buyer',
      email: buyerEmail,
      password: validPassword,
      role: 'BUYER',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, buyerEmail);
    assert.equal(res.body.data.user.role, 'BUYER');
    assert.equal(res.body.data.user.passwordHash, undefined);
    assert.equal(res.body.data.token, undefined);

    const setCookies = res.headers['set-cookie'];
    const authCookieHeader = setCookies.find((c) => c.startsWith('rr_token='));
    assert.ok(authCookieHeader, 'rr_token cookie must be set');
    assert.match(authCookieHeader, /HttpOnly/i);
    assert.match(authCookieHeader, /SameSite=/i);
    assert.ok(getCookieValue(setCookies, 'rr_csrf'), 'rr_csrf cookie must be set');
  });

  it('rejects duplicate email registration with 409 EMAIL_ALREADY_EXISTS', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Duplicate Buyer',
      email: buyerEmail,
      password: validPassword,
      role: 'BUYER',
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'EMAIL_ALREADY_EXISTS');
  });

  it('rejects disallowed role (ADMIN) during signup with 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Fake Admin',
      email: `admin_${runId}@example.com`,
      password: validPassword,
      role: 'ADMIN',
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  it('rejects wrong password login with 401 INVALID_CREDENTIALS', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: buyerEmail,
      password: 'WrongPassword123',
    });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'INVALID_CREDENTIALS');
  });

  it('rejects /api/v1/auth/me with missing token (401 UNAUTHORIZED)', async () => {
    const res = await request(app).get('/api/v1/auth/me');

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'UNAUTHORIZED');
  });

  it('blocks wrong role with 403 FORBIDDEN and allows matching role', async () => {
    const buyerLogin = await request(app).post('/api/v1/auth/login').send({
      email: buyerEmail,
      password: validPassword,
    });
    assert.equal(buyerLogin.status, 200);
    const buyerCookie = extractCookieHeader(buyerLogin.headers['set-cookie']);

    const buyerAccess = await request(roleTestApp)
      .get('/seller-only')
      .set('Cookie', buyerCookie);
    assert.equal(buyerAccess.status, 403);
    assert.equal(buyerAccess.body.success, false);
    assert.equal(buyerAccess.body.error.code, 'FORBIDDEN');

    const sellerRegister = await request(app).post('/api/v1/auth/register').send({
      name: 'Test Seller',
      email: sellerEmail,
      password: validPassword,
      role: 'SELLER',
    });
    assert.equal(sellerRegister.status, 201);
    const sellerCookie = extractCookieHeader(sellerRegister.headers['set-cookie']);

    const sellerAccess = await request(roleTestApp)
      .get('/seller-only')
      .set('Cookie', sellerCookie);
    assert.equal(sellerAccess.status, 200);
    assert.equal(sellerAccess.body.data.role, 'SELLER');
  });

  it('prevents users from changing their own role and enforces CSRF on state changes', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: buyerEmail,
      password: validPassword,
    });
    const setCookies = loginRes.headers['set-cookie'];
    const cookieHeader = extractCookieHeader(setCookies);
    const csrfToken = getCookieValue(setCookies, 'rr_csrf');

    // Missing CSRF header -> blocked
    const noCsrf = await request(app)
      .patch('/api/v1/auth/me')
      .set('Cookie', cookieHeader)
      .send({ name: 'Should Fail' });
    assert.equal(noCsrf.status, 403);
    assert.equal(noCsrf.body.error.code, 'CSRF_INVALID');

    // Attempt to change own role -> blocked
    const roleChange = await request(app)
      .patch('/api/v1/auth/me')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Test Buyer', role: 'SELLER' });
    assert.equal(roleChange.status, 400);
    assert.equal(roleChange.body.error.code, 'VALIDATION_ERROR');

    // Valid name update works
    const nameUpdate = await request(app)
      .patch('/api/v1/auth/me')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Updated Buyer' });
    assert.equal(nameUpdate.status, 200);
    assert.equal(nameUpdate.body.data.user.name, 'Updated Buyer');
    assert.equal(nameUpdate.body.data.user.role, 'BUYER');

    // Logout revokes tokenVersion so replaying the old cookie fails
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken);
    assert.equal(logoutRes.status, 200);

    const replayMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader);
    assert.equal(replayMe.status, 401);
    assert.equal(replayMe.body.error.code, 'UNAUTHORIZED');
  });
});
