import { shopPackageBookingCreate, shopPackageBookingList, shopPackage_bookingApproved, shopPackage_bookingCancelled, shopPackageMobileBooking } from "../controllers/shopPackageBooking.js";

import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";

const router = express.Router()
// Admin
router.get('/admin/shop-package/booking/list', authenticated, shopPackageBookingList)
router.put('/admin/shop-package/booking/approved/:id', authenticated, shopPackage_bookingApproved)
router.put('/admin/shop-package/booking/cancelled/:id', authenticated, shopPackage_bookingCancelled)
// Mobile
router.post('/mobile/shop-package-v1/booking/create', authenticated, shopPackageBookingCreate);
router.get('/mobile/shop-package-v1/booking/list', authenticated, shopPackageMobileBooking)
export default router;  