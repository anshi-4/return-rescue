import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';
import { ApiError } from '../utils/ApiError.js';

let configured = false;
let customUploadHandler = null;

function ensureConfigured() {
  if (configured) return;
  if (!env.cloudinaryCloudName || !env.cloudinaryApiKey || !env.cloudinaryApiSecret) {
    throw new ApiError(
      503,
      'UPLOAD_NOT_CONFIGURED',
      'Image upload is not configured on the server. Set Cloudinary environment variables in server/.env.'
    );
  }
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
  configured = true;
}

/**
 * Allows automated tests to inject a mock uploader without touching real Cloudinary.
 */
export function setUploadHandlerForTests(handler) {
  customUploadHandler = handler;
}

export function uploadImageBuffer(buffer, mimeType) {
  if (customUploadHandler) {
    return customUploadHandler(buffer, mimeType);
  }

  ensureConfigured();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'return-rescue/returns',
        resource_type: 'image',
        overwrite: false,
      },
      (error, result) => {
        if (error || !result?.secure_url || !result?.public_id) {
          return reject(
            new ApiError(502, 'UPLOAD_FAILED', 'Could not upload image to Cloudinary.')
          );
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          mimeType,
          sizeBytes: buffer.length,
        });
      }
    );

    stream.end(buffer);
  });
}

export async function deleteUploadedImage(publicId) {
  if (!publicId || customUploadHandler) return;
  try {
    ensureConfigured();
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch {
    // Best-effort cleanup only; never crash caller
  }
}
