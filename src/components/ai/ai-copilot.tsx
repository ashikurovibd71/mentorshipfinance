"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Bot,
  HelpCircle,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import {
  GLOBAL_PRESETS,
  resolveModuleByPath,
  type PresetQuestion,
  type QuickLinkAction,
} from "@/lib/ai/knowledge-base";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  moduleTitle?: string;
  quickLinks?: QuickLinkAction[];
  suggestedPresets?: PresetQuestion[];
}

function renderFormattedText(text: string) {
  const lines = text.split("\n");
  return lines.map((line, idx) => {
    // Simple inline bold & code parser without dangerous HTML injection
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <p key={idx} className={cn("leading-relaxed", idx > 0 ? "mt-1.5" : "")}>
        {tokens.map((tok, tIdx) => {
          if (tok.startsWith("**") && tok.endsWith("**")) {
            return (
              <strong key={tIdx} className="font-semibold text-slate-900">
                {tok.slice(2, -2)}
              </strong>
            );
          }
          if (tok.startsWith("`") && tok.endsWith("`")) {
            return (
              <code
                key={tIdx}
                className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-brand-800"
              >
                {tok.slice(1, -1)}
              </code>
            );
          }
          return <React.Fragment key={tIdx}>{tok}</React.Fragment>;
        })}
      </p>
    );
  });
}

export function AiCopilot({
  open: controlledOpen,
  onOpenChange,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const pathname = usePathname() || "/dashboard";
  const currentModule = React.useMemo(
    () => resolveModuleByPath(pathname),
    [pathname]
  );

  const [internalOpen, setInternalOpen] = React.useState(false);
  const isOpen = controlledOpen ?? internalOpen;
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (onOpenChange) onOpenChange(next);
      setInternalOpen(next);
    },
    [onOpenChange]
  );

  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen]);

  async function askAssistant(question: string, intentHint?: string) {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!intentHint) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          intentHint,
          pathname,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to get response");
      }

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: data.answer,
        moduleTitle: data.moduleTitle,
        quickLinks: data.quickLinks,
        suggestedPresets: data.suggestedPresets,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-err-${Date.now()}`,
          role: "assistant",
          text: `${currentModule.summaryBn}\n\n${currentModule.formGuideBn}`,
          moduleTitle: currentModule.title,
          quickLinks: currentModule.quickLinks,
          suggestedPresets: currentModule.presets,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const activePresets = React.useMemo(() => {
    const combined = [...currentModule.presets];
    for (const g of GLOBAL_PRESETS) {
      if (!combined.some((p) => p.label === g.label) && combined.length < 6) {
        combined.push(g);
      }
    }
    return combined;
  }, [currentModule]);

  return (
    <div className="no-print">
      {/* Floating Launch Button */}
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Accounting Assistant"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-brand-700 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-brand-800 active:bg-brand-900 transition-all cursor-pointer"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>AI গাইড</span>
        </button>
      ) : null}

      {/* Smart Copilot Drawer */}
      {isOpen ? (
        <section
          aria-label="AI Accounting Guide"
          className="fixed bottom-4 right-4 z-50 flex h-[min(640px,85dvh)] w-[min(430px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 bg-brand-700 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">
                  স্মার্ট বাংলা AI গাইড
                </p>
                <p className="truncate text-[11px] text-brand-100">
                  বর্তমান পেজ: {currentModule.title}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title="Reset chat"
                  aria-label="Reset AI chat"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Guide"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Messages & Pre-set Quick Questions */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto bg-slate-50/70 p-4 space-y-4"
          >
            {/* Always-ready Page Overview + Pre-set Question Chips */}
            <div className="rounded-xl border border-brand-200/80 bg-white p-3.5 shadow-2xs space-y-3">
              <div className="flex items-start gap-2">
                <HelpCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-700"
                  aria-hidden="true"
                />
                <div className="text-xs text-slate-700">
                  <p className="font-semibold text-slate-900">
                    {currentModule.title} — যেকোনো সেট করা প্রশ্নে ক্লিক করুন:
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    কিছুই টাইপ করতে হবে না — নিচের যেকোনো প্রশ্নে ক্লিক করলেই বাংলায় ফর্ম ও টেবিলের সম্পূর্ণ গাইড পাবেন।
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {activePresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={loading}
                    onClick={() => askAssistant(preset.label, preset.intent)}
                    className="rounded-lg border border-brand-200 bg-brand-50/80 px-2.5 py-1.5 text-left text-xs font-medium text-brand-800 hover:bg-brand-100 hover:border-brand-300 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex flex-col gap-1.5",
                  msg.role === "user" ? "items-end" : "items-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs",
                    msg.role === "user"
                      ? "bg-brand-700 text-white rounded-br-sm"
                      : "bg-white border border-slate-200 text-slate-700 rounded-bl-sm"
                  )}
                >
                  {msg.role === "assistant" && msg.moduleTitle ? (
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-brand-700">
                      {msg.moduleTitle}
                    </p>
                  ) : null}
                  {msg.role === "user" ? (
                    <p>{msg.text}</p>
                  ) : (
                    renderFormattedText(msg.text)
                  )}

                  {msg.role === "assistant" &&
                  msg.quickLinks &&
                  msg.quickLinks.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                      {msg.quickLinks.map((ql) => (
                        <Link
                          key={ql.href}
                          href={ql.href}
                          className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-1 text-[11px] font-semibold text-brand-800 hover:bg-brand-100"
                        >
                          <span>{ql.label}</span>
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ))}

            {loading ? (
              <div className="flex items-center gap-2 text-xs text-slate-500 px-1">
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-brand-700"
                  aria-hidden="true"
                />
                <span>উত্তর প্রস্তুত হচ্ছে...</span>
              </div>
            ) : null}
          </div>

          {/* Compact Quick-Ask Strip when chat is active */}
          {messages.length > 0 ? (
            <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 bg-slate-50 px-3 py-2">
              {activePresets.slice(0, 4).map((preset) => (
                <button
                  key={`bar-${preset.id}`}
                  type="button"
                  disabled={loading}
                  onClick={() => askAssistant(preset.label, preset.intent)}
                  className="shrink-0 rounded-full border border-brand-200 bg-white px-2.5 py-1 text-[11px] font-medium text-brand-800 hover:bg-brand-50 cursor-pointer disabled:opacity-50"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          ) : null}

          {/* Input Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askAssistant(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="বাংলা বা বাংলিশে প্রশ্ন লিখুন বা উপরে ক্লিক করুন..."
              aria-label="Ask AI Accounting Assistant"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none"
            />
            <Button
              type="submit"
              size="sm"
              disabled={loading || !input.trim()}
              aria-label="Send question"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
