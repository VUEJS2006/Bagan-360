import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import fs from "fs";
import path from "path";
// import sharp from "sharp";
import { saveCompressedImage } from "../helper/imageUpload.js";




export const localGuideShopList = asyncHandel(async (req, res) => {
    try {

        let query = "";
        let params = [];

        if (req.user.role === "admin") {

            query = `
                SELECT
                    s.id,
                    s.shop_name,
                    s.shop_address,
                    s.location,
                    s.shop_phone,
                    s.status,
                    s.is_active,
                    s.type,
                    s.user_id,
                    u.image
                FROM shops s
                INNER JOIN users u ON s.user_id = u.id
                WHERE s.type = 'local_guide'
                ORDER BY s.id ASC
            `;
        }

        // SHOP
        else if (req.user.role === "shop") {

            const [shop] = await db.query(
                `
                SELECT
                    id,
                    type
                FROM shops
                WHERE user_id = ?
                AND type = 'local_guide'
                `,
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Local Guide shop not found!"
                });
            }

            query = `
                SELECT
                    s.id,
                    s.shop_name,
                    s.shop_address,
                    s.location,
                    s.shop_phone,
                    s.status,
                    s.is_active,
                    s.type,
                    s.user_id,
                    u.image
                FROM shops s
                INNER JOIN users u ON s.user_id = u.id
                WHERE s.id = ?
                AND s.type = 'local_guide'
                ORDER BY s.id ASC
            `;

            params = [shop[0].id];
        }

        // USER
        else if (req.user.role === "user") {

            query = `
                SELECT
                    s.id,
                    s.shop_name,
                    s.shop_address,
                    s.shop_phone,
                    s.location,
                    s.status,
                    s.is_active,
                    s.type,
                    s.user_id,
                    u.image
                FROM shops s
                INNER JOIN users u ON s.user_id = u.id
                WHERE s.type = 'local_guide'
                AND s.status = 'approved'
                AND s.is_active = 1
                ORDER BY s.id ASC
            `;
        }

        // OTHER ROLE
        else {

            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const [data] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            message: "Local Guide Shop List Success!",
            count: data.length,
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
