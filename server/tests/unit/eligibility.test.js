import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeReturnWindowEndsAt,
  evaluateReturnEligibility,
} from '../../src/utils/eligibility.util.js';
import { detectSafetyHazards } from '../../src/utils/hazard.util.js';
import { detectImageMimeFromBuffer } from '../../src/utils/upload.util.js';

describe('Phase 3 Eligibility (Asia/Kolkata), Hazard Gate & File Magic Bytes', () => {
  it('computes exact 23:59:59.999 IST deadline on day 7 after delivery', () => {
    // 2026-12-10 15:30:00 IST -> 7th day ends 2026-12-17 23:59:59.999 IST = 18:29:59.999Z
    const deliveredAt = new Date('2026-12-10T10:00:00.000Z');
    const windowEndsAt = computeReturnWindowEndsAt(deliveredAt, 7);
    assert.equal(windowEndsAt.toISOString(), '2026-12-17T18:29:59.999Z');
  });

  it('allows the last second and millisecond of day 7 (ELIGIBLE)', () => {
    const deliveredAt = new Date('2026-12-10T10:00:00.000Z');

    const lastSecond = evaluateReturnEligibility({
      deliveredAt,
      windowDays: 7,
      now: new Date('2026-12-17T18:29:59.000Z'),
    });
    assert.equal(lastSecond.status, 'ELIGIBLE');

    const lastMs = evaluateReturnEligibility({
      deliveredAt,
      windowDays: 7,
      now: new Date('2026-12-17T18:29:59.999Z'),
    });
    assert.equal(lastMs.status, 'ELIGIBLE');
  });

  it('sends the first second of day 8 to EXPIRED_EXCEPTION_REVIEW (never rejects)', () => {
    const deliveredAt = new Date('2026-12-10T10:00:00.000Z');
    const firstSecondDay8 = evaluateReturnEligibility({
      deliveredAt,
      windowDays: 7,
      now: new Date('2026-12-17T18:30:00.000Z'),
    });
    assert.equal(firstSecondDay8.status, 'EXPIRED_EXCEPTION_REVIEW');
  });

  it('uses IST calendar date even when delivered late at night in UTC', () => {
    // 2026-12-10T18:25:00Z is 2026-12-10 23:55:00 IST (still Dec 10 in Kolkata!)
    const deliveredLateIst = new Date('2026-12-10T18:25:00.000Z');
    const windowEndsAt = computeReturnWindowEndsAt(deliveredLateIst, 7);
    assert.equal(windowEndsAt.toISOString(), '2026-12-17T18:29:59.999Z');
  });

  it('reports WINDOW_NOT_STARTED when delivery date is missing', () => {
    const result = evaluateReturnEligibility({ deliveredAt: null, windowDays: 7 });
    assert.equal(result.status, 'WINDOW_NOT_STARTED');
    assert.equal(result.windowEndsAt, null);
  });

  it('detects safety hazards from both checkboxes and buyer text', () => {
    const fromFlag = detectSafetyHazards({ safetyFlags: ['SWOLLEN_BATTERY'] });
    assert.equal(fromFlag.hasSafetyHazard, true);
    assert.ok(fromFlag.safetyFlags.includes('SWOLLEN_BATTERY'));

    const fromText = detectSafetyHazards({
      description: 'The charger had a burning smell and smoke came out.',
    });
    assert.equal(fromText.hasSafetyHazard, true);
    assert.ok(fromText.safetyFlags.includes('BURNING_SMELL'));
    assert.ok(fromText.safetyFlags.includes('SMOKE'));

    const safe = detectSafetyHazards({ description: 'Sleeve is slightly tight.' });
    assert.equal(safe.hasSafetyHazard, false);
  });

  it('validates image magic bytes and rejects spoofed non-images', () => {
    const fakeJpg = Buffer.from('this is definitely not a jpeg file');
    assert.equal(detectImageMimeFromBuffer(fakeJpg), null);

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    assert.equal(detectImageMimeFromBuffer(pngHeader), 'image/png');

    const jpgHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]);
    assert.equal(detectImageMimeFromBuffer(jpgHeader), 'image/jpeg');

    const webpHeader = Buffer.from('RIFF\x24\x00\x00\x00WEBP');
    assert.equal(detectImageMimeFromBuffer(webpHeader), 'image/webp');
  });
});
