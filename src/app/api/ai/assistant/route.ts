import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/auth/session";
import { listAccounts } from "@/services/account.service";
import { listEmployees } from "@/services/employee.service";
import {
  listBooks,
  listDeliveries,
  listStudents,
} from "@/services/book-dispatch.service";
import { isCourierConfigured } from "@/lib/courier/providers";
import { getCompanySettings } from "@/services/settings.service";
import { sumMoney } from "@/lib/money";
import { handleApiError } from "@/services/errors";
import {
  generateSmartAssistantReply,
  MODULE_KNOWLEDGE,
  resolveModuleByPath,
  type LiveFinanceContext,
} from "@/lib/ai/knowledge-base";

const assistantRequestSchema = z.object({
  question: z.string().trim().min(1).max(600),
  intentHint: z.string().trim().max(80).optional(),
  pathname: z.string().trim().max(200).default("/dashboard"),
});

async function tryGeminiAnswer({
  question,
  pathname,
  liveContext,
  fallbackAnswer,
}: {
  question: string;
  pathname: string;
  liveContext: LiveFinanceContext;
  fallbackAnswer: string;
}): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const currentMod = resolveModuleByPath(pathname);
  const knowledgeSummary = MODULE_KNOWLEDGE.map(
    (m) =>
      `## ${m.title} (${m.routePrefixes.join(", ")})\n${m.summaryBn}\n${m.formGuideBn}\n${m.tableFilterGuideBn}\n${m.actionsAndRulesBn}`
  ).join("\n\n");

  const systemPrompt = [
    `You are the built-in smart AI Accounting Assistant for ${liveContext.companyName}.`,
    `ALWAYS reply in clear, friendly, natural Bengali (বাংলা ভাষা), even if the user writes in Banglish or English, mentioning exact UI button/field labels alongside Bengali explanations using bullet points or numbered steps.`,
    `Do NOT ask follow-up questions back to the user — give complete, self-contained answers.`,
    `Current page the user is viewing: ${currentMod.title} (${pathname}).`,
    `Live Workspace Status: Active accounts=${liveContext.activeAccountCount} (${liveContext.accounts.map((a) => `${a.name}: ${liveContext.currencySymbol}${a.currentBalance}`).join(", ")}), Total Balance=${liveContext.currencySymbol}${liveContext.totalCashAndBankBalance}, Teachers/Staff=${liveContext.employeeCount}, Negative Balance Guard=${liveContext.preventNegativeBalance ? "ON" : "OFF"}, Gmail SMTP=${liveContext.smtpConfigured ? `Configured (${liveContext.smtpUser})` : "Not Configured"}, Active Courier=${liveContext.activeCourierProvider || "steadfast"} (${liveContext.courierConfigured ? "Configured" : "Needs API Key"}), Auto-Dispatch on Scan=${liveContext.autoDispatchOnScan ? "ON" : "OFF"}, Books=${liveContext.bookCount ?? 0} (Available Stock=${liveContext.totalAvailableBookStock ?? 0}), Pending Students=${liveContext.pendingStudentsCount ?? 0}, Deliveries=${liveContext.totalDeliveriesCount ?? 0} (API Failed=${liveContext.failedDeliveriesCount ?? 0}).`,
    `Exact Application Guide:\n${knowledgeSummary}`,
    `Fallback Baseline Guide:\n${fallbackAnswer}`,
  ].join("\n\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemPrompt}\n\nUser Question: ${question}` }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 700,
          },
        }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text || null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    await requireApiSession();
    const body = await request.json();
    const input = assistantRequestSchema.parse(body);

    const [accounts, employees, settings, books, students, deliveries] =
      await Promise.all([
        listAccounts(),
        listEmployees({ status: "active" }),
        getCompanySettings(),
        listBooks().catch(() => []),
        listStudents().catch(() => []),
        listDeliveries().catch(() => []),
      ]);

    const activeAccounts = accounts.filter((a) => a.isActive);
    const activeProvider = settings.activeCourierProvider || "steadfast";
    const liveContext: LiveFinanceContext = {
      companyName: settings.companyName || "Mentorship Finance",
      currencySymbol: settings.currencySymbol || "৳",
      preventNegativeBalance: settings.preventNegativeBalance,
      smtpConfigured: Boolean(
        (settings.smtpUser || process.env.SMTP_USER) &&
          (settings.smtpPass || process.env.SMTP_PASS) &&
          settings.smtpEnabled
      ),
      smtpUser: settings.smtpUser || process.env.SMTP_USER || null,
      activeAccountCount: activeAccounts.length,
      accounts: activeAccounts.map((a) => ({
        name: a.name,
        accountType: a.accountType,
        currentBalance: a.currentBalance,
      })),
      employeeCount: employees.length,
      totalCashAndBankBalance: sumMoney(
        activeAccounts.map((a) => a.currentBalance)
      ),
      activeCourierProvider: activeProvider,
      courierConfigured: isCourierConfigured(
        activeProvider,
        settings.courierConfigs
      ),
      autoDispatchOnScan: settings.autoDispatchOnScan ?? true,
      bookCount: books.length,
      totalAvailableBookStock: books.reduce(
        (sum, b) => sum + (b.availableStock || 0),
        0
      ),
      pendingStudentsCount: students.filter(
        (s) => s.dispatchStatus === "pending"
      ).length,
      totalDeliveriesCount: deliveries.length,
      failedDeliveriesCount: deliveries.filter(
        (d) => d.courierStatus === "api_failed"
      ).length,
    };

    const reply = generateSmartAssistantReply({
      question: input.question,
      intentHint: input.intentHint,
      pathname: input.pathname,
      liveContext,
    });

    // Optionally enhance custom free-form queries when GEMINI_API_KEY is configured
    if (!input.intentHint && process.env.GEMINI_API_KEY) {
      const geminiText = await tryGeminiAnswer({
        question: input.question,
        pathname: input.pathname,
        liveContext,
        fallbackAnswer: reply.answer,
      });
      if (geminiText) {
        reply.answer = geminiText;
        reply.source = "gemini";
      }
    }

    return NextResponse.json(reply);
  } catch (error) {
    return handleApiError(error);
  }
}
