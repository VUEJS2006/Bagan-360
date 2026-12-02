import {
    hotelDetails,
    hotelSearch,
    hotelFilter,
    hotelCreate,
    hotelList,
    hotelShopList,
    hotelUpdate,
    hotelDelete,
    hotelShopDetails
} from "../controllers/hotelController.js";

import { upload } from "../middlewares/upload.js";

import {
    authenticated,
    isAdmin
} from "../middlewares/authenticatedMiddleware.js";

import express from "express";

const router = express.Router();

router.post(
    "/admin/hotel/create",
    authenticated,
    upload.single("image"),
    hotelCreate
);

router.get(
    "/admin/hotel/list",
    authenticated,
    hotelList
);

router.put(
    "/admin/hotel/update/:id",
    authenticated,
    upload.single("image"),
    hotelUpdate
);

router.delete(
    "/admin/hotel/delete/:id",
    authenticated,
    hotelDelete
);

router.get(
    "/admin/hotel/search",
    authenticated,
    isAdmin,
    hotelSearch
);

router.get(
    "/admin/hotel/filter",
    authenticated,
    isAdmin,
    hotelFilter
);

router.get(
    "/hotel/shop/list",
    authenticated,
    hotelShopList
);

router.get(
    "/hotel/shop/details/:id",
    authenticated,
    hotelShopDetails
);

router.get(
    "/mobile/hotel/details/:id",
    authenticated,
    hotelDetails
);

export default router;