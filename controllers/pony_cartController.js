import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import fs from "fs";
import path from "path";
// import sharp from "sharp";
import { saveCompressedImage } from "../helper/imageUpload.js";



export const ponyCartCreate = asyncHandel(async (req, res) => {
    try {
        const {
            shopId: bodyShopId,
            name,
            price,
            guest,
            location = "Old Bagan",
            description,
            status,
            is_active = 1
        } = req.body;

        let shop_id;

        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        if (req.user.role === "shop") {
            const [shops] = await db.query(
                "SELECT * FROM shops WHERE user_id = ?",
                [req.user.id]
            );

            if (shops.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            shop_id = shops[0].id;
        }

        if (req.user.role === "admin") {
            if (!bodyShopId) {
                return res.status(400).json({
                    success: false,
                    message: "Shop is required!"
                });
            }

            shop_id = bodyShopId;
        }

        const [shop] = await db.query(
            "SELECT * FROM shops WHERE id = ?",
            [shop_id]
        );

        if (shop.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Shop not found!"
            });
        }

        if (!name || !price || !status) {
            return res.status(400).json({
                success: false,
                message: "All field are required!"
            });
        }

        const uploadFolder = path.join(
            process.cwd(),
            "images",
            "pony_cart"
        );

        if (!fs.existsSync(uploadFolder)) {
            fs.mkdirSync(uploadFolder, { recursive: true });
        }

        let imagePath = null;

        if (req.file) {
            imagePath = await saveCompressedImage(
                req.file,
                uploadFolder,
                "pony_cart"
            );
        }

        const [data] = await db.query(
            `
            INSERT INTO pony_carts (
                shop_id,
                name,
                price,
                guest,
                location,
                description,
                status,
                is_active,
                image
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                shop_id,
                name,
                price,
                guest || null,
                location,
                description || null,
                status,
                is_active,
                imagePath
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Create successfully.",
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



export const ponyCartList = asyncHandel(async (req, res) => {
    try {
        let query = "";
        let params = [];
        let shop_id = null;

        if (req.user.role === "admin") {
            query = `
                SELECT 
                    p.id,
                    p.shop_id,
                    p.name,
                    p.price,
                    p.guest,
                    p.description,
                    p.location,
                    p.status,
                    p.is_active,
                    p.image,
                    DATE_FORMAT(
                        p.created_at,
                        '%d-%m-%Y'
                    ) AS created_at,
                    s.shop_name
                FROM pony_carts p
                LEFT JOIN shops s
                    ON p.shop_id = s.id
                ORDER BY p.id ASC
            `;
        } else if (req.user.role === "shop") {
            const [shops] = await db.query(
                "SELECT * FROM shops WHERE user_id = ?",
                [req.user.id]
            );

            if (shops.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            shop_id = shops[0].id;

            query = `
                SELECT 
                    p.id,
                    p.shop_id,
                    p.name,
                    p.price,
                    p.guest,
                    p.description,
                    p.location,
                    p.status,
                    p.is_active,
                    p.image,
                    DATE_FORMAT(
                        p.created_at,
                        '%d-%m-%Y'
                    ) AS created_at,
                    s.shop_name
                FROM pony_carts p
                LEFT JOIN shops s
                    ON p.shop_id = s.id
                WHERE p.shop_id = ?
                ORDER BY p.id ASC
            `;

            params.push(shop_id);
        } else {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const [data] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            message: "List Success",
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



export const ponyCartUpdate = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        let {
            name,
            price,
            guest,
            location,
            description,
            status,
            is_active
        } = req.body;

        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        let shop_id = null;

        if (req.user.role === "shop") {
            const [shop] = await db.query(
                "SELECT id FROM shops WHERE user_id = ?",
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            shop_id = shop[0].id;
        }

        let ponyQuery = "SELECT * FROM pony_carts WHERE id = ?";
        let ponyParams = [id];

        if (req.user.role === "shop") {
            ponyQuery += " AND shop_id = ?";
            ponyParams.push(shop_id);
        }

        const [pony_carts] = await db.query(ponyQuery, ponyParams);

        if (pony_carts.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Pony Cart not found!"
            });
        }

        const oldData = pony_carts[0];

        name = name ?? oldData.name;
        price = price ?? oldData.price;
        guest = guest ?? oldData.guest;
        location = location ?? oldData.location;
        description = description ?? oldData.description;
        status = status ?? oldData.status;
        is_active = is_active ?? oldData.is_active;

        let updatedImage = oldData.image;

        if (req.file) {
            const uploadFolder = path.join(
                process.cwd(),
                "images",
                "pony_cart"
            );

            if (!fs.existsSync(uploadFolder)) {
                fs.mkdirSync(uploadFolder, { recursive: true });
            }

            updatedImage = await saveCompressedImage(
                req.file,
                uploadFolder,
                "pony_cart"
            );
        }

        const [data] = await db.query(
            `
            UPDATE pony_carts
            SET
                name = ?,
                price = ?,
                guest = ?,
                location = ?,
                description = ?,
                status = ?,
                is_active = ?,
                image = ?
            WHERE id = ?
            `,
            [
                name,
                price,
                guest,
                location,
                description,
                status,
                is_active,
                updatedImage,
                id
            ]
        );

        if (req.file && oldData.image) {
            const oldPath = path.join(process.cwd(), oldData.image);

            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }

        return res.status(200).json({
            success: true,
            message: "Updated Successfully!",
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


export const ponyCartDelete = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;
        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        let shop_id = null;

        if (req.user.role === "shop") {
            const [shop] = await db.query(
                "SELECT id FROM shops WHERE user_id = ?",
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            shop_id = shop[0].id;
        }
        let ponyQuery = "SELECT * FROM pony_carts WHERE id = ?";
        let ponyParams = [id];
        if (req.user.role === "shop") {
            ponyQuery += " AND shop_id = ?";
            ponyParams.push(shop_id);
        }

        const [pony_carts] = await db.query(ponyQuery, ponyParams)
        if (pony_carts.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Pony Cart not found!"
            });
        }
        const oldData = pony_carts[0].image
        const [data] = await db.query("DELETE FROM pony_carts WHERE id = ?", [id]);
        if (req.file && oldData.image) {
            const oldPath = path.join(process.cwd(), oldData.image);

            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }
        return res.status(200).json({
            success: true,
            message: "Deleted successfully!",
            data
        });




    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
})


export const ponyCartDetails = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        const [data] = await db.query(
            `
            SELECT
                p.id,
                p.shop_id,
                p.name,
                p.price,
                p.guest,
                p.description,
                p.location,
                p.status,
                p.is_active,
                p.image,
                DATE_FORMAT(
                    p.created_at,
                    '%d-%m-%Y'
                ) AS created_at,
                s.shop_name
            FROM pony_carts p
            LEFT JOIN shops s
                ON p.shop_id = s.id
            WHERE p.id = ?
                AND s.type = 'pony_cart'
                AND s.status = 'approved'
                AND s.is_active = 1
                AND p.is_active = 1
            `,
            [id]
        );

        if (data.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Pony Cart not found!"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Pony Cart Details Success!",
            data: data[0]
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});



export const ponyCartShopList = asyncHandel(async (req, res) => {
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
                LEFT JOIN users u ON s.user_id = u.id
                WHERE s.type = 'pony_cart'
               ORDER BY s.order_num ASC, s.id ASC
            `;
        }

        else if (req.user.role === "shop") {
            const [shop] = await db.query(
                `
                SELECT id
                FROM shops
                WHERE user_id = ?
                AND type = 'pony_cart'
                `,
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Pony Cart Shop not found!"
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
                LEFT JOIN users u ON s.user_id = u.id
                WHERE s.id = ?
                AND s.type = 'pony_cart'
               ORDER BY s.order_num ASC, s.id ASC
            `;

            params = [shop[0].id];
        }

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
                LEFT JOIN users u ON s.user_id = u.id
                WHERE s.type = 'pony_cart'
                AND s.status = 'approved'
                AND s.is_active = 1
               ORDER BY s.order_num ASC, s.id ASC
            `;
        }

        else {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const [data] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            message: "Pony Cart Shop List Success!",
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



export const ponyCartShopDetails = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        const [shop] = await db.query(
            `
            SELECT
                s.id AS shop_id,
                s.shop_name,
                s.shop_phone,
                s.shop_address,
                s.location,
                s.is_active,
                s.type,
                s.user_id,
                u.image,
                s.status
            FROM shops s
            LEFT JOIN users u ON s.user_id = u.id
            WHERE s.id = ?
                AND s.type = 'pony_cart'
                AND s.status = 'approved'
                AND s.is_active = 1
            `,
            [id]
        );

        if (shop.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Pony Cart shop not found!"
            });
        }

        const [data] = await db.query(
            `
            SELECT
                p.id,
                p.shop_id,
                p.name,
                p.price,
                p.guest,
                p.description,
                p.location,
                p.status,
                p.is_active,
                p.image,
                DATE_FORMAT(
                    p.created_at,
                    '%d-%m-%Y'
                ) AS created_at,
                s.shop_name
            FROM pony_carts p
            LEFT JOIN shops s ON p.shop_id = s.id
            WHERE p.shop_id = ?
                AND p.is_active = 1
            ORDER BY p.id ASC
            `,
            [id]
        );

        return res.status(200).json({
            success: true,
            message: "Shop Detail Success!",
            data: {
                shop: shop[0],
                data
            }
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});
