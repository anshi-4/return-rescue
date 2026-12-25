import { SAFETY_FLAGS } from '../config/constants.js';

const HAZARD_PATTERNS = [
  { flag: 'SMOKE', regex: /\b(smoke|smoking|fumes)\b/i },
  { flag: 'BURNING_SMELL', regex: /\b(burning smell|burnt smell|smells? burnt|burning|sparks?|sparking)\b/i },
  { flag: 'OVERHEATING', regex: /\b(overheat(?:s|ed|ing)?|too hot|hot to touch|melted)\b/i },
  { flag: 'SWOLLEN_BATTERY', regex: /\b(swollen battery|bulging battery|battery swelling|leaking battery)\b/i },
  { flag: 'LIQUID_NEAR_ELECTRICALS', regex: /\b(liquid (?:near|in|on|spilled)|water (?:near|in|damage|spilled)|wet (?:plug|charger|socket|wire))\b/i },
];

export function detectSafetyHazards({ safetyFlags = [], description = '', answers = {} }) {
  const detected = new Set();

  for (const flag of safetyFlags) {
    if (SAFETY_FLAGS.includes(flag)) {
      detected.add(flag);
    }
  }

  const combinedText = [
    String(description || ''),
    ...Object.values(answers || {}).map((v) => (typeof v === 'string' ? v : '')),
  ].join(' ');

  for (const { flag, regex } of HAZARD_PATTERNS) {
    if (regex.test(combinedText)) {
      detected.add(flag);
    }
  }

  const flags = Array.from(detected);
  return {
    safetyFlags: flags,
    hasSafetyHazard: flags.length > 0,
  };
}
