import { describe, expect, it } from "vitest";
import {
  generateSmartAssistantReply,
  MODULE_KNOWLEDGE,
  resolveModuleByPath,
} from "../ai/knowledge-base";

describe("AI Accounting Knowledge Base", () => {
  it("resolves every module route accurately and provides preset questions", () => {
    const routes = [
      "/dashboard",
      "/income",
      "/income/new",
      "/expenses/new",
      "/accounts",
      "/ledger",
      "/payments",
      "/purchases",
      "/assets",
      "/books-dispatch",
      "/reports",
      "/settings",
    ];
    for (const r of routes) {
      const mod = resolveModuleByPath(r);
      expect(mod.presets.length).toBeGreaterThanOrEqual(3);
      expect(mod.formGuideBn.length).toBeGreaterThan(20);
      expect(mod.tableFilterGuideBn.length).toBeGreaterThan(20);
    }
    expect(MODULE_KNOWLEDGE.length).toBe(11);
  });

  it("answers Bengali form-filling and table-filtering questions contextually", () => {
    const formReply = generateSmartAssistantReply({
      question: "এই ফর্মটা কীভাবে ফিলাপ করবো?",
      pathname: "/income/new",
    });
    expect(formReply.moduleTitle).toContain("Credit");
    expect(formReply.answer).toContain("Title");
    expect(formReply.answer).toContain("ImgBB");

    const filterReply = generateSmartAssistantReply({
      question: "এই টেবিলে কীভাবে ফিল্টার করবো?",
      pathname: "/payments",
    });
    expect(filterReply.moduleTitle).toContain("Payment History");
    expect(filterReply.answer).toContain("Apply Filters");

    const liveReply = generateSmartAssistantReply({
      question: "আমার অ্যাকাউন্ট ব্যালেন্স কত আছে?",
      pathname: "/dashboard",
      liveContext: {
        companyName: "Mentorship Finance",
        currencySymbol: "৳",
        preventNegativeBalance: true,
        smtpConfigured: true,
        smtpUser: "nexoviasoftinfo@gmail.com",
        activeAccountCount: 1,
        accounts: [
          { name: "Office Cash", accountType: "cash", currentBalance: "5000.00" },
        ],
        employeeCount: 2,
        totalCashAndBankBalance: "5000.00",
      },
    });
    expect(liveReply.answer).toContain("Office Cash");
    expect(liveReply.answer).toContain("5000.00");
    expect(liveReply.answer).toContain("nexoviasoftinfo@gmail.com");

    const banglishMail = generateSmartAssistantReply({
      question: "teacher der salary dile kivabe mail jabe?",
      pathname: "/dashboard",
    });
    expect(banglishMail.answer).toContain("Gmail SMTP");
    expect(banglishMail.answer).toContain("PDF");

    const posScanGuide = generateSmartAssistantReply({
      question: "POS scanner diye boi scan korle kivabe courier hobe?",
      pathname: "/books-dispatch",
    });
    expect(posScanGuide.moduleTitle).toContain("Books & Dispatch");
    expect(posScanGuide.answer).toContain("POS Scan Station");
    expect(posScanGuide.answer).toContain("Steadfast");

    const bookPicGuide = generateSmartAssistantReply({
      question: "book picture kivabe add korbo?",
      pathname: "/dashboard",
    });
    expect(bookPicGuide.answer).toContain("Book Cover Picture");

    const courierSetupGuide = generateSmartAssistantReply({
      question: "Steadfast ar Pathao courier API kivabe set korbo?",
      pathname: "/dashboard",
    });
    expect(courierSetupGuide.answer).toContain("Courier APIs");
    expect(courierSetupGuide.answer).toContain("Paperfly");

    const liveDispatchReply = generateSmartAssistantReply({
      question: "বইয়ের স্টক ও ডেলিভারি স্ট্যাটাস দেখাও",
      pathname: "/books-dispatch",
      liveContext: {
        companyName: "Mentorship Finance",
        currencySymbol: "৳",
        preventNegativeBalance: true,
        smtpConfigured: true,
        smtpUser: "nexoviasoftinfo@gmail.com",
        activeAccountCount: 1,
        accounts: [],
        employeeCount: 2,
        totalCashAndBankBalance: "5000.00",
        activeCourierProvider: "steadfast",
        courierConfigured: true,
        autoDispatchOnScan: true,
        bookCount: 4,
        totalAvailableBookStock: 25,
        pendingStudentsCount: 12,
        totalDeliveriesCount: 8,
        failedDeliveriesCount: 0,
      },
    });
    expect(liveDispatchReply.answer).toContain("STEADFAST");
    expect(liveDispatchReply.answer).toContain("25");
    expect(liveDispatchReply.answer).toContain("12");
  });
});
