import { Router, type IRouter } from "express";
import multer from "multer";
import { desc, eq } from "drizzle-orm";
import {
  CreateAnalysisBody,
  CreateAnalysisResponse,
  GetAnalysisParams,
  GetAnalysisResponse,
  GetDashboardSummaryResponse,
  ListAnalysesResponse,
  ListRolesResponse,
} from "@workspace/api-zod";
import { db, resumeAnalysesTable } from "@workspace/db";
import { analyzeResume, ROLE_KNOWLEDGE } from "../lib/resume-analyzer";
import { extractResumeText } from "../lib/resume-parser";

const router: IRouter = Router();
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (_req, file, callback) => {
    const isAllowed = /\.(pdf|docx)$/i.test(file.originalname);
    if (!isAllowed) {
      callback(new Error("Unsupported file type. Please upload a PDF or DOCX file."));
      return;
    }
    callback(null, true);
  },
});

router.get("/roles", (_req, res): void => {
  res.json(
    ListRolesResponse.parse(
      ROLE_KNOWLEDGE.map(({ value, label, description }) => ({ value, label, description })),
    ),
  );
});

router.get("/analyses", async (req, res): Promise<void> => {
  const rows = await db
    .select({
      id: resumeAnalysesTable.id,
      filename: resumeAnalysesTable.filename,
      targetRole: resumeAnalysesTable.targetRole,
      overallScore: resumeAnalysesTable.overallScore,
      atsScore: resumeAnalysesTable.atsScore,
      createdAt: resumeAnalysesTable.createdAt,
    })
    .from(resumeAnalysesTable)
    .orderBy(desc(resumeAnalysesTable.createdAt))
    .limit(50);

  req.log.info({ count: rows.length }, "Listed resume analyses");
  res.json(ListAnalysesResponse.parse(rows));
});

router.post(
  "/analyses",
  upload.single("file"),
  async (req, res): Promise<void> => {
    try {
      const parsedBody = CreateAnalysisBody.safeParse({
        role: typeof req.body?.role === "string" ? req.body.role : "",
        file: req.file?.originalname ?? "",
      });

      if (!parsedBody.success || !req.file) {
        res.status(400).json({ error: "Choose a PDF or DOCX resume and a target role." });
        return;
      }

      const role = ROLE_KNOWLEDGE.find((item) => item.value === parsedBody.data.role);
      if (!role) {
        res.status(400).json({ error: "That target role is not supported yet. Choose another role." });
        return;
      }

      const parsedResume = await extractResumeText(req.file.originalname, req.file.buffer);
      const result = analyzeResume(parsedResume.text, parsedResume.sections, role);

      const [saved] = await db
        .insert(resumeAnalysesTable)
        .values({
          filename: req.file.originalname,
          targetRole: role.label,
          overallScore: result.scores.overall,
          atsScore: result.scores.ats,
          skillsScore: result.scores.skills,
          experienceScore: result.scores.experience,
          structureScore: result.scores.structure,
          projectScore: result.scores.projects,
          keywordScore: result.scores.keyword,
          matchedSkills: result.matchedSkills,
          missingSkills: result.missingSkills,
          matchedKeywords: result.matchedKeywords,
          missingKeywords: result.missingKeywords,
          detectedSections: result.detectedSections,
          missingSections: result.missingSections,
          issues: result.issues,
          recommendations: result.recommendations,
          scoreExplanations: result.scoreExplanations,
        })
        .returning();

      req.log.info(
        { analysisId: saved.id, role: role.value, filename: req.file.originalname },
        "Resume analyzed",
      );
      res.status(201).json(GetAnalysisResponse.parse(saved));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected analysis error";
      req.log.error({ err: error }, "Resume analysis failed");
      if (
        message.startsWith("Unsupported file type") ||
        message.startsWith("We could not find readable text")
      ) {
        res.status(400).json({ error: message });
        return;
      }
      res.status(500).json({ error: "We couldn't finish this analysis. Please try again." });
    }
  },
);

router.get("/analyses/:id", async (req, res): Promise<void> => {
  const params = GetAnalysisParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Analysis id must be a number." });
    return;
  }

  const [row] = await db
    .select()
    .from(resumeAnalysesTable)
    .where(eq(resumeAnalysesTable.id, params.data.id));

  if (!row) {
    res.status(404).json({ error: "That resume analysis could not be found." });
    return;
  }

  res.json(GetAnalysisResponse.parse(row));
});

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const all = await db
    .select({ overallScore: resumeAnalysesTable.overallScore })
    .from(resumeAnalysesTable);
  const recent = await db
    .select({
      id: resumeAnalysesTable.id,
      filename: resumeAnalysesTable.filename,
      targetRole: resumeAnalysesTable.targetRole,
      overallScore: resumeAnalysesTable.overallScore,
      atsScore: resumeAnalysesTable.atsScore,
      createdAt: resumeAnalysesTable.createdAt,
    })
    .from(resumeAnalysesTable)
    .orderBy(desc(resumeAnalysesTable.createdAt))
    .limit(5);
  const averageScore =
    all.length === 0
      ? 0
      : Math.round(all.reduce((sum, item) => sum + item.overallScore, 0) / all.length);

  const response = {
    totalAnalyses: all.length,
    averageScore,
    latestScore: recent[0]?.overallScore ?? 0,
    latestAnalysis: recent[0] ?? null,
    recentAnalyses: recent,
  };

  req.log.info({ totalAnalyses: all.length }, "Loaded dashboard summary");
  res.json(GetDashboardSummaryResponse.parse(response));
});

export default router;