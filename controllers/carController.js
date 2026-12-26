import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import fs from "fs";
import path from "path";
// import sharp from "sharp";
import { saveCompressedImage } from "../helper/imageUpload.js";


export const carCreate = asyncHandel(async (req, res) => {
    try {
        const {
            shopId: bodyShopId,
            name,
            type_id,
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

        const [types] = await db.query("SELECT * FROM car_types WHERE id = ?", [type_id])
        if (types.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Type not found!"
            });
        }

        if (!name || !status || !type_id) {
            return res.status(400).json({
                success: false,
                message: "All field are required!"
            });
        }

        const uploadFolder = path.join(
            process.cwd(),
            "images",
            "car"
        );

        if (!fs.existsSync(uploadFolder)) {
            fs.mkdirSync(uploadFolder, { recursive: true });
        }

        let imagePath = null;

        if (req.file) {
            imagePath = await saveCompressedImage(
                req.file,
                uploadFolder,
                "car"
            );
        }

        const [data] = await db.query(
            `
            INSERT INTO cars (
                shop_id,
                type_id,
                name,
                guest,
                location,
                description,
                status,
                is_active,
                image
            ) VALUES (?,?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                shop_id,
                type_id,
                name,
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

export const carList = asyncHandel(async (req, res) => {
    try {
        let query = "";
        let params = [];
        let shop_id = null;

        if (req.user.role === "admin") {
            query = `
                SELECT 
                    c.id,
                    c.shop_id,
                    c.name,
                    c.type_id,
                    c.guest,
                    c.description,
                    c.location,
                    c.status,
                    c.is_active,
                    c.image,
                    t.id,
                    t.name,
                    DATE_FORMAT(
                        c.created_at,
                        '%d-%m-%Y'
                    ) AS created_at,
                    s.shop_name,
                    COALESCE(
                        (
                            SELECT JSON_ARRAYAGG(
                                JSON_OBJECT(
                                    'id', cp.id,
                                    'index_num', cp.index_num,
                                    'price_type', cp.price_type,
                                    'price', cp.price
                                )
                            )
                            FROM car_prices cp
                            WHERE cp.car_id = c.id
                        ),
                        JSON_ARRAY()
                    ) AS prices
                FROM cars c
                LEFT JOIN shops s
                    ON c.shop_id = s.id
                INNER JOIN car_types t
                   ON c.type_id = t.id
                ORDER BY c.id ASC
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
                    c.id,
                    c.shop_id,
                    c.name,
                    c.type_id,
                    c.guest,
                    c.description,
                    c.location,
                    c.status,
                    c.is_active,
                    c.image,
                    t.id,
                    t.name,
                    DATE_FORMAT(
                        c.created_at,
                        '%d-%m-%Y'
                    ) AS created_at,
                    s.shop_name,
                    COALESCE(
                        (
                            SELECT JSON_ARRAYAGG(
                                JSON_OBJECT(
                                    'id', cp.id,
                                    'index_num', cp.index_num,
                                    'price_type', cp.price_type,
                                    'price', cp.price
                                )
                            )
                            FROM car_prices cp
                            WHERE cp.car_id = c.id
                        ),
                        JSON_ARRAY()
                    ) AS prices

                FROM cars c
                LEFT JOIN shops s
                    ON c.shop_id = s.id
                INNER JOIN car_types t
                   ON c.type_id = t.id
                WHERE c.shop_id = ?
                ORDER BY c.id ASC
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

export const carUpdate = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        let {
            name,
            type_id,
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

        let carQuery = "SELECT * FROM cars WHERE id = ?";
        let carParams = [id];

        if (req.user.role === "shop") {
            carQuery += " AND shop_id = ?";
            carParams.push(shop_id);
        }

        const [cars] = await db.query(carQuery, carParams);

        if (cars.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Car not found!"
            });
        }

        const oldData = cars[0];
        const [types] = await db.query("SELECT * FROM car_types WHERE id = ?", [type_id]);
        if (types.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Type not found!"
            });
        }

        name = name ?? oldData.name
        type_id = type_id ?? oldData.type_id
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
                "car"
            );

            if (!fs.existsSync(uploadFolder)) {
                fs.mkdirSync(uploadFolder, { recursive: true });
            }

            updatedImage = await saveCompressedImage(
                req.file,
                uploadFolder,
                "car"
            );
        }

        const [data] = await db.query(
            `
            UPDATE cars
            SET
                name = ?,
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

export const carDelete = asyncHandel(async (req, res) => {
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
        let carQuery = "SELECT * FROM cars WHERE id = ?";
        let carParams = [id];
        if (req.user.role === "shop") {
            carQuery += " AND shop_id = ?";
            carParams.push(shop_id);
        }

        const [cars] = await db.query(carQuery, carParams)
        if (cars.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Car not found!"
            });
        }
        const oldData = cars[0].image
        const [data] = await db.query("DELETE FROM cars WHERE id = ?", [id]);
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

export const carShopList = asyncHandel(async (req, res) => {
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
                WHERE s.type = 'car'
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
                AND type = 'car'
                `,
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Car shop not found!"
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
                AND s.type = 'car'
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
                WHERE s.type = 'car'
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
            message: "Car Shop List Success!",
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

export const carShopDetails = asyncHandel(async (req, res) => {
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
                AND s.type = 'car'
                AND s.status = 'approved'
                AND s.is_active = 1
            `,
            [id]
        );

        if (shop.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Car shop not found!"
            });
        }

        const [data] = await db.query(
            `
            SELECT
                    c.id,
                    c.shop_id,
                    c.name,
                    c.type_id,
                    c.guest,
                    c.description,
                    c.location,
                    c.status,
                    c.is_active,
                    c.image,
                    t.id,
                    t.name,
                    DATE_FORMAT(
                        c.created_at,
                        '%d-%m-%Y'
                    ) AS created_at,
                    s.shop_name,
                    COALESCE(
                        (
                            SELECT JSON_ARRAYAGG(
                                JSON_OBJECT(
                                    'id', cp.id,
                                    'index_num', cp.index_num,
                                    'price_type', cp.price_type,
                                    'price', cp.price
                                )
                            )
                            FROM car_prices cp
                            WHERE cp.car_id = c.id
                        ),
                        JSON_ARRAY()
                    ) AS prices

                FROM cars c
                LEFT JOIN shops s
                    ON c.shop_id = s.id
                INNER JOIN car_types t
                   ON c.type_id = t.id
            WHERE c.shop_id = ?
                AND c.is_active = 1
            ORDER BY c.id ASC
            `,
            [id]
        );

        return res.status(200).json({
            success: true,
            message: "Shop Detail Success!",
            shop: shop[0],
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

export const carDetails = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;
        const [cars] = await db.query("SELECT * FROM cars WHERE id = ?", [id]);
        if (cars.length === 0) {
            return res.status(404).json({
                message: "Id Not Found!",
                success: false
            })
        }
        const [data] = await db.query(
            `
              SELECT 
                    c.id,
                    c.shop_id,
                    c.name,
                    c.type_id,
                    c.guest,
                    c.description,
                    c.location,
                    c.status,
                    c.is_active,
                    c.image,
                    t.id,
                    t.name,
                    DATE_FORMAT(
                        c.created_at,
                        '%d-%m-%Y'
                    ) AS created_at,
                    s.shop_name,
                    COALESCE(
                        (
                            SELECT JSON_ARRAYAGG(
                                JSON_OBJECT(
                                    'id', cp.id,
                                    'index_num', cp.index_num,
                                    'price_type', cp.price_type,
                                    'price', cp.price
                                )
                            )
                            FROM car_prices cp
                            WHERE cp.car_id = c.id
                        ),
                        JSON_ARRAY()
                    ) AS prices
                FROM cars c
                LEFT JOIN shops s
                    ON c.shop_id = s.id
                INNER JOIN car_types t
                   ON c.type_id = t.id
                   WHERE c.id  = ?
                ORDER BY c.id ASC
            `,
            [
                id
            ]
        )
        return res.status(200).json({
            message: "Data Success",
            success: true,
            data
        })

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
})