import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import fs from "fs";
import path from "path";
// import sharp from "sharp";
import { saveCompressedImage } from "../helper/imageUpload.js";

export const restMenuCreate = asyncHandel(async (req, res) => {
    try {

        let {
            shop_id: bodyShopId,
            name,
            description,
            prices,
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

        // =========================
        // SHOP
        // =========================

        if (req.user.role === "shop") {

            const [shop] = await db.query(
                `
                SELECT id, type
                FROM shops
                WHERE user_id = ?
                `,
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shop[0].type !== "restaurant") {
                return res.status(400).json({
                    success: false,
                    message: "This shop is not a restaurant!"
                });
            }

            shop_id = shop[0].id;
        }

        // =========================
        // ADMIN
        // =========================

        if (req.user.role === "admin") {

            if (!bodyShopId) {
                return res.status(400).json({
                    success: false,
                    message: "Shop is required!"
                });
            }

            const [shop] = await db.query(
                `
                SELECT id, type
                FROM shops
                WHERE id = ?
                `,
                [bodyShopId]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shop[0].type !== "restaurant") {
                return res.status(400).json({
                    success: false,
                    message: "This shop is not a restaurant!"
                });
            }

            shop_id = bodyShopId;
        }

        // =========================
        // MENU VALIDATION
        // =========================

        if (!name || !description) {
            return res.status(400).json({
                success: false,
                message: "Name and description are required!"
            });
        }

        // =========================
        // PRICES PARSE
        // =========================

        if (typeof prices === "string") {
            try {
                prices = JSON.parse(prices);
            } catch (error) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid prices format!"
                });
            }
        }

        if (!Array.isArray(prices) || prices.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one menu price is required!"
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

        // =========================
        // PRICE VALIDATION
        // =========================

        for (const item of prices) {

            if (
                !item.size ||
                item.price === undefined ||
                item.price === null
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Each price must have size and price!"
                });
            }

            if (Number(item.price) <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Price must be greater than 0!"
                });
            }
        }

        // =========================
        // IMAGE
        // =========================

        let imagePath = null;

        if (req.file) {

            const uploadFolder = path.join(
                process.cwd(),
                "images",
                "res_menu"
            );

            if (!fs.existsSync(uploadFolder)) {
                fs.mkdirSync(uploadFolder, {
                    recursive: true
                });
            }

            // const fileName = `${uuid()}.webp`;
            //
            // const savePath = path.join(
            //     uploadFolder,
            //     fileName
            // );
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
                "res_menu"
            );
        }

        // =========================
        // CREATE MENU
        // =========================

        const [menuData] = await db.query(
            `
            INSERT INTO res_menu
            (
                shop_id,
                name,
                image,
                is_active,
                status,
                description
            )
            VALUES (?, ?, ?, ?, ?, ?)
            `,
            [
                shop_id,
                name,
                imagePath,
                active,
                status ?? null,
                description
            ]
        );

        const menu_id = menuData.insertId;

        // =========================
        // CREATE PRICES
        // =========================

        for (const item of prices) {

            await db.query(
                `
                INSERT INTO menu_price
                (
                    menu_id,
                    size,
                    price
                )
                VALUES (?, ?, ?)
                `,
                [
                    menu_id,
                    item.size,
                    item.price
                ]
            );
        }

        return res.status(201).json({
            success: true,
            message: "Restaurant Menu Create Success",
            menu_id,
            status: status ?? null,
            is_active: Boolean(active),
            data: {
                shop_id,
                name,
                image: imagePath,
                status: status ?? null,
                description,
                prices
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


export const restaurantList = asyncHandel(async (req, res) => {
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
                    s.order_num,
                    u.image
                FROM shops s
                JOIN users u ON s.user_id = u.id
                WHERE s.type = 'restaurant'
                ORDER BY
                    CASE WHEN s.order_num = 0 THEN 1 ELSE 0 END ASC,
                    s.order_num ASC,
                    s.id ASC
            `;
        }

        else if (req.user.role === "shop") {
            const [shop] = await db.query(
                `
                SELECT id, type
                FROM shops
                WHERE user_id = ?
                AND type = 'restaurant'
                `,
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            query = `
                SELECT
                    s.id,
                    s.shop_name,
                    s.location,
                    s.shop_address,
                    s.shop_phone,
                    s.status,
                    s.is_active,
                    s.type,
                    s.order_num,
                    u.image,
                    s.user_id
                FROM shops s
                JOIN users u ON s.user_id = u.id
                WHERE s.id = ?
                AND s.type = 'restaurant'
                ORDER BY
                    CASE WHEN s.order_num = 0 THEN 1 ELSE 0 END ASC,
                    s.order_num ASC,
                    s.id ASC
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
                    s.order_num,
                    u.image,
                    s.user_id
                FROM shops s
                JOIN users u ON s.user_id = u.id
                WHERE s.type = 'restaurant'
                AND s.status = 'approved'
                AND s.is_active = 1
                ORDER BY
                    CASE WHEN s.order_num = 0 THEN 1 ELSE 0 END ASC,
                    s.order_num ASC,
                    s.id ASC
            `;
        }

        else {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const [data] = await db.query(query, params);

        let cartShopId = null;

        if (req.user.role === "user") {
            const [cart] = await db.query(
                `
                SELECT DISTINCT m.shop_id
                FROM cart c
                INNER JOIN res_menu m ON c.menu_id = m.id
                WHERE c.user_id = ?
                `,
                [req.user.id]
            );

            if (cart.length > 0) {
                cartShopId = cart[0].shop_id;
            }
        }

        if (req.user.role === "user") {
            for (const restaurant of data) {
                if (cartShopId === null) {
                    restaurant.can_add = true;
                } else if (cartShopId === restaurant.id) {
                    restaurant.can_add = true;
                } else {
                    restaurant.can_add = false;
                }
            }
        }

        return res.status(200).json({
            success: true,
            message: "Restaurant Data Success",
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


export const resMenuList = asyncHandel(async (req, res) => {
    try {

        let query = "";
        let params = [];

        // =========================
        // ADMIN
        // =========================

        if (req.user.role === "admin") {

            query = `
                SELECT
                    m.id,
                    m.shop_id,
                    s.shop_name,
                    s.location,
                    s.shop_address AS shop_address,
                    s.shop_phone AS shop_phone,
                    m.name,
                    m.image,
                    m.is_active,
                    m.status,
                    m.description
                FROM res_menu m
                INNER JOIN shops s
                    ON m.shop_id = s.id
                WHERE s.type = 'restaurant'
                ORDER BY m.id ASC
            `;
        }

        // =========================
        // SHOP
        // =========================

        else if (req.user.role === "shop") {

            const [shop] = await db.query(
                `
                SELECT
                    id,
                    type
                FROM shops
                WHERE user_id = ?
                `,
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shop[0].type !== "restaurant") {
                return res.status(400).json({
                    success: false,
                    message: "This shop is not a restaurant!"
                });
            }

            query = `
                SELECT
                    m.id,
                    m.shop_id,
                    s.shop_name,
                    s.location,
                    s.shop_address AS shop_address,
                    s.shop_phone AS shop_phone,
                    m.name,
                    m.image,
                    m.is_active,
                    m.status,
                    m.description
                FROM res_menu m
                INNER JOIN shops s
                    ON m.shop_id = s.id
                WHERE m.shop_id = ?
                AND s.type = 'restaurant'
                ORDER BY m.id ASC
            `;

            params = [shop[0].id];
        }

        // =========================
        // USER
        // =========================

        else if (req.user.role === "user") {

            query = `
                SELECT
                    m.id,
                    m.shop_id,
                    s.shop_name,
                    s.location,
                    s.shop_address AS shop_address,
                    s.shop_phone AS shop_phone,
                    m.name,
                    m.image,
                    m.is_active,
                    m.status,
                    m.description
                FROM res_menu m
                INNER JOIN shops s
                    ON m.shop_id = s.id
                WHERE s.type = 'restaurant'
                AND s.status = 'approved'
                AND m.is_active = true
                ORDER BY m.id ASC
                `;
        }

        // =========================
        // OTHER ROLE
        // =========================

        else {

            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const [data] = await db.query(query, params);

        // =========================
        // GET MENU PRICES
        // =========================

        for (const menu of data) {

            const [prices] = await db.query(
                `
                SELECT
                    id,
                    menu_id,
                    size,
                    price
                FROM menu_price
                WHERE menu_id = ?
                ORDER BY id ASC
                `,
                [menu.id]
            );

            menu.prices = prices;
        }

        return res.status(200).json({
            success: true,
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

export const resMenuUpdate = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;

        // =========================
        // ROLE CHECK
        // =========================

        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        let {
            name,
            description,
            prices,
            status,
            is_active,
        } = req.body;

        let shop_id = null;

        // =========================
        // SHOP
        // =========================

        if (req.user.role === "shop") {

            const [shop] = await db.query(
                `
                SELECT
                    id,
                    type
                FROM shops
                WHERE user_id = ?
                `,
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shop[0].type !== "restaurant") {
                return res.status(400).json({
                    success: false,
                    message: "This shop is not a restaurant!"
                });
            }

            shop_id = shop[0].id;
        }

        // =========================
        // PRICES PARSE
        // =========================

        if (typeof prices === "string") {

            try {
                prices = JSON.parse(prices);
            } catch (error) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid prices format!"
                });
            }
        }

        if (
            prices !== undefined &&
            !Array.isArray(prices)
        ) {
            return res.status(400).json({
                success: false,
                message: "Prices must be an array!"
            });
        }

        let active;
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

        // =========================
        // MENU CHECK
        // =========================

        let menuQuery = `
            SELECT
                m.id,
                m.shop_id,
                m.name,
                m.image,
                m.is_active,
                m.status,
                m.description
            FROM res_menu m

            INNER JOIN shops s
                ON m.shop_id = s.id

            WHERE m.id = ?
            AND s.type = 'restaurant'
        `;

        let menuParams = [id];

        // SHOP → သူ့ menu ပဲ
        if (req.user.role === "shop") {

            menuQuery += `
                AND m.shop_id = ?
            `;

            menuParams.push(shop_id);
        }

        const [menu] = await db.query(
            menuQuery,
            menuParams
        );

        if (menu.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Menu not found!"
            });
        }

        // =========================
        // IMAGE
        // =========================

        let updateImage = menu[0].image;

        if (req.file) {
            const uploadFolder = path.join(
                process.cwd(),
                "images",
                "res_menu"
            );

            if (!fs.existsSync(uploadFolder)) {
                fs.mkdirSync(uploadFolder, {
                    recursive: true
                });
            }

            // const fileName = `${uuid()}.webp`;
            //
            // const savePath = path.join(
            //     uploadFolder,
            //     fileName
            // );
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
            updateImage = await saveCompressedImage(
                req.file,
                uploadFolder,
                "res_menu"
            );
        }

        // =========================
        // MENU UPDATE
        // =========================

        let updateFields = [];
        let updateValues = [];

        // Name ပို့မှ update
        if (name !== undefined) {

            if (!name.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Name cannot be empty!"
                });
            }

            updateFields.push("name = ?");
            updateValues.push(name);
        }

        // Description ပို့မှ update
        if (description !== undefined) {

            updateFields.push("description = ?");
            updateValues.push(description);
        }

        if (status !== undefined) {

            updateFields.push("status = ?");
            updateValues.push(status);
        }

        // is_active ပို့မှ update
        if (is_active !== undefined) {

            updateFields.push("is_active = ?");
            updateValues.push(active);
        }

        // Image ပါလာမှ update
        if (req.file) {

            updateFields.push("image = ?");
            updateValues.push(updateImage);
        }

        // Field တစ်ခုခု update ရှိမှ SQL run
        if (updateFields.length > 0) {

            updateValues.push(id);

            await db.query(
                `
                UPDATE res_menu
                SET ${updateFields.join(", ")}
                WHERE id = ?
                `,
                updateValues
            );
        }

        if (req.file && menu[0].image) {
            const oldPath = path.join(process.cwd(), menu[0].image);

            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }

        // =========================
        // PRICE UPDATE
        // =========================

        if (prices !== undefined) {

            const [oldPrices] = await db.query(
                `
                SELECT
                    size,
                    price
                FROM menu_price
                WHERE menu_id = ?
                `,
                [id]
            );

            // =========================
            // UPDATE / INSERT PRICE
            // =========================

            for (const item of prices) {

                if (!item.size) {
                    return res.status(400).json({
                        success: false,
                        message: "Size is required!"
                    });
                }

                if (
                    item.price === undefined ||
                    item.price === null
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Price is required!"
                    });
                }

                if (Number(item.price) <= 0) {
                    return res.status(400).json({
                        success: false,
                        message: "Price must be greater than 0!"
                    });
                }

                const existingPrice = oldPrices.find(
                    old => old.size === item.size
                );

                // =========================
                // EXISTING PRICE
                // =========================

                if (existingPrice) {

                    await db.query(
                        `
                        UPDATE menu_price
                        SET price = ?
                        WHERE menu_id = ?
                        AND size = ?
                        `,
                        [
                            item.price,
                            id,
                            item.size
                        ]
                    );

                }

                // =========================
                // NEW PRICE
                // =========================

                else {

                    await db.query(
                        `
                        INSERT INTO menu_price
                        (
                            menu_id,
                            size,
                            price
                        )
                        VALUES (?, ?, ?)
                        `,
                        [
                            id,
                            item.size,
                            item.price
                        ]
                    );
                }
            }

            // =========================
            // DELETE OLD PRICE
            // =========================

            const requestSizes = prices.map(
                item => item.size
            );

            for (const oldPrice of oldPrices) {

                if (!requestSizes.includes(oldPrice.size)) {

                    await db.query(
                        `
                        DELETE FROM menu_price
                        WHERE menu_id = ?
                        AND size = ?
                        `,
                        [
                            id,
                            oldPrice.size
                        ]
                    );
                }
            }
        }

        // =========================
        // RESPONSE
        // =========================

        return res.status(200).json({
            success: true,
            message: "Restaurant Menu Update Success",
            status: status !== undefined
                ? status
                : menu[0].status,
            is_active: is_active !== undefined
                ? Boolean(active)
                : Boolean(menu[0].is_active)
        });

    } catch (error) {

        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export const resMenuDelete = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;

        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        let shop_id = null;

        // =========================
        // SHOP
        // =========================

        if (req.user.role === "shop") {

            const [shop] = await db.query(
                `
                SELECT id, type
                FROM shops
                WHERE user_id = ?
                `,
                [req.user.id]
            );

            if (shop.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shop[0].type !== "restaurant") {
                return res.status(400).json({
                    success: false,
                    message: "This shop is not a restaurant!"
                });
            }

            shop_id = shop[0].id;
        }

        // =========================
        // MENU CHECK
        // =========================

        let menuQuery = `
            SELECT
                m.id,
                m.shop_id,
                m.image
            FROM res_menu m

            INNER JOIN shops s
                ON m.shop_id = s.id

            WHERE m.id = ?
            AND s.type = 'restaurant'
        `;

        let menuParams = [id];

        // SHOP → သူ့ menu ပဲ
        if (req.user.role === "shop") {

            menuQuery += `
                AND m.shop_id = ?
            `;

            menuParams.push(shop_id);
        }

        const [menu] = await db.query(
            menuQuery,
            menuParams
        );

        if (menu.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Menu not found!"
            });
        }

        // =========================
        // DELETE IMAGE
        // =========================

        // =========================
        // DELETE MENU
        // =========================

        await db.query(
            `
            DELETE FROM res_menu
            WHERE id = ?
            `,
            [id]
        );

        if (menu[0].image) {
            const imagePath = path.join(process.cwd(), menu[0].image);

            if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
            }
        }

        return res.status(200).json({
            success: true,
            message: "Restaurant Menu deleted successfully"
        });

    } catch (error) {

        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export const restaurantDetails = asyncHandel(async (req, res) => {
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
            JOIN users u ON s.user_id = u.id
            WHERE s.id = ?
            AND s.type = 'restaurant'
            AND s.status = 'approved'
            `,
            [id]
        );

        if (shop.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Restaurant shop not found!"
            });
        }

        const [menuData] = await db.query(
            `
            SELECT 
                m.id,
                m.shop_id,
                m.name,
                m.image,
                m.is_active,
                m.status,
                m.description,
                DATE_FORMAT(m.created_at, '%d-%m-%Y') AS created_at,

                mp.id AS price_id,
                mp.size,
                mp.price

            FROM res_menu m

            LEFT JOIN menu_price mp
                ON m.id = mp.menu_id

            WHERE m.shop_id = ? AND m.is_active = true

            ORDER BY m.id ASC, mp.id ASC
            `,
            [id]
        );

        const menu = [];

        menuData.forEach((item) => {

            let existingMenu = menu.find(
                (menuItem) => menuItem.id === item.id
            );

            if (!existingMenu) {

                existingMenu = {
                    id: item.id,
                    shop_id: item.shop_id,
                    name: item.name,
                    is_active: item.is_active,
                    status: item.status,
                    image: item.image,
                    description: item.description,
                    created_at: item.created_at,
                    prices: []
                };

                menu.push(existingMenu);
            }

            // price ရှိမှထည့်
            if (item.price_id) {
                existingMenu.prices.push({
                    id: item.price_id,
                    size: item.size,
                    price: item.price
                });
            }
        });

        const [cart] = await db.query(
            `
        SELECT 
             COALESCE(SUM(c.quantity), 0) AS cart_count
        
        FROM cart c INNER JOIN res_menu m 
        ON c.menu_id = m.id
        WHERE c.user_id = ?
        AND m.shop_id = ?
        `,
            [req.user.id, id]
        )
        const cart_count = Number(cart[0].cart_count)

        return res.status(200).json({
            success: true,
            data: {
                shop: shop[0],
                menu,
                cart_count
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

export const restMenuDeatils = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;

        const [data] = await db.query(
            `
            SELECT
                m.id,
                m.shop_id,
                m.name,
                m.image,
                m.is_active,
                m.status,
                m.description,

                DATE_FORMAT(
                    m.created_at,
                    '%d-%m-%Y'
                ) AS created_at,

                mp.size,
                mp.price

            FROM res_menu m

            INNER JOIN shops s
                ON m.shop_id = s.id

            LEFT JOIN menu_price mp
                ON m.id = mp.menu_id

            WHERE m.id = ?
            AND s.type = 'restaurant'
            AND m.is_active = true
            `,
            [id]
        );

        // =========================
        // MENU NOT FOUND
        // =========================

        if (data.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Res Menu not found!"
            });
        }

        // =========================
        // RESULT
        // =========================

        const result = {
            id: data[0].id,
            shop_id: data[0].shop_id,
            name: data[0].name,
            image: data[0].image,
            status: data[0].status,
            description: data[0].description,
            created_at: data[0].created_at,

            prices: []
        };

        // =========================
        // PRICES
        // =========================

        data.forEach((item) => {

            if (item.size !== null) {

                result.prices.push({
                    size: item.size,
                    price: item.price
                });

            }

        });

        // =========================
        // RESPONSE
        // =========================

        return res.status(200).json({
            success: true,
            message: "Restaurant Menu Details Success",
            data: result
        });

    } catch (error) {

        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });

    }
});
