import fs from "fs/promises";
import path from "path";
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

export const saveOriginalImage = async (file, uploadFolder, imageDirectory) => {
    if (!file) return null;

    const mimeExtension = extensionByMimeType[file.mimetype];
    const originalExtension = path.extname(file.originalname).toLowerCase();

    if (!mimeExtension || !allowedExtensions.has(mimeExtension)) {
        throw new Error("Unsupported image format.");
    }

    if (
        originalExtension &&
        !allowedExtensions.has(originalExtension)
    ) {
        throw new Error("Unsupported image extension.");
    }

    const fileName = `${uuid()}${mimeExtension}`;

    await fs.mkdir(uploadFolder, { recursive: true });

    await fs.writeFile(
        path.join(uploadFolder, fileName),
        file.buffer
    );

    return `images/${imageDirectory}/${fileName}`;
};