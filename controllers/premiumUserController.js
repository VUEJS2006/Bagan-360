import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import fs from "fs";
import path from "path";
// import sharp from "sharp";
import { json } from "stream/consumers";

import { saveCompressedImage } from "../helper/imageUpload.js";


export const premiumUser = asyncHandel(async (req, res) => {
    try {
        const { payment_id, full_name, phone } = req.body;

        if (req.user.role !== "user") {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        if (!payment_id || !full_name || !phone) {
            return res.status(400).json({
                success: false,
                message: "All fields are required!"
            });
        }

        const [payment] = await db.query(
            "SELECT * FROM payments WHERE id = ?",
            [payment_id]
        );

        if (payment.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Payment Id Not Found!"
            });
        }

        const paymentId = payment[0].id;

        const [users] = await db.query(
            "SELECT * FROM users WHERE id = ?",
            [req.user.id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User Id Not Found!"
            });
        }

        const userId = users[0].id;

        const uploadFolder = path.join(process.cwd(), "images", "premium");

        if (!fs.existsSync(uploadFolder)) {
            fs.mkdirSync(uploadFolder, { recursive: true });
        }

        let imagePath = null;

        if (req.file) {
            // const fileName = `${uuid()}.webp`;
            //
            // const savePath = path.join(uploadFolder, fileName);
            //
            // await sharp(req.file.buffer)
            //     .resize({
            //         width: 1920,
            //         withoutEnlargement: true
            //     })
            //     .webp({
            //         quality: 90
            //     })
            //     .toFile(savePath);
            imagePath = await saveCompressedImage(
                req.file,
                uploadFolder,
                "premium"
            );
        }

        const [data] = await db.query(
            `
            INSERT INTO premiums
            (
                payment_id,
                full_name,
                phone,
                user_id,
                screenshot
            )
            VALUES (?, ?, ?, ?, ?)
            `,
            [
                paymentId,
                full_name,
                phone,
                userId,
                imagePath
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Premium User Request Successfully",
            data
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export const premiumRequest = asyncHandel(async (req, res) => {
    try {
        if (req.user.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const [data] = await db.query(
            `
            SELECT
                pr.id,
                pr.full_name,
                pr.phone,
                pr.user_id,
                pr.payment_id,
                pr.screenshot,
                pr.status,
                DATE_FORMAT(
                    pr.created_at,
                    '%d-%m-%Y'
                ) AS created_at,

                p.name AS payment_name,
                p.phone AS payment_phone,
                p.image AS payment_image,

                u.username,
                u.email

            FROM premiums pr

            JOIN payments p
                ON pr.payment_id = p.id

            JOIN users u
                ON pr.user_id = u.id

            ORDER BY pr.id DESC
            `
        );

        return res.status(200).json({
            success: true,
            data
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message,
            success: false
        });
    }
});

export const premiumApproved = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;
        const [premium] = await db.query("SELECT * FROM premiums WHERE id = ?", [id]);
        if (premium.length === 0) {
            return res.status(404), json({
                message: "Id Not Found!",
                success: false
            })
        }
        const userId = premium[0].user_id;
        const [data] = await db.query(
            `
            UPDATE premiums SET 
            status = 'approved' WHERE id = ?
            `,
            [
                id
            ]
        );

        await db.query("UPDATE users SET membership_type = 'premium' WHERE id = ?", [userId]);
        return res.status(200).json({
            message: "Approved Success",
            success: true,
            data

        })
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            message: error.message,
            success: false
        });
    }
})

export const premiumCancelled = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;
        const [premium] = await db.query("SELECT * FROM premiums WHERE id = ?", [id]);
        if (premium.length === 0) {
            return res.status(404), json({
                message: "Id Not Found!",
                success: false
            })
        }
        const userId = premium[0].user_id;
        const [data] = await db.query(
            `
            UPDATE premiums SET 
            status = 'rejected' WHERE id = ?
            `,
            [
                id
            ]
        );

        await db.query("UPDATE users SET membership_type = 'normal' WHERE id = ?", [userId]);
        return res.status(200).json({
            message: "Cancelled Success",
            success: true,
            data

        })
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            message: error.message,
            success: false
        });
    }
})

export const premiumRequestUser = asyncHandel(async (req, res) => {
    try {
        if (req.user.role !== "user") {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const userId = req.user.id;

        const [data] = await db.query(
            `
            SELECT
                pr.id,
                pr.full_name,
                pr.phone,
                pr.user_id,
                pr.payment_id,
                pr.screenshot,
                pr.status,
                DATE_FORMAT(
                    pr.created_at,
                    '%d-%m-%Y'
                ) AS created_at,

                p.name AS payment_name,
                p.phone AS payment_phone,
                p.image AS payment_image

            FROM premiums pr

            JOIN payments p
                ON pr.payment_id = p.id

            WHERE pr.user_id = ?

            ORDER BY pr.id DESC
            `,
            [userId]
        );

        return res.status(200).json({
            success: true,
            data
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message,
            success: false
        });
    }
});