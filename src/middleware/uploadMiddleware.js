import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { env } from '../config/environment.js';
import { ApiResponse } from '../utils/apiResponse.js';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let subfolder = 'images';
    if (ALLOWED_VIDEO_TYPES.includes(file.mimetype)) {
      subfolder = 'videos';
    }

    const destPath = path.join(process.cwd(), env.UPLOAD_DIRECTORY, subfolder);
    if (!fs.existsSync(destPath)) {
      fs.mkdirSync(destPath, { recursive: true });
    }
    cb(null, destPath);
  },
  filename: (req, file, cb) => {
    // Generate secure random filename preventing path traversal
    const uniqueSuffix = crypto.randomBytes(16).toString('hex');
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const isImage = ALLOWED_IMAGE_TYPES.includes(file.mimetype);
  const isVideo = ALLOWED_VIDEO_TYPES.includes(file.mimetype);

  if (isImage || isVideo) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed types: JPEG, PNG, WebP, MP4, WebM.`), false);
  }
};

export const uploadMedia = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: Math.max(env.MAX_IMAGE_SIZE, env.MAX_VIDEO_SIZE),
    files: 5 // Maximum 5 files per incident submission
  }
});

// Middleware wrapper to handle Multer errors with ApiResponse format
export function handleUpload(req, res, next) {
  const upload = uploadMedia.array('media', 5);

  upload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return ApiResponse.error(res, 400, `File size limit exceeded. Max allowed: ${env.MAX_VIDEO_SIZE / (1024 * 1024)}MB`);
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return ApiResponse.error(res, 400, 'Too many files uploaded. Maximum 5 files per report.');
      }
      return ApiResponse.error(res, 400, `Upload error: ${err.message}`);
    } else if (err) {
      return ApiResponse.error(res, 400, err.message);
    }
    next();
  });
}
