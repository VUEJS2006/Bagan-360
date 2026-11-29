import fs from "fs/promises";
import path from "path";
import sharp from "sharp";
import { v4 as uuid } from "uuid";

const extensionByMimeType = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/avif": ".avif",
    "image/heic": ".heic",
    "image/heif": ".heif"
};

const allowedExtensions = new Set([
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".avif",
    ".heic",
    ".heif"
]);

export const saveCompressedImage = async (file, uploadFolder, imageDirectory) => {
    if (!file) return null;

    const mimeExtension = extensionByMimeType[file.mimetype];
    const originalExtension = path.extname(file.originalname).toLowerCase();
    const inputExtension = mimeExtension ?? originalExtension;

    if (!allowedExtensions.has(inputExtension)) {
        throw new Error("Unsupported image format.");
    }

    if (
        originalExtension &&
        !allowedExtensions.has(originalExtension)
    ) {
        throw new Error("Unsupported image extension.");
    }

    const compressedBuffer = await sharp(file.buffer)
        .rotate()
        .resize({
            width: 2000,
            height: 2000,
            fit: "inside",
            withoutEnlargement: true
        })
        .jpeg({
            quality: 85,
            mozjpeg: true
        })
        .toBuffer();

    const fileName = `${uuid()}.jpg`;

    await fs.mkdir(uploadFolder, { recursive: true });

    await fs.writeFile(
        path.join(uploadFolder, fileName),
        compressedBuffer
    );

    return `images/${imageDirectory}/${fileName}`;
};