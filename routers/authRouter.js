import { shopOrderUpdate, shopAccountDelete, shopChangePassword, shopActivate, userDelete, shopProfile, shopList, AccountDelete, register, verifyOTP, login, userList, roleUpdate, logout, userProfile, userProfileEdit, userChangePassword, shopRegister, shopVerifyOTP, shopApproved, shopCancel, shopProfileUpdate } from "../controllers/authController.js";
import { validateRegister } from "../middlewares/authMiddleware.js";
import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";
import { upload } from "../middlewares/upload.js";

const router = express.Router()


// Mobile 
router.post('/register', validateRegister, register);
router.get('/user/profile', authenticated, userProfile);
router.put('/user/profile/edit', authenticated, upload.single("image"), userProfileEdit)
router.put('/user/change/password', authenticated, userChangePassword)
router.post('/verify/otp', verifyOTP)
router.delete('/user/account/delete', authenticated, AccountDelete);

// Shop 
router.post('/shop/register', validateRegister, shopRegister);
router.post('/shop/verify/otp', shopVerifyOTP);
router.put('/shop/account/approved/:id', authenticated, isAdmin, shopApproved);
router.put('/shop/account/cancelled/:id', authenticated, isAdmin, shopCancel)
router.get('/shop/list', authenticated, isAdmin, shopList)
router.put('/shop/profile/update', authenticated, upload.single("image"), shopProfileUpdate)
router.get('/shop/profile', authenticated, shopProfile);
router.put('/shop/activate/', authenticated, shopActivate)
router.put('/shop/change/password', authenticated, shopChangePassword)

// Mobile + Admin
router.post('/login', validateRegister, login)
router.post('/logout', logout)
router.delete('/user/delete/:id', authenticated, isAdmin, userDelete);
router.put('/shop/order-number/update/:id', authenticated, isAdmin, shopOrderUpdate)


// Admin
router.get('/user/list', authenticated, isAdmin, userList);
router.put('/role/update/:id', authenticated, isAdmin, roleUpdate)
router.delete('/shop/account-delete/:id', authenticated, isAdmin, shopAccountDelete)


export default router;