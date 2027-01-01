
import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";



export const shopPackageBookingCreate = asyncHandel(async (req, res) => {
    try {
        const {
            package_id,
            customer_name,
            customer_phone,
            booking_date,
            passenger,
            note
        } = req.body;

        if (req.user.role !== "user") {
            return res.status(403).json({
                success: false,
                message: "Access Denied!"
            });
        }

        if (
            !package_id ||
            !customer_name ||
            !customer_phone ||
            !booking_date ||
            !passenger
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required!"
            });
        }

        const [packages] = await db.query(
            `
            SELECT
                p.id,
                p.shop_id,
                p.status,
                p.is_active,
                s.status AS shop_status,
                s.is_active AS shop_is_active
            FROM shop_packages p
            INNER JOIN shops s ON p.shop_id = s.id
            WHERE p.id = ?
            AND s.type = 'package'
            `,
            [package_id]
        );

        if (packages.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Package not found!"
            });
        }

        const item = packages[0];

        if (
            item.status !== "available" ||
            item.is_active !== 1 ||
            item.shop_status !== "approved" ||
            item.shop_is_active !== 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Package is unavailable!"
            });
        }

        const [data] = await db.query(
            `
            INSERT INTO shop_packages_bookings (
                package_id,
                user_id,
                shop_id,
                customer_name,
                customer_phone,
                booking_date,
                passenger,
                note
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                item.id,
                req.user.id,
                item.shop_id,
                customer_name,
                customer_phone,
                booking_date,
                passenger,
                note || null
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Booking created successfully.",
            booking_id: data.insertId
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});



export const shopPackageBookingList = asyncHandel(async (req, res) => {
    try {
        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        let shop_id = null;

        if (req.user.role === "shop") {
            const [shops] = await db.query(
                `
                SELECT id
                FROM shops
                WHERE user_id = ?
                AND type = 'package'
                `,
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

        let query = `
            SELECT
                b.id AS booking_id,
                b.user_id,
                b.shop_id,
                b.package_id,
                b.customer_name,
                b.customer_phone,

                DATE_FORMAT(
                    b.booking_date,
                    '%d-%m-%Y'
                ) AS booking_date,

                b.passenger,
                b.status,
                b.note,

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

                s.shop_name

            FROM shop_packages_bookings b

            INNER JOIN shop_packages p
                ON b.package_id = p.id

            INNER JOIN shops s
                ON b.shop_id = s.id

            WHERE s.type = 'package'
        `;

        const params = [];

        if (req.user.role === "shop") {
            query += ` AND b.shop_id = ? `;
            params.push(shop_id);
        }

        query += ` ORDER BY b.id DESC `;

        const [booking] = await db.query(query, params);

        let countQuery = `
            SELECT
                COUNT(*) AS total_count,
                COALESCE(SUM(status = 'pending'), 0) AS pending_count,
                COALESCE(SUM(status = 'approved'), 0) AS approved_count,
                COALESCE(SUM(status = 'cancelled'), 0) AS cancelled_count
            FROM shop_packages_bookings
        `;

        const countParams = [];

        if (req.user.role === "shop") {
            countQuery += ` WHERE shop_id = ? `;
            countParams.push(shop_id);
        }

        const [counts] = await db.query(
            countQuery,
            countParams
        );

        // let totalApprovedQuery = `
        //     SELECT
        //         COALESCE(SUM(p.price), 0) AS approved_total_price
        //     FROM pony_bookings b

        //     INNER JOIN pony_carts p
        //         ON b.pony_cart_id = p.id

        //     WHERE b.status = 'approved'
        // `;

        // const totalApprovedParams = [];

        // if (req.user.role === "shop") {
        //     totalApprovedQuery += ` AND b.shop_id = ? `;
        //     totalApprovedParams.push(shop_id);
        // }

        // const [totalApproved] = await db.query(
        //     totalApprovedQuery,
        //     totalApprovedParams
        // );

        return res.status(200).json({
            success: true,
            message: "Booking List Success!",
            total_count: counts[0].total_count,
            pending_count: counts[0].pending_count,
            approved_count: counts[0].approved_count,
            cancelled_count: counts[0].cancelled_count,
            // total_approved_price: totalApproved[0].approved_total_price,
            booking
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


export const shopPackage_bookingApproved = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;

        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        let shop_id;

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

        let bookingQuery = "SELECT * FROM shop_packages_bookings WHERE id = ?";
        let bookingParams = [id];

        if (req.user.role === "shop") {
            bookingQuery += " AND shop_id = ?";
            bookingParams.push(shop_id);
        }

        const [booking] = await db.query(
            bookingQuery,
            bookingParams
        );

        if (booking.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Booking not found!"
            });
        }


        const [data] = await db.query("UPDATE shop_packages_bookings SET status ='approved'  WHERE id = ? AND shop_id = ?", [id, shop_id]);

        return res.status(200).json({
            success: true,
            message: "Booking Approved Successfully",
            data
        });

    } catch (error) {

        console.log(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export const shopPackage_bookingCancelled = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;

        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        let shop_id;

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

        let bookingQuery = "SELECT * FROM shop_packages_bookings WHERE id = ?";
        let bookingParams = [id];

        if (req.user.role === "shop") {
            bookingQuery += " AND shop_id = ?";
            bookingParams.push(shop_id);
        }

        const [booking] = await db.query(
            bookingQuery,
            bookingParams
        );

        if (booking.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Booking not found!"
            });
        }


        const [data] = await db.query("UPDATE shop_packages_bookings SET status ='cancelled'  WHERE id = ? AND shop_id = ?", [id, shop_id]);

        return res.status(200).json({
            success: true,
            message: "Booking Cancelled Successfully",
            data
        });

    } catch (error) {

        console.log(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


export const shopPackageMobileBooking = asyncHandel(async (req, res) => {
    try {
        if (req.user.role !== "user") {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const [data] = await db.query(
            `
            SELECT
                 b.id AS booking_id,
                b.user_id,
                b.shop_id,
                b.package_id,
                b.customer_name,
                b.customer_phone,

                DATE_FORMAT(
                    b.booking_date,
                    '%d-%m-%Y'
                ) AS booking_date,

                b.passenger,
                b.status,
                b.note,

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

                s.shop_name

            FROM shop_packages_bookings b

            INNER JOIN shop_packages p
                ON b.package_id = p.id

            INNER JOIN shops s
                ON b.shop_id = s.id

            WHERE b.user_id = ?

            ORDER BY b.id DESC
            `,
            [req.user.id]
        );

        return res.status(200).json({
            success: true,
            message: "Booking Success",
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
