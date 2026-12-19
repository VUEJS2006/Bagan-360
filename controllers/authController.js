import db from "../config/db.js"
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import fs from "fs"
import path from "path"
// import sharp from "sharp";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import { generateOTP } from "../helper/generatorOTP.js";
import { sendMail, sentOTP } from "../helper/mail.js";
import { saveCompressedImage } from "../helper/imageUpload.js";

// User
export const register = asyncHandel(async (req, res) => {
    try {
        const { username, email, password, gender, township, region, phone, address, app_version } = req.body;

        if (!username || !email || !password || !phone || !gender) {
            return res.status(401).json({
                message: 'All field are required!',
                success: false
            })
        }

        const [checkUser] = await db.query("SELECT *  FROM users WHERE email = ?", [email]);
        if (checkUser.length > 0) {
            return res.status(401).json({
                message: 'Email Already Exists!',
                success: false
            })
        }

        const otp = generateOTP()

        await db.query("DELETE FROM otp_codes WHERE email = ?", [email]);
        await db.query("INSERT INTO otp_codes (email,otp,expires_at) VALUES (?,?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))", [email, otp]);
        await sentOTP(email, otp);

        const generateToken = jwt.sign(
            {
                username,
                email,
                gender,
                phone,
                password,
                township,
                region,
                address,
                membership_type: "normal",
                app_version: app_version ?? null,
                role: "user"

            },
            process.env.JWT_SECRET,
            { expiresIn: "15m" }
        );
        res.status(200).json({
            message: "OTP sent successfully",
            success: true,
            token: generateToken,
        });
    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})

export const verifyOTP = asyncHandel(async (req, res) => {
    let connection;

    try {
        const { email, otp, token } = req.body;
        if (!email || !otp || !token) {
            return res.status(400).json({
                message: 'All field are required!',
                success: false
            })
        }

        let user;
        try {
            user = jwt.verify(token, process.env.JWT_SECRET);
        } catch (error) {
            return res.status(400).json({
                message: "Token expired or invalid",
                success: false
            });
        }

        if (user.email !== email || user.role !== "user") {
            return res.status(400).json({
                message: "Invalid registration token",
                success: false
            });
        }

        const hashPassword = await bcrypt.hash(user.password, 12);

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [checkOTP] = await connection.query(
            `SELECT email
             FROM otp_codes
             WHERE email = ? AND otp = ? AND expires_at > NOW()
             FOR UPDATE`,
            [email, otp]
        );

        if (checkOTP.length === 0) {
            await connection.rollback();
            return res.status(400).json({
                message: "Invalid or expired OTP",
                success: false
            });
        }

        const [existingUser] = await connection.query(
            "SELECT id FROM users WHERE email = ?",
            [email]
        );
        if (existingUser.length > 0) {
            await connection.rollback();
            return res.status(400).json({
                message: "Email Already Exists!",
                success: false
            });
        }

        await connection.query("INSERT INTO users (username,email,password,gender,phone,address,region,township,role,app_version,membership_type) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            [
                user.username,
                user.email,
                hashPassword,
                user.gender,
                user.phone,
                user.address,
                user.region,
                user.township,
                user.role,
                user.app_version ?? null,
                user.membership_type || "normal"

            ]
        );

        await connection.query("DELETE FROM otp_codes WHERE email = ?", [email]);
        await connection.commit();

        try {
            await sendMail(
                email,
                "Account Registration Successfully",
                `<h3>please sign in to my Bagan 360 App</h3>`
            );
        } catch (mailError) {
            console.log("Registration email failed:", mailError);
        }

        res.status(201).json({
            message: "Register Success",
            success: true,
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    } finally {
        if (connection) {
            connection.release();
        }
    }
})


export const login = asyncHandel(async (req, res) => {
    try {

        const {
            email,
            password,
            login_type
        } = req.body;

        if (!email || !password || !login_type) {
            return res.status(400).json({
                success: false,
                message: "Email, password and login type are required!"
            });
        }

        if (!["user", "shop", "admin"].includes(login_type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid login type!"
            });
        }

        const [userdata] = await db.query(
            `
            SELECT *
            FROM users
            WHERE email = ?
            `,
            [email]
        );

        const user = userdata[0];

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Email or password is incorrect!"
            });
        }

        if (!user.password) {
            return res.status(401).json({
                success: false,
                message: "Email or password is incorrect!"
            });
        }

        const MatchPassword = await bcrypt.compare(
            password,
            user.password
        );

        if (!MatchPassword) {
            return res.status(401).json({
                success: false,
                message: "Email or password is incorrect!"
            });
        }

        if (user.role !== login_type) {

            if (
                user.role === "user" &&
                login_type === "shop"
            ) {
                return res.status(403).json({
                    success: false,
                    message: "This account is a user account. Please use User Login."
                });
            }

            if (
                user.role === "shop" &&
                login_type === "user"
            ) {
                return res.status(403).json({
                    success: false,
                    message: "This account is a shop account. Please use Shop Login."
                });
            }

            if (
                user.role === "user" &&
                login_type === "admin"
            ) {
                return res.status(403).json({
                    success: false,
                    message: "This account is not an admin account."
                });
            }

            if (
                user.role === "shop" &&
                login_type === "admin"
            ) {
                return res.status(403).json({
                    success: false,
                    message: "This account is not an admin account."
                });
            }

            if (
                user.role === "admin" &&
                login_type === "user"
            ) {
                return res.status(403).json({
                    success: false,
                    message: "This account is an admin account. Please use Admin Login."
                });
            }

            if (
                user.role === "admin" &&
                login_type === "shop"
            ) {
                return res.status(403).json({
                    success: false,
                    message: "This account is an admin account. Please use Admin Login."
                });
            }

            return res.status(403).json({
                success: false,
                message: "Invalid account type!"
            });
        }

        let shop = null;

        if (user.role === "shop") {

            const [shops] = await db.query(
                `
                SELECT *
                FROM shops
                WHERE user_id = ?
                `,
                [user.id]
            );

            if (shops.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Shop not found!"
                });
            }

            shop = shops[0];

            if (shop.status === "pending") {
                return res.status(403).json({
                    success: false,
                    message: "Your shop is waiting for admin approval."
                });
            }

            if (shop.status === "cancelled") {
                return res.status(403).json({
                    success: false,
                    message: "Your shop account has been cancelled."
                });
            }


        }

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                role: user.role,
                membership_type: user.membership_type || "normal"
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "7d"
            }
        );

        res.cookie(
            "access_token",
            token,
            {
                httpOnly: true,
                sameSite: "lax",
                maxAge: 7 * 24 * 60 * 60 * 1000
            }
        );

        return res.status(200).json({
            success: true,
            message: "Login successful!",
            token,
            user: {
                id: user.id,
                name: user.username,
                email: user.email,
                phone: user.phone,
                role: user.role,
                region: user.region,
                township: user.township,
                address: user.address,
                image: user.image,
                app_version: user.app_version,
                membership_type: user.membership_type || "normal"
            },
            shop: shop
                ? {
                    id: shop.id,
                    type: shop.type,
                    shop_name: shop.shop_name,
                    shop_phone: shop.shop_phone,
                    shop_address: shop.shop_address,
                    image: shop.image,
                    status: shop.status,
                    location: shop.location,
                    is_active: shop.is_active,
                    is_paid: shop.is_paid
                }
                : null
        });

    } catch (error) {

        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export const logout = asyncHandel(async (req, res) => {
    try {
        res.clearCookie('token', {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
        })
        return res.status(200).json({
            message: "Logout successful",
            success: true
        });
    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})

export const userList = asyncHandel(async (req, res) => {
    try {

        const [data] = await db.query("SELECT * FROM users ORDER BY id DESC");
        return res.status(200).json({
            success: true,
            data
        })

    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})

export const roleUpdate = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;
        const { role } = req.body;
        const [roleCheck] = await db.query("SELECT * FROM users WHERE id = ?", [id]);
        if (roleCheck.length === 0) {
            return res.status(401).json({
                message: "User not found!",
                success: false
            })
        }

        const [data] = await db.query("UPDATE users SET role = ? WHERE id = ?", [role, id]);
        return res.status(200).json({
            message: "Role Update Success!",
            success: true
        })

    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})

export const userProfile = asyncHandel(async (req, res) => {
    try {

        const userId = req.user.id;
        const [userProfile] = await db.query("SELECT id,username,email,phone,gender,region,township,address,image FROM users WHERE id = ?", [userId])
        res.status(200).json({
            success: true,
            data: userProfile[0]
        });
    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})



export const userChangePassword = asyncHandel(async (req, res) => {
    try {
        if (req.user.role !== "user") {
            return res.status(403).json({
                success: false,
                message: "Only user account can change password!"
            });
        }

        const userId = req.user.id;
        const { CurrentPassword, NewPassword, ConfirmPassword } = req.body || {};

        if (!CurrentPassword || !NewPassword || !ConfirmPassword) {
            return res.status(400).json({
                success: false,
                message: "All fields are required!"
            });
        }

        const [checkUser] = await db.query(
            "SELECT * FROM users WHERE id = ? AND role = 'user'",
            [userId]
        );

        if (checkUser.length === 0) {
            return res.status(401).json({
                message: "User is not found!",
                success: false
            });
        }

        const isMatch = await bcrypt.compare(
            CurrentPassword,
            checkUser[0].password
        );

        if (!isMatch) {
            return res.status(401).json({
                message: "Current password is incorrect!",
                success: false
            });
        }

        if (NewPassword !== ConfirmPassword) {
            return res.status(400).json({
                message: "New password and confirm password do not match!",
                success: false
            });
        }

        if (CurrentPassword === NewPassword) {
            return res.status(400).json({
                message: "New password cannot be same as old password!",
                success: false
            });
        }

        const hashPassword = await bcrypt.hash(NewPassword, 12);

        await db.query(
            "UPDATE users SET password = ? WHERE id = ? AND role = 'user'",
            [hashPassword, userId]
        );

        return res.status(200).json({
            message: "User Password Changed Successfully",
            success: true
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message,
            success: false
        });
    }
});

export const AccountDelete = asyncHandel(async (req, res) => {
    try {

        const userID = req.user.id;
        const { email, text, password } = req.body;

        const [checkUser] = await db.query("SELECT * FROM users WHERE id = ?", [userID]);

        if (checkUser.length === 0) {
            return res.status(401).json({
                message: "User is not found!",
                success: false
            })
        }

        if (email !== checkUser[0].email) {
            return res.status(401).json({
                message: "Email Invalid!",
                success: false
            })
        }

        const isMatch = await bcrypt.compare(password, checkUser[0].password);
        if (!isMatch) {
            return res.status(401).json({
                message: "Password Does not match!",
                success: false
            })
        }

        if (text !== "DELETE") {
            return res.status(401).json({
                message: "Please Write DELETE!",
                success: false
            })
        }

        const [data] = await db.query("DELETE FROM users WHERE id = ?", [userID]);

        if (checkUser[0].image) {
            const imagePath = path.join(process.cwd(), checkUser[0].image);

            if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
            }
        }

        res.status(200).json({
            success: true,
            message: "User Account Deleted Successfully!",
            data: { data }
        });

    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})


// Shop
export const shopRegister = asyncHandel(async (req, res) => {
    try {

        const {
            username,
            email,
            password,
            address,
            township,
            region,

            shop_name,
            shop_address,
            shop_phone,
            location,
            nrc,
            type,
            tax,
            app_version
        } = req.body


        if (
            !username || !location || !email || !password || !shop_name || !shop_address || !shop_phone || !type || !tax) {
            return res.status(400).json({
                success: false,
                message: "All fields are required!"
            });
        }

        const [checkEmail] = await db.query("SELECT * FROM users WHERE  email = ?", [email]);
        if (checkEmail.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Email is Already Exists!"
            });
        }

        const otp = generateOTP();
        await db.query(
            "DELETE FROM otp_codes WHERE email = ?",
            [email]
        );

        await db.query(
            `INSERT INTO otp_codes
            (email, otp, expires_at)
            VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
            [email, otp]
        );


        await sentOTP(email, otp)
        const generateToken = jwt.sign({
            username,
            email,
            password,
            address,
            township,
            region,
            shop_name,
            location,
            shop_address,
            shop_phone,
            nrc,
            type,
            role: "shop",

            tax,
            app_version: app_version ?? null
        }, process.env.JWT_SECRET, { expiresIn: "15m" })

        return res.status(200).json({
            success: true,
            message: "OTP sent successfully",
            token: generateToken
        });

    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})


export const shopVerifyOTP = asyncHandel(async (req, res) => {
    let connection;

    try {
        const { email, otp, token } = req.body;

        if (!email || !otp || !token) {
            return res.status(400).json({
                success: false,
                message: "All fields are required!"
            });
        }

        let user;

        try {
            user = jwt.verify(token, process.env.JWT_SECRET);
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: "Token expired or invalid!"
            });
        }

        if (user.email !== email || user.role !== "shop") {
            return res.status(400).json({
                success: false,
                message: "Invalid registration token!"
            });
        }

        const hashPassword = await bcrypt.hash(user.password, 12);

        connection = await db.getConnection();

        await connection.beginTransaction();

        const [CheckOTP] = await connection.query(
            `
            SELECT *
            FROM otp_codes
            WHERE email = ?
            AND otp = ?
            AND expires_at > NOW()
            FOR UPDATE
            `,
            [email, otp]
        );

        if (CheckOTP.length === 0) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Invalid or expired OTP"
            });
        }

        const [checkEmail] = await connection.query(
            "SELECT id FROM users WHERE email = ?",
            [email]
        );

        if (checkEmail.length > 0) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Email is Already Exists!"
            });
        }

        const [userResult] = await connection.query(
            `
            INSERT INTO users
            (
                username,
                email,
                password,
                address,
                region,
                township,
                role,
                app_version
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                user.username,
                user.email,
                hashPassword,
                user.address,
                user.region,
                user.township,
                "shop",
                user.app_version ?? null
            ]
        );

        const userId = userResult.insertId;

        await connection.query(
            `
            INSERT INTO shops
            (
                user_id,
                shop_name,
                location,
                shop_address,
                shop_phone,
                nrc,
                type,
                tax
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                userId,
                user.shop_name,
                user.location,
                user.shop_address,
                user.shop_phone,
                user.nrc,
                user.type,
                user.tax
            ]
        );

        await connection.query(
            "DELETE FROM otp_codes WHERE email = ?",
            [email]
        );

        await connection.commit();

        try {
            await sendMail(
                email,
                "Shop Registration Successfully",
                `
                    <h3>Shop Registration Successfully</h3>
                    <p>သင့်ဆိုင်အား အကောင့်ဖွင့်ခြင်း အောင်မြင်ပါသည်။</p>
                    <p>ကျေးဇူးပြု၍ စောင့်ပေးပါ။ သင့်အကောင့်အား Admin မှ စစ်ဆေးနေပါသည်။</p>
                `
            );
        } catch (mailError) {
            console.log("Registration email failed:", mailError);
        }

        return res.status(201).json({
            success: true,
            message: "Shop register successfully wait for admin approved!"
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
});


export const shopApproved = asyncHandel(async (req, res) => {
    try {
        const { id } = req.params;

        const [checkShop] = await db.query(
            `SELECT
                s.id,
                s.user_id,
                s.shop_name,
                s.status,
                u.username,
                u.email
             FROM shops s
             JOIN users u ON s.user_id = u.id
             WHERE s.id = ?`,
            [id]
        );

        // Shop ရှိ၊ မရှိ စစ်မယ်
        if (checkShop.length === 0) {
            return res.status(404).json({
                message: "Shop not found!",
                success: false
            });
        }

        const shop = checkShop[0];

        // Shop status ကို approved ပြောင်းမယ်
        const [data] = await db.query(
            "UPDATE shops SET status = 'approved' WHERE id = ?",
            [id]
        );

        // Shop email ကို ပို့မယ်
        await sendMail(
            shop.email,
            "Shop Account Approved",
            `<h3>Hello ${shop.shop_name}, သင့်အကောင့်အား အတည်ပြုပြီးပါပြီ။</h3>`
        );

        return res.status(200).json({
            success: true,
            message: "Shop approved successfully",
            data
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message,
            success: false
        });
    }
});

export const shopCancel = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;

        const [checkShop] = await db.query(
            `SELECT
                s.id,
                s.user_id,
                s.shop_name,
                s.status,
                u.username,
                u.email
             FROM shops s
             JOIN users u
                ON s.user_id = u.id
             WHERE s.id = ?`,
            [id]
        );
        if (checkShop.length === 0) {
            return res.status(404).json({
                message: "Shop not found!",
                success: false
            });
        }

        const shop = checkShop[0]

        const [data] = await db.query("UPDATE shops SET status = 'cancelled' WHERE id = ?", [id]);

        await sendMail(
            shop.email,
            "Shop Account Update",
            `<h3>Hello ${shop.shop_name}, သင့်အကောက်အား လက်မခံပါ ငြင်းပယ်လိက်ပါသည်။ </h3>`
        )
        res.status(200).json({
            success: true,
            message: "User Cancelled successfully",
            data
        });



    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})

export const shopList = asyncHandel(async (req, res) => {
    try {

        const [data] = await db.query("SELECT * FROM shops ORDER BY id DESC");
        return res.status(200).json({
            success: true,
            data
        })

    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})

export const userProfileEdit = asyncHandel(async (req, res) => {
    try {
        const userId = req.user.id;
        const { username, email, region, township, phone, address } = req.body;

        const [checkUser] = await db.query("SELECT * FROM users WHERE id = ?", [userId]);
        if (checkUser.length === 0) {
            return res.status(401).json({
                message: "User is not authenticated!",
                success: false
            })
        }

        let newImageUpdate = checkUser[0].image;
        if (req.file) {
            const uploadFolder = path.join(process.cwd(), "images", "authentication");
            if (!fs.existsSync(uploadFolder)) {
                fs.mkdirSync(uploadFolder, { recursive: true })
            }
            // const fileName = `${uuid()}.webp`;
            // const savePath = path.join(uploadFolder, fileName);
            // await sharp(req.file.buffer)
            //     .resize({
            //         width: 1920,
            //         withoutEnlargement: true
            //     })
            //     .webp({
            //         quality: 90
            //     })
            //     .toFile(savePath);
            newImageUpdate = await saveCompressedImage(
                req.file,
                uploadFolder,
                "authentication"
            );

        }
        const [data] = await db.query("UPDATE users SET username = ?,email = ?,phone = ? ,address = ?,region = ?,township = ?,image = ? WHERE id = ?",
            [username || checkUser[0].username,
            email || checkUser[0].email,
            phone || checkUser[0].phone,
            address || checkUser[0].address,
            region || checkUser[0].region,
            township || checkUser[0].township,
                newImageUpdate,
                userId
            ]
        );

        if (req.file && checkUser[0].image) {
            const oldPath = path.join(process.cwd(), checkUser[0].image);

            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }

        return res.status(200).json({
            message: "Profile updated successfully",
            success: true,
        });


    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})

export const shopProfileUpdate = asyncHandel(async (req, res) => {
    try {

        const userId = req.user.id;
        const { shop_name, location, shop_address, shop_phone, email, nrc, type, township, region } = req.body;
        const [users] = await db.query("SELECT * FROM users WHERE id = ?", [userId]);
        if (users.length === 0) {
            return res.status(401).json({
                message: "User is not authenticated!",
                success: false
            })
        }
        const [shops] = await db.query(
            `
            SELECT
                id,
                user_id,
                shop_name,
                location,
                shop_address,
                shop_phone,
                nrc,
                type
            FROM shops
            WHERE user_id = ?
            `,
            [userId]
        );

        if (shops.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Shop not found!"
            });
        }
        let updateProfileImage = users[0].image;
        if (req.file) {
            const uploadFolder = path.join(process.cwd(), "images", "authentication")
            if (!fs.existsSync(uploadFolder)) {
                fs.mkdirSync(uploadFolder, { recursive: true })
            }
            // const fileName = `${uuid()}.webp`;
            // const savePath = path.join(uploadFolder, fileName)
            // await sharp(req.file.buffer)
            //     .resize({
            //         width: 1920,
            //         withoutEnlargement: true
            //     })
            //     .webp({
            //         quality: 90
            //     })
            //     .toFile(savePath);
            updateProfileImage = await saveCompressedImage(
                req.file,
                uploadFolder,
                "authentication"
            );
        }
        const [data] = await db.query(
            `
            UPDATE users SET 
            email = ?,
            township = ?,
            region = ?,
            image = ?
            WHERE id = ?

            `,
            [
                email || users[0].email,
                township || users[0].township,
                region || users[0].region,
                updateProfileImage,
                userId
            ]
        );

        if (req.file && users[0].image) {
            const oldPath = path.join(process.cwd(), users[0].image);

            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }

        await db.query(
            `
            UPDATE shops SET
            shop_name =?,
            shop_address = ?,
            shop_phone = ?,
            nrc = ?,
            type = ?,
            location = ?


            WHERE user_id = ?
            `,
            [
                shop_name || shops[0].shop_name,
                shop_address || shops[0].shop_address,
                shop_phone || shops[0].shop_phone,
                nrc || shops[0].nrc,
                type || shops[0].type,
                location || shops[0].location,
                userId
            ]
        );

        return res.status(200).json({
            message: "Shop Profile updated successfully",
            success: true,
        });

    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})

export const shopProfile = asyncHandel(async (req, res) => {
    try {

        const userId = req.user.id;
        const [users] = await db.query("SELECT * FROM users WHERE id = ?", [userId]);
        if (users.length === 0) {
            return res.status(401).json({
                message: "User is not authenticated!",
                success: false
            })
        }

        const [data] = await db.query(
            `
            SELECT
                s.id AS shop_id,
                s.shop_name,
                s.user_id,
                s.shop_address,
                s.shop_phone,
                s.location,
                s.nrc,
                s.type,
                s.status,
                s.tax,
                s.is_paid,
                s.is_active,

                u.email,
                u.township,
                u.region,
                u.image

            FROM shops s

            LEFT JOIN users u
                ON s.user_id = u.id

            WHERE s.user_id = ?
            `,
            [userId]
        );
        if (data.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Shop not found!"
            });
        }
        res.status(200).json({
            success: true,
            message: "User Profile Success",
            data
        });

    } catch (error) {
        console.log(error)
        return res.status(500).json({
            message: error.message,
            success: false
        })
    }
})

export const userDelete = asyncHandel(async (req, res) => {

    try {

        const { id } = req.params;

        const [users] = await db.query(
            "SELECT * FROM users WHERE id = ?",
            [id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                message: "User not found!",
                success: false
            });
        }



        await db.query(
            "DELETE FROM shops WHERE user_id = ?",
            [id]
        );


        await db.query(
            "DELETE FROM users WHERE id = ?",
            [id]
        );

        if (users[0].image) {
            const oldPath = path.join(process.cwd(), users[0].image);

            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }

        return res.status(200).json({
            success: true,
            message: "User deleted successfully"
        });

    } catch (error) {

        console.log(error);

        return res.status(500).json({
            message: error.message,
            success: false
        });
    }
});

export const shopActivate = asyncHandel(async (req, res) => {
    try {

        const userId = req.user.id;
        const [users] = await db.query(
            `
            SELECT id, role
            FROM users
            WHERE id = ?
            `,
            [userId]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: "User is not authenticated!",
                success: false
            });
        }
        const [shop] = await db.query(
            `
            SELECT
                id,
                user_id,
                shop_name,
                type,
                status,
                is_active
            FROM shops
            WHERE user_id = ?
            `,
            [userId]
        );

        if (shop.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Shop not found!"
            });
        }

        const { is_active } = req.body;

        if (typeof is_active !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "is_active must be true or false!"
            });
        }

        const [data] = await db.query(
            `
            UPDATE shops SET is_active = ?
            WHERE id = ?
            `,
            [
                is_active,
                shop[0].id
            ]
        );
        return res.status(200).json({
            success: true,
            message: "shop Activate Success!"
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            message: error.message,
            success: false
        });
    }
})

export const shopChangePassword = asyncHandel(async (req, res) => {
    try {
        if (req.user.role !== "shop") {
            return res.status(403).json({
                success: false,
                message: "Only shop account can change password!"
            });
        }

        const userId = req.user.id;
        const { CurrentPassword, NewPassword, ConfirmPassword } = req.body || {};

        if (!CurrentPassword || !NewPassword || !ConfirmPassword) {
            return res.status(400).json({
                success: false,
                message: "All fields are required!"
            });
        }

        const [checkUser] = await db.query(
            "SELECT * FROM users WHERE id = ? AND role = 'shop'",
            [userId]
        );

        if (checkUser.length === 0) {
            return res.status(401).json({
                message: "Shop is not found!",
                success: false
            });
        }

        const isMatch = await bcrypt.compare(
            CurrentPassword,
            checkUser[0].password
        );

        if (!isMatch) {
            return res.status(401).json({
                message: "Current password is incorrect!",
                success: false
            });
        }

        if (NewPassword !== ConfirmPassword) {
            return res.status(400).json({
                message: "New password and confirm password do not match!",
                success: false
            });
        }

        if (CurrentPassword === NewPassword) {
            return res.status(400).json({
                message: "New password cannot be same as old password!",
                success: false
            });
        }

        const hashPassword = await bcrypt.hash(NewPassword, 12);

        await db.query(
            "UPDATE users SET password = ? WHERE id = ? AND role = 'shop'",
            [hashPassword, userId]
        );

        return res.status(200).json({
            message: "Shop Password Changed Successfully",
            success: true
        });

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message,
            success: false
        });
    }
});

export const shopAccountDelete = asyncHandel(async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        if (req.user.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Access denied! Admin only."
            });
        }

        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid shop ID!"
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        const [shops] = await connection.query(
            `
            SELECT id, user_id, shop_name
            FROM shops
            WHERE id = ?
            FOR UPDATE
            `,
            [id]
        );

        if (shops.length === 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Shop not found!"
            });
        }

        const shop = shops[0];
        const userId = shop.user_id;

        const [users] = await connection.query(
            "SELECT image FROM users WHERE id = ? FOR UPDATE",
            [userId]
        );

        if (users.length === 0) {
            throw new Error("Shop User not found!");
        }

        await connection.query(
            `
            DELETE tp
            FROM thonebane_prices tp
            INNER JOIN thonebanes t ON tp.thonebane_id = t.id
            WHERE t.shop_id = ?
            `,
            [id]
        );

        const [deletedShop] = await connection.query(
            "DELETE FROM shops WHERE id = ?",
            [id]
        );

        if (deletedShop.affectedRows === 0) {
            throw new Error("Shop Delete Failed!");
        }

        const [deletedUser] = await connection.query(
            `
            DELETE FROM users
            WHERE id = ? AND role = 'shop'
            `,
            [userId]
        );

        if (deletedUser.affectedRows === 0) {
            throw new Error("Shop User Delete Failed!");
        }

        await connection.commit();
        transactionStarted = false;

        if (users[0].image) {
            const imagePath = path.join(process.cwd(), users[0].image);

            if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
            }
        }

        return res.status(200).json({
            success: true,
            message: "Shop Account Delete Success!",
            data: {
                shop_id: id,
                user_id: userId,
                shop_name: shop.shop_name
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
});

export const shopOrderUpdate = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;
        const { order_num } = req.body;

        if (!id) {
            return res.status(400).json({
                message: "Id Required",
                message: false
            })
        }
        const [shops] = await db.query(
            `
            SELECT id, type
            FROM shops
            WHERE id = ?
            `,
            [id]
        );
        if (shops.length === 0) {
            return res.status(404).json({
                message: "User not found",
                message: false
            })
        }
        const shop = shops[0];

        const [data] = await db.query(
            `
            UPDATE shops
            SET order_num = ?
            WHERE id = ?
            AND type = ?
            `,
            [Number(order_num), id, shop.type]
        );
        return res.status(200).json({
            message: "Ordering Success",
            success: true,
            data
        })


    } catch (error) {
        console.log(error);
        return res.status(500).json({
            message: error.message,
            success: false
        });
    }
})