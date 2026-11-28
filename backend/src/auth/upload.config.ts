import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import { extname } from 'path';

const allowedMimeTypes = [
  'image/jpeg',
  'image/png',
  'application/pdf',
];

export const uploadOptions = {
  storage: diskStorage({
    destination: './uploads',
    filename: (_req, file, callback) => {
      const uniqueName = `${Date.now()}-${Math.round(
        Math.random() * 1e9,
      )}${extname(file.originalname).toLowerCase()}`;

      callback(null, uniqueName);
    },
  }),

  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per file
  },

  fileFilter: (
    _req: Express.Request,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return callback(
        new BadRequestException(
          'Only JPG, PNG and PDF files are allowed',
        ),
        false,
      );
    }

    callback(null, true);
  },
};