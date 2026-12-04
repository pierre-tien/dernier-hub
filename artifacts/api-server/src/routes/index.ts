import { Router, type IRouter } from "express";
import healthRouter from "./health";
import channelOtpRouter from "./channel-otp";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(channelOtpRouter);
router.use(adminRouter);

export default router;
