import { carPriceCreate, carPriceList, carPriceUpdate, carPriceDelete } from "../controllers/car_priceController.js";
import { upload } from "../middlewares/upload.js";
import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";

const router = express.Router()
// Admin
router.post('/admin/car/price/create', authenticated, carPriceCreate);
router.get('/admin/car/price/list', authenticated, carPriceList);
router.put('/admin/car/price/update/:id', authenticated, carPriceUpdate);
router.delete('/admin/car/price/delete/:id', authenticated, carPriceDelete);

// Mobile
// router.get('/mobile/thonebane/price/list', authenticated, thonebanePriceList);
export default router;
