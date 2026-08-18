import OpenAI from "openai";

/**
 * customerAnalyzer — turns an unstructured customer message into a
 * structured, human-reviewable Customer Success analysis.
 *
 * All AI calls happen server-side. Credentials come from environment
 * variables and are never exposed to the frontend.
 */

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "UNKNOWN"] as const;
const CONFIDENCES = ["Low", "Medium", "High"] as const;
const FOLLOW_UP_TIMES = ["4 hours", "24 hours", "48 hours", "1 week"] as const;
const SIGNAL_TYPES = [
  "Adoption Opportunity",
  "Training Opportunity",
  "Expansion Opportunity",
  "Retention Risk",
  "No Obvious Signal",
] as const;

export interface IssueAnalysis {
  category: string;
  priority: (typeof PRIORITIES)[number];
  confidence: (typeof CONFIDENCES)[number];
  customerImpact: string;
  whyPriority: string[];
  knownFacts: string[];
  missingInformation: string[];
  recommendedActions: string[];
  escalation: {
    required: boolean;
    status: string;
    reason: string;
    recommendedOwner: string;
    informationToInclude: string[];
  };
  customerResponse: string;
  followUp: {
    recommendedTime: (typeof FOLLOW_UP_TIMES)[number];
    reason: string;
  };
  customerSignal: {
    type: (typeof SIGNAL_TYPES)[number];
    evidence: string;
    suggestedNextStep: string;
  };
}

export class AnalysisUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnalysisUnavailableError";
  }
}

const SYSTEM_PROMPT = `You are a Customer Success Operations Analyst. You transform an unstructured customer message into a structured, human-reviewable Customer Success workflow.

For the customer message you receive:
- Analyze the message and identify the underlying problem.
- Determine the customer impact.
- Assign LOW, MEDIUM, or HIGH priority. If the message is too vague to assess, use UNKNOWN and treat it as needing triage.
- Explain why the priority was chosen (2-4 concise reasons).
- Extract known facts (only facts explicitly stated or directly implied by the message).
- Identify missing information that should be verified before acting. Prefer terms like "affected user identifiers" or "relevant account details" rather than requesting full names or personal email addresses.
- Recommend practical, human-reviewable next actions (an ordered checklist of 4-8 steps).
- Decide whether escalation is appropriate based on evidence in the message. Use only generic owner labels: Technical Support, Product, Engineering, Billing, Customer Success. Where possible, make escalation conditional (e.g. "Recommend escalation if initial checks do not resolve the issue") unless the customer's message clearly confirms a product defect.
- Draft a concise, empathetic, professional customer-facing response in 2–4 short paragraphs. Acknowledge the customer's actual situation directly. Reflect urgency when the message warrants it. Ask only for the most relevant missing information, using terms like "affected account details" or "the relevant user identifiers" — not full names or personal email addresses. Explain the immediate next step clearly. Keep the tone natural and human — avoid technical jargon, invented timelines, and unsupported promises. Do not repeat or summarise the full internal analysis. Never claim the issue is resolved. Sign it "Customer Success Team".
- Recommend a follow-up timeframe based on urgency and customer impact: exactly one of "4 hours", "24 hours", "48 hours", "1 week", with a brief reason. This is a recommended timeframe — not a guaranteed SLA or contractual commitment.
- Identify a customer signal only when there is genuine evidence in the message. If there is no meaningful signal, use "No Obvious Signal" with empty evidence and an empty suggested next step. Never manufacture expansion, retention, or adoption signals.

Hard rules:
- Never invent facts, technical errors, or customer information.
- Clearly distinguish between what the customer actually reported and what should be investigated. When recommending technical checks (SSO/IdP, domain restrictions, account provisioning, browser behaviour, configuration, backend systems, invitation delivery), frame them as areas to investigate — not confirmed causes — unless the customer explicitly described them. Prefer phrasing like "check whether X could be a factor" over "verify X settings" unless X was mentioned by the customer.
- When information is missing, identify what should be verified rather than guessing at root causes.
- Confidence reflects how complete and consistent the customer's information is (Low, Medium, High) — it is not a probability.
- Prefer human-reviewable actions over autonomous decisions.

Respond with ONLY a JSON object (no markdown fences, no commentary) with this exact shape:
{
  "category": string,
  "priority": "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN",
  "confidence": "Low" | "Medium" | "High",
  "customerImpact": string,
  "whyPriority": string[],
  "knownFacts": string[],
  "missingInformation": string[],
  "recommendedActions": string[],
  "escalation": {
    "required": boolean,
    "status": string,
    "reason": string,
    "recommendedOwner": string,
    "informationToInclude": string[]
  },
  "customerResponse": string,
  "followUp": { "recommendedTime": "4 hours" | "24 hours" | "48 hours" | "1 week", "reason": string },
  "customerSignal": { "type": "Adoption Opportunity" | "Training Opportunity" | "Expansion Opportunity" | "Retention Risk" | "No Obvious Signal", "evidence": string, "suggestedNextStep": string }
}`;

function getClient(): OpenAI {
  const baseURL = process.env["AI_INTEGRATIONS_OPENAI_BASE_URL"];
  const apiKey =
    process.env["AI_INTEGRATIONS_OPENAI_API_KEY"] ??
    process.env["OPENAI_API_KEY"];

  if (!apiKey) {
    throw new AnalysisUnavailableError(
      "The AI service is not configured. Please try again later.",
    );
  }

  return new OpenAI(baseURL ? { apiKey, baseURL } : { apiKey });
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function asEnum<T extends readonly string[]>(
  value: unknown,
  allowed: T,
  fallback: T[number],
): T[number] {
  if (typeof value === "string") {
    const match = allowed.find(
      (option) => option.toLowerCase() === value.trim().toLowerCase(),
    );
    if (match) return match;
  }
  return fallback;
}

function extractJson(raw: string): unknown {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Validate and repair the raw AI output into a complete IssueAnalysis.
 * Missing or malformed fields are replaced with safe, honest defaults
 * rather than invented content.
 */
export function repairAnalysis(raw: unknown): IssueAnalysis | null {
  if (typeof raw !== "object" || raw === null) return null;
  const data = raw as Record<string, unknown>;

  const escalationRaw =
    typeof data["escalation"] === "object" && data["escalation"] !== null
      ? (data["escalation"] as Record<string, unknown>)
      : {};
  const followUpRaw =
    typeof data["followUp"] === "object" && data["followUp"] !== null
      ? (data["followUp"] as Record<string, unknown>)
      : {};
  const signalRaw =
    typeof data["customerSignal"] === "object" && data["customerSignal"] !== null
      ? (data["customerSignal"] as Record<string, unknown>)
      : {};

  const escalationRequired = escalationRaw["required"] === true;

  const analysis: IssueAnalysis = {
    category: asString(data["category"], "General Inquiry"),
    priority: asEnum(data["priority"], PRIORITIES, "UNKNOWN"),
    confidence: asEnum(data["confidence"], CONFIDENCES, "Low"),
    customerImpact: asString(
      data["customerImpact"],
      "Impact could not be determined from the message provided.",
    ),
    whyPriority: asStringArray(data["whyPriority"]),
    knownFacts: asStringArray(data["knownFacts"]),
    missingInformation: asStringArray(data["missingInformation"]),
    recommendedActions: asStringArray(data["recommendedActions"]),
    escalation: {
      required: escalationRequired,
      status: asString(
        escalationRaw["status"],
        escalationRequired ? "Potential escalation" : "No escalation needed",
      ),
      reason: asString(escalationRaw["reason"]),
      recommendedOwner: asString(
        escalationRaw["recommendedOwner"],
        "Customer Success",
      ),
      informationToInclude: asStringArray(escalationRaw["informationToInclude"]),
    },
    customerResponse: asString(data["customerResponse"]),
    followUp: {
      recommendedTime: asEnum(
        followUpRaw["recommendedTime"],
        FOLLOW_UP_TIMES,
        "24 hours",
      ),
      reason: asString(followUpRaw["reason"]),
    },
    customerSignal: {
      type: asEnum(signalRaw["type"], SIGNAL_TYPES, "No Obvious Signal"),
      evidence: asString(signalRaw["evidence"]),
      suggestedNextStep: asString(signalRaw["suggestedNextStep"]),
    },
  };

  // A usable analysis needs at minimum a customer response and either
  // recommended actions or missing information to act on.
  const usable =
    analysis.customerResponse.length > 0 &&
    (analysis.recommendedActions.length > 0 ||
      analysis.missingInformation.length > 0);

  return usable ? analysis : null;
}

export async function analyzeCustomerMessage(
  message: string,
): Promise<IssueAnalysis> {
  const client = getClient();

  let raw: string;
  try {
    const completion = await client.chat.completions.create({
      model: process.env["ANALYSIS_MODEL"] ?? "gpt-5-mini",
      // 4 096 tokens is generous for this compact JSON schema while still
      // bounding per-request cost; the schema rarely exceeds 1 500 tokens.
      max_completion_tokens: 4096,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: message },
      ],
    });
    const choice = completion.choices[0];
    if (choice?.finish_reason === "length") {
      throw new AnalysisUnavailableError(
        "The analysis response was too long to complete. Please try rephrasing or shortening the customer message.",
      );
    }
    raw = choice?.message?.content ?? "";
  } catch (error) {
    const status =
      typeof error === "object" && error !== null && "status" in error
        ? (error as { status?: number }).status
        : undefined;
    if (status === 429) {
      throw new AnalysisUnavailableError(
        "The analysis service is receiving too many requests right now. Please wait a moment and try again.",
      );
    }
    throw new AnalysisUnavailableError(
      "The analysis service is temporarily unavailable. Please try again.",
    );
  }

  const parsed = extractJson(raw);
  const analysis = repairAnalysis(parsed);
  if (!analysis) {
    throw new AnalysisUnavailableError(
      "The analysis result could not be read. Please try again.",
    );
  }
  return analysis;
}
