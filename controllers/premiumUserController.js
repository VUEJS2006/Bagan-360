import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import fs from "fs";
import path from "path";
import sharp from "sharp";

import { v4 as uuid } from "uuid";


export const premiumUser = asyncHandel(async (req, res) => {
    try {

        let {
            payment_id, full_name, phone,
        } = req.body;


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

        const payment = await db.query("SELECT * FROM payments WHERE id = ?", payment_id);
        if (payment.length === 0) {
            return res.status(404).json({
                message: "Payment Id Not Found!",
                success: false
            })
        }

        const paymentId = payment[0].id
        const [users] = await db.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
        if (users.length === 0) {
            return res.status(404).json({
                message: "User Id Not Found!",
                success: false
            })
        }
        const userId = users[0].id

        const uploadFolder = path.join(process.cwd(), "images", "premium");

        if (!fs.existsSync(uploadFolder)) {
            fs.mkdirSync(uploadFolder, { recursive: true });
        }

        // Image Upload
        let imagePaths = [];

        if (req.files && req.files.length > 0) {

            for (const file of req.files) {

                const fileName = `${uuid()}.webp`;

                const savePath = path.join(uploadFolder, fileName);

                await sharp(file.buffer)
                    .resize({
                        width: 1920,
                        withoutEnlargement: true
                    })
                    .webp({
                        quality: 90
                    })
                    .toFile(savePath);

                imagePaths.push(`images/premium/${fileName}`);
            }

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
            VALUES (?,?,?,?,?)
            `,
            [
                paymentId,
                full_name,
                phone,
                userId,
                imagePaths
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

        if (!["admin"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const [data] = await db.query(
            `

            pr.id,
            pr.full_name,
            pr.phone,
            pr.user_id,
            pr.payment_id,
            pr.screenshot
            

            p.name,
            p.phone,
            p.logo,
            

            u.username,
            u.email

            FROM premiums pr


            JOIN payments p
            ON pr.payment_id = p.id


            JOIN user u 
            ON pr.user_id  = u.id

            WHERE pr.id = ?
            ORDER BY pr.id DESC 
            `
        )

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message,
            success: false
        });
    }
});

