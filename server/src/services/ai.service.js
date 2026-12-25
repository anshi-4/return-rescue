import { env } from '../config/env.js';
import {
  generateWithGemini,
  getGeminiModelName,
  isGeminiConfigured,
} from '../config/gemini.js';
import { ALLOWED_IMAGE_MIMES } from '../config/constants.js';
import { AiAssessment } from '../models/AiAssessment.js';
import { Product } from '../models/Product.js';
import { Return } from '../models/Return.js';
import { ReturnEvent } from '../models/ReturnEvent.js';
import { ApiError } from '../utils/ApiError.js';
import {
  AI_PROMPT_VERSION,
  AI_RESPONSE_JSON_SCHEMA,
  buildUntrustedPrompt,
  parseAndValidateAiOutput,
  redactPiiFromText,
} from '../utils/aiSchema.util.js';
import { detectImageMimeFromBuffer } from '../utils/upload.util.js';
import { checkVariantStock, evaluateDecision } from './decisionEngine.service.js';

const MAX_INLINE_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_IMAGE_HOSTS = new Set(['res.cloudinary.com']);

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        const err = new Error(`Gemini request timed out after ${ms} ms.`);
        err.code = 'TIMEOUT';
        reject(err);
      }, ms);
    }),
  ]);
}

function classifyGeminiError(err) {
  const status = err?.status || err?.statusCode || err?.response?.status;
  const code = err?.code;
  const msg = String(err?.message || '').toLowerCase();

  if (code === 'NO_API_KEY') {
    return { auditStatus: 'NO_API_KEY', reason: 'NO_API_KEY', retryable: false };
  }
  if (code === 'TIMEOUT' || err?.name === 'AbortError' || msg.includes('timeout')) {
    return { auditStatus: 'TIMEOUT', reason: 'TIMEOUT', retryable: false };
  }
  if (status === 429 || msg.includes('429') || msg.includes('rate limit') || msg.includes('quota')) {
    return { auditStatus: 'RATE_LIMITED', reason: 'RATE_LIMITED', retryable: false };
  }
  if (status >= 500 || code === 'ECONNRESET' || code === 'ETIMEDOUT' || msg.includes('unavailable') || msg.includes('fetch failed')) {
    return { auditStatus: 'FAILED', reason: 'PROVIDER_OUTAGE', retryable: true };
  }
  return { auditStatus: 'FAILED', reason: 'PROVIDER_ERROR', retryable: false };
}

/**
 * Fetches validated image bytes ONLY from allow-listed Cloudinary HTTPS URLs
 * so untrusted URLs can never trigger SSRF.
 */
async function loadSafeImageParts(images = []) {
  const parts = [];
  for (const img of images.slice(0, 3)) {
    try {
      const parsed = new URL(img.url);
      if (parsed.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
        continue;
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      try {
        const res = await fetch(parsed.toString(), { signal: controller.signal });
        if (!res.ok) continue;
        const arrayBuf = await res.arrayBuffer();
        const buf = Buffer.from(arrayBuf);
        if (buf.length === 0 || buf.length > MAX_INLINE_IMAGE_BYTES) continue;
        const detectedMime = detectImageMimeFromBuffer(buf);
        if (!detectedMime || !ALLOWED_IMAGE_MIMES.includes(detectedMime)) continue;
        parts.push({
          inlineData: {
            mimeType: detectedMime,
            data: buf.toString('base64'),
          },
        });
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      // Images are optional for AI observations; ignore fetch errors safely
    }
  }
  return parts;
}

function buildDeterministicFallback(ret, product) {
  const exchangeAvailable =
    ret.reason === 'WRONG_SIZE_OR_VARIANT'
      ? checkVariantStock(product, ret.answers?.requestedSize, ret.answers?.requestedVariant)
      : false;

  const decision = evaluateDecision({
    stage:
      ret.verifiedCondition && ret.verifiedCondition !== 'NOT_INSPECTED'
        ? 'INSPECTION'
        : 'INITIAL',
    eligibilityStatus: ret.eligibility?.status || 'ELIGIBLE',
    hasSafetyHazard: ret.hasSafetyHazard,
    safetyFlags: ret.safetyFlags || [],
    reason: ret.reason,
    category: product?.category || 'OTHER',
    answers: ret.answers || {},
    reportedCondition: ret.reportedCondition,
    verifiedCondition: ret.verifiedCondition,
    allowsExchange: product?.returnPolicy?.allowsExchange !== false,
    allowsTroubleshooting: product?.returnPolicy?.allowsTroubleshooting !== false,
    exchangeAvailable,
  });

  const allowedRoutes = ['EXCHANGE', 'TROUBLESHOOTING', 'RESALE', 'REPAIR', 'DONATION', 'RECYCLING'];
  const suggestedRoute = allowedRoutes.includes(decision.suggestedRoute)
    ? decision.suggestedRoute
    : null;

  return {
    predictedReason: ret.reason,
    suggestedRoute,
    confidence: null,
    summary: redactPiiFromText(ret.description || decision.explanation).slice(0, 500),
    troubleshootingSuggestions:
      !ret.hasSafetyHazard && decision.interventionPlan?.steps?.length
        ? decision.interventionPlan.steps
        : [],
    imageObservations: [],
    explanation: decision.explanation,
  };
}

/**
 * Classifies and summarizes a return using Gemini (advisory only!).
 * - Never sends buyer names, emails, or user IDs to Gemini.
 * - Never changes Return.status, eligibility, or refunds.
 * - Never suggests troubleshooting when hasSafetyHazard === true.
 * - Always persists an immutable AiAssessment audit record.
 */
export async function classifyReturnWithAi(returnId, actor) {
  const ret = await Return.findById(returnId).lean();
  if (!ret) {
    throw new ApiError(404, 'NOT_FOUND', 'Return request not found.');
  }

  const isBuyerOwner = String(ret.buyerId) === String(actor._id);
  const isSellerOwner = String(ret.sellerId) === String(actor._id);
  if (!isBuyerOwner && !isSellerOwner) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this return request.');
  }

  // Only load non-PII product metadata (never load User documents!)
  const product = await Product.findById(ret.productId)
    .select('name category variants returnPolicy')
    .lean();

  const fallback = buildDeterministicFallback(ret, product);
  const startedAt = Date.now();

  // Hard P0 safety lock: skip Gemini troubleshooting completely on hazardous returns
  if (ret.hasSafetyHazard) {
    const assessment = await AiAssessment.create({
      returnId: ret._id,
      model: 'SAFETY_GATE_RULE_ENGINE',
      promptVersion: AI_PROMPT_VERSION,
      status: 'SKIPPED_SAFETY_HAZARD',
      usedAi: false,
      predictedReason: ret.reason,
      suggestedRoute: null,
      confidence: null,
      summary: 'AI troubleshooting skipped because a safety hazard flag is present.',
      troubleshootingSuggestions: [],
      imageObservations: [],
      rawOutput: '',
      fallbackReason: 'SAFETY_HAZARD_LOCK',
      attempts: 1,
      latencyMs: Date.now() - startedAt,
    });

    await ReturnEvent.create({
      returnId: ret._id,
      eventType: 'AI_ASSESSED',
      previousStatus: ret.status,
      newStatus: ret.status,
      changedBy: actor._id,
      changedByRole: actor.role,
      note: 'AI suggestion skipped due to safety hazard lock. Troubleshooting is strictly disabled.',
      metadata: { assessmentId: assessment._id, status: 'SKIPPED_SAFETY_HAZARD' },
    });

    return {
      assessment: assessment.toObject(),
      fallbackUsed: true,
      disclosure: 'Safety rule engine handled this request. AI troubleshooting was skipped for your safety.',
    };
  }

  // Graceful no-key fallback so the app works cleanly even with empty GEMINI_API_KEY
  if (!isGeminiConfigured()) {
    const assessment = await AiAssessment.create({
      returnId: ret._id,
      model: 'FALLBACK_RULE_ENGINE',
      promptVersion: AI_PROMPT_VERSION,
      status: 'NO_API_KEY',
      usedAi: false,
      predictedReason: fallback.predictedReason,
      suggestedRoute: fallback.suggestedRoute,
      confidence: null,
      summary: fallback.summary,
      troubleshootingSuggestions: fallback.troubleshootingSuggestions,
      imageObservations: [],
      rawOutput: '',
      fallbackReason: 'NO_API_KEY',
      attempts: 1,
      latencyMs: Date.now() - startedAt,
    });

    return {
      assessment: assessment.toObject(),
      fallbackUsed: true,
      disclosure: 'AI is not configured; deterministic rule-based guidance was used instead.',
    };
  }

  // Build PII-free untrusted prompt + optional Cloudinary image bytes
  const { systemInstruction, textPrompt } = buildUntrustedPrompt({
    productName: product?.name || 'Product',
    category: product?.category || 'OTHER',
    selectedReason: ret.reason,
    reportedCondition: ret.reportedCondition,
    description: ret.description,
    answers: ret.answers,
    hasSafetyHazard: false,
    safetyFlags: [],
    imageCount: ret.images?.length || 0,
  });

  const imageParts = await loadSafeImageParts(ret.images || []);
  const contents =
    imageParts.length > 0 ? [{ text: textPrompt }, ...imageParts] : textPrompt;

  const maxAttempts = 1 + (env.geminiMaxRetries || 0);
  let lastError = null;
  let attempts = 0;

  while (attempts < maxAttempts) {
    attempts += 1;
    try {
      const result = await withTimeout(
        generateWithGemini({
          contents,
          responseJsonSchema: AI_RESPONSE_JSON_SCHEMA,
          systemInstruction,
        }),
        env.geminiTimeoutMs
      );

      const rawOutput = String(result.text || '').slice(0, 4000);
      const validated = parseAndValidateAiOutput(rawOutput, { hasSafetyHazard: false });

      if (!validated.valid) {
        const assessment = await AiAssessment.create({
          returnId: ret._id,
          model: result.model || getGeminiModelName(),
          promptVersion: AI_PROMPT_VERSION,
          status: 'INVALID_JSON',
          usedAi: false,
          predictedReason: fallback.predictedReason,
          suggestedRoute: fallback.suggestedRoute,
          confidence: null,
          summary: fallback.summary,
          troubleshootingSuggestions: fallback.troubleshootingSuggestions,
          imageObservations: [],
          rawOutput,
          fallbackReason: validated.reason,
          attempts,
          latencyMs: Date.now() - startedAt,
        });

        await ReturnEvent.create({
          returnId: ret._id,
          eventType: 'AI_ASSESSED',
          previousStatus: ret.status,
          newStatus: ret.status,
          changedBy: actor._id,
          changedByRole: actor.role,
          note: `AI returned invalid structured output (${validated.reason}); rule-based fallback used.`,
          metadata: { assessmentId: assessment._id, status: 'INVALID_JSON' },
        });

        return {
          assessment: assessment.toObject(),
          fallbackUsed: true,
          disclosure: 'AI output could not be verified, so deterministic rule-based guidance was used instead.',
        };
      }

      const assessment = await AiAssessment.create({
        returnId: ret._id,
        model: result.model || getGeminiModelName(),
        promptVersion: AI_PROMPT_VERSION,
        status: 'SUCCEEDED',
        usedAi: true,
        predictedReason: validated.data.predictedReason,
        suggestedRoute: validated.data.suggestedRoute,
        confidence: validated.data.confidence,
        summary: validated.data.summary,
        troubleshootingSuggestions: validated.data.troubleshootingSuggestions,
        imageObservations: validated.data.imageObservations,
        rawOutput,
        fallbackReason: null,
        attempts,
        latencyMs: Date.now() - startedAt,
      });

      await ReturnEvent.create({
        returnId: ret._id,
        eventType: 'AI_ASSESSED',
        previousStatus: ret.status,
        newStatus: ret.status,
        changedBy: actor._id,
        changedByRole: actor.role,
        note: `Advisory AI assessment completed (${assessment.model}). AI only suggests; rules and human review decide.`,
        metadata: {
          assessmentId: assessment._id,
          model: assessment.model,
          suggestedRoute: assessment.suggestedRoute,
        },
      });

      return {
        assessment: assessment.toObject(),
        fallbackUsed: false,
        disclosure: `AI-assisted suggestion generated by ${assessment.model} (advisory only; no names or emails were sent).`,
      };
    } catch (err) {
      lastError = err;
      const classified = classifyGeminiError(err);
      if (!classified.retryable || attempts >= maxAttempts) {
        break;
      }
    }
  }

  const finalError = classifyGeminiError(lastError);
  const assessment = await AiAssessment.create({
    returnId: ret._id,
    model: getGeminiModelName(),
    promptVersion: AI_PROMPT_VERSION,
    status: finalError.auditStatus,
    usedAi: false,
    predictedReason: fallback.predictedReason,
    suggestedRoute: fallback.suggestedRoute,
    confidence: null,
    summary: fallback.summary,
    troubleshootingSuggestions: fallback.troubleshootingSuggestions,
    imageObservations: [],
    rawOutput: '',
    fallbackReason: finalError.reason,
    attempts,
    latencyMs: Date.now() - startedAt,
  });

  await ReturnEvent.create({
    returnId: ret._id,
    eventType: 'AI_ASSESSED',
    previousStatus: ret.status,
    newStatus: ret.status,
    changedBy: actor._id,
    changedByRole: actor.role,
    note: `AI unavailable (${finalError.reason}); rule-based fallback used.`,
    metadata: { assessmentId: assessment._id, status: finalError.auditStatus },
  });

  return {
    assessment: assessment.toObject(),
    fallbackUsed: true,
    disclosure: 'AI was unavailable, so deterministic rule-based guidance was used instead.',
  };
}

export async function reviewAiAssessment(
  assessmentId,
  sellerId,
  { acceptedBySeller, reviewNote = '' }
) {
  const assessment = await AiAssessment.findById(assessmentId);
  if (!assessment) {
    throw new ApiError(404, 'NOT_FOUND', 'AI assessment not found.');
  }

  const ret = await Return.findById(assessment.returnId);
  if (!ret) {
    throw new ApiError(404, 'NOT_FOUND', 'Parent return request not found.');
  }
  if (!ret.sellerId.equals(sellerId)) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only review AI assessments for your own returns.');
  }

  assessment.humanReviewed = true;
  assessment.acceptedBySeller = acceptedBySeller;
  assessment.reviewedBy = sellerId;
  assessment.reviewedAt = new Date();
  assessment.reviewNote = String(reviewNote || '').trim().slice(0, 500);
  await assessment.save();

  await ReturnEvent.create({
    returnId: ret._id,
    eventType: 'AI_ASSESSED',
    previousStatus: ret.status,
    newStatus: ret.status,
    changedBy: sellerId,
    changedByRole: 'SELLER',
    note: `Seller reviewed AI assessment (${acceptedBySeller ? 'accepted suggestion' : 'dismissed suggestion'}).${assessment.reviewNote ? ` Note: ${assessment.reviewNote}` : ''}`,
    metadata: {
      assessmentId: assessment._id,
      acceptedBySeller,
    },
  });

  return assessment.toObject();
}
