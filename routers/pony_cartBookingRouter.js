import { ponyCartBookingCreate, ponyCartBookingList, ponyCart_bookingApproved, ponyCart_bookingCancelled, ponCartMobileBooking } from "../controllers/pony_cartBookingController.js";

import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";

const router = express.Router()
// Admin
router.get('/admin/pony-cart/booking/list', authenticated, ponyCartBookingList)
router.put('/admin/pony-cart/booking/approved/:id', authenticated, ponyCart_bookingApproved)
router.put('/admin/pony-cart/booking/cancelled/:id', authenticated, ponyCart_bookingCancelled)
// Mobile
router.post('/mobile/pony-cart/booking/create', authenticated, ponyCartBookingCreate);
router.get('/v1/mobile/pony-cart/booking/list', authenticated, ponCartMobileBooking)
export default router;  