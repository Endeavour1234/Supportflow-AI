export type RoleDefinition = {
  value: string;
  label: string;
  description: string;
  technicalSkills: string[];
  softSkills: string[];
  keywords: string[];
  recommendedSections: string[];
};

export const ROLE_KNOWLEDGE: RoleDefinition[] = [
  {
    value: "software-engineer",
    label: "Software Engineer",
    description: "Builds reliable software products, APIs, and systems.",
    technicalSkills: [
      "Python",
      "Java",
      "JavaScript",
      "TypeScript",
      "SQL",
      "Git",
      "REST API",
      "OOP",
      "Data Structures",
      "Algorithms",
      "Docker",
      "AWS",
      "Testing",
    ],
    softSkills: ["communication", "collaboration", "problem solving", "ownership"],
    keywords: ["software development", "backend", "frontend", "CI/CD", "agile", "code review"],
    recommendedSections: ["summary", "skills", "experience", "projects", "education"],
  },
  {
    value: "data-analyst",
    label: "Data Analyst",
    description: "Turns business data into clear decisions and measurable insights.",
    technicalSkills: [
      "SQL",
      "Excel",
      "Python",
      "Power BI",
      "Tableau",
      "statistics",
      "data visualization",
      "dashboards",
      "ETL",
      "pandas",
    ],
    softSkills: ["communication", "stakeholder management", "attention to detail", "problem solving"],
    keywords: ["business intelligence", "reporting", "data cleaning", "KPI", "insights", "analytics"],
    recommendedSections: ["summary", "skills", "experience", "projects", "education"],
  },
  {
    value: "data-scientist",
    label: "Data Scientist",
    description: "Uses statistics and machine learning to solve complex problems.",
    technicalSkills: [
      "Python",
      "SQL",
      "machine learning",
      "pandas",
      "NumPy",
      "scikit-learn",
      "statistics",
      "NLP",
      "data visualization",
      "TensorFlow",
      "PyTorch",
    ],
    softSkills: ["communication", "research", "problem solving", "collaboration"],
    keywords: ["predictive modeling", "feature engineering", "experimentation", "model evaluation", "Jupyter"],
    recommendedSections: ["summary", "skills", "experience", "projects", "education"],
  },
  {
    value: "business-analyst",
    label: "Business Analyst",
    description: "Connects business goals, processes, and technology decisions.",
    technicalSkills: ["SQL", "Excel", "Tableau", "Power BI", "requirements gathering", "process mapping", "Jira"],
    softSkills: ["communication", "stakeholder management", "facilitation", "problem solving"],
    keywords: ["business requirements", "user stories", "process improvement", "UAT", "gap analysis", "BRD"],
    recommendedSections: ["summary", "skills", "experience", "projects", "education"],
  },
  {
    value: "qa-sdet",
    label: "QA / SDET",
    description: "Protects product quality through thoughtful testing and automation.",
    technicalSkills: [
      "Java",
      "Selenium",
      "API testing",
      "REST Assured",
      "TestNG",
      "JUnit",
      "SQL",
      "Git",
      "Jenkins",
      "automation testing",
      "manual testing",
    ],
    softSkills: ["attention to detail", "communication", "collaboration", "ownership"],
    keywords: ["test cases", "regression testing", "CI/CD", "defect tracking", "test automation"],
    recommendedSections: ["summary", "skills", "experience", "projects", "education"],
  },
  {
    value: "product-manager",
    label: "Product Manager",
    description: "Guides products from customer problem to measurable outcome.",
    technicalSkills: ["SQL", "analytics", "Jira", "roadmapping", "user research", "A/B testing"],
    softSkills: ["communication", "stakeholder management", "leadership", "prioritization"],
    keywords: ["product strategy", "user stories", "go-to-market", "KPIs", "discovery", "backlog"],
    recommendedSections: ["summary", "skills", "experience", "projects", "education"],
  },
  {
    value: "marketing-associate",
    label: "Marketing Associate",
    description: "Creates campaigns and content that grow awareness and demand.",
    technicalSkills: ["Google Analytics", "SEO", "SEM", "HubSpot", "Canva", "social media", "email marketing"],
    softSkills: ["communication", "creativity", "project management", "collaboration"],
    keywords: ["content strategy", "campaigns", "lead generation", "conversion", "brand", "copywriting"],
    recommendedSections: ["summary", "skills", "experience", "projects", "education"],
  },
  {
    value: "customer-success-manager",
    label: "Customer Success Manager",
    description: "Helps customers achieve outcomes and build lasting partnerships.",
    technicalSkills: ["Salesforce", "Gainsight", "Zendesk", "CRM", "customer onboarding", "account management"],
    softSkills: ["communication", "empathy", "relationship building", "problem solving"],
    keywords: ["retention", "renewals", "churn", "NPS", "upsell", "customer health"],
    recommendedSections: ["summary", "skills", "experience", "education"],
  },
];

type ResumeSignals = {
  matchedSkills: string[];
  missingSkills: string[];
  matchedKeywords: string[];
  missingKeywords: string[];
  detectedSections: string[];
  missingSections: string[];
  issues: string[];
  recommendations: string[];
  scoreExplanations: Record<string, string>;
  scores: {
    overall: number;
    ats: number;
    skills: number;
    experience: number;
    structure: number;
    projects: number;
    keyword: number;
  };
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/power[\s-]?bi/g, "power bi")
    .replace(/node[\s.-]?js/g, "nodejs")
    .replace(/ci[\s/-]?cd/g, "cicd")
    .replace(/[^a-z0-9+#./ -]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsTerm(normalizedText: string, term: string): boolean {
  const normalizedTerm = normalize(term);
  if (!normalizedTerm) return false;
  const escaped = normalizedTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, "i").test(normalizedText);
}

function cap(value: number, max: number): number {
  return Math.max(0, Math.min(max, Math.round(value)));
}

export function analyzeResume(
  text: string,
  parsedSections: string[],
  role: RoleDefinition,
): ResumeSignals {
  const normalized = normalize(text);
  const allSkills = [...role.technicalSkills, ...role.softSkills];
  const matchedSkills = allSkills.filter((skill) => containsTerm(normalized, skill));
  const missingSkills = allSkills.filter((skill) => !matchedSkills.includes(skill));
  const matchedKeywords = role.keywords.filter((keyword) => containsTerm(normalized, keyword));
  const missingKeywords = role.keywords.filter((keyword) => !matchedKeywords.includes(keyword));
  const detectedSections = parsedSections;
  const missingSections = role.recommendedSections.filter((section) => !detectedSections.includes(section));
  const issues: string[] = [];
  const recommendations: string[] = [];

  const metricCount = (text.match(/\b\d+(?:\.\d+)?%?\b/g) ?? []).length;
  const hasContact = /[^\s@]+@[^\s@]+\.[^\s@]+/.test(text) && /(?:\+?\d[\d\s().-]{7,}\d)/.test(text);
  const hasExperienceLanguage = /\b(19|20)\d{2}\b|\b(?:intern|engineer|analyst|manager|developer|designer|assistant)\b/i.test(text);
  const structureRatio = role.recommendedSections.length
    ? detectedSections.filter((section) => role.recommendedSections.includes(section)).length /
      role.recommendedSections.length
    : 0;

  const skillsScore = cap((matchedSkills.length / allSkills.length) * 25, 25);
  const experienceScore = cap(hasExperienceLanguage ? 13 + Math.min(metricCount, 7) : 6, 20);
  const structureScore = cap(structureRatio * 15, 15);
  const projectScore = cap(
    (detectedSections.includes("projects") ? 6 : 0) + (metricCount >= 3 ? 4 : metricCount >= 1 ? 2 : 0),
    10,
  );
  const keywordScore = cap((matchedKeywords.length / role.keywords.length) * 5, 5);
  const keywordCoverage = matchedKeywords.length / Math.max(role.keywords.length, 1);
  const ats = cap(
    keywordCoverage * 45 +
      structureRatio * 25 +
      (hasContact ? 10 : 3) +
      (text.length >= 700 ? 10 : 5) +
      (detectedSections.includes("skills") ? 10 : 0),
    100,
  );
  const overall = cap(ats * 0.25 + skillsScore + experienceScore + structureScore + projectScore + keywordScore, 100);

  if (missingSkills.length > 0) {
    issues.push(`Your resume does not surface ${missingSkills.length} role-aligned skills yet.`);
    recommendations.push(
      `Add evidence for ${missingSkills.slice(0, 4).join(", ")} where they are genuinely part of your experience.`,
    );
  }
  if (!detectedSections.includes("summary")) {
    issues.push("A tailored professional summary was not detected.");
    recommendations.push(`Add a concise summary that positions you for ${role.label} work.`);
  }
  if (!detectedSections.includes("experience")) {
    issues.push("An experience section was not detected.");
    recommendations.push("Add experience, internships, or leadership examples with clear outcomes.");
  }
  if (!detectedSections.includes("projects")) {
    issues.push("No projects section was detected.");
    recommendations.push(`Add 2–3 relevant projects that demonstrate ${role.label} capabilities.`);
  }
  if (metricCount < 3) {
    issues.push("Few measurable outcomes were detected.");
    recommendations.push("Quantify achievements with numbers, percentages, time saved, revenue, or scale.");
  }
  if (!hasContact) {
    issues.push("Contact details look incomplete.");
    recommendations.push("Include a professional email address and a reachable phone number near your name.");
  }
  if (text.length < 700) {
    issues.push("The extracted resume is quite short.");
    recommendations.push("Add context to your strongest experience instead of listing responsibilities alone.");
  }
  if (recommendations.length === 0) {
    recommendations.push("Keep tailoring keywords and impact statements to each target role.");
    recommendations.push("Review the matched keywords and move the most relevant evidence higher on the page.");
  }

  return {
    matchedSkills,
    missingSkills,
    matchedKeywords,
    missingKeywords,
    detectedSections,
    missingSections,
    issues,
    recommendations,
    scoreExplanations: {
      ats: "Keyword coverage, section presence, contact details, length, and a dedicated skills section.",
      skills: `${matchedSkills.length} of ${allSkills.length} role-relevant skills were found.`,
      experience: hasExperienceLanguage
        ? "Experience language and date signals were detected."
        : "Add role context, dates, and outcomes to make experience easier to evaluate.",
      structure: `${detectedSections.length} resume sections were detected; the score rewards role-relevant sections.`,
      projects: detectedSections.includes("projects")
        ? "Projects are present and measurable outcomes contribute to the score."
        : "Projects and measurable outcomes are not both visible yet.",
      keywords: `${matchedKeywords.length} of ${role.keywords.length} supporting keywords were found.`,
    },
    scores: {
      overall,
      ats,
      skills: skillsScore,
      experience: experienceScore,
      structure: structureScore,
      projects: projectScore,
      keyword: keywordScore,
    },
  };
}