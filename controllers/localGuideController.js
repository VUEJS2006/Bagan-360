import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import fs from "fs";
import path from "path";
// import sharp from "sharp";
import { saveCompressedImage } from "../helper/imageUpload.js";

const saveLocalGuideImage = async (file, uploadFolder) => {
    if (!file) return null;

    if (!fs.existsSync(uploadFolder)) {
        fs.mkdirSync(uploadFolder, {
            recursive: true
        });
    }

    return saveCompressedImage(file, uploadFolder, "local_guide");
};

export const localGuideCreate = asyncHandel(async (req, res) => {
    try {
        let shop_id = null;

        const {
            shop_id: bodyShopId,
            price_from,
            price_to,
            description,
            name,
            is_active = true,
            location,
            status = "available"
        } = req.body;

        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        if (req.user.role === "shop") {
            const [shops] = await db.query(
                `
                SELECT id, type
                FROM shops
                WHERE user_id = ?
                `,
                [req.user.id]
            );

            if (shops.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shops[0].type !== "local_guide") {
                return res.status(403).json({
                    success: false,
                    message: "This shop is not an Local Guide shop!"
                });
            }

            shop_id = shops[0].id;
        }

        if (req.user.role === "admin") {
            if (
                !bodyShopId ||
                !Number.isInteger(Number(bodyShopId)) ||
                Number(bodyShopId) <= 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Valid shop_id is required!"
                });
            }

            const [shops] = await db.query(
                `
                SELECT id, type
                FROM shops
                WHERE id = ?
                `,
                [Number(bodyShopId)]
            );

            if (shops.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shops[0].type !== "local_guide") {
                return res.status(400).json({
                    success: false,
                    message: "Selected shop is not an Local Guide shop!"
                });
            }

            shop_id = shops[0].id;
        }

        if (
            price_from === undefined ||
            price_from === null ||
            price_to === undefined ||
            price_to === null ||
            !name ||
            !location
        ) {
            return res.status(400).json({
                success: false,
                message: "All required fields must be provided!"
            });
        }

        const priceFrom = Number(price_from);
        const priceTo = Number(price_to);

        if (
            !Number.isFinite(priceFrom) ||
            !Number.isFinite(priceTo) ||
            priceFrom < 0 ||
            priceTo < priceFrom
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid price range!"
            });
        }

        if (!["available", "unavailable"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status!"
            });
        }

        let activeValue;

        if (
            is_active === true ||
            is_active === "true" ||
            is_active === 1 ||
            is_active === "1"
        ) {
            activeValue = 1;
        } else if (
            is_active === false ||
            is_active === "false" ||
            is_active === 0 ||
            is_active === "0"
        ) {
            activeValue = 0;
        } else {
            return res.status(400).json({
                success: false,
                message: "Invalid is_active value!"
            });
        }

        const uploadFolder = path.join(
            process.cwd(),
            "images",
            "local_guide"
        );

        const local_guide_image1 = await saveLocalGuideImage(
            req.files?.local_guide_image1?.[0],
            uploadFolder
        );

        const local_guide_image2 = await saveLocalGuideImage(
            req.files?.local_guide_image2?.[0],
            uploadFolder
        );

        const local_guide_image3 = await saveLocalGuideImage(
            req.files?.local_guide_image3?.[0],
            uploadFolder
        );

        const [data] = await db.query(
            `
            INSERT INTO local_guides
            (
                shop_id,
                price_from,
                price_to,
                description,
                name,
                local_guide_image1,
                local_guide_image2,
                local_guide_image3,
                location,
                status,
                is_active
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                shop_id,
                priceFrom,
                priceTo,
                description || null,
                name,
                local_guide_image1,
                local_guide_image2,
                local_guide_image3,
                location,
                status,
                activeValue
            ]
        );

        return res.status(201).json({
            success: true,
            message: "created successfully!",
            id: data.insertId
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export const localGuideList = asyncHandel(async (req, res) => {
    try {
        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        let query = "";
        let params = [];

        if (req.user.role === "admin") {
            query = `
                SELECT
                    l.id,
                    l.shop_id,
                    l.price_from,
                    l.price_to,
                    l.description,
                    l.name,
                    l.local_guide_image1,
                    l.local_guide_image2,
                    l.local_guide_image3,
                    l.status,
                    l.is_active,
                    l.location,
                    l.created_at,
                    l.updated_at,
                    s.shop_name,
                    s.shop_address,
                    s.shop_phone
                FROM local_guides l
                LEFT JOIN shops s
                    ON l.shop_id = s.id
                ORDER BY l.id ASC
            `;
        } else {
            const [shops] = await db.query(
                `
                SELECT id, type
                FROM shops
                WHERE user_id = ?
                `,
                [req.user.id]
            );

            if (shops.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shops[0].type !== "local_guide") {
                return res.status(403).json({
                    success: false,
                    message: "This shop is not a Local Guide shop!"
                });
            }

            query = `
                SELECT
                    l.id,
                    l.shop_id,
                    l.price_from,
                    l.price_to,
                    l.description,
                    l.name,
                    l.local_guide_image1,
                    l.local_guide_image2,
                    l.local_guide_image3,
                    l.status,
                    l.is_active,
                    l.location,
                    l.created_at,
                    l.updated_at,
                    s.shop_name,
                    s.shop_address,
                    s.shop_phone
                FROM local_guides l
                LEFT JOIN shops s
                    ON l.shop_id = s.id
                WHERE l.shop_id = ?
                ORDER BY l.id ASC
            `;

            params = [shops[0].id];
        }

        const [data] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            message: "list success!",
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

export const localGuideUpdate = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        if (!id || !Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid Local Guide id is required!"
            });
        }

        if (!["admin", "shop"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied!"
            });
        }

        const {
            price_from,
            price_to,
            description,
            name,
            is_active,
            location,
            status
        } = req.body;

        const [localGuides] = await db.query(
            `SELECT * FROM local_guides WHERE id = ?`,
            [id]
        );

        if (localGuides.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Local Guide not found!"
            });
        }

        const currentLocalGuide = localGuides[0];

        if (req.user.role === "shop") {
            const [shops] = await db.query(
                `
                SELECT id, type
                FROM shops
                WHERE user_id = ?
                `,
                [req.user.id]
            );

            if (shops.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shops[0].type !== "local_guide") {
                return res.status(403).json({
                    success: false,
                    message: "This shop is not a Local Guide shop!"
                });
            }

            if (Number(currentLocalGuide.shop_id) !== Number(shops[0].id)) {
                return res.status(403).json({
                    success: false,
                    message: "You can only update your own Local Guide!"
                });
            }
        }

        const finalPriceFrom =
            price_from !== undefined ? Number(price_from) : Number(currentLocalGuide.price_from);

        const finalPriceTo =
            price_to !== undefined ? Number(price_to) : Number(currentLocalGuide.price_to);

        if (
            !Number.isFinite(finalPriceFrom) ||
            !Number.isFinite(finalPriceTo) ||
            finalPriceFrom < 0 ||
            finalPriceTo < finalPriceFrom
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid price range!"
            });
        }

        const finalStatus = status !== undefined ? status : currentLocalGuide.status;

        if (!["available", "unavailable"].includes(finalStatus)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status!"
            });
        }

        let finalActive = currentLocalGuide.is_active;

        if (is_active !== undefined) {
            if (
                is_active === true ||
                is_active === "true" ||
                is_active === 1 ||
                is_active === "1"
            ) {
                finalActive = 1;
            } else if (
                is_active === false ||
                is_active === "false" ||
                is_active === 0 ||
                is_active === "0"
            ) {
                finalActive = 0;
            } else {
                return res.status(400).json({
                    success: false,
                    message: "Invalid is_active value!"
                });
            }
        }

        const uploadFolder = path.join(
            process.cwd(),
            "images",
            "local_guide"
        );

        const imageFields = [
            "local_guide_image1",
            "local_guide_image2",
            "local_guide_image3"
        ];

        const updatedImages = {
            local_guide_image1: currentLocalGuide.local_guide_image1,
            local_guide_image2: currentLocalGuide.local_guide_image2,
            local_guide_image3: currentLocalGuide.local_guide_image3
        };

        const oldImages = [];

        for (const field of imageFields) {
            const file = req.files?.[field]?.[0];

            if (file) {
                const newImage = await saveLocalGuideImage(
                    file,
                    uploadFolder
                );

                if (updatedImages[field]) {
                    oldImages.push(updatedImages[field]);
                }

                updatedImages[field] = newImage;
            }
        }

        const [data] = await db.query(
            `
            UPDATE local_guides SET
                price_from = ?,
                price_to = ?,
                description = ?,
                name = ?,
                location = ?,
                local_guide_image1 = ?,
                local_guide_image2 = ?,
                local_guide_image3 = ?,
                status = ?,
                is_active = ?
            WHERE id = ?
            `,
            [
                finalPriceFrom,
                finalPriceTo,
                description !== undefined ? description : currentLocalGuide.description,
                name !== undefined ? name : currentLocalGuide.name,
                location !== undefined ? location : currentLocalGuide.location,
                updatedImages.local_guide_image1,
                updatedImages.local_guide_image2,
                updatedImages.local_guide_image3,
                finalStatus,
                finalActive,
                id
            ]
        );

        for (const oldImage of oldImages) {
            const oldImagePath = path.join(process.cwd(), oldImage);

            if (fs.existsSync(oldImagePath)) {
                fs.unlinkSync(oldImagePath);
            }
        }

        return res.status(200).json({
            success: true,
            message: "Local Guide updated successfully!",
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

// export const localGuideShopDetails = asyncHandel(async (req, res) => {
//     try {

//         const { id } = req.params;

//         // ID VALIDATION
//         if (!id || !Number.isInteger(Number(id)) || Number(id) <= 0) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Invalid Local Guide Shop ID!"
//             });
//         }

//         // SHOP DETAILS
//         const [shop] = await db.query(
//             `
//             SELECT
//                 s.id AS shop_id,
//                 s.shop_name,
//                 s.shop_phone,
//                 s.shop_address,
//                 s.location AS shop_location,
//                 s.user_id,
//                 s.status,
//                 s.is_active,
//                 u.image AS user_image

//             FROM shops s

//             INNER JOIN users u
//                 ON s.user_id = u.id

//             WHERE s.id = ?
//             AND s.type = 'local_guide'
//             AND s.status = 'approved'
//             AND s.is_active = 1
//             `,
//             [Number(id)]
//         );

//         if (shop.length === 0) {
//             return res.status(404).json({
//                 success: false,
//                 message: "Local Guide shop not found!"
//             });
//         }

//         const [localGuides] = await db.query(
//             `
//             SELECT
//                 l.id,
//                 l.shop_id,
//                 l.price_from,
//                 l.price_to,
//                 l.description,
//                 l.name,
//                 l.local_guide_image1,
//                 l.local_guide_image2,
//                 l.local_guide_image3,
//                 l.status,
//                 l.is_active,
//                 l.location

//             FROM local_guides l

//             WHERE l.shop_id = ?
//             AND l.is_active = 1

//             ORDER BY l.id ASC
//             `,
//             [Number(id)]
//         );

//         const localGuideData = localGuides.map(item => ({
//             id: item.id,
//             shop_id: item.shop_id,
//             name: item.name,
//             price_from: item.price_from,
//             price_to: item.price_to,
//             description: item.description,
//             local_guide_image1: item.local_guide_image1,
//             local_guide_image2: item.local_guide_image2,
//             local_guide_image3: item.local_guide_image3,
//             status: item.status,
//             is_active: Boolean(item.is_active),
//             location: item.location
//         }));

//         return res.status(200).json({
//             success: true,
//             message: "Local Guide Shop Details Success",
//             count: localGuideData.length,
//             data: {
//                 shop: {
//                     shop_id: shop[0].shop_id,
//                     shop_name: shop[0].shop_name,
//                     shop_phone: shop[0].shop_phone,
//                     shop_address: shop[0].shop_address,
//                     shop_location: shop[0].shop_location,
//                     user_id: shop[0].user_id,
//                     user_image: shop[0].user_image,
//                     status: shop[0].status,
//                     is_active: Boolean(shop[0].is_active)
//                 },
//                 local_guides: localGuideData
//             }
//         });

//     } catch (error) {

//         console.log(error);

//         return res.status(500).json({
//             success: false,
//             message: error.message
//         });
//     }
// });


export const localGuideDetails = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        if (!id || !Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid Local Guide id is required!"
            });
        }

        const [data] = await db.query(
            `
            SELECT
                l.id,
                l.shop_id,
                l.name,
                l.price_from,
                l.price_to,
                l.description,
                l.location,
                l.status,
                l.is_active,
                l.local_guide_image1,
                l.local_guide_image2,
                l.local_guide_image3,

                s.shop_name,
                s.shop_phone,
                s.shop_address,
                s.location AS shop_location

            FROM local_guides l

            INNER JOIN shops s
                ON l.shop_id = s.id

            WHERE l.id = ?
            AND s.status = 'approved'
            AND s.type = 'local_guide'
            AND l.is_active = 1
            `,
            [Number(id)]
        );

        if (data.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Local Guide not found!"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Local Guide Detail Success",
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

export const localGuideDelete = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        if (!id || !Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid Local Guide id is required!"
            });
        }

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
                SELECT id, type
                FROM shops
                WHERE user_id = ?
                `,
                [req.user.id]
            );

            if (shops.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            if (shops[0].type !== "local_guide") {
                return res.status(403).json({
                    success: false,
                    message: "This shop is not a Local Guide shop!"
                });
            }

            shop_id = shops[0].id;
        }

        let query = `
            SELECT
                id,
                shop_id,
                local_guide_image1,
                local_guide_image2,
                local_guide_image3
            FROM local_guides
            WHERE id = ?
        `;

        const params = [id];

        if (req.user.role === "shop") {
            query += ` AND shop_id = ?`;
            params.push(shop_id);
        }

        const [localGuides] = await db.query(query, params);

        if (localGuides.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Local Guide not found!"
            });
        }

        const currentLocalGuide = localGuides[0];

        await db.query(
            `DELETE FROM local_guides WHERE id = ?`,
            [id]
        );

        const images = [
            currentLocalGuide.local_guide_image1,
            currentLocalGuide.local_guide_image2,
            currentLocalGuide.local_guide_image3
        ];

        for (const image of images) {
            if (image) {
                const imagePath = path.join(process.cwd(), image);

                if (fs.existsSync(imagePath)) {
                    fs.unlinkSync(imagePath);
                }
            }
        }

        return res.status(200).json({
            success: true,
            message: "Local Guide deleted successfully!"
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export const localGuideMobile = asyncHandel(async (req, res) => {
    try {

        if (req.user.role !== "user") {
            return req.status(400).json({
                message: "Access Daniel",
                success: false
            })
        }

        const [data] = await db.query(
            `
              SELECT
                l.id,
                l.shop_id,
                l.price_from,
                l.price_to,
                l.description,
                l.name,
                l.local_guide_image1,
                l.local_guide_image2,
                l.local_guide_image3,
                l.status,
                l.is_active,
                l.location

            FROM local_guides l

            WHERE l.shop_id = ?
            AND l.is_active = 1
            ORDER BY l.id ASC

            `
        )
        return res.status(200).json({
            message: "Mobile Data List Success",
            success: true,
            data,
            count: data.length
        })

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
})

// export const localGuideShopList = asyncHandel(async (req, res) => {
//     try {
//         let query = "";
//         let params = [];

//         if (req.user.role === "admin") {
//             query = `
//                 SELECT
//                     s.id,
//                     s.shop_name,
//                     s.shop_address,
//                     s.location,
//                     s.shop_phone,
//                     s.status,
//                     s.is_active,
//                     s.type,
//                     s.user_id,
//                     s.order_num,
//                     u.image
//                 FROM shops s
//                 INNER JOIN users u ON s.user_id = u.id
//                 WHERE s.type = 'local_guide'
//                 ORDER BY
//                     CASE WHEN s.order_num = 0 THEN 1 ELSE 0 END ASC,
//                     s.order_num ASC,
//                     s.id ASC
//             `;
//         }

