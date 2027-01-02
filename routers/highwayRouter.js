import { highWayCreate, highWayList, highWayUpdate, highWayDelete, highWayShopList, highWayShopDetails, highWayDetails } from "../controllers/highwayController.js";
import { upload } from "../middlewares/upload.js";
import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";
import { isShop, checkShop } from "../middlewares/shopMiddleware.js";
const router = express.Router()
// Admin
router.post('/admin/high-way/create', authenticated, upload.single("image"), highWayCreate);
router.get('/admin/high-way/list', authenticated, highWayList);
router.put('/admin/high-way/update/:id', authenticated, upload.single("image"), highWayUpdate);
router.delete('/admin/high-way/delete/:id', authenticated, highWayDelete);

// Mobile
router.get('/v1/high-way/shop', highWayShopList);
router.get('/high-way/shop/details/:id', authenticated, highWayShopDetails)
router.get('/mobile/high-way/details/:id', authenticated, highWayDetails)
export default router;