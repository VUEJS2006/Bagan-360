import { carTypeCreate, carTypeList, carTypeDelete, carTypeUpdate } from "../controllers/car_typeController.js";
import { upload } from "../middlewares/upload.js";
import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";

const router = express.Router()
// Admin
router.post('/admin/car/type/create', authenticated, carTypeCreate);
router.get('/admin/car/type/list', authenticated, carTypeList);
router.put('/admin/car/type/update/:id', authenticated, carTypeUpdate);
router.delete('/admin/car/type/delete/:id', authenticated, carTypeDelete);

// Mobile
router.get('/mobile/car/type/list', authenticated, carTypeList);
export default router;