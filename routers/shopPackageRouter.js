import {
    shopPackageCreate,
    shopPackageList,
    shopPackageDelete,
    shopPackageUpdate,
    shopList,
    shopDetails,
    packageDetails
} from "../controllers/shopPackageController.js";

import { upload } from "../middlewares/upload.js";
import { authenticated } from "../middlewares/authenticatedMiddleware.js";
import express from "express";

const router = express.Router();

const packageImageUpload = upload.fields([
    { name: "package_image1", maxCount: 1 },
    { name: "package_image2", maxCount: 1 },
    { name: "package_image3", maxCount: 1 }
]);

router.post(
    "/admin/shop-package/create",
    authenticated,
    packageImageUpload,
    shopPackageCreate
);

router.get(
    "/admin/shop-package/list",
    authenticated,
    shopPackageList
);

router.put(
    "/admin/shop-package/update/:id",
    authenticated,
    packageImageUpload,
    shopPackageUpdate
);

router.delete(
    "/admin/shop-package/delete/:id",
    authenticated,
    shopPackageDelete
);

router.get(
    "/shop-package/shop/list",
    shopList
);

router.get(
    "/shop-package/shop/details/:id",
    shopDetails
);

router.get(
    "/mobile/shop-package/details/:id",
    authenticated,
    packageDetails
);

export default router;