import { Router, type IRouter } from "express";
import healthRouter from "./health";
import channelOtpRouter from "./channel-otp";

const router: IRouter = Router();

router.use(healthRouter);
router.use(channelOtpRouter);

export default router;
