import { ALLOWED_IMAGE_MIMES, MAX_UPLOAD_SIZE_BYTES } from '../config/constants.js';
import { uploadImageBuffer } from '../config/cloudinary.js';
import { ApiError } from '../utils/ApiError.js';
import { detectImageMimeFromBuffer } from '../utils/upload.util.js';

export async function processAndUploadReturnImage(file) {
  if (!file || !file.buffer) {
    throw new ApiError(400, 'INVALID_FILE', 'Please attach an image file under field "image".');
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new ApiError(413, 'FILE_TOO_LARGE', 'Image file exceeds the 5 MB size limit.');
  }

  if (!ALLOWED_IMAGE_MIMES.includes(file.mimetype)) {
    throw new ApiError(400, 'INVALID_FILE', 'Only JPG, PNG, and WebP images are allowed.');
  }

  const detectedMime = detectImageMimeFromBuffer(file.buffer);
  if (!detectedMime || !ALLOWED_IMAGE_MIMES.includes(detectedMime)) {
    throw new ApiError(
      400,
      'INVALID_FILE',
      'File content does not match a valid JPG, PNG, or WebP image.'
    );
  }

  if (detectedMime !== file.mimetype) {
    throw new ApiError(
      400,
      'INVALID_FILE',
      'Declared file type does not match actual image contents.'
    );
  }

  return uploadImageBuffer(file.buffer, detectedMime);
}
