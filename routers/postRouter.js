import { postCreate, postList, postUpdate, postDelete, postMobile } from "../controllers/postController.js";
import { upload } from "../middlewares/upload.js";
import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";
const router = express.Router()
// Admin
router.post('/bagan-360/admin/v1/payment/create', authenticated, isAdmin, upload.single("image"), postCreate);
router.get('/admin/payment/list', authenticated, isAdmin, postList);
router.put('/bagan-360/admin/payment/v1/update/:id', authenticated, isAdmin, upload.single("image"), postUpdate);
router.delete('/admin/payment/delete/:id', authenticated, isAdmin, postDelete);


// Mobile
router.get('/v1/mobile/payment/list', authenticated, postMobile);
export default router;