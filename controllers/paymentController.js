import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import fs from "fs";
import path from "path";
// import sharp from "sharp";
import { saveCompressedImage } from "../helper/imageUpload.js";



export const paymentCreate = asyncHandel(async (req, res) => {
    try {
        const { name, phone } = req.body;

        if (!name || !phone) {
            return res.status(400).json({
                message: "All Field are required",
                success: false
            })
        }

        const uploadFolder = path.join(process.cwd(), "images", "payment");

        if (!fs.existsSync(uploadFolder)) {
            fs.mkdirSync(uploadFolder, { recursive: true });
        }

        let imagePath = null;

        if (req.file) {
            // const fileName = `${uuid()}.webp`;
            // const savePath = path.join(uploadFolder, fileName);
            //
            // await sharp(req.file.buffer)
            //     .resize({
            //         width: 1920,
            //         withoutEnlargement: true
            //     })
            //     .webp({ quality: 90 })
            //     .toFile(savePath);
            imagePath = await saveCompressedImage(
                req.file,
                uploadFolder,
                "payment"
            );
        }

        const [data] = await db.query(
            "INSERT INTO payments (name,phone,image) VALUES (?, ?, ?)",
            [name, phone, imagePath]
        );

        return res.status(201).json({
            message: "Create Success",
            success: true,
            payments: data
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export const paymentList = asyncHandel(async (req, res) => {
    try {
        const [data] = await db.query(
            `
            SELECT
                id,
                name,
                phone,
                image
            FROM payments
            ORDER BY id ASC
            `
        );

        return res.status(200).json({
            message: "List Success",
            success: true,
            count: data.length,
            payments: data
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


export const paymentUpdate = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;
        const { name, phone } = req.body;

        if (!id || !Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "id is required!"
            });
        }

        const [payment] = await db.query(
            "SELECT * FROM payments WHERE id = ?",
            [Number(id)]
        );

        if (payment.length === 0) {
            return res.status(404).json({
                message: "Payment Not Found",
                success: false
            });
        }

        const currentImage = payment[0];


        let updateImage = currentImage.image;

        if (req.file) {
            const uploadFolder = path.join(process.cwd(), "images", "payment");

            if (!fs.existsSync(uploadFolder)) {
                fs.mkdirSync(uploadFolder, {
                    recursive: true
                });
            }

            // const fileName = `${uuid()}.webp`;
            // const savePath = path.join(uploadFolder, fileName);
            //
            // await sharp(req.file.buffer)
            //     .resize({
            //         width: 1920,
            //         withoutEnlargement: true
            //     })
            //     .webp({ quality: 90 })
            //     .toFile(savePath);
            updateImage = await saveCompressedImage(
                req.file,
                uploadFolder,
                "payment"
            );
        }

        const [data] = await db.query(
            `
            UPDATE payments
            SET name = ?, phone = ?, image = ? 
            WHERE id = ?
            `,
            [
                name,
                phone,
                updateImage,
                id
            ]
        );

        if (req.file && currentImage.image) {
            const oldPath = path.join(process.cwd(), currentImage.image);

            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }

        return res.status(200).json({
            success: true,
            message: "Updated Successfully",
            payments: data
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


export const paymentDelete = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;
        const [payments] = await db.query("SELECT * FROM payments WHERE id = ?", [id]);
        if (payments.length === 0) {
            return res.status(404).json({
                message: "Payment Not Found",
                success: false
            })
        }
        await db.query("DELETE FROM payments WHERE id = ?", [id]);

        if (payments[0].image) {
            const imagePath = path.join(process.cwd(), payments[0].image);

            if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
            }
        }

        res.status(200).json({
            success: true,
            message: "deleted successfully"
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
})


export const paymentMobileList = asyncHandel(async (req, res) => {
    try {
        const [data] = await db.query(
            `
            SELECT
                id,
                name,
                phone,
                image
            FROM payments
            ORDER BY id ASC
            `
        );

        return res.status(200).json({
            message: "List Success",
            success: true,
            count: data.length,
            payments: data
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});















