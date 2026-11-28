import { premiumRequest, premiumUser, premiumApproved, premiumCancelled, premiumRequestUser} from "../controllers/premiumUserController.js";
import { upload } from "../middlewares/upload.js";
import { authenticated, isAdmin } from "../middlewares/authenticatedMiddleware.js";
import express from "express";
import { isShop, checkShop } from "../middlewares/shopMiddleware.js";
const router = express.Router()
// Mobile
router.post('/premium/user/create', authenticated, upload.single("image"), premiumUser);
router.get('/premium/user/list', authenticated, premiumRequestUser);

// Admin
router.get('/admin/premium/list', authenticated, premiumRequest);
router.put('/admin/premium/approved/:id', authenticated, premiumApproved);
router.put('/admin/premium/cancelled/:id', authenticated, premiumCancelled);
export default router;