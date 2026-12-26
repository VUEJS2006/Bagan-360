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
        let params = []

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
                    t.name

                FROM car_prices cp 

                LEFT JOIN cars c 
                    ON cp.car_id = c.id
                
                INNER JOIN car_types t
                ON c.type_id = t.id

                ORDER BY cp.id ASC
            `;
        }
        else if (req.user.role === "shop") {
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
                    t.name

                FROM car_prices cp 

                LEFT JOIN cars c 
                    ON cp.car_id = c.id
                
                INNER JOIN car_types t
                ON c.type_id = c.id

                WHERE cp.shop_id = ?

                ORDER BY cp.id ASC
            `;

            params.push(shop[0].id);
        }
        else {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const [data] = await db.query(
            query,
            params
        );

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
})

export const carPriceUpdate = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;
        const { index_num, price_type, price } = req.body
        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        if (
            !Number.isInteger(Number(index_num)) ||
            Number(index_num) < 1 ||
            !price_type ||
            price === undefined ||
            price === null
        ) {
            return res.status(400).json({
                success: false,
                message: "Index number, price type and price are required!"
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
        const [priceData] = await db.query(
            priceQuery,
            priceParams
        );
        if (priceData.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Car Price not found!"
            });
        }
        const [car] = await db.query(
            "SELECT id FROM cars WHERE id = ? AND shop_id = ?",
            [car_id, priceData[0].shop_id]
        );
        if (car.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Car not found!"
            });
        }
        const [data] = await db.query(
            `
            UPDATE car_prices
            SET
                car_id = ?,
                index_num = ?,
                price_type = ?,
                price = ?
            WHERE id = ?
            `,
            [
                car_id,
                index_num,
                price_type,
                price,
                id
            ]
        );

        return res.status(200).json({
            success: true,
            message: "Car price Update successfully!",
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