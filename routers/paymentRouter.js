import { paymentCreate, paymentList, paymentUpdate, paymentDelete, paymentMobileList } from "../controllers/paymentController.js";
import { upload } from "../middlewares/upload.js";
import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";
const router = express.Router()
// Admin
router.post('/admin/payment/create', authenticated, isAdmin, upload.single("image"), paymentCreate);
router.get('/admin/payment/list', authenticated, isAdmin, paymentList);
router.put('/admin/payment/update/:id', authenticated, isAdmin, upload.single("image"), paymentUpdate);
router.delete('/admin/payment/delete/:id', authenticated, isAdmin, paymentDelete);


// Mobile
router.get('/mobile/payment/list', authenticated, paymentMobileList);
export default router;