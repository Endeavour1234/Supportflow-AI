# SupportFlow AI

### Turning messy customer problems into structured customer-success workflows.

## What It Is

SupportFlow AI is a web application that transforms an unstructured customer message into a structured, human-reviewable Customer Success workflow. You paste a raw customer message — a complaint, a question, a vague "it doesn't work" — and the app returns an organized analysis: what the customer is experiencing, what the impact is, how urgent it is and why, what information is still missing, what to do next, whether to escalate, what to tell the customer, and when to follow up.

It is not a chatbot. The central idea is that AI can convert messy customer input into a repeatable operational process, while a human stays in the loop for every decision. The output is a working surface — an interactive checklist, a drafted response you can copy and edit, a follow-up selector — rather than a wall of generated text.

This is a personal learning and portfolio project. It is not a production support system, and no real customers or companies are represented anywhere in it.

## Why I Built It

Customer issues rarely arrive as neat, structured tickets. They arrive as ambiguous messages, incomplete information, frustration, deadlines, and competing priorities. I wanted to explore whether AI could help turn that ambiguity into a repeatable workflow while keeping a human in the loop — assisting the person doing the work rather than replacing their judgment.

## What It Does

- Issue classification
- Customer impact analysis
- Priority reasoning (not just a label — the "why" behind it)
- Known-fact extraction
- Missing-information detection
- Recommended workflow generation as an interactive checklist
- Escalation guidance with generic team routing
- Customer response drafting with one-click copy
- Follow-up recommendations (4 hours / 24 hours / 48 hours / 1 week)
- Adoption / retention / training / expansion signal detection

## How It Works

```
Customer Message
        ↓
   AI Analysis
        ↓
Structured Output
        ↓
    Workflow
        ↓
  Human Review
```

The frontend sends the raw message to a small server-side API route. The server calls a language model acting as a "Customer Success Operations Analyst", validates and repairs the structured JSON it returns, and sends it back to the browser. The frontend renders that structure as an interactive dashboard.

## AI Approach

- **Prompt design.** The model is instructed to operate as a Customer Success Operations Analyst with explicit rules: never invent facts, never fabricate errors or customer information, never promise outcomes or timelines that are not known, and explicitly name what should be verified when information is missing.
- **Structured outputs.** The model must return a fixed JSON schema (category, priority, confidence, facts, gaps, actions, escalation, response, follow-up, signal). The server validates every field and repairs or safely defaults anything malformed before the UI ever sees it.
- **Controlled recommendations.** Ambiguous input ("It doesn't work") produces an UNKNOWN / needs-triage result with clarifying questions rather than invented specifics. Opportunity signals are only reported when there is actual evidence in the message.
- **Human-in-the-loop review.** Every analysis carries a visible reminder that AI-generated recommendations should be reviewed by a human before being communicated to customers or used for operational decisions.

## Technology Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Backend:** A small Express API route that performs the AI call server-side
- **AI:** OpenAI-compatible chat completions API, configured through environment variables — credentials are never exposed to the frontend
- **No database, authentication, or payments** — Version 1 is intentionally simple

## What I Learned

- Prompt design for operational (not conversational) AI use
- Getting reliable structured JSON out of a language model, and defending against the times it isn't reliable
- Workflow thinking: turning analysis into checkable, assignable steps
- Customer-impact prioritization and explaining "why", not just "what"
- Exception handling: empty input, vague input, API failures, malformed output, rate limits
- Human-in-the-loop decision making as a product principle, not an afterthought
- Turning unstructured information into repeatable processes

## Limitations

- This is a personal learning project and not a production customer support system.
- AI-generated recommendations should be reviewed by a human.
- Recommendations are based only on information provided in the customer message.
- Nothing is persisted — each analysis is independent, and follow-up selection is a workflow step, not an actual reminder.

## Future Ideas

These do not exist today — they are directions the project could grow:

- CRM integration
- Ticket history
- Customer health scoring
- Automated follow-up reminders
- Knowledge-base retrieval
- Workflow analytics
- Human feedback loop
- Helpdesk integrations
- Slack/email integrations
