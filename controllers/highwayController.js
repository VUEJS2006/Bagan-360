import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import fs from "fs";
import path from "path";
// import sharp from "sharp";
import { saveCompressedImage } from "../helper/imageUpload.js";



export const highWayCreate = asyncHandel(async (req, res) => {
    try {
        const {
            shopId: bodyShopId,
            title,
            bus_name,
            price,
            bus_type,
            from_place,
            to_place,
            start_date,
            end_date,
            start_time,
            end_time,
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

        if (!title || !price || !status) {
            return res.status(400).json({
                success: false,
                message: "All field are required!"
            });
        }

        const uploadFolder = path.join(
            process.cwd(),
            "images",
            "high_way"
        );

        if (!fs.existsSync(uploadFolder)) {
            fs.mkdirSync(uploadFolder, { recursive: true });
        }

        let imagePath = null;

        if (req.file) {
            imagePath = await saveCompressedImage(
                req.file,
                uploadFolder,
                "high_way"
            );
        }

        const [data] = await db.query(
            `
            INSERT INTO high_ways (
                shop_id,
                title,
                bus_name,
                price,
                bus_type,
                from_place,
                to_place,
                start_date,
                end_date,
                start_time,
                end_time,
                location,
                description,
                status,
                is_active,
                image
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?,?,?,?,?,?,?,?)
            `,
            [
                shop_id,
                title,
                bus_name,
                price,
                bus_type,
                from_place,
                to_place,
                start_date,
                end_date,
                start_time,
                end_time,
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



export const highWayList = asyncHandel(async (req, res) => {
    try {
        let query = "";
        let params = [];
        let shop_id = null;

        if (req.user.role === "admin") {
            query = `
                SELECT
                    h.id,
                    h.shop_id,
                    h.title,
                    h.bus_name,
                    CAST(h.price AS DECIMAL(10,2)) AS price,
                    h.bus_type,
                    h.from_place,
                    h.to_place,
                    DATE_FORMAT(h.start_date, '%d-%m-%Y') AS start_date,
                    DATE_FORMAT(h.end_date, '%d-%m-%Y') AS end_date,
                    DATE_FORMAT(h.start_time, '%h:%i %p') AS start_time,
                    DATE_FORMAT(h.end_time, '%h:%i %p') AS end_time,
                    h.description,
                    h.location,
                    h.status,
                    h.is_active,
                    h.image,
                    DATE_FORMAT(h.created_at, '%d-%m-%Y') AS created_at,
                    s.shop_name
                FROM high_ways h
                LEFT JOIN shops s ON h.shop_id = s.id
                ORDER BY h.id ASC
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
                    h.id,
                    h.shop_id,
                    h.title,
                    h.bus_name,
                    CAST(h.price AS DECIMAL(10,2)) AS price,
                    h.bus_type,
                    h.from_place,
                    h.to_place,
                    DATE_FORMAT(h.start_date, '%d-%m-%Y') AS start_date,
                    DATE_FORMAT(h.end_date, '%d-%m-%Y') AS end_date,
                    DATE_FORMAT(h.start_time, '%h:%i %p') AS start_time,
                    DATE_FORMAT(h.end_time, '%h:%i %p') AS end_time,
                    h.description,
                    h.location,
                    h.status,
                    h.is_active,
                    h.image,
                    DATE_FORMAT(h.created_at, '%d-%m-%Y') AS created_at,
                    s.shop_name
                FROM high_ways h
                LEFT JOIN shops s ON h.shop_id = s.id
                WHERE h.shop_id = ?
                ORDER BY h.id ASC
            `;

            params.push(shop_id);
        } else {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const [data] = await db.query(query, params);
        const responseData = data.map(item => ({
            ...item,
            price: Number(item.price)
        }));

        return res.status(200).json({
            success: true,
            message: "List Success",
            count: responseData.length,
            data: responseData
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


export const highWayUpdate = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        let {
            title,
            bus_name,
            price,
            bus_type,
            from_place,
            to_place,
            start_date,
            end_date,
            start_time,
            end_time,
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

        let high_wayQuery = "SELECT * FROM high_ways WHERE id = ?";
        let high_wayParams = [id];

        if (req.user.role === "shop") {
            high_wayQuery += " AND shop_id = ?";
            high_wayParams.push(shop_id);
        }

        const [high_way] = await db.query(high_wayQuery, high_wayParams);

        if (high_way.length === 0) {
            return res.status(404).json({
                success: false,
                message: "High Way not found!"
            });
        }

        const oldData = high_way[0];

        title = title ?? oldData.title;
        price = price ?? oldData.price;
        bus_name = bus_name ?? oldData.bus_name;
        bus_type = bus_type ?? oldData.bus_type;
        from_place = from_place ?? oldData.from_place;
        to_place = to_place ?? oldData.to_place;
        start_date = start_date ?? oldData.start_date;
        end_date = end_date ?? oldData.end_date;
        start_time = start_time ?? oldData.start_time;
        end_time = end_time ?? oldData.end_time;
        location = location ?? oldData.location;
        description = description ?? oldData.description;
        status = status ?? oldData.status;
        is_active = is_active ?? oldData.is_active;

        let updatedImage = oldData.image;

        if (req.file) {
            const uploadFolder = path.join(
                process.cwd(),
                "images",
                "high_way"
            );

            if (!fs.existsSync(uploadFolder)) {
                fs.mkdirSync(uploadFolder, { recursive: true });
            }

            updatedImage = await saveCompressedImage(
                req.file,
                uploadFolder,
                "high_way"
            );
        }

       const [data] = await db.query(
    `
    UPDATE high_ways
    SET
        title = ?,
        price = ?,
        bus_name = ?,
        bus_type = ?,
        from_place = ?,
        to_place = ?,
        start_date = ?,
        end_date = ?,
        start_time = ?,
        end_time = ?,
        location = ?,
        description = ?,
        status = ?,
        is_active = ?,
        image = ?
    WHERE id = ?
    `,
    [
        title,
        price,
        bus_name,
        bus_type,
        from_place,
        to_place,
        start_date,
        end_date,
        start_time,
        end_time,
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


export const highWayDelete = asyncHandel(async (req, res) => {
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
        let high_wayQuery = "SELECT * FROM high_ways WHERE id = ?";
        let high_wayParams = [id];
        if (req.user.role === "shop") {
            high_wayQuery += " AND shop_id = ?";
            high_wayParams.push(shop_id);
        }

        const [high_way] = await db.query(high_wayQuery, high_wayParams)
        if (high_way.length === 0) {
            return res.status(404).json({
                success: false,
                message: "High Way not found!"
            });
        }
        const oldImage = high_way[0].image;
        const [data] = await db.query("DELETE FROM high_ways WHERE id = ?", [id]);
        if (oldImage) {
            const oldPath = path.join(process.cwd(), oldImage);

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


export const highWayDetails = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        const [data] = await db.query(
            `
            SELECT
                h.id,
                h.shop_id,
                h.title,
                h.bus_name,
                CAST(h.price AS DECIMAL(10,2)) AS price,
                h.bus_type,
                h.from_place,
                h.to_place,
                DATE_FORMAT(h.start_date, '%d-%m-%Y') AS start_date,
                DATE_FORMAT(h.end_date, '%d-%m-%Y') AS end_date,
                DATE_FORMAT(h.start_time, '%h:%i %p') AS start_time,
                DATE_FORMAT(h.end_time, '%h:%i %p') AS end_time,
                h.description,
                h.location,
                h.status,
                h.is_active,
                h.image,
                DATE_FORMAT(h.created_at, '%d-%m-%Y') AS created_at,
                s.shop_name
            FROM high_ways h
            LEFT JOIN shops s ON h.shop_id = s.id
            WHERE h.id = ?
                AND s.type = 'highway'
                AND s.status = 'approved'
                AND s.is_active = 1
                AND h.is_active = 1
            `,
            [id]
        );

        if (data.length === 0) {
            return res.status(404).json({
                success: false,
                message: "High Way not found!"
            });
        }

        return res.status(200).json({
            success: true,
            message: "High Way Details Success!",
            data: {
                ...data[0],
                price: Number(data[0].price)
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



export const highWayShopList = asyncHandel(async (_req, res) => {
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
            WHERE s.type = 'highway'
            AND s.status = 'approved'
            AND s.is_active = 1
            ORDER BY s.order_num ASC, s.id ASC
        `);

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



export const highWayShopDetails = asyncHandel(async (req, res) => {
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
                AND s.type = 'highway'
                AND s.status = 'approved'
                AND s.is_active = 1
            `,
            [id]
        );

        if (shop.length === 0) {
            return res.status(404).json({
                success: false,
                message: "High Way shop not found!"
            });
        }

        const [data] = await db.query(
            `
            SELECT
                h.id,
                h.shop_id,
                h.title,
                h.bus_name,
                CAST(h.price AS DECIMAL(10,2)) AS price,
                h.bus_type,
                h.from_place,
                h.to_place,
                DATE_FORMAT(h.start_date, '%d-%m-%Y') AS start_date,
                DATE_FORMAT(h.end_date, '%d-%m-%Y') AS end_date,
                DATE_FORMAT(h.start_time, '%h:%i %p') AS start_time,
                DATE_FORMAT(h.end_time, '%h:%i %p') AS end_time,
                h.description,
                h.location,
                h.status,
                h.is_active,
                h.image,
                DATE_FORMAT(h.created_at, '%d-%m-%Y') AS created_at,
                s.shop_name
            FROM high_ways h
            LEFT JOIN shops s ON h.shop_id = s.id
            WHERE h.shop_id = ?
                AND h.is_active = 1
            ORDER BY h.id ASC
            `,
            [id]
        );
        const responseData = data.map(item => ({
            ...item,
            price: Number(item.price)
        }));

        return res.status(200).json({
            success: true,
            message: "Shop Detail Success!",
            data: {
                shop: shop[0],
                data: responseData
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










