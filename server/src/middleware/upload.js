import multer from 'multer';
import { ALLOWED_IMAGE_MIMES, MAX_UPLOAD_SIZE_BYTES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: {
    fileSize: MAX_UPLOAD_SIZE_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_MIMES.includes(file.mimetype)) {
      return cb(
        new ApiError(
          400,
          'INVALID_FILE',
          'Only JPG, PNG, and WebP images are allowed.'
        )
      );
    }
    return cb(null, true);
  },
});

export function handleSingleImageUpload(req, res, next) {
  uploader.single('image')(req, res, (err) => {
    if (!err) return next();

    if (err instanceof ApiError) return next(err);

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new ApiError(413, 'FILE_TOO_LARGE', 'Image file exceeds the 5 MB size limit.')
        );
      }
      return next(new ApiError(400, 'INVALID_FILE', err.message || 'Invalid file upload.'));
    }

    return next(new ApiError(400, 'INVALID_FILE', 'Could not process uploaded file.'));
  });
}
