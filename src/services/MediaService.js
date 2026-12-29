import path from 'path';
import fs from 'fs';
import sharp from 'sharp';
import crypto from 'crypto';
import { env } from '../config/environment.js';
import { logger } from '../utils/logger.js';

export class MediaService {
  /**
   * Process uploaded image using Sharp for security, metadata stripping, and optimization
   *
   * @param {Object} file - Multer file object
   * @returns {Promise<{ filename: string, path: string, size: number, mimeType: string }>}
   */
  static async processImage(file) {
    const outputFilename = `opt_${crypto.randomBytes(16).toString('hex')}.webp`;
    const outputPath = path.join(process.cwd(), env.UPLOAD_DIRECTORY, 'images', outputFilename);

    try {
      // Process with sharp: resize if excessively large, auto-rotate, convert to optimized webp, strip EXIF
      const metadata = await sharp(file.path).metadata();

      let pipeline = sharp(file.path)
        .rotate() // auto-orient based on EXIF
        .withMetadata(false); // strip EXIF metadata for citizen privacy

      if (metadata.width && metadata.width > 2048) {
        pipeline = pipeline.resize({ width: 2048, withoutEnlargement: true });
      }

      await pipeline.webp({ quality: 80 }).toFile(outputPath);

      // Clean up original raw temporary file
      if (fs.existsSync(file.path) && file.path !== outputPath) {
        fs.unlinkSync(file.path);
      }

      const stat = fs.statSync(outputPath);

      return {
        filename: outputFilename,
        path: `/${env.UPLOAD_DIRECTORY}/images/${outputFilename}`.replace(/\\/g, '/'),
        size: stat.size,
        mimeType: 'image/webp'
      };
    } catch (error) {
      logger.error(`[MediaService] Sharp image processing failed: ${error.message}`);
      // Fallback: keep original file safely
      return {
        filename: path.basename(file.path),
        path: `/${env.UPLOAD_DIRECTORY}/images/${path.basename(file.path)}`.replace(/\\/g, '/'),
        size: file.size,
        mimeType: file.mimetype
      };
    }
  }

  /**
   * Sanitize and format uploaded video file metadata
   *
   * @param {Object} file - Multer file object
   * @returns {{ filename: string, path: string, size: number, mimeType: string }}
   */
  static processVideo(file) {
    const filename = path.basename(file.path);
    return {
      filename,
      path: `/${env.UPLOAD_DIRECTORY}/videos/${filename}`.replace(/\\/g, '/'),
      size: file.size,
      mimeType: file.mimetype
    };
  }
}
