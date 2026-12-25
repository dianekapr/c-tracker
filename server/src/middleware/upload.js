import { MAX_UPLOAD_BYTES } from '@archive/shared/images';
import multer from 'multer';
import { AppError } from '../utils/app-error.js';

// Held in memory because Sharp reads it straight away and only its output is saved.
const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 2, parts: 4, fieldSize: 1000 },
}).single('file');

export function singleImage(req, res, next) {
  receive(req, res, (error) => {
    if (error) {
      return next(
        error.code === 'LIMIT_FILE_SIZE'
          ? new AppError(413, 'FILE_TOO_LARGE', 'Images can be up to 10 MB')
          : new AppError(400, 'BAD_UPLOAD', 'Send one image in the "file" field'),
      );
    }
    if (!req.file) return next(new AppError(422, 'VALIDATION_FAILED', 'Choose an image'));
    next();
  });
}
