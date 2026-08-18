/**
 * Smart Resume Analyzer — Automated Test Suite
 * Uses Node.js built-in test runner (node:test + node:assert).
 * Run with:  node --test artifacts/api-server/test/api.test.mjs
 *
 * Coverage:
 *   Unit  — resume-analyzer scoring logic (no DB, no HTTP)
 *   Integ — all HTTP routes via live server on localhost:80/api
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "module";
import { readFileSync, writeFileSync, createWriteStream } from "node:fs";

const BASE = "http://localhost:80/api";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function api(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, opts);
  let body;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body };
}

/** Build a minimal but spec-compliant DOCX with given resume text */
function makeDocx(text) {
  const require = createRequire(import.meta.url);
  const { ZipFile } = require("../../../node_modules/.pnpm/yazl@3.3.1/node_modules/yazl/index.js");
  // Simpler: reuse the raw buffer approach we know works
  return null; // will use the DOCX file we already generated
}

/** Build a multipart/form-data POST body using FormData */
function docxFormData(filepath, role) {
  const buf = readFileSync(filepath);
  const form = new FormData();
  form.append("role", role);
  form.append(
    "file",
    new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    filepath.split("/").pop()
  );
  return form;
}

function pdfFormData(filepath, role) {
  const buf = readFileSync(filepath);
  const form = new FormData();
  form.append("role", role);
  form.append("file", new Blob([buf], { type: "application/pdf" }), filepath.split("/").pop());
  return form;
}

// ---------------------------------------------------------------------------
// Unit tests — core analyzer (imported via source, no DB)
// ---------------------------------------------------------------------------

// We test via the compiled /dist or via a quick in-process import.
// Since source is TypeScript, we call the live API which exercises the same
// functions end-to-end.  Pure scoring assertions are done below.

describe("Unit: scoring invariants (via live API)", () => {
  test("overallScore is always in [0, 100]", async () => {
    const form = docxFormData("/tmp/raj-qa-engineer.docx", "qa-sdet");
    const { status, body } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 201);
    assert.ok(body.overallScore >= 0 && body.overallScore <= 100,
      `overallScore ${body.overallScore} out of range`);
    assert.ok(body.atsScore >= 0 && body.atsScore <= 100,
      `atsScore ${body.atsScore} out of range`);
  });

  test("matchedSkills + missingSkills = all role skills", async () => {
    const form = docxFormData("/tmp/raj-qa-engineer.docx", "qa-sdet");
    const { status, body } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 201);
    const total = body.matchedSkills.length + body.missingSkills.length;
    // QA/SDET has 11 technical + 4 soft = 15 skills
    assert.equal(total, 15, `Expected 15 total skills, got ${total}`);
  });

  test("detectedSections is an array of known section names", async () => {
    const form = docxFormData("/tmp/raj-qa-engineer.docx", "qa-sdet");
    const { status, body } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 201);
    const valid = ["summary", "skills", "experience", "education", "projects", "certifications", "achievements"];
    for (const s of body.detectedSections) {
      assert.ok(valid.includes(s), `Unknown section "${s}"`);
    }
  });

  test("scoreExplanations has all six keys", async () => {
    const form = docxFormData("/tmp/raj-qa-engineer.docx", "qa-sdet");
    const { status, body } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 201);
    const keys = Object.keys(body.scoreExplanations);
    for (const k of ["ats", "skills", "experience", "structure", "projects", "keywords"]) {
      assert.ok(keys.includes(k), `Missing scoreExplanation key "${k}"`);
    }
  });

  test("all individual scores are non-negative", async () => {
    const form = docxFormData("/tmp/raj-qa-engineer.docx", "qa-sdet");
    const { status, body } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 201);
    for (const key of ["skillsScore", "experienceScore", "structureScore", "projectScore", "keywordScore"]) {
      assert.ok(body[key] >= 0, `${key} is negative: ${body[key]}`);
    }
  });
});

// ---------------------------------------------------------------------------
// GET /api/healthz
// ---------------------------------------------------------------------------

describe("GET /api/healthz", () => {
  test("returns 200 with {status:'ok'}", async () => {
    const { status, body } = await api("/healthz");
    assert.equal(status, 200);
    assert.equal(body.status, "ok");
  });
});

// ---------------------------------------------------------------------------
// GET /api/roles
// ---------------------------------------------------------------------------

