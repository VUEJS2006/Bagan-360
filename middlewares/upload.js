import multer from "multer";
import path from "path";

const storage = multer.memoryStorage();

export const upload = multer({
    storage,

    limits: {
        fileSize: 50 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {
        const allowTypes = [
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "image/avif",
            "image/heic",
            "image/heif"
        ];

        const ext = path.extname(file.originalname).toLowerCase();

        const allowExtensions = [
            ".jpg",
            ".jpeg",
            ".png",
            ".webp",
            ".avif",
            ".heic",
            ".heif"
        ];

        if (
            allowTypes.includes(file.mimetype) ||
            allowExtensions.includes(ext)
        ) {
            cb(null, true);
        } else {
            const error = new Error("Only image files are allowed.");
            error.code = "INVALID_IMAGE_TYPE";
            cb(error);
        }
    }
});

export const uploadErrorHandler = (error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        const statusCode =
            error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        const message =
            error.code === "LIMIT_FILE_SIZE"
                ? "Each image must be 50 MiB or smaller."
                : `Image upload failed: ${error.message}`;

        return res.status(statusCode).json({
            success: false,
            message
        });
    }

    if (error.code === "INVALID_IMAGE_TYPE") {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    return next(error);
};