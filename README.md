# SupportFlow AI

> Turning messy customer problems into structured customer-success workflows.

SupportFlow AI transforms an unstructured customer message into a structured, human-reviewable Customer Success workflow. Paste a raw customer message — a complaint, a question, a vague "it doesn't work" — and the app returns an organised analysis: what the customer is experiencing, what the impact is, how urgent it is and why, what information is still missing, what to do next, whether to escalate, what to tell the customer, and when to follow up.

This is a personal learning and portfolio project, not a production support system.

---

## What It Does

- Issue classification and priority reasoning (not just a label — the *why* behind it)
- Customer impact analysis
- Known-fact extraction vs. missing-information detection
- Recommended workflow as an interactive checklist
- Escalation guidance with conditional, evidence-based routing
- Customer response drafting with one-click copy
- Follow-up recommendations (4 hours / 24 hours / 48 hours / 1 week)
- Adoption / retention / training / expansion signal detection

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4 |
| Backend | Node.js, Express 5, TypeScript |
| AI | OpenAI chat completions API (server-side only) |
| Package manager | pnpm workspaces |
| Hosting | Replit (Autoscale deployment) |

No database, no authentication, no payments.

---

## Project Structure

```
.
├── artifacts/
│   ├── supportflow/          # React frontend (Vite)
│   │   └── src/
│   │       └── pages/home.tsx     # Main analysis dashboard
│   └── api-server/           # Express API server
│       └── src/
│           ├── routes/
│           │   └── issueAnalysis.ts   # POST /api/issue-analysis
│           └── services/
│               └── customerAnalyzer.ts  # Prompt + AI call + validation
├── lib/
│   ├── api-spec/             # OpenAPI spec (source of truth)
│   ├── api-client-react/     # Generated TanStack Query hooks
│   └── api-zod/              # Generated Zod schemas
├── package.json
└── pnpm-workspace.yaml
```

---

## Running on Replit

This project is designed to run on [Replit](https://replit.com).

1. **Import the project** — upload or fork this repository on Replit
2. **Set your API key** — add `OPENAI_API_KEY` as a Replit Secret
3. **Install dependencies** — Replit runs `pnpm install` automatically
4. **Start the workflows**:
   - API Server: `pnpm --filter @workspace/api-server run dev`
   - Frontend: `pnpm --filter @workspace/supportflow run dev`

The frontend calls `/api/issue-analysis`, which Replit's infrastructure routes to the API server. The API credentials are handled entirely server-side and are never exposed to the browser.

> **Note:** The API routing between the frontend and the backend depends on Replit's path-based proxy. Running locally without that proxy requires an additional Vite proxy config.

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `OPENAI_API_KEY` | Yes | Your OpenAI API key — kept server-side, never sent to the browser |
| `ANALYSIS_MODEL` | No | Override the model (default: `gpt-4o-mini`) |

---

## AI Design Decisions

**Prompt constraints over inference.** The model is instructed to operate strictly as a Customer Success Operations Analyst with explicit hard rules: never invent facts, never fabricate errors or customer information, never promise outcomes or timelines that are not known, and always name what should be verified when information is missing.

**Structured JSON output.** The model must return a fixed schema. The server validates every field and safely defaults anything malformed before the UI ever sees it.

**Facts vs. hypotheses.** Recommended actions frame unconfirmed causes as areas to investigate, not confirmed problems.

**Evidence-based signals only.** Expansion, retention, training, and adoption signals are only flagged when there is actual evidence in the customer's message.

**Human-in-the-loop.** Every analysis carries a visible reminder that AI-generated recommendations should be reviewed before being communicated to customers.

---

## Rate Limiting

The API applies a rate limit of 10 requests per 15 minutes per IP to control OpenAI usage costs.

---

## Limitations

- Personal learning and portfolio project — not a production customer support system
- No persistence — each analysis is independent
- Recommendations are based only on the information provided in the customer message
- API routing relies on Replit's infrastructure

---

## Future Directions (not implemented)

These do not exist today — they are directions the project could grow:

- CRM / helpdesk integration (Zendesk, Intercom, Freshdesk)
- Customer health scoring
- Ticket history and follow-up reminders
- Knowledge-base retrieval (RAG)
- Workflow analytics
- Human feedback loop for prompt improvement
- Slack / email integrations
