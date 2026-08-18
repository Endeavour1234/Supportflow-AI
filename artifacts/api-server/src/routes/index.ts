import { Router, type IRouter } from "express";
import healthRouter from "./health";
import resumeRouter from "./resume";
import issueAnalysisRouter from "./issueAnalysis";

const router: IRouter = Router();

router.use(healthRouter);
router.use(resumeRouter);
router.use(issueAnalysisRouter);

export default router;