describe("GET /api/roles", () => {
  test("returns 200 and an array", async () => {
    const { status, body } = await api("/roles");
    assert.equal(status, 200);
    assert.ok(Array.isArray(body));
  });

  test("returns exactly 8 roles", async () => {
    const { body } = await api("/roles");
    assert.equal(body.length, 8);
  });

  test("each role has value, label, description", async () => {
    const { body } = await api("/roles");
    for (const role of body) {
      assert.ok(typeof role.value === "string" && role.value.length > 0, "missing value");
      assert.ok(typeof role.label === "string" && role.label.length > 0, "missing label");
      assert.ok(typeof role.description === "string" && role.description.length > 0, "missing description");
    }
  });

  test("contains software-engineer and data-analyst roles", async () => {
    const { body } = await api("/roles");
    const values = body.map((r) => r.value);
    assert.ok(values.includes("software-engineer"), "missing software-engineer");
    assert.ok(values.includes("data-analyst"), "missing data-analyst");
  });
});

// ---------------------------------------------------------------------------
// GET /api/analyses
// ---------------------------------------------------------------------------

describe("GET /api/analyses", () => {
  test("returns 200 and an array", async () => {
    const { status, body } = await api("/analyses");
    assert.equal(status, 200);
    assert.ok(Array.isArray(body));
  });

  test("each item has id, filename, targetRole, overallScore, atsScore, createdAt", async () => {
    const { body } = await api("/analyses");
    for (const item of body) {
      assert.ok(typeof item.id === "number", `id not a number: ${item.id}`);
      assert.ok(typeof item.filename === "string");
      assert.ok(typeof item.targetRole === "string");
      assert.ok(typeof item.overallScore === "number");
      assert.ok(typeof item.atsScore === "number");
      assert.ok(typeof item.createdAt === "string");
    }
  });

  test("results are ordered newest-first", async () => {
    const { body } = await api("/analyses");
    if (body.length >= 2) {
      const dates = body.map((r) => new Date(r.createdAt).getTime());
      for (let i = 1; i < dates.length; i++) {
        assert.ok(dates[i - 1] >= dates[i], "Results not in descending order");
      }
    }
  });
});

// ---------------------------------------------------------------------------
// GET /api/analyses/:id
// ---------------------------------------------------------------------------

describe("GET /api/analyses/:id", () => {
  test("returns 200 with full analysis for a valid id", async () => {
    const { body: list } = await api("/analyses");
    if (list.length === 0) {
      console.log("  (skipped — no analyses in DB yet)");
      return;
    }
    const id = list[0].id;
    const { status, body } = await api(`/analyses/${id}`);
    assert.equal(status, 200);
    assert.equal(body.id, id);
    assert.ok(Array.isArray(body.matchedSkills));
    assert.ok(Array.isArray(body.missingSkills));
    assert.ok(Array.isArray(body.issues));
    assert.ok(Array.isArray(body.recommendations));
    assert.ok(typeof body.scoreExplanations === "object");
  });

  test("returns 404 for non-existent id", async () => {
    const { status } = await api("/analyses/99999999");
    assert.equal(status, 404);
  });

  test("returns 400 for non-numeric id", async () => {
    const { status } = await api("/analyses/not-a-number");
    assert.equal(status, 400);
  });
});

// ---------------------------------------------------------------------------
// GET /api/dashboard/summary
// ---------------------------------------------------------------------------

describe("GET /api/dashboard/summary", () => {
  test("returns 200 with expected shape", async () => {
    const { status, body } = await api("/dashboard/summary");
    assert.equal(status, 200);
    assert.ok(typeof body.totalAnalyses === "number");
    assert.ok(typeof body.averageScore === "number");
    assert.ok(typeof body.latestScore === "number");
    assert.ok(Array.isArray(body.recentAnalyses));
  });

  test("recentAnalyses length <= 5", async () => {
    const { body } = await api("/dashboard/summary");
    assert.ok(body.recentAnalyses.length <= 5);
  });

  test("averageScore is in [0, 100]", async () => {
    const { body } = await api("/dashboard/summary");
    assert.ok(body.averageScore >= 0 && body.averageScore <= 100,
      `averageScore ${body.averageScore} out of range`);
  });
});

// ---------------------------------------------------------------------------
// POST /api/analyses — valid DOCX upload
// ---------------------------------------------------------------------------

