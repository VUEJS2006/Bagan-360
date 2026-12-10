import { ponyCartCreate, ponyCartList, ponyCartUpdate, ponyCartDelete, ponyCartDetails, ponyCartShopList, ponyCartShopDetails } from "../controllers/pony_cartController.js";
import { upload } from "../middlewares/upload.js";
import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";
import { isShop, checkShop } from "../middlewares/shopMiddleware.js";
const router = express.Router()
// Admin
router.post('/admin/pony-cart/create', authenticated, isAdmin, upload.single("image"), ponyCartCreate);
router.get('/admin/pony-cart/list', authenticated, isAdmin, ponyCartList);
router.put('/admin/pony-cart/update/:id', authenticated, upload.single("image"), ponyCartUpdate);
router.delete('/admin/pony-cart/delete/:id', authenticated, ponyCartDelete);

// Mobile
router.get('/v1/pony-cart/shop', authenticated, ponyCartShopList);
router.get('/pony-cart/shop/details/:id', authenticated, ponyCartShopDetails)
router.get('/mobile/pony-cart/details/:id', authenticated, ponyCartDetails)
export default router;