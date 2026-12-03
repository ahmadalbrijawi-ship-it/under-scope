import { Router, type IRouter } from "express";
import healthRouter from "./health";
import adminRouter from "./admin";
import storageRouter from "./storage";
import underScopeRouter from "./underscope";
import portalRouter from "./portal";

const router: IRouter = Router();

router.use(healthRouter);
router.use(adminRouter);
router.use(storageRouter);
router.use(underScopeRouter);
router.use(portalRouter);

export default router;