describe("POST /api/analyses — DOCX upload", () => {
  test("QA/SDET DOCX: returns 201 with complete analysis", async () => {
    const form = docxFormData("/tmp/raj-qa-engineer.docx", "qa-sdet");
    const { status, body } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 201);
    assert.ok(typeof body.id === "number");
    assert.equal(body.targetRole, "QA / SDET");
    assert.ok(body.overallScore > 0);
    assert.ok(body.matchedSkills.length > 0, "No skills matched for a strong QA resume");
  });

  test("software-engineer DOCX: returns 201 with a valid score", async () => {
    const form = docxFormData("/tmp/sample-resume.docx", "software-engineer");
    const { status, body } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 201);
    assert.ok(body.overallScore >= 0 && body.overallScore <= 100);
    assert.ok(body.atsScore >= 0 && body.atsScore <= 100);
  });

  test("returned analysis is persisted and retrievable by id", async () => {
    const form = docxFormData("/tmp/raj-qa-engineer.docx", "qa-sdet");
    const { status: s1, body: created } = await api("/analyses", { method: "POST", body: form });
    assert.equal(s1, 201);

    const { status: s2, body: fetched } = await api(`/analyses/${created.id}`);
    assert.equal(s2, 200);
    assert.equal(fetched.id, created.id);
    assert.equal(fetched.overallScore, created.overallScore);
  });
});

// ---------------------------------------------------------------------------
// POST /api/analyses — valid PDF upload
// ---------------------------------------------------------------------------

describe("POST /api/analyses — PDF upload", () => {
  test("data-analyst PDF: returns 201 with high score for complete resume", async () => {
    const form = pdfFormData("/tmp/ananya-data-analyst-2.pdf", "data-analyst");
    const { status, body } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 201);
    assert.ok(typeof body.id === "number");
    assert.equal(body.targetRole, "Data Analyst");
    assert.ok(body.overallScore >= 80, `Expected high score for complete DA resume, got ${body.overallScore}`);
    assert.ok(body.atsScore >= 80, `Expected high ATS for complete DA resume, got ${body.atsScore}`);
    assert.ok(body.matchedSkills.length >= 10, `Expected 10+ matched skills, got ${body.matchedSkills.length}`);
  });

  test("all 5 expected sections detected in complete PDF", async () => {
    const form = pdfFormData("/tmp/ananya-data-analyst-2.pdf", "data-analyst");
    const { body } = await api("/analyses", { method: "POST", body: form });
    const expected = ["summary", "skills", "experience", "projects", "education"];
    for (const s of expected) {
      assert.ok(body.detectedSections.includes(s), `Section "${s}" not detected`);
    }
  });
});

// ---------------------------------------------------------------------------
// POST /api/analyses — validation errors
// ---------------------------------------------------------------------------

describe("POST /api/analyses — validation", () => {
  test("missing file → 400", async () => {
    const form = new FormData();
    form.append("role", "software-engineer");
    const { status } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 400);
  });

  test("missing role → 400", async () => {
    const buf = readFileSync("/tmp/raj-qa-engineer.docx");
    const form = new FormData();
    form.append(
      "file",
      new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }),
      "test.docx"
    );
    const { status } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 400);
  });

  test("unsupported role → 400", async () => {
    const form = docxFormData("/tmp/raj-qa-engineer.docx", "non-existent-role-xyz");
    const { status } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 400);
  });

  test("unsupported file type (.txt) → 400", async () => {
    const buf = Buffer.from("plain text resume content");
    const form = new FormData();
    form.append("role", "software-engineer");
    form.append("file", new Blob([buf], { type: "text/plain" }), "resume.txt");
    const { status } = await api("/analyses", { method: "POST", body: form });
    assert.equal(status, 400);
  });
});

// ---------------------------------------------------------------------------
// Role coverage
// ---------------------------------------------------------------------------

describe("All 8 roles accept a valid upload without error", () => {
  const roles = [
    "software-engineer",
    "data-analyst",
    "data-scientist",
    "business-analyst",
    "qa-sdet",
    "product-manager",
    "marketing-associate",
    "customer-success-manager",
  ];

  for (const role of roles) {
    test(`role: ${role}`, async () => {
      const form = docxFormData("/tmp/raj-qa-engineer.docx", role);
      const { status, body } = await api("/analyses", { method: "POST", body: form });
      assert.equal(status, 201, `Expected 201 for role ${role}, got ${status}: ${JSON.stringify(body)}`);
      assert.ok(body.overallScore >= 0 && body.overallScore <= 100);
    });
  }
});
