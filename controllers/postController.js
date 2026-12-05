import db from "../config/db.js";
import { asyncHandel } from "../middlewares/asyncMiddleware.js";
import fs from "fs";
import path from "path";
// import sharp from "sharp";
import { saveCompressedImage } from "../helper/imageUpload.js";



const saveImage = async (file, uploadFolder) => {
    if (!file) return null;

    if (!fs.existsSync(uploadFolder)) {
        fs.mkdirSync(uploadFolder, {
            recursive: true
        });
    }
    return saveCompressedImage(file, uploadFolder, "post");
};

export const postCreate = asyncHandel(async (req, res) => {
    try {

        const {
            title,
            description
        } = req.body;

        if (!title || !description) {
            return res.status(400).json({
                message: "All Field are required",
                success: false
            })
        }

        const uploadFolder = path.join(
            process.cwd(),
            "images",
            "post"
        );
        const imagePath = await saveImage(
            req.files?.image?.[0],
            uploadFolder
        );

        const data = await db.query(
            `
             INSERT INTO posts (title,description,image) VALUES (?,?,?)
            `,
            [

                title,
                description,
                imagePath

            ]
        )
        return res.status(200).json({
            message: "Create Success",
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
});

export const postList = asyncHandel(async (req, res) => {
    try {

        const [data] = await db.query(
            `
            SELECT id,title,description,image,DATE_FORMAT(created_at,'%d-%m-%Y'AS created_at) FROM posts
            `
        )
        return res.status(200).json({
            message: "List Success",
            success: true,
            data,
            count: data.length
        })


    }
    catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
})

export const postUpdate = asyncHandel(async (req, res) => {
    try {

        const { id } = req.params;
        const { title, description } = req.body;

        const [posts] = await db.query("SELECT * FROM posts WHERE id = ?", [id]);
        if (posts.length === 0) {
            return res.status(404).json({
                message: "ID Not Found",
                success: false
            })
        }
        
k

        return res.status(200).json({
            message: "Update Success",
            success: true,
            data,
        })


    }
    catch (error) {
        console.log(error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
})
