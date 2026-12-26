import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";


export const carPriceCreate = asyncHandel(async (req, res) => {
    try {
        let { shop_id: bodyShopId, car_id, prices } = req.body;
        let shop_id;

        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        if (req.user.role === "shop") {
            const [shops] = await db.query(
                "SELECT id FROM shops WHERE user_id = ?",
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
            "SELECT id FROM shops WHERE id = ?",
            [shop_id]
        );

        if (shop.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Shop not found!"
            });
        }

        if (!car_id || !Array.isArray(prices) || prices.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Car ID and prices are required!"
            });
        }

        const [car] = await db.query(
            "SELECT id FROM cars WHERE id = ? AND shop_id = ?",
            [car_id, shop_id]
        );

        if (car.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Car not found!"
            });
        }

        for (const item of prices) {
            if (
                !item.price_type ||
                item.price === undefined ||
                item.price === null
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Price type and price are required!"
                });
            }
        }

        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            const data = [];

            for (let i = 0; i < prices.length; i++) {
                const item = prices[i];
                const index_num = i + 1;

                const [result] = await connection.query(
                    `
                    INSERT INTO car_prices
                    (shop_id, car_id, index_num, price_type, price)
                    VALUES (?, ?, ?, ?, ?)
                    `,
                    [
                        shop_id,
                        car_id,
                        index_num,
                        item.price_type,
                        item.price
                    ]
                );

                data.push({
                    id: result.insertId,
                    shop_id,
                    car_id,
                    index_num,
                    price_type: item.price_type,
                    price: item.price
                });
            }

            await connection.commit();

            return res.status(201).json({
                success: true,
                message: "Car prices created successfully!",
                data
            });

        } catch (error) {
            await connection.rollback();
            throw error;

        } finally {
            connection.release();
        }

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export const carPriceList = asyncHandel(async (req, res) => {
    try {
        let query = "";
        let params = [];

        if (req.user.role === "admin") {
            query = `
                SELECT
                    cp.id,
                    cp.shop_id,
                    cp.car_id,
                    cp.index_num,
                    cp.price_type,
                    cp.price,
                    c.name AS car_name,
                    c.type_id,
                    t.name AS car_type_name
                FROM car_prices cp
                LEFT JOIN cars c
                    ON cp.car_id = c.id
                LEFT JOIN car_types t
                    ON c.type_id = t.id
                ORDER BY cp.id ASC
            `;
        } else if (req.user.role === "shop") {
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

            query = `
                SELECT
                    cp.id,
                    cp.shop_id,
                    cp.car_id,
                    cp.index_num,
                    cp.price_type,
                    cp.price,
                    c.name AS car_name,
                    c.type_id,
                    t.name AS car_type_name
                FROM car_prices cp
                LEFT JOIN cars c
                    ON cp.car_id = c.id
                LEFT JOIN car_types t
                    ON c.type_id = t.id
                WHERE cp.shop_id = ?
                ORDER BY cp.index_num ASC
            `;

            params.push(shop[0].id);
        } else {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const [data] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            message: "Car Price List Success!",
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

export const carPriceUpdate = asyncHandel(async (req, res) => {
    try {
        const { car_id, prices } = req.body;

        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        if (!car_id || !Array.isArray(prices) || prices.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Car ID and prices are required!"
            });
        }

        for (const item of prices) {
            if (
                (item.index_num !== undefined &&
                    (!Number.isInteger(Number(item.index_num)) ||
                        Number(item.index_num) < 1)) ||
                !item.price_type ||
                item.price === undefined ||
                item.price === null
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Index number, price type and price are required!"
                });
            }
        }

        const indexNums = prices
            .filter(item => item.index_num !== undefined)
            .map(item => Number(item.index_num));

        if (new Set(indexNums).size !== indexNums.length) {
            return res.status(400).json({
                success: false,
                message: "Duplicate index number!"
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

        let carQuery = `
            SELECT id, shop_id
            FROM cars
            WHERE id = ?
        `;

        let carParams = [car_id];

        if (req.user.role === "shop") {
            carQuery += ` AND shop_id = ?`;
            carParams.push(shop_id);
        }

        const [car] = await db.query(carQuery, carParams);

        if (car.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Car not found!"
            });
        }

        shop_id = car[0].shop_id;

        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            const data = [];

            for (const item of prices) {
                let index_num = item.index_num;

                if (index_num === undefined) {
                    const [lastIndex] = await connection.query(
                        `
                        SELECT COALESCE(MAX(index_num), 0) + 1 AS next_index
                        FROM car_prices
                        WHERE car_id = ?
                        AND shop_id = ?
                        `,
                        [car_id, shop_id]
                    );

                    index_num = lastIndex[0].next_index;
                } else {
                    index_num = Number(index_num);
                }

                const [existingPrice] = await connection.query(
                    `
                    SELECT id
                    FROM car_prices
                    WHERE car_id = ?
                    AND shop_id = ?
                    AND index_num = ?
                    FOR UPDATE
                    `,
                    [car_id, shop_id, index_num]
                );

                if (existingPrice.length > 0) {
                    await connection.query(
                        `
                        UPDATE car_prices
                        SET price_type = ?, price = ?
                        WHERE car_id = ?
                        AND shop_id = ?
                        AND index_num = ?
                        `,
                        [
                            item.price_type,
                            item.price,
                            car_id,
                            shop_id,
                            index_num
                        ]
                    );
                } else {
                    const [result] = await connection.query(
                        `
                        INSERT INTO car_prices
                        (shop_id, car_id, index_num, price_type, price)
                        VALUES (?, ?, ?, ?, ?)
                        `,
                        [
                            shop_id,
                            car_id,
                            index_num,
                            item.price_type,
                            item.price
                        ]
                    );

                    data.push({
                        id: result.insertId,
                        shop_id,
                        car_id,
                        index_num,
                        price_type: item.price_type,
                        price: item.price
                    });

                    continue;
                }

                data.push({
                    car_id,
                    index_num,
                    price_type: item.price_type,
                    price: item.price
                });
            }

            await connection.commit();

            return res.status(200).json({
                success: true,
                message: "Car prices updated successfully!",
                data
            });

        } catch (error) {
            await connection.rollback();
            throw error;

        } finally {
            connection.release();
        }

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export const carPriceDelete = asyncHandel(async (req, res) => {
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
        let priceQuery = `
            SELECT *
            FROM car_prices
            WHERE id = ?
        `;

        let priceParams = [id];
        if (req.user.role === "shop") {
            priceQuery += `
                AND shop_id = ?
            `;
            priceParams.push(shop_id);
        }
        const [price] = await db.query(
            priceQuery,
            priceParams
        );
        if (price.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Car Price not found!"
            });
        }
        const [data] = await db.query(
            `
            DELETE FROM car_prices
            WHERE id = ?
            `,
            [id]
        );

        return res.status(200).json({
            success: true,
            message: "Car Price Delete Success",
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