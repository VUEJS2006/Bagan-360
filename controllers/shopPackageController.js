import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import fs from "fs";
import path from "path";
// import sharp from "sharp";
import { saveCompressedImage } from "../helper/imageUpload.js";



export const shopPackageCreate = asyncHandel(async (req, res) => {
    try {
        let {
            shop_id: bodyShopId,
            shopId: legacyBodyShopId,
            title,
            description,
            hotel_title,
            hotel_description,
            restaurant_title,
            restaurant_description,
            transport_title,
            transport_description,
            location,
            status,
            is_active,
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

            if (shops[0].type !== "package") {
                return res.status(403).json({
                    success: false,
                    message: "This shop is not a Package shop!"
                });
            }

            shop_id = shops[0].id;
        }

        if (req.user.role === "admin") {
            const requestedShopId = bodyShopId ?? legacyBodyShopId;
            if (!requestedShopId) {
                return res.status(400).json({
                    success: false,
                    message: "Shop is required!"
                });
            }

            shop_id = requestedShopId;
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

        if (shop[0].type !== "package") {
            return res.status(400).json({
                success: false,
                message: "This shop is not a Package shop!"
            });
        }

        if (
            !title ||
            !description ||
            !hotel_title ||
            !restaurant_title ||
            !transport_title
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required!"
            });
        }

        const finalStatus = status || "available";
        if (!["available", "unavailable"].includes(finalStatus)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status!"
            });
        }

        let active = 1;
        if (is_active !== undefined) {
            if (
                is_active === true ||
                is_active === "true" ||
                is_active === 1 ||
                is_active === "1"
            ) {
                active = 1;
            } else if (
                is_active === false ||
                is_active === "false" ||
                is_active === 0 ||
                is_active === "0"
            ) {
                active = 0;
            } else {
                return res.status(400).json({
                    success: false,
                    message: "is_active must be true/false or 1/0!"
                });
            }
        }

        const uploadFolder = path.join(
            process.cwd(),
            "images",
            "shop_package"
        );

        if (!fs.existsSync(uploadFolder)) {
            fs.mkdirSync(uploadFolder, { recursive: true });
        }

        let package_image1 = null;
        let package_image2 = null;
        let package_image3 = null;

        if (req.files?.package_image1?.[0]) {
            package_image1 = await saveCompressedImage(
                req.files.package_image1[0],
                uploadFolder,
                "shop_package"
            );
        }

        if (req.files?.package_image2?.[0]) {
            package_image2 = await saveCompressedImage(
                req.files.package_image2[0],
                uploadFolder,
                "shop_package"
            );
        }

        if (req.files?.package_image3?.[0]) {
            package_image3 = await saveCompressedImage(
                req.files.package_image3[0],
                uploadFolder,
                "shop_package"
            );
        }

        const [data] = await db.query(
            `
            INSERT INTO shop_packages
            (
                shop_id,
                title,
                description,
                hotel_title,
                hotel_description,
                restaurant_title,
                restaurant_description,
                transport_title,
                transport_description,
                location,
                status,
                is_active,
                package_image1,
                package_image2,
                package_image3
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                shop_id,
                title,
                description,
                hotel_title,
                hotel_description,
                restaurant_title,
                restaurant_description,
                transport_title,
                transport_description,
                location || null,
                finalStatus,
                active,
                package_image1,
                package_image2,
                package_image3
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Package created successfully.",
            data: {
                packageID: data.insertId,
                location: location || null,
                status: finalStatus,
                is_active: active,
                package_image1,
                package_image2,
                package_image3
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


export const shopPackageList = asyncHandel(async (req, res) => {
    try {
        let query = "";
        let params = [];
        let shop_id = null;

        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        if (req.user.role === "admin") {
            query = `
                SELECT
                    p.id,
                    p.shop_id,
                    p.title,
                    p.description,
                    p.hotel_title,
                    p.hotel_description,
                    p.restaurant_title,
                    p.restaurant_description,
                    p.transport_title,
                    p.transport_description,
                    p.location,
                    p.status,
                    p.is_active,
                    p.package_image1,
                    p.package_image2,
                    p.package_image3,
                    DATE_FORMAT(
                        p.created_at,
                        '%d-%m-%Y'
                    ) AS created_at,
                    s.shop_name
                FROM shop_packages p
                LEFT JOIN shops s
                    ON p.shop_id = s.id
                ORDER BY p.id ASC
            `;
        } else if (req.user.role === "shop") {
            const [shops] = await db.query(
                "SELECT id, type FROM shops WHERE user_id = ?",
                [req.user.id]
            );

            if (shops.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shops[0].type !== "package") {
                return res.status(403).json({
                    success: false,
                    message: "This shop is not a Package shop!"
                });
            }

            shop_id = shops[0].id;

            query = `
                SELECT
                    p.id,
                    p.shop_id,
                    p.title,
                    p.description,
                    p.hotel_title,
                    p.hotel_description,
                    p.restaurant_title,
                    p.restaurant_description,
                    p.transport_title,
                    p.transport_description,
                    p.location,
                    p.status,
                    p.is_active,
                    p.package_image1,
                    p.package_image2,
                    p.package_image3,
                    DATE_FORMAT(
                        p.created_at,
                        '%d-%m-%Y'
                    ) AS created_at,
                    s.shop_name
                FROM shop_packages p
                LEFT JOIN shops s
                    ON p.shop_id = s.id
                WHERE p.shop_id = ?
                ORDER BY p.id ASC
            `;

            params.push(shop_id);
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


export const shopPackageUpdate = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        let {
            title,
            description,
            hotel_title,
            hotel_description,
            restaurant_title,
            restaurant_description,
            transport_title,
            transport_description,
            location,
            status,
            is_active,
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
                "SELECT id, type FROM shops WHERE user_id = ?",
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shop[0].type !== "package") {
                return res.status(403).json({
                    success: false,
                    message: "This shop is not a Package shop!"
                });
            }

            shop_id = shop[0].id;
        }

        let packageQuery = "SELECT * FROM shop_packages WHERE id = ?";
        let packageParams = [id];

        if (req.user.role === "shop") {
            packageQuery += " AND shop_id = ?";
            packageParams.push(shop_id);
        }

        const [packages] = await db.query(
            packageQuery,
            packageParams
        );

        if (packages.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Package not found!"
            });
        }

        const oldData = packages[0];

        title = title ?? oldData.title;
        description = description ?? oldData.description;

        hotel_title = hotel_title ?? oldData.hotel_title;
        hotel_description = hotel_description ?? oldData.hotel_description;

        restaurant_title = restaurant_title ?? oldData.restaurant_title;
        restaurant_description = restaurant_description ?? oldData.restaurant_description;

        transport_title = transport_title ?? oldData.transport_title;
        transport_description = transport_description ?? oldData.transport_description;
        location = location ?? oldData.location;

        const finalStatus = status ?? oldData.status;
        if (!["available", "unavailable"].includes(finalStatus)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status!"
            });
        }

        let active = oldData.is_active;
        if (is_active !== undefined) {
            if (
                is_active === true ||
                is_active === "true" ||
                is_active === 1 ||
                is_active === "1"
            ) {
                active = 1;
            } else if (
                is_active === false ||
                is_active === "false" ||
                is_active === 0 ||
                is_active === "0"
            ) {
                active = 0;
            } else {
                return res.status(400).json({
                    success: false,
                    message: "is_active must be true/false or 1/0!"
                });
            }
        }

        let updatedImage1 = oldData.package_image1;
        let updatedImage2 = oldData.package_image2;
        let updatedImage3 = oldData.package_image3;

        const uploadFolder = path.join(
            process.cwd(),
            "images",
            "shop_package"
        );

        if (!fs.existsSync(uploadFolder)) {
            fs.mkdirSync(uploadFolder, { recursive: true });
        }

        if (req.files?.package_image1?.[0]) {
            updatedImage1 = await saveCompressedImage(
                req.files.package_image1[0],
                uploadFolder,
                "shop_package"
            );
        }

        if (req.files?.package_image2?.[0]) {
            updatedImage2 = await saveCompressedImage(
                req.files.package_image2[0],
                uploadFolder,
                "shop_package"
            );
        }

        if (req.files?.package_image3?.[0]) {
            updatedImage3 = await saveCompressedImage(
                req.files.package_image3[0],
                uploadFolder,
                "shop_package"
            );
        }

        const [data] = await db.query(
            `
            UPDATE shop_packages
            SET
                title = ?,
                description = ?,
                hotel_title = ?,
                hotel_description = ?,
                restaurant_title = ?,
                restaurant_description = ?,
                transport_title = ?,
                transport_description = ?,
                location = ?,
                status = ?,
                is_active = ?,
                package_image1 = ?,
                package_image2 = ?,
                package_image3 = ?
            WHERE id = ?
            `,
            [
                title,
                description,
                hotel_title,
                hotel_description,
                restaurant_title,
                restaurant_description,
                transport_title,
                transport_description,
                location,
                finalStatus,
                active,
                updatedImage1,
                updatedImage2,
                updatedImage3,
                id
            ]
        );

        if (req.files?.package_image1?.[0] && oldData.package_image1) {
            const oldPath = path.join(process.cwd(), oldData.package_image1);

            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }

        if (req.files?.package_image2?.[0] && oldData.package_image2) {
            const oldPath = path.join(process.cwd(), oldData.package_image2);

            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }

        if (req.files?.package_image3?.[0] && oldData.package_image3) {
            const oldPath = path.join(process.cwd(), oldData.package_image3);

            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }

        return res.status(200).json({
            success: true,
            message: "Package Updated Successfully",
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

export const shopPackageDelete = asyncHandel(async (req, res) => {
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
                "SELECT id, type FROM shops WHERE user_id = ?",
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shop[0].type !== "package") {
                return res.status(403).json({
                    success: false,
                    message: "This shop is not a Package shop!"
                });
            }

            shop_id = shop[0].id;
        }

        let packageQuery = "SELECT * FROM shop_packages WHERE id = ?";
        let packageParams = [id];

        if (req.user.role === "shop") {
            packageQuery += " AND shop_id = ?";
            packageParams.push(shop_id);
        }

        const [packages] = await db.query(
            packageQuery,
            packageParams
        );

        if (packages.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Package not found!"
            });
        }

        const oldData = packages[0];

        await db.query(
            "DELETE FROM shop_packages WHERE id = ?",
            [id]
        );

        const images = [
            oldData.package_image1,
            oldData.package_image2,
            oldData.package_image3
        ];

        for (const image of images) {
            if (image) {
                const oldPath = path.join(process.cwd(), image);

                if (fs.existsSync(oldPath)) {
                    fs.unlinkSync(oldPath);
                }
            }
        }

        return res.status(200).json({
            success: true,
            message: "Package deleted successfully"
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export const shopList = asyncHandel(async (_req, res) => {
    try {
        const [data] = await db.query(`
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
            WHERE s.type = 'package'
            AND s.status = 'approved'
            AND s.is_active = 1
            ORDER BY s.order_num ASC, s.id ASC
        `);

        return res.status(200).json({
            success: true,
            message: "Package Shop List Success!",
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

export const shopDetails = asyncHandel(async (req, res) => {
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
                AND s.type = 'package'
                AND s.status = 'approved'
                AND s.is_active = 1
            `,
            [id]
        );

        if (shop.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Package shop not found!"
            });
        }

        const [data] = await db.query(
            `
            SELECT
                 p.id,
                    p.shop_id,
                    p.title,
                    p.description,
                    p.hotel_title,
                    p.hotel_description,
                    p.restaurant_title,
                    p.restaurant_description,
                    p.transport_title,
                    p.transport_description,
                    p.location,
                    p.status,
                    p.is_active,
                    p.package_image1,
                    p.package_image2,
                    p.package_image3,
                    DATE_FORMAT(
                        p.created_at,
                        '%d-%m-%Y'
                    ) AS created_at,
                    s.shop_name
                FROM shop_packages p
                LEFT JOIN shops s
                ON p.shop_id = s.id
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

export const packageDetails = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        const [data] = await db.query(
            `
            SELECT
                p.id,
                    p.shop_id,
                    p.title,
                    p.description,
                    p.hotel_title,
                    p.hotel_description,
                    p.restaurant_title,
                    p.restaurant_description,
                    p.transport_title,
                    p.transport_description,
                    p.location,
                    p.status,
                    p.is_active,
                    p.package_image1,
                    p.package_image2,
                    p.package_image3,
                    DATE_FORMAT(
                        p.created_at,
                        '%d-%m-%Y'
                    ) AS created_at,
                    s.shop_name
                FROM shop_packages p
                LEFT JOIN shops s
                    ON p.shop_id = s.id
            WHERE p.id = ?
                AND s.type = 'package'
                AND s.status = 'approved'
                AND s.is_active = 1
                AND p.is_active = 1
            `,
            [id]
        );

        if (data.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Package not found!"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Package Details Success!",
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