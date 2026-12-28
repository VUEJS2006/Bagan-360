import { carBookingCreate, carBookingList, carMobileBooking, car_bookingApproved, car_bookingCancelled } from "../controllers/carBookingController.js";

import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";

const router = express.Router()
// Admin
router.get('/admin/car/booking/list', authenticated, carBookingList)
router.put('/admin/car/booking/approved/:id', authenticated, car_bookingApproved)
router.put('/admin/car/booking/cancelled/:id', authenticated, car_bookingCancelled)
// Mobile
router.post('/mobile/car-v1/booking/create', authenticated, carBookingCreate);
router.get('/mobile/car-v1/booking/list', authenticated, carMobileBooking)
export default router;  