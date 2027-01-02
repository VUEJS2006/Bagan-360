import express from "express"
import "dotenv/config"
import db from "./config/db.js"
import cookieParser from "cookie-parser";




import authRouter from "./routers/authRouter.js"
import pagodaRouter from "./routers/pagodaRouter.js"
import destinationRouter from "./routers/destinationRouter.js"
import restaurantRouter from "./routers/restaurantRouter.js"
import e_bikeTypeRouter from "./routers/e_bike_typeRouter.js"
import e_bikeRouter from "./routers/e_bikeRouter.js"
import e_bikePriceRouter from "./routers/e_bike_priceRouter.js"
import thonbaneCategoryRouter from "./routers/thonebane_categoryRouter.js"
import thonbaneRouter from "./routers/thonebaneRouter.js"
import thonebanePriceRouter from "./routers/thonebane_priceRouter.js"
import thonebaneBookingRouter from "./routers/thoneBaneBookingRouter.js"
import restaurantBookingRouter from "./routers/restaurantBookingRouter.js"
import e_bikeBookingRouter from "./routers/e_bikeBookingRouter.js"
import destinationPriceRouter from "./routers/destination_priceRouter.js"
import destinationBookingRouter from "./routers/destinationBookingRouter.js"
import my_planRouter from "./routers/my_planRouter.js"
import packageRouter from "./routers/packageRouter.js"
import packageBookingRouter from "./routers/packageBookingRouter.js"
import resMenuPriceRouter from "./routers/resMenuPriceRouter.js"
import cartRouter from "./routers/cartRouter.js"
import sliderRouter from "./routers/sliderRouter.js"
import percentageRouter from "./routers/percentageRouter.js"
import taxRouter from "./routers/taxRouter.js"
import airballonRouter from "./routers/airballonRouter.js"
import airballonBookingRouter from "./routers/airballoonBookingRouter.js"
import otherRouter from "./routers/otherRouter.js"
import paymentRouter from "./routers/paymentRouter.js"
import premiumUserRouter from "./routers/premiumUserRouter.js"
import { uploadErrorHandler } from "./middlewares/upload.js";
import hotelRouter from "./routers/hotelRouter.js"
import hotelBookingRouter from "./routers/hotelBookingRouter.js"
import postRouter from "./routers/postRouter.js"
import carRouter from "./routers/carRouter.js"
import ponyCartRouter from "./routers/pony_cartRouter.js"
import localGuideRouter from "./routers/localGuideRouter.js"
import ponyCartBookingRouter from "./routers/pony_cartBookingRouter.js"
import CarBookingRouter from "./routers/carBookingRouter.js"
import carTypeRouter from "./routers/car_typeRouter.js"
import carPriceRouter from "./routers/car_priceRouter.js"
import shopPackageRouter from "./routers/shopPackageRouter.js"
import shopPackageBookingRouter from "./routers/shopPackageBookingRouter.js"
import highWayRouter from "./routers/highwayRouter.js"


import cors from "cors"
import path from "path";


try {
    const conn = await db.getConnection();
    console.log("DB is connected");
    conn.release();

} catch (err) {
    console.log("Fail", err);
}

const app = express()


// ServerSecure
// app.use("/api", (req, res) => {
//     res.set({
//         "Cache-Control": "no-store",
//         "X-Content-Type-Options": "nosniff"
//     });

//     return res.status(404).json({
//         success: false,
//         status: 404,
//         message: "Resource not found!"
//     });
// })

// app.use((err, req, res, next) => {

//     console.error("API ERROR:", {
//         method: req.method,
//         url: req.originalUrl,
//         error: err.stack || err
//     });

//     if (res.headersSent) {
//         return next(err);
//     }

//     const status = Number(err.statusCode || err.status || 500);
//     const safeStatus =
//         status >= 400 && status < 600 ? status : 500;

//     return res.status(safeStatus).json({
//         success: false,
//         status: safeStatus,
//         message: safeStatus === 401
//             ? "Unauthorized!"
//             : safeStatus === 403
//                 ? "Access denied!"
//                 : safeStatus === 404
//                     ? "Resource not found!"
//                     : "Something went wrong!"
//     });
// });


const PORT = process.env.PORT || 8000;
app.get('/', (req, res) => {
    res.send("Hello Bagan APP");
});



// Express Packages
app.use(express.json())
app.use(cookieParser());
app.use(cors())
app.use("/images", express.static(path.join(process.cwd(), "images")));
// API
app.use('/api', pagodaRouter)
app.use('/api', destinationRouter);
app.use('/api', restaurantRouter);
app.use('/api', e_bikeTypeRouter);
app.use('/auth', authRouter);
app.use('/api', e_bikeRouter);
app.use('/api', e_bikePriceRouter);
app.use('/api', thonbaneCategoryRouter);
app.use('/api', thonbaneRouter);
app.use('/api', thonebanePriceRouter);
app.use('/api', thonebaneBookingRouter);
app.use('/api', restaurantBookingRouter);
app.use('/api', e_bikeBookingRouter);
app.use('/api', destinationPriceRouter);
app.use('/api', destinationBookingRouter);
app.use('/api', my_planRouter);
app.use('/api', packageRouter);
app.use('/api', packageBookingRouter);
app.use('/api', resMenuPriceRouter);
app.use('/api', cartRouter);
app.use('/api', sliderRouter);
app.use('/api', percentageRouter);
app.use('/api', taxRouter);
app.use('/api', airballonRouter);
app.use('/api', airballonBookingRouter);
app.use('/api', otherRouter);
app.use('/api', paymentRouter);
app.use('/api', premiumUserRouter);
app.use('/api', hotelRouter);
app.use('/api', hotelBookingRouter);
app.use('/api', postRouter);
app.use('/api', carRouter);
app.use('/api', ponyCartRouter);
app.use('/api', localGuideRouter);
app.use('/api', ponyCartBookingRouter);
app.use('/api', carTypeRouter);
app.use('/api', carPriceRouter);
app.use('/api', CarBookingRouter);
app.use('/api', shopPackageRouter);
app.use('/api', shopPackageBookingRouter);
app.use('/api', highWayRouter);

app.use(uploadErrorHandler);

app.listen(PORT, () => {
    console.log(`Server is Connection on 1457f4ab-99a5-4c2c-aeea-748e2e20c059...`);
})