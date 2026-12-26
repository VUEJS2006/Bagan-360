import { carShopList, carCreate, carList, carUpdate, carDelete, carShopDetails,carDetails } from "../controllers/carController.js";
import { upload } from "../middlewares/upload.js";
import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";
import { isShop, checkShop } from "../middlewares/shopMiddleware.js";
import { create } from "domain";
const router = express.Router()
// Admin
router.post('/admin/car/create', authenticated, upload.single("image"), carCreate);
router.get('/admin/car/list', authenticated, carList);
router.put('/admin/car/update/:id', authenticated, upload.single("image"), carUpdate);
router.delete('/admin/car/delete/:id', authenticated, carDelete);

// Mobile
router.get('/v1/car/shop', authenticated, carShopList);
router.get('/car/shop/details/:id', authenticated, carShopDetails)
router.get('/mobile/car/details/:id', authenticated, carDetails)
export default router;



