import { integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const resumeAnalysesTable = pgTable("resume_analyses", {
  id: serial("id").primaryKey(),
  filename: text("filename").notNull(),
  targetRole: text("target_role").notNull(),
  overallScore: integer("overall_score").notNull(),
  atsScore: integer("ats_score").notNull(),
  skillsScore: integer("skills_score").notNull(),
  experienceScore: integer("experience_score").notNull(),
  structureScore: integer("structure_score").notNull(),
  projectScore: integer("project_score").notNull(),
  keywordScore: integer("keyword_score").notNull(),
  matchedSkills: text("matched_skills").array().notNull(),
  missingSkills: text("missing_skills").array().notNull(),
  matchedKeywords: text("matched_keywords").array().notNull(),
  missingKeywords: text("missing_keywords").array().notNull(),
  detectedSections: text("detected_sections").array().notNull(),
  missingSections: text("missing_sections").array().notNull(),
  issues: text("issues").array().notNull(),
  recommendations: text("recommendations").array().notNull(),
  scoreExplanations: jsonb("score_explanations")
    .$type<Record<string, string>>()
    .notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertResumeAnalysisSchema = createInsertSchema(resumeAnalysesTable).omit({
  id: true,
  createdAt: true,
});

export type InsertResumeAnalysis = z.infer<typeof insertResumeAnalysisSchema>;
export type ResumeAnalysis = typeof resumeAnalysesTable.$inferSelect;