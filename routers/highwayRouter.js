import { highWayCreate, highWayList, highWayUpdate, highWayDelete, highWayShopList, highWayShopDetails, highWayDetails } from "../controllers/highwayController.js";
import { upload } from "../middlewares/upload.js";
import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";
import { isShop, checkShop } from "../middlewares/shopMiddleware.js";
const router = express.Router()
// Admin
router.post('/admin/highway/create', authenticated, upload.single("image"), highWayCreate);
router.get('/admin/highway/list', authenticated, highWayList);
router.put('/admin/highway/update/:id', authenticated, upload.single("image"), highWayUpdate);
router.delete('/admin/highway/delete/:id', authenticated, highWayDelete);

// Mobile
router.get('/v1/highway/shop', highWayShopList);
router.get('/highway/shop/details/:id', authenticated, highWayShopDetails)
router.get('/mobile/highway/details/:id', authenticated, highWayDetails)
export default router;