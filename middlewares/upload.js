import multer from "multer";
import path from "path";



const storage = multer.memoryStorage();

export const upload = multer({
    storage,

    limits: {
        fileSize: 20 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {

        console.log("Mimetype:", file.mimetype);
        console.log("Extension:", path.extname(file.originalname));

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
            cb(new Error("Only image files are allowed."));
        }
    }
});