import { processAndUploadReturnImage } from '../services/upload.service.js';
import { sendSuccess } from '../utils/response.js';

export async function handleUploadReturnImage(req, res, next) {
  try {
    const uploaded = await processAndUploadReturnImage(req.file);
    return sendSuccess(res, uploaded, 201);
  } catch (err) {
    return next(err);
  }
}
