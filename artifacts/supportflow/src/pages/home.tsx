import React, { useState, useEffect } from 'react';
import { useAnalyzeIssue } from '@workspace/api-client-react';
import { 
  CheckCircle2, 
  Circle, 
  AlertTriangle, 
  Info, 
  Copy, 
  Check, 
  RefreshCcw, 
  ArrowRight,
  ShieldAlert,
  Clock,
  MessageSquare,
  Activity,
  AlertCircle,
  TrendingUp,
  Tag,
  Zap,
} from 'lucide-react';
import type { IssueAnalysis } from '@workspace/api-client-react';

const EXAMPLES = [
  {
    label: "Onboarding blocker",
    text: "We're onboarding 40 employees next Monday but six users aren't receiving their invitations."
  },
  {
    label: "Product issue",
    text: "The workflow completes successfully but the final notification isn't being sent to the assigned user."
  },
  {
    label: "Billing question",
    text: "Our invoice looks higher than expected this month. Can someone explain the additional charge?"
  },
  {
    label: "Product education",
    text: "We've been trying to create an approval workflow but we're not sure how to configure the approval step."
  },
  {
    label: "Expansion signal",
    text: "We've been using the workflow for three months and it's saved our team a huge amount of manual work. We're thinking about rolling it out to another department."
  }
];

const LOADING_PHRASES = [
  "Understanding customer issue...",
  "Assessing customer impact...",
  "Building recommended workflow..."
];

export default function Home() {
  const [message, setMessage] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  
  const analyzeIssue = useAnalyzeIssue();
  
  const handleAnalyze = () => {
    if (!message.trim()) {
      setValidationError("Please enter a customer message to analyze.");
      return;
    }
    if (message.trim().length < 10) {
      setValidationError("Please provide a bit more detail about the issue.");
      return;
    }
    setValidationError(null);
    analyzeIssue.mutate({ data: { message } });
  };

  const handleExampleClick = (text: string) => {
    setMessage(text);
    setValidationError(null);
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <Header />
      
      <main className="flex-1 max-w-6xl w-full mx-auto p-6 md:p-8 flex flex-col">
        {!analyzeIssue.data && !analyzeIssue.isPending && (
          <div className="max-w-3xl mx-auto w-full mt-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
              <div className="p-6">
                <label htmlFor="issue-input" className="block text-sm font-medium text-foreground mb-3">
                  Paste a customer message or support issue
                </label>
                <textarea
                  id="issue-input"
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  className={`w-full min-h-[160px] p-4 text-base bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-y ${validationError ? 'border-destructive' : 'border-border'}`}
                  placeholder="We're onboarding 25 employees next Monday, but five users still can't access the platform even though invitations were sent. We're worried this will affect our training session."
                />
                
                {validationError && (
                  <div className="mt-3 flex items-center gap-2 text-destructive text-sm bg-destructive/10 px-3 py-2 rounded-md">
                    <AlertCircle className="w-4 h-4" />
                    <span>{validationError}</span>
                  </div>
                )}
                
                <div className="mt-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="flex-1 w-full">
                    <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wider">TRY AN EXAMPLE</p>
                    <div className="flex flex-wrap gap-2">
                      {EXAMPLES.map((example, i) => (
                        <button
                          key={i}
                          onClick={() => handleExampleClick(example.text)}
                          className="text-xs px-3 py-1.5 bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-secondary-border rounded-md transition-colors"
                        >
                          {example.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <button
                    onClick={handleAnalyze}
                    disabled={!message.trim()}
                    className="w-full sm:w-auto px-6 py-3 bg-primary text-primary-foreground font-medium rounded-lg shadow-sm hover:bg-primary/90 focus:ring-4 focus:ring-primary/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    Analyze Issue
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {analyzeIssue.isPending && <LoadingState />}

        {analyzeIssue.isError && !analyzeIssue.isPending && (
          <div className="max-w-2xl mx-auto w-full mt-24 text-center animate-in fade-in duration-500">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10 text-destructive mb-6">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-3">Something went wrong</h2>
            <p className="text-muted-foreground mb-8">
              We encountered an error while analyzing this issue. Please try again.
            </p>
            <button
              onClick={() => analyzeIssue.reset()}
              className="px-6 py-3 bg-secondary text-secondary-foreground font-medium rounded-lg hover:bg-secondary/80 transition-colors flex items-center justify-center gap-2 mx-auto"
            >
              <RefreshCcw className="w-4 h-4" />
              Try Again
            </button>
          </div>
        )}

        {analyzeIssue.data && !analyzeIssue.isPending && (
          <ResultsDashboard 
            analysis={analyzeIssue.data} 
            onReset={() => {
              analyzeIssue.reset();
              setMessage("");
            }} 
          />
        )}
      </main>
    </div>
  );
}

type ServiceStatus = "checking" | "ready" | "unavailable";

function useServiceStatus() {
  const [status, setStatus] = useState<ServiceStatus>("checking");
  useEffect(() => {
    fetch(`/api/issue-analysis/status`)
      .then((r) => r.json())
      .then((data: { configured: boolean }) => {
        setStatus(data.configured ? "ready" : "unavailable");
      })
      .catch(() => setStatus("unavailable"));
  }, []);
  return status;
}

function Header() {
  const status = useServiceStatus();
  const indicator = {
    checking: {
      className: "bg-slate-50 text-slate-500 border-slate-200",
      dot: "bg-slate-400",
      label: "Checking…",
    },
    ready: {
      className: "bg-green-50 text-green-700 border-green-200",
      dot: "bg-green-500",
      label: "AI Configured",
    },
    unavailable: {
      className: "bg-amber-50 text-amber-700 border-amber-200",
      dot: "bg-amber-400",
      label: "AI Not Configured",
    },
  }[status];

  return (
    <header className="flex items-center justify-between py-5 px-6 md:px-8 bg-card border-b border-border shadow-sm sticky top-0 z-10">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <Activity className="w-5 h-5 text-primary" />
          SupportFlow AI
        </h1>
        <p className="text-sm text-muted-foreground hidden sm:block mt-0.5">AI-assisted customer success workflows</p>
      </div>
      <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${indicator.className}`}>
        <div className={`w-2 h-2 rounded-full ${indicator.dot}`}></div>
        {indicator.label}
      </div>
    </header>
  );
}

function LoadingState() {
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % LOADING_PHRASES.length);
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex-1 flex flex-col items-center justify-center max-w-lg mx-auto w-full min-h-[400px]">
      <div className="relative w-16 h-16 mb-8">
        <div className="absolute inset-0 border-4 border-primary/20 rounded-full"></div>
        <div className="absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
      
      <div className="h-8 relative w-full overflow-hidden flex justify-center">
        {LOADING_PHRASES.map((phrase, i) => (
          <div 
            key={i}
            className={`absolute transition-all duration-500 text-lg font-medium text-foreground text-center ${
              i === phraseIndex 
                ? 'opacity-100 transform translate-y-0' 
                : i < phraseIndex 
                  ? 'opacity-0 transform -translate-y-8' 
                  : 'opacity-0 transform translate-y-8'
            }`}
          >
            {phrase}
          </div>
        ))}
      </div>
      
      <div className="w-64 h-2 bg-secondary rounded-full mt-6 overflow-hidden">
        <div 
          className="h-full bg-primary rounded-full transition-all duration-1000 ease-linear"
          style={{ width: `${((phraseIndex + 1) / LOADING_PHRASES.length) * 100}%` }}
        ></div>
      </div>
    </div>
  );
}

function ResultsDashboard({ analysis, onReset }: { analysis: IssueAnalysis, onReset: () => void }) {
  const [copied, setCopied] = useState(false);
  const [completedActions, setCompletedActions] = useState<Set<number>>(new Set());
  const [selectedFollowUp, setSelectedFollowUp] = useState(analysis.followUp.recommendedTime);

  const toggleAction = (index: number) => {
    setCompletedActions(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const copyResponse = () => {
    navigator.clipboard.writeText(analysis.customerResponse);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const priorityColors: Record<string, string> = {
    LOW: "bg-blue-50 text-blue-700 border-blue-200",
    MEDIUM: "bg-orange-50 text-orange-700 border-orange-200",
    HIGH: "bg-red-50 text-red-700 border-red-200",
    UNKNOWN: "bg-gray-50 text-gray-700 border-gray-200"
  };

  const priorityDot: Record<string, string> = {
    LOW: "bg-blue-500",
    MEDIUM: "bg-orange-500",
    HIGH: "bg-red-500",
    UNKNOWN: "bg-gray-400"
  };

  const signalColors: Record<string, string> = {
    "Expansion Opportunity": "bg-emerald-50 text-emerald-700 border-emerald-200",
    "Training Opportunity": "bg-blue-50 text-blue-700 border-blue-200",
    "Adoption Opportunity": "bg-violet-50 text-violet-700 border-violet-200",
    "Retention Risk": "bg-red-50 text-red-700 border-red-200",
    "No Obvious Signal": "bg-secondary text-muted-foreground border-border",
  };

  const completedPct = analysis.recommendedActions.length > 0
    ? Math.round((completedActions.size / analysis.recommendedActions.length) * 100)
    : 0;

  return (
    <div className="w-full animate-in fade-in slide-in-from-bottom-8 duration-700">
      {/* Page header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-foreground">Analysis Results</h2>
        <button 
          onClick={onReset}
          className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2"
        >
          <RefreshCcw className="w-4 h-4" />
          New Analysis
        </button>
      </div>

      {/* Main grid: left assessment column + right action column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* ── LEFT COLUMN: Issue Snapshot + Assessment ── */}
        <div className="lg:col-span-5 space-y-5">

          {/* Issue Snapshot */}
          <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border bg-secondary/40 flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              <h3 className="font-semibold text-foreground text-sm">Issue Snapshot</h3>
            </div>
            <div className="p-5 space-y-4">

              {/* Category + Priority row */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground mb-1 uppercase tracking-wider font-medium">Category</p>
                  <p className="font-semibold text-foreground text-sm leading-snug">{analysis.category}</p>
                </div>
                <div className="flex-shrink-0 text-right">
                  <p className="text-xs text-muted-foreground mb-1 uppercase tracking-wider font-medium">Priority</p>
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${priorityColors[analysis.priority]}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${priorityDot[analysis.priority]}`}></span>
                    {analysis.priority}
                  </span>
                </div>
              </div>

              {/* Customer Impact — prominent */}
              <div className="rounded-lg border border-border bg-secondary/30 px-4 py-3">
                <p className="text-xs text-muted-foreground mb-1.5 uppercase tracking-wider font-medium flex items-center gap-1.5">
                  <Zap className="w-3 h-3" />
                  Customer Impact
                </p>
                <p className="text-sm text-foreground font-medium leading-relaxed">{analysis.customerImpact}</p>
              </div>

              {/* Confidence */}
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Confidence</span>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    {["Low", "Medium", "High"].map((level) => (
                      <div
                        key={level}
                        className={`w-5 h-1.5 rounded-full transition-colors ${
                          (level === "Low" && ["Low","Medium","High"].indexOf(analysis.confidence) >= 0) ||
                          (level === "Medium" && ["Medium","High"].indexOf(analysis.confidence) >= 0) ||
                          (level === "High" && analysis.confidence === "High")
                            ? "bg-primary"
                            : "bg-border"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-foreground">{analysis.confidence}</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground -mt-2">
                Reflects how complete the customer's information is, not a mathematical probability.
              </p>
            </div>
          </div>

          {/* Assessment */}
          <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden p-5">
            <h3 className="font-semibold text-foreground mb-4 text-sm">Assessment</h3>

            {/* Why Priority */}
            <div className="mb-4">
              <h4 className="text-xs font-semibold text-foreground mb-2 flex items-center gap-1.5 uppercase tracking-wider">
                <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
                Why {analysis.priority} Priority?
              </h4>
              <ul className="space-y-1.5">
                {analysis.whyPriority.map((reason, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-primary mt-1 flex-shrink-0">•</span>
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-4 border-t border-border">
              {/* What We Know */}
              <div className="rounded-lg bg-green-50/60 border border-green-100 p-3">
                <h4 className="text-xs font-semibold text-green-800 mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                  What We Know
                </h4>
                {analysis.knownFacts.length > 0 ? (
                  <ul className="space-y-1.5">
                    {analysis.knownFacts.map((fact, i) => (
                      <li key={i} className="text-xs text-green-900 flex items-start gap-1.5">
                        <span className="text-green-500 mt-0.5 flex-shrink-0">✓</span>
                        <span>{fact}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-green-800/60 italic">None identified.</p>
                )}
              </div>

              {/* What We Don't Know */}
              <div className="rounded-lg bg-amber-50/60 border border-amber-100 p-3">
                <h4 className="text-xs font-semibold text-amber-800 mb-2 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-amber-500" />
                  What We Don't Know
                </h4>
                {analysis.missingInformation.length > 0 ? (
                  <ul className="space-y-1.5">
                    {analysis.missingInformation.map((info, i) => (
                      <li key={i} className="text-xs text-amber-900 flex items-start gap-1.5">
                        <AlertTriangle className="w-3 h-3 text-amber-500 mt-0.5 flex-shrink-0" />
                        <span>{info}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-amber-800/60 italic">Nothing critical missing.</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN: Workflow + Drafted Response ── */}
        <div className="lg:col-span-7 space-y-5">

          {/* Recommended Workflow */}
          <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border bg-secondary/40 flex items-center justify-between">
              <h3 className="font-semibold text-foreground flex items-center gap-2 text-sm">
                <CheckCircle2 className="w-4 h-4 text-primary" />
                Recommended Workflow
              </h3>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <div className="w-20 h-1.5 bg-border rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${completedPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-foreground">
                    {completedActions.size}/{analysis.recommendedActions.length}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground hidden sm:inline">completed</span>
              </div>
            </div>

            <div className="divide-y divide-border/60">
              {analysis.recommendedActions.map((action, i) => {
                const isCompleted = completedActions.has(i);
                return (
                  <div
                    key={i}
                    onClick={() => toggleAction(i)}
                    className={`flex items-start gap-3 px-5 py-3 cursor-pointer transition-colors select-none ${
                      isCompleted
                        ? 'bg-secondary/40'
                        : 'hover:bg-secondary/30'
                    }`}
                  >
                    <div className="mt-0.5 flex-shrink-0">
                      {isCompleted ? (
                        <CheckCircle2 className="w-4.5 h-4.5 text-green-500 w-[18px] h-[18px]" />
                      ) : (
                        <Circle className="w-[18px] h-[18px] text-muted-foreground/50" />
                      )}
                    </div>
                    <div className="flex items-start gap-2 flex-1 min-w-0">
                      <span className="text-xs font-semibold text-muted-foreground/60 mt-0.5 flex-shrink-0 w-5 text-right">{i + 1}.</span>
                      <p className={`text-sm leading-snug ${isCompleted ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                        {action}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Drafted Customer Response */}
          <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
              <h3 className="font-semibold text-foreground flex items-center gap-2 text-sm">
                <MessageSquare className="w-4 h-4 text-primary" />
                Drafted Response
              </h3>
              <button
                onClick={copyResponse}
                className="text-xs font-medium flex items-center gap-1.5 px-3 py-1.5 bg-secondary hover:bg-secondary/80 text-secondary-foreground rounded-md transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy Response'}
              </button>
            </div>
            <div className="p-5">
              <div className="bg-primary/[0.03] border border-primary/10 rounded-lg p-4 text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                {analysis.customerResponse}
              </div>
              <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1.5">
                <Info className="w-3 h-3 flex-shrink-0" />
                Review before sending — this is an AI-generated draft.
              </p>
            </div>
          </div>

        </div>
      </div>

      {/* ── BOTTOM ROW: Customer Signal | Follow-up | Escalation ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5">

        {/* Customer Signal */}
        <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-border bg-secondary/40 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-foreground text-sm">Customer Signal</h3>
          </div>
          <div className="p-4">
            {analysis.customerSignal.type === "No Obvious Signal" ? (
              <p className="text-sm text-muted-foreground italic">No obvious customer opportunity detected.</p>
            ) : (
              <div className="space-y-3">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${signalColors[analysis.customerSignal.type] ?? signalColors["No Obvious Signal"]}`}>
                  <Tag className="w-3 h-3" />
                  {analysis.customerSignal.type}
                </span>
                <p className="text-xs text-foreground">
                  <span className="font-medium text-muted-foreground">Evidence: </span>
                  {analysis.customerSignal.evidence}
                </p>
                {analysis.customerSignal.suggestedNextStep && (
                  <div className="bg-secondary/60 p-3 rounded-lg">
                    <p className="text-xs font-medium text-foreground mb-1 uppercase tracking-wider">Suggested Next Step</p>
                    <p className="text-xs text-muted-foreground">{analysis.customerSignal.suggestedNextStep}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Recommended Follow-up */}
        <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-border bg-secondary/40 flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-foreground text-sm">Recommended Follow-up</h3>
          </div>
          <div className="p-4 space-y-3">
            <p className="text-xs text-muted-foreground">Suggested timeframe based on urgency — not a guaranteed SLA.</p>
            <div className="flex flex-wrap gap-1.5">
              {["4 hours", "24 hours", "48 hours", "1 week"].map((time) => (
                <button
                  key={time}
                  onClick={() => setSelectedFollowUp(time as any)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                    selectedFollowUp === time
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background text-muted-foreground border-border hover:border-muted-foreground'
                  }`}
                >
                  {time}
                </button>
              ))}
            </div>
            <div className="bg-secondary/50 rounded-lg p-3">
              <p className="text-xs font-medium text-foreground mb-1 uppercase tracking-wider">Reason</p>
              <p className="text-xs text-muted-foreground">{analysis.followUp.reason}</p>
            </div>
          </div>
        </div>

        {/* Escalation */}
        <div className={`bg-card border rounded-xl shadow-sm overflow-hidden ${analysis.escalation.required ? 'border-orange-200' : 'border-border'}`}>
          <div className={`px-4 py-3 border-b flex items-center justify-between ${analysis.escalation.required ? 'border-orange-100 bg-orange-50/50' : 'border-border bg-secondary/40'}`}>
            <h3 className="font-semibold text-foreground flex items-center gap-2 text-sm">
              <ShieldAlert className={`w-4 h-4 ${analysis.escalation.required ? 'text-orange-500' : 'text-muted-foreground'}`} />
              Escalation
            </h3>
            {analysis.escalation.required ? (
              <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-orange-100 text-orange-800 border border-orange-200">
                May Be Required
              </span>
            ) : (
              <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-green-50 text-green-700 border border-green-200">
                Not Required
              </span>
            )}
          </div>
          <div className="p-4 space-y-3">
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Status</p>
              <p className="text-sm font-medium text-foreground">{analysis.escalation.status}</p>
            </div>
            {analysis.escalation.required && (
              <>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Recommended Owner</p>
                  <p className="text-sm font-medium text-foreground">{analysis.escalation.recommendedOwner}</p>
                </div>
                {analysis.escalation.reason && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-0.5">Reason</p>
                    <p className="text-xs text-foreground">{analysis.escalation.reason}</p>
                  </div>
                )}
                {analysis.escalation.informationToInclude.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Include in handoff:</p>
                    <ul className="space-y-1">
                      {analysis.escalation.informationToInclude.map((info, i) => (
                        <li key={i} className="text-xs text-foreground flex items-start gap-1.5">
                          <span className="text-muted-foreground mt-0.5">·</span>
                          {info}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── Human Review Notice — inline, scrolls with page ── */}
      <div className="mt-6 border border-border rounded-xl bg-secondary/30 px-5 py-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-foreground">Human Review Recommended</p>
          <p className="text-sm text-muted-foreground mt-0.5">
            AI-generated recommendations should be reviewed by a human before being communicated to customers or used for operational decisions.
          </p>
        </div>
      </div>
    </div>
  );
}
