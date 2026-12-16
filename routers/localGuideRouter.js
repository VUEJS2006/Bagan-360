import {
    localGuideCreate,
    localGuideList,
    localGuideDelete,
    localGuideUpdate,
    localGuideDetails,
    localGuideMobile
    // localGuideShopList,
    // localGuideShopDetails
} from "../controllers/localGuideController.js";
import { upload } from "../middlewares/upload.js";
import { authenticated } from "../middlewares/authenticatedMiddleware.js";
import express from "express";

const router = express.Router();

router.post(
    "/admin/local-guide/create",
    authenticated,
    upload.fields([
        { name: "local_guide_image1", maxCount: 1 },
        { name: "local_guide_image1", maxCount: 1 },
        { name: "local_guide_image3", maxCount: 1 }
    ]),
    localGuideCreate
);

router.get(
    "/admin/local-guide/list",
    authenticated,
    localGuideList
);

router.put(
    "/admin/local-guide/update/:id",
    authenticated,
    upload.fields([
        { name: "local_guide_image1", maxCount: 1 },
        { name: "local_guide_image2", maxCount: 1 },
        { name: "local_guide_image3", maxCount: 1 }
    ]),
    localGuideUpdate
);

router.delete(
    "/admin/local_guide/delete/:id",
    authenticated,
    localGuideDelete
);



// router.get(
//     "/v1/local-guide/shop",
//     authenticated,
//     localGuideShopList
// );

// router.get(
//     "/local-guide/shop/details/:id",
//     authenticated,
//     localGuideShopDetails
// );

router.get(
    "/mobile/local-guide/details/:id",
    authenticated,
    localGuideDetails
);

router.get(
    "/v1/mobile/local-guide/list",
    authenticated,
    localGuideMobile
);

export default router;
