import { GoogleGenAI } from '@google/genai';
import { env } from './env.js';

let client = null;
let testGenerator = null;
let forceNoApiKeyForTests = false;

function getApiKey() {
  if (forceNoApiKeyForTests) return '';
  return (process.env.GEMINI_API_KEY || env.geminiApiKey || '').trim();
}

export function getGeminiModelName() {
  return (process.env.GEMINI_MODEL || env.geminiModel || 'gemini-2.5-flash').trim();
}

export function isGeminiConfigured() {
  if (forceNoApiKeyForTests) return false;
  return Boolean(testGenerator || getApiKey());
}

/**
 * Allows automated tests to inject a mock Gemini generator without external calls.
 */
export function setGeminiGeneratorForTests(fn) {
  forceNoApiKeyForTests = false;
  testGenerator = fn;
}

export function setForceNoApiKeyForTests(enabled) {
  forceNoApiKeyForTests = Boolean(enabled);
  if (enabled) testGenerator = null;
}

export async function generateWithGemini({ contents, responseJsonSchema, systemInstruction }) {
  const model = getGeminiModelName();

  if (testGenerator) {
    const text = await testGenerator({ model, contents, responseJsonSchema, systemInstruction });
    return { model, text };
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured.');
    err.code = 'NO_API_KEY';
    throw err;
  }

  if (!client) {
    client = new GoogleGenAI({ apiKey });
  }

  const response = await client.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseJsonSchema,
      temperature: 0.1,
    },
  });

  return {
    model,
    text: typeof response?.text === 'string' ? response.text : '',
  };
}
