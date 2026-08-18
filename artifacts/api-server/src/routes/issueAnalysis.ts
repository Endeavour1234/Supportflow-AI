import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { AnalyzeIssueBody } from "@workspace/api-zod";
import {
  analyzeCustomerMessage,
  AnalysisUnavailableError,
} from "../services/customerAnalyzer";
import { logger } from "../lib/logger";

const router: IRouter = Router();

// Rate-limit analysis requests: max 10 per IP per 15-minute window.
// Each request may invoke a paid AI model, so an unbounded public endpoint
// creates a concrete cost-exhaustion risk.
const analysisLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error:
      "Too many analysis requests. Please wait a few minutes and try again.",
  },
});

// A lightweight status endpoint: returns whether the AI service is configured
// (env key present) without making an actual API call or exposing key contents.
router.get("/issue-analysis/status", (_req, res) => {
  const configured =
    Boolean(process.env["AI_INTEGRATIONS_OPENAI_API_KEY"]) ||
    Boolean(process.env["OPENAI_API_KEY"]);
  res.json({ configured });
});

router.post("/issue-analysis", analysisLimiter, async (req, res) => {
  const parsed = AnalyzeIssueBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Please paste a customer message before analyzing.",
    });
    return;
  }

  const message = parsed.data.message.trim();
  if (message.length === 0) {
    res.status(400).json({
      error: "Please paste a customer message before analyzing.",
    });
    return;
  }

  try {
    const analysis = await analyzeCustomerMessage(message);
    res.json(analysis);
  } catch (error) {
    if (error instanceof AnalysisUnavailableError) {
      res.status(502).json({ error: error.message });
      return;
    }
    logger.error({ err: error }, "Issue analysis failed");
    res.status(502).json({
      error: "Something went wrong while analyzing this issue. Please try again.",
    });
  }
});

export default router;