//         else if (req.user.role === "shop") {
//             const [shop] = await db.query(
//                 `
//                 SELECT id, type
//                 FROM shops
//                 WHERE user_id = ?
//                 AND type = 'local_guide'
//                 `,
//                 [req.user.id]
//             );

//             if (shop.length === 0) {
//                 return res.status(404).json({
//                     success: false,
//                     message: "Local Guide shop not found!"
//                 });
//             }

//             query = `
//                 SELECT
//                     s.id,
//                     s.shop_name,
//                     s.shop_address,
//                     s.location,
//                     s.shop_phone,
//                     s.status,
//                     s.is_active,
//                     s.type,
//                     s.user_id,
//                     s.order_num,
//                     u.image
//                 FROM shops s
//                 INNER JOIN users u ON s.user_id = u.id
//                 WHERE s.id = ?
//                 AND s.type = 'local_guide'
//                 ORDER BY
//                     CASE WHEN s.order_num = 0 THEN 1 ELSE 0 END ASC,
//                     s.order_num ASC,
//                     s.id ASC
//             `;

//             params = [shop[0].id];
//         }

//         else if (req.user.role === "user") {
//             query = `
//                 SELECT
//                     s.id,
//                     s.shop_name,
//                     s.shop_address,
//                     s.shop_phone,
//                     s.location,
//                     s.status,
//                     s.is_active,
//                     s.type,
//                     s.order_num,
//                     s.user_id,
//                     u.image
//                 FROM shops s
//                 INNER JOIN users u ON s.user_id = u.id
//                 WHERE s.type = 'local_guide'
//                 AND s.status = 'approved'
//                 AND s.is_active = 1
//                 ORDER BY
//                     CASE WHEN s.order_num = 0 THEN 1 ELSE 0 END ASC,
//                     s.order_num ASC,
//                     s.id ASC
//             `;
//         }

//         else {
//             return res.status(403).json({
//                 success: false,
//                 message: "Access denied!"
//             });
//         }

//         const [data] = await db.query(query, params);

//         return res.status(200).json({
//             success: true,
//             message: "Local Guide Shop List Success!",
//             count: data.length,
//             data
//         });

//     } catch (error) {
//         console.log(error);

//         return res.status(500).json({
//             success: false,
//             message: error.message
//         });
//     }
// });

