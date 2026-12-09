export interface QuickLinkAction {
  label: string;
  href: string;
}

export interface PresetQuestion {
  id: string;
  label: string;
  intent: string;
}

export interface ModuleKnowledge {
  key: string;
  title: string;
  routePrefixes: string[];
  summaryBn: string;
  formGuideBn: string;
  tableFilterGuideBn: string;
  actionsAndRulesBn: string;
  keywords: string[];
  quickLinks: QuickLinkAction[];
  presets: PresetQuestion[];
}

export interface LiveFinanceContext {
  companyName: string;
  currencySymbol: string;
  preventNegativeBalance: boolean;
  smtpConfigured: boolean;
  smtpUser: string | null;
  activeAccountCount: number;
  accounts: Array<{ name: string; accountType: string; currentBalance: string }>;
  employeeCount: number;
  totalCashAndBankBalance: string;
  activeCourierProvider?: string;
  courierConfigured?: boolean;
  autoDispatchOnScan?: boolean;
  bookCount?: number;
  totalAvailableBookStock?: number;
  pendingStudentsCount?: number;
  totalDeliveriesCount?: number;
  failedDeliveriesCount?: number;
}

export interface AssistantReply {
  answer: string;
  moduleTitle: string;
  quickLinks: QuickLinkAction[];
  suggestedPresets: PresetQuestion[];
  source: "knowledge-engine" | "gemini";
}

export const MODULE_KNOWLEDGE: ModuleKnowledge[] = [
  {
    key: "dashboard",
    title: "ড্যাশবোর্ড ওভারভিউ (Dashboard)",
    routePrefixes: ["/dashboard"],
    summaryBn:
      "**Dashboard** পেজ থেকে পুরো কোম্পানির লাইভ আর্থিক অবস্থা এক নজরে দেখা যায় — মোট Credit (আয়), মোট Debit (খরচ), Net Balance, Bank vs Cash ব্যালেন্স, মাসিক আয়-ব্যয়ের চার্ট এবং সাম্প্রতিক লেনদেন।",
    formGuideBn:
      "ড্যাশবোর্ডে সরাসরি বড় কোনো ফর্ম নেই, তবে উপরের **+ Credit** বা **+ Debit** বাটন দিয়ে দ্রুত নতুন এন্ট্রি ফর্মে যাওয়া যায়।",
    tableFilterGuideBn:
      "ড্যাশবোর্ডের **Recent Transactions** তালিকা এবং মাসিক চার্ট স্বয়ংক্রিয়ভাবে রিয়েল-টাইম ডাটা দেখায়। বিস্তারিত ফিল্টার করতে **Payment History**, **Credit**, বা **Debit** পেজ ব্যবহার করুন।",
    actionsAndRulesBn:
      "ড্যাশবোর্ডের প্রতিটি সংখ্যা আপনার সংযুক্ত Bank/Cash অ্যাকাউন্ট এবং Transactions লেজার থেকে লাইভ গণনা হয়। কোনো ট্রানজ্যাকশন ডিলিট করলে ড্যাশবোর্ডের ব্যালেন্স সাথে সাথেই আপডেট হয়।",
    keywords: ["dashboard", "overview", "kpi", "chart", "ড্যাশবোর্ড", "সামারি", "চার্ট", "প্রথম পেজ"],
    quickLinks: [
      { label: "+ Add Credit", href: "/income/new" },
      { label: "+ Add Debit", href: "/expenses/new" },
      { label: "All Payment History", href: "/payments" },
    ],
    presets: [
      { id: "dash-what", label: "ড্যাশবোর্ডে কী কী দেখা যায়?", intent: "summary" },
      { id: "dash-credit", label: "নতুন Credit কীভাবে যোগ করবো?", intent: "jump:income" },
      { id: "dash-debit", label: "নতুন Debit / খরচ কীভাবে লিখবো?", intent: "jump:expenses" },
      { id: "dash-bal", label: "আমার অ্যাকাউন্ট ব্যালেন্স কত আছে?", intent: "live_accounts" },
      { id: "dash-pay", label: "সব পেমেন্ট একসাথে কোথায় দেখবো?", intent: "jump:payments" },
    ],
  },
  {
    key: "income",
    title: "ক্রেডিট / আয় ম্যানেজমেন্ট (Credit)",
    routePrefixes: ["/income"],
    summaryBn:
      "**Credit** সেকশনে কোম্পানির সব আয় (Course Enrollment, Mentorship Fee, Workshop, Consulting ইত্যাদি) সংরক্ষণ করা হয় এবং অফিসিয়াল Credit Receipt তৈরি করা যায়।",
    formGuideBn: [
      "**Add Credit ফর্ম (`/income/new`) — প্রতিটি ইনপুট নম্বর অনুযায়ী পূরণের নিয়ম:**",
      "**[1] Name (From / Payer)**: টাকা প্রদানকারী ছাত্র, ব্যাচ বা ক্লায়েন্টের নাম লিখুন (যেমন: *Ovi / Batch 12*)।",
      "**[2] Voucher No (V.No)**: রিসিট/ভাউচার নম্বর দিন (যেমন: `001`), ফাঁকা রাখলে অটো তৈরি হবে।",
      "**[3] Date (আবশ্যক)**: আয়ের তারিখ সিলেক্ট করুন।",
      "**[4] Deposit Account (Dr) (আবশ্যক)**: যে Bank বা Cash অ্যাকাউন্টে টাকা জমা হবে তা বেছে নিন।",
      "**[5] Payment Method**: Cash, Bank Transfer, bKash/Nagad, Card বা Cheque সিলেক্ট করুন।",
      "**[6] Voucher Title (Optional)**: চাইলে শিরোনাম দিন, অথবা ফাঁকা রাখলে নিচের Particulars থেকে অটো তৈরি হবে।",
      "**[7] C.V Particulars & Codes (মাল্টি-ক্যাটাগরি টেবিল)**: প্রতিটি রো-তে Category সিলেক্ট করলে তার `Code` (`1001`, `1002`...) অটো বসে যাবে, তারপর `Particulars` ও `Cr Amount` লিখুন। আরও ক্যাটাগরি যোগ করতে **+ Add Category** চাপুন — নিচে **In Total** ও **In Word** অটো দেখাবে!",
      "**[8] Supporting Document (ঐচ্ছিক)**: রিসিট ছবি (`PNG`/`JPG`/`WEBP`, সরাসরি **ImgBB**-তে সেভ হবে) বা PDF আপলোড করুন।",
      "**[9] Description / Notes (ঐচ্ছিক)**: বাড়তি নোট লিখে **Save Credit Voucher** চাপুন।",
    ].join("\n"),
    tableFilterGuideBn: [
      "**Credit টেবিলে ফিল্টার করার নিয়ম (`/income`):**",
      "• **Search বক্স**: Title, Party Name বা Reference Number লিখে খুঁজুন।",
      "• **Category ড্রপডাউন**: নির্দিষ্ট আয়ের খাত অনুযায়ী ফিল্টার করুন।",
      "• **Method ড্রপডাউন**: Cash, Bank Transfer বা Mobile Banking অনুযায়ী ফিল্টার করুন।",
      "• **From / To Date**: নির্দিষ্ট তারিখের মধ্যে লেনদেন দেখতে তারিখ দিয়ে **Apply** বাটনে ক্লিক করুন, আর সব দেখতে **Reset** চাপুন।",
    ].join("\n"),
    actionsAndRulesBn:
      "প্রতিটি রো থেকে **Eye (Detail)** পেজ দেখা, **FileText (A4 Print Preview)**, **Download PDF**, **Edit** এবং **Trash (Delete)** করা যাবে। ডিলিট করলে সংযুক্ত অ্যাকাউন্টের ব্যালেন্স থেকে টাকা স্বয়ংক্রিয়ভাবে বিয়োগ (reverse) হয়ে যাবে।",
    keywords: ["income", "credit", "receipt", "money in", "ক্রেডিট", "আয়", "রিসিট", "জমা", "imgbb"],
    quickLinks: [
      { label: "+ Add Credit", href: "/income/new" },
      { label: "Credit List", href: "/income" },
    ],
    presets: [
      { id: "inc-form", label: "Credit ফর্মটা কীভাবে ফিলাপ করবো?", intent: "form" },
      { id: "inc-filter", label: "Credit টেবিলে কীভাবে ফিল্টার করবো?", intent: "filter" },
      { id: "inc-attach", label: "রিসিট ছবি কীভাবে আপলোড করবো?", intent: "attachments" },
      { id: "inc-del", label: "Credit এডিট বা ডিলিট করলে ব্যালেন্সে কী হবে?", intent: "actions" },
    ],
  },
  {
    key: "expenses",
    title: "ডেবিট / খরচ ম্যানেজমেন্ট (Debit)",
    routePrefixes: ["/expenses"],
    summaryBn:
      "**Debit** সেকশনে অফিসের সব খরচ (অফিস ভাড়া, ইন্টারনেট/সার্ভার, মার্কেটিং, খাবার, যাতায়াত ইত্যাদি) হিসাব রাখা হয় এবং Payment Voucher তৈরি হয়।",
    formGuideBn: [
      "**Add Debit ফর্ম (`/expenses/new`) — প্রতিটি ইনপুট নম্বর অনুযায়ী পূরণের নিয়ম:**",
      "**[1] Name (To / Receiver)**: যিনি টাকা গ্রহণ করছেন বা ভেন্ডরের নাম লিখুন (যেমন: *Ovi*)।",
      "**[2] Voucher No (V.No)**: D.V নম্বর লিখুন (যেমন: `001`), ফাঁকা রাখলে অটো `EXP-...` তৈরি হবে।",
      "**[3] Date (আবশ্যক)**: খরচের তারিখ সিলেক্ট করুন।",
      "**[4] Paid From Account (Cr) (আবশ্যক)**: কোন Bank বা Cash অ্যাকাউন্ট থেকে টাকা দেওয়া হয়েছে তা বেছে নিন।",
      "**[5] Payment Method**: Cash, Bank Transfer, Mobile Banking বা Card সিলেক্ট করুন।",
      "**[6] Voucher Title (Optional)**: শিরোনাম দিন অথবা ফাঁকা রাখুন (Particulars থেকে অটো তৈরি হবে)।",
      "**[7] D.V Particulars & Codes (মাল্টি-ক্যাটাগরি টেবিল)**: Category বেছে নিলে `Code` (`3001 Teacher Payment`, `3002 Personal Hygiene`, `3003 Travel Cost`, `3004 Staff Food`, `3005 Software Payment`...) অটো বসে যাবে, পাশে `Dr Amount` দিন। একাধিক খরচ এক ভাউচারে যোগ করতে **+ Add Category** বাটনে ক্লিক করুন — নিচে **In Total** ও **In Word** অটো দেখাবে!",
      "**[8] Supporting Document (ঐচ্ছিক)**: বিল বা মেমোর ছবি (**ImgBB**) বা PDF আপলোড করুন।",
      "**[9] Description / Notes (ঐচ্ছিক)**: নোট দিয়ে **Save Debit Voucher** চাপুন — প্রিন্ট/PDF ইনভয়েস হবে ঠিক `D.V (Invoice)` `Dr / Cr` ছকে!",
    ].join("\n"),
    tableFilterGuideBn: [
      "**Debit টেবিলে ফিল্টার করার নিয়ম (`/expenses`):**",
      "• **Search**, **Category**, **Payment Method**, এবং **From/To Date** ফিল্টার দিয়ে **Apply** চাপলে মিল থাকা খরচগুলো চলে আসবে।",
      "• **Reset** চাপলে সব ফিল্টার মুছে পুরো তালিকা দেখাবে।",
    ].join("\n"),
    actionsAndRulesBn:
      "যদি **Settings**-এ *Prevent Negative Account Balances* চালু থাকে, তবে অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স না থাকলে Debit সেভ হবে না। কোনো Debit ডিলিট করলে অ্যাকাউন্টের ব্যালেন্সে টাকা ফেরত যোগ হয়ে যাবে।",
    keywords: ["expense", "debit", "voucher", "money out", "ডেবিট", "খরচ", "বিল", "ভাউচার"],
    quickLinks: [
      { label: "+ Add Debit", href: "/expenses/new" },
      { label: "Debit List", href: "/expenses" },
    ],
    presets: [
      { id: "exp-form", label: "Debit / খরচ ফর্ম কীভাবে ফিলাপ করবো?", intent: "form" },
      { id: "exp-filter", label: "Debit টেবিলে কীভাবে ফিল্টার করবো?", intent: "filter" },
      { id: "exp-neg", label: "ব্যালেন্স না থাকলে কি খরচ এন্ট্রি করা যাবে?", intent: "actions" },
      { id: "exp-pdf", label: "ভাউচার প্রিন্ট বা PDF ডাউনলোড কীভাবে করবো?", intent: "voucher" },
    ],
  },
  {
    key: "accounts",
    title: "ব্যাংক ও ক্যাশ অ্যাকাউন্ট (Bank & Cash)",
    routePrefixes: ["/accounts"],
    summaryBn:
      "**Bank & Cash** পেজে আপনার কোম্পানির সব ব্যাংক অ্যাকাউন্ট, মোবাইল ব্যাংকিং বা ক্যাশ হ্যান্ড অ্যাকাউন্ট তৈরি, Deposit/Withdraw এবং এক অ্যাকাউন্ট থেকে আরেক অ্যাকাউন্টে Transfer করা যায়।",
    formGuideBn: [
      "**Bank & Cash ফর্মসমূহের সিরিয়াল নম্বর অনুযায়ী গাইড:**",
      "• **Add Account**: `[1]` Account Name, `[2]` Account Type (`Bank`/`Cash`), `[3]` Opening Balance, `[4]` Bank Name, `[5]` Account Number, `[6]` Branch, `[7]` Notes।",
      "• **Deposit / Withdraw**: `[1]` Account, `[2]` Amount, `[3]` Date, `[4]` Title, `[5]` Method, `[6]` Notes।",
      "• **Internal Transfer**: `[1]` From Account, `[2]` To Account, `[3]` Amount, `[4]` Transfer Date, `[5]` Transfer Title, `[6]` Transfer Method।",
    ].join("\n"),
    tableFilterGuideBn:
      "প্রতিটি অ্যাকাউন্ট কার্ডে ক্লিক করলে নিচে বা `/accounts/[id]` পেজে ওই অ্যাকাউন্টের সম্পূর্ণ স্টেটমেন্ট ও লেনদেন হিস্ট্রি দেখা যায়।",
    actionsAndRulesBn:
      "কোনো অ্যাকাউন্ট ডিলিট করলে **Cascade Delete** চালু থাকায় ওই অ্যাকাউন্টের সব সংযুক্ত ট্রানজ্যাকশন মুছে যাবে এবং অন্য অ্যাকাউন্টের সাথে কোনো Transfer থাকলে সেটার ব্যালেন্স সঠিকভাবে রিভার্স হয়ে যাবে।",
    keywords: ["account", "bank", "cash", "transfer", "deposit", "withdraw", "ব্যাংক", "ক্যাশ", "অ্যাকাউন্ট", "ট্রান্সফার"],
    quickLinks: [{ label: "Open Bank & Cash", href: "/accounts" }],
    presets: [
      { id: "acc-add", label: "নতুন Bank বা Cash অ্যাকাউন্ট কীভাবে বানাবো?", intent: "form" },
      { id: "acc-tx", label: "এক অ্যাকাউন্ট থেকে আরেকটিতে Transfer কীভাবে করবো?", intent: "form" },
      { id: "acc-bal", label: "বর্তমান সব অ্যাকাউন্টের ব্যালেন্স দেখাও", intent: "live_accounts" },
      { id: "acc-del", label: "অ্যাকাউন্ট ডিলিট করলে ট্রানজ্যাকশনের কী হবে?", intent: "actions" },
    ],
  },
  {
    key: "ledger",
    title: "টিচার ও এমপ্লয়ি লেজার (Ledger & Staff)",
    routePrefixes: ["/ledger", "/enroll"],
    summaryBn:
      "**Ledger & Staff** সেকশনে সব Teacher, Mentor ও Employee-দের প্রোফাইল, সেলফ-রেজিস্ট্রেশন লিংক, এবং স্যালারি/সম্মানী পেমেন্ট পরিচালনা করা হয়।",
    formGuideBn: [
      "**Ledger & Staff ফর্মগুলোর [1], [2], [3]... নম্বর গাইড:**",
      "• **Add Teacher / Employee**: `[1]` Full Name, `[2]` Profile Type (`Teacher`/`Staff`), `[3]` Designation, `[4]` Phone, `[5]` Email (অটো ইনভয়েসের জন্য), `[6]` Default Monthly Salary, `[7]` Joining Date, `[8]` Department, `[9]` Status।",
      "• **Record Payment**: `[1]` Teacher / Employee, `[2]` Payment Month (`YYYY-MM`), `[3]` Payment Date, `[4]` Amount, `[5]` Payment Method, `[6]` Source Account, `[7]` Payment Purpose, `[8]` Description + **Send Invoice PDF via Email** টিক দিয়ে সেভ করলে Gmail SMTP দিয়ে PDF ইনভয়েস চলে যাবে।",
      "• **Registration Link (`/enroll`)**: *Registration Link* বাটন থেকে লিংক বানালে টিচাররা `[1]`–`[9]` ধাপ পূরণ করে নিজেরাই যুক্ত হতে পারবে।",
    ].join("\n"),
    tableFilterGuideBn: [
      "**Ledger টেবিলে ফিল্টার করার নিয়ম:**",
      "• **Role Tabs**: `All`, `Teachers`, `Staff` বাটন দিয়ে আলাদা করুন।",
      "• **Search বক্স**: নাম, কোড (`TCH-...`), বা পদবি লিখে দ্রুত খুঁজে পান।",
      "• কোনো ব্যক্তির নামের উপর ক্লিক করলে `/ledger/[id]` পেজে তার মাসভিত্তিক পেমেন্ট হিস্ট্রি ও **Month Filter** পাওয়া যাবে।",
    ].join("\n"),
    actionsAndRulesBn:
      "প্রতিটি পেমেন্ট রো থেকে **Mail** আইকন চেপে যেকোনো সময় পুনরায় ইনভয়েস PDF ইমেইল করা যায়, **FileText** দিয়ে A4 ভাউচার প্রিন্ট (Zahidul Islam স্বাক্ষরসহ) এবং **Trash** দিয়ে পেমেন্ট রিভার্স করা যায়।",
    keywords: ["teacher", "employee", "staff", "salary", "ledger", "enroll", "registration", "invite", "টিচার", "স্যালারি", "বেতন", "লিংক", "রেজিস্ট্রেশন"],
    quickLinks: [{ label: "Open Ledger & Staff", href: "/ledger" }],
    presets: [
      { id: "led-add", label: "নতুন Teacher/Employee কীভাবে যোগ করবো?", intent: "form" },
      { id: "led-link", label: "টিচার এনরোলমেন্ট লিংক কীভাবে তৈরি করবো?", intent: "enroll_link" },
      { id: "led-pay", label: "স্যালারি পেমেন্ট দিলে কি অটো ইমেইল যাবে?", intent: "email_invoice" },
      { id: "led-filter", label: "Ledger টেবিলে ফিল্টার কীভাবে করবো?", intent: "filter" },
    ],
  },
  {
    key: "payments",
    title: "সকল পেমেন্ট হিস্ট্রি (Payment History)",
    routePrefixes: ["/payments"],
    summaryBn:
      "**Payment History (`/payments`)** হলো কোম্পানির ইউনিফাইড পেমেন্ট লেজার — এখানে **Credit, Debit, Teacher & Staff Salary, Purchases এবং Account Transfers** সব একসাথে দেখা যায়।",
    formGuideBn:
      "**Record Staff Payment (`/payments`) ফর্মের নম্বর অনুযায়ী পূরণ:** `[1]` Teacher/Employee বেছে নিন → `[2]` Salary Month → `[3]` Payment Date → `[4]` Amount → `[5]` Method → `[6]` Paid From Account → `[7]` Purpose → `[8]` Notes → এবং **Send Invoice PDF via Email** টিক দিয়ে **Save Payment** চাপুন।",
    tableFilterGuideBn: [
      "**Payment History টেবিলে [1]–[6] ফিল্টার করার নিয়ম:**",
      "• **উপরের মডিউল ট্যাব**: `All Payments`, `Credit (Money In)`, `Debit (Money Out)`, `Teacher & Staff`, `Purchases`, বা `Transfers & Bank/Cash` বাটনে ক্লিক করুন।",
      "• **`[1]` Search**: টাইটেল, পার্টি বা রেফারেন্স লিখে খুঁজুন।",
      "• **`[2]` Account**, **`[3]` Method**, **`[4]` Month**, **`[5]` From Date**, **`[6]` To Date**: সিলেক্ট করে **Apply Filters** চাপুন, আর সব দেখতে **Reset** চাপুন।",
    ].join("\n"),
    actionsAndRulesBn:
      "• **Export PDF**: ফিল্টার করা সব পেমেন্টের তালিকা এক ক্লিকে PDF হিসেবে ডাউনলোড হবে।\n• প্রতিটি রো-তে **Eye** (বিস্তারিত), **FileText** (A4 প্রিন্ট), **Download** (PDF), স্টাফ পেমেন্ট হলে **Mail** (Gmail ইনভয়েস পাঠানো), এবং **Trash** (ডিলিট ও ব্যালেন্স রিভার্স) বাটন রয়েছে।",
    keywords: ["payment history", "payments", "history", "all payments", "পেমেন্ট হিস্ট্রি", "হিস্ট্রি", "সব পেমেন্ট"],
    quickLinks: [{ label: "Open Payment History", href: "/payments" }],
    presets: [
      { id: "pay-filter", label: "Payment History টেবিলে কীভাবে ফিল্টার করবো?", intent: "filter" },
      { id: "pay-what", label: "এখানে কোন কোন মডিউলের পেমেন্ট দেখা যায়?", intent: "summary" },
      { id: "pay-staff", label: "এখান থেকে স্টাফ স্যালারি ও ইমেইল কীভাবে পাঠাবো?", intent: "form" },
      { id: "pay-pdf", label: "সব পেমেন্টের PDF রিপোর্ট কীভাবে ডাউনলোড করবো?", intent: "actions" },
    ],
  },
  {
    key: "purchases",
    title: "পারচেজ ও কেনাকাটা (Purchases)",
    routePrefixes: ["/purchases"],
    summaryBn:
      "**Purchases** মডিউলে অফিসের দৈনন্দিন কেনাকাটা (`Regular Purchase`) এবং স্থায়ী সম্পদ কেনাকাটা (`Fixed Asset Purchase`) হিসাব রাখা হয়।",
    formGuideBn: [
      "**Record Purchase ফর্মের [1]–[13] নম্বর অনুযায়ী পূরণের নিয়ম:**",
      "`[1]` **Product / Item Name** → `[2]` **Purchase Type** (`Regular` অথবা `Asset Purchase`) → `[3]` **Category** → `[4]` **Quantity** ও `[5]` **Unit Price** (টোটাল অটো হিসাব হবে)।",
      "`[6]` **Purchase Date** → `[7]` **Vendor / Shop Name** → `[8]` **Payment Method** → `[9]` **Paid From Account**।",
      "যদি `Asset Purchase` হয় তবে `[10]` **Asset Location** ও `[11]` **Serial Number** দিলে **Assets Inventory**-তে অটো যুক্ত হবে! শেষে `[12]` **Invoice Attachment** ও `[13]` **Description** দিয়ে সেভ করুন।",
    ].join("\n"),
    tableFilterGuideBn: [
      "**Purchases টেবিলে ফিল্টার করার নিয়ম:**",
      "• **Search বক্স**: আইটেম, ভেন্ডর বা রেফারেন্স (`PUR-...`) লিখে খুঁজুন।",
      "• **Type ড্রপডাউন**: `All`, `Regular`, অথবা `Fixed Asset` বেছে নিন।",
      "• **From / To Date** দিয়ে **Apply** বাটনে ক্লিক করুন।",
    ].join("\n"),
    actionsAndRulesBn:
      "কোনো Fixed Asset Purchase এডিট বা ডিলিট করলে **Debit Transaction** এবং **Assets Inventory** স্বয়ংক্রিয়ভাবে সিঙ্ক ও রিভার্স হয়।",
    keywords: ["purchase", "purchases", "vendor", "procure", "পারচেজ", "কেনাকাটা", "ভেন্ডর", "ক্রয়"],
    quickLinks: [{ label: "Open Purchases", href: "/purchases" }],
    presets: [
      { id: "pur-form", label: "Purchase ফর্ম কীভাবে ফিলাপ করবো?", intent: "form" },
      { id: "pur-asset", label: "Regular vs Fixed Asset Purchase-এর পার্থক্য কী?", intent: "actions" },
      { id: "pur-filter", label: "Purchases টেবিলে কীভাবে ফিল্টার করবো?", intent: "filter" },
    ],
  },
  {
    key: "assets",
    title: "কোম্পানি অ্যাসেট ইনভেন্টরি (Assets)",
    routePrefixes: ["/assets"],
    summaryBn:
      "**Assets** পেজে কোম্পানির সব স্থায়ী সম্পদ (ল্যাপটপ, ক্যামেরা, ফার্নিচার ইত্যাদি), তাদের Purchase Value, Current Value, Location এবং Condition ট্র্যাক করা হয়।",
    formGuideBn: [
      "**Register Asset ফর্মের [1]–[11] নম্বর অনুযায়ী গাইড:**",
      "`[1]` **Asset Name** → `[2]` **Category** → `[3]` **Purchase Date** → `[4]` **Purchase Value** → `[5]` **Current Value** → `[6]` **Quantity** → `[7]` **Location** → `[8]` **Condition** (`New`/`Good`/`Fair`/`Damaged`) → `[9]` **Status** (`Active`/`Maintenance`/`Disposed`) → `[10]` **Serial Number** → `[11]` **Description**।",
      "*(নোট: টাকা অ্যাকাউন্ট থেকে কেটে কিনতে হলে **Purchases** পেজে `Asset Purchase` হিসেবে এন্ট্রি করুন।)*",
    ].join("\n"),
    tableFilterGuideBn: [
      "**Assets টেবিলে ফিল্টার করার নিয়ম:**",
      "• **Search বক্স**: নাম, Asset Code (`AST-...`), ক্যাটাগরি বা সিরিয়াল নম্বর লিখে খুঁজুন।",
      "• **Status ড্রপডাউন**: `All`, `Active`, `In Maintenance`, বা `Disposed` অনুযায়ী ফিল্টার করুন।",
    ].join("\n"),
    actionsAndRulesBn:
      "প্রতিটি অ্যাসেট `/assets/[id]` পেজে গিয়ে বিস্তারিত দেখা, এডিট করা বা ডিলিট করা যাবে।",
    keywords: ["asset", "assets", "inventory", "equipment", "অ্যাসেট", "সম্পদ", "ইনভেন্টরি"],
    quickLinks: [{ label: "Open Assets", href: "/assets" }],
    presets: [
      { id: "ast-form", label: "নতুন Asset কীভাবে যোগ করবো?", intent: "form" },
      { id: "ast-filter", label: "Assets টেবিলে কীভাবে ফিল্টার করবো?", intent: "filter" },
      { id: "ast-link", label: "Purchase থেকে কি অটো Asset তৈরি হয়?", intent: "actions" },
    ],
  },
  {
    key: "books-dispatch",
    title: "বই ইনভেন্টরি, POS স্ক্যানার ও অটো কুরিয়ার (Books & Dispatch)",
    routePrefixes: ["/books-dispatch"],
    summaryBn:
      "**Books & Dispatch (`/books-dispatch`)** হলো বইয়ের স্টক ও অটো কুরিয়ার সিস্টেম — এখানে বইয়ের লেবেল (প্রিফিক্স + সিরিয়াল) ও কভার ছবি যোগ করা, POS স্ক্যানারে বই স্ক্যান করে স্টকে তোলা, স্টুডেন্টের কিউ (একক বা CSV ইমপোর্ট) রাখা, এবং ম্যাচিং স্টুডেন্ট থাকলে অটোমেটিক **Steadfast, Pathao, RedX বা Paperfly** কুরিয়ার API হিট করে ডেলিভারি তৈরি করা যায়।",
    formGuideBn: [
      "**Books & Dispatch পেজের ৫টি ট্যাব, ডিটেইল পেজ ও ইনভয়েস গাইড:**",
      "• **১. POS Scan Station**: `#pos-barcode-input` বক্সে কার্সর রেখে USB/Bluetooth POS স্ক্যানার দিয়ে বই স্ক্যান করুন (যেমন মূল লেবেল `PHY-01` অথবা প্রিফিক্স+সিরিয়াল `PHY-01-0042`)। স্ক্যান করার সাথেই স্টক বাড়বে, পেন্ডিং স্টুডেন্ট ম্যাচ হলে অটো কুরিয়ার বুকিং হবে এবং বইয়ের ছবি ও ট্র্যাকিং কোড স্ক্রিনে দেখাবে! আগে স্ক্যান করা স্টক পাঠাতে **Match Available Stock** চাপুন।",
      "• **২. Books (Add Book)**: বইয়ের প্রিফিক্স কোড (`Label / SKU Code` — ফাঁকা রাখলে অটো `BK-0001` তৈরি হবে), `Book Title`, **Author Name (লেখকের নাম)**, `Subject`, `Weight (kg)`, `Unit Price`, এবং **Book Cover Picture** (`PNG`/`JPG`/`WEBP` আপলোড বা Image URL) দিয়ে সেভ করুন। বইয়ের নামের ওপর ক্লিক করে **Book Detail** (`/books-dispatch/books/[id]`) দেখা যাবে।",
      "• **৩. Students (Registration Link / Add Student / Import CSV)**: Students ট্যাবের **Registration Link** বাটনে ক্লিক করে স্টুডেন্টদের সাথে শেয়ারযোগ্য পাবলিক রেজিস্ট্রেশন লিংক তৈরি ও কপি করুন (ফর্মে স্টুডেন্ট বইয়ের ছবি ও লেখকের নাম সহ বই পছন্দ করলে বারকোড/লেবেল অটো বসে যাবে)। এছাড়া এককভাবে **Add Student** বা **Import CSV** দিয়েও স্টুডেন্ট যোগ করা যাবে। নামের ওপর ক্লিক করলে **Student Detail** (`/books-dispatch/students/[id]`) থেকে কুরিয়ার API লাইভ ট্র্যাক করা যায়।",
      "• **৪. Deliveries, Earnings & Main Income**: Active কুরিয়ার (**Steadfast, Pathao, RedX, বা Paperfly**)-এ অর্ডার বুক হলে স্টুডেন্টের ইমেইলে **Tracking Link** ও **Invoice PDF** চলে যায়। কুরিয়ার অর্ডার কনফার্ম (`Delivered`) হলে **Courier Earnings** কার্ডে বই-ভিত্তিক ও মোট আয় (৳) দেখাবে — এবং **Post to Income** বাটনে ক্লিক করলেই ওই টাকা এখান থেকে রিমুভ/সেটেল হয়ে স্বয়ংক্রিয়ভাবে **Main Income (`/income`)** ও নির্বাচিত অ্যাকাউন্ট ব্যালেন্সে যোগ হবে। এছাড়া এখান থেকে **Confirm Delivered**, **Sync Courier**, **Mail**, ও **Download PDF** ব্যবহার করা যাবে।",
      "• **৫. Summary Reports (Daily / Weekly / Monthly)**: আজকে, এই সপ্তাহে, এই মাসে বা কাস্টম তারিখে কোন বই কতগুলো স্টক হয়েছে ও কতগুলো ডেলিভারি হয়েছে তার পূর্ণ সারাংশ দেখুন এবং **Print A4, PDF, Excel, CSV** ডাউনলোড করুন।",
    ].join("\n"),
    tableFilterGuideBn: [
      "**Students ও Deliveries টেবিল ফিল্টার ও সার্চ নিয়ম:**",
      "• **Students Queue**: Search বক্সে নাম, ফোন, স্টুডেন্ট কোড বা বইয়ের লেবেল লিখে খুঁজুন এবং ড্রপডাউন দিয়ে `Pending`, `Booked`, `Delivered`, `Failed`, `Cancelled` ফিল্টার করুন।",
      "• **Deliveries**: ইনভয়েস, ট্র্যাকিং কোড, বা স্টুডেন্টের নাম দিয়ে খুঁজুন এবং `Booked`, `In Review`, `In Transit`, `Delivered`, `API Failed` অনুযায়ী ফিল্টার করুন।",
      "• **Books & Stock**: বইয়ের ছবিতে ক্লিক করলে বড় প্রিভিউ ওপেন হবে।",
    ].join("\n"),
    actionsAndRulesBn: [
      "**অটো-ডেলিভারি ও নিরাপত্তা নিয়ম:**",
      "• **অটো সিরিয়াল + ডুপ্লিকেট প্রোটেকশন**: মূল কোড (`PHY-01`) স্ক্যান করলে সিস্টেম অটোমেটিক ক্রমিক সিরিয়াল (`PHY-01-0001`, `PHY-01-0002`...) তৈরি করে। আর প্রি-প্রিন্টেড সিরিয়াল (`PHY-01-0042`) স্ক্যান করলে সেটি সরাসরি সংরক্ষণ করে এবং **একই সিরিয়াল দুবার স্ক্যান হলে ডুপ্লিকেট ব্লক করে**।",
      "• **FIFO ম্যাচিং (১ বই = ১ স্টুডেন্ট)**: স্ক্যান করলে ওই লেবেলের সবচেয়ে পুরনো `Pending` স্টুডেন্টের জন্য কুরিয়ার অর্ডার তৈরি হয়; কোনো স্টুডেন্ট অপেক্ষায় না থাকলে স্টকে জমা থাকে।",
      "• **Retry & Sync**: নেটওয়ার্ক বা ভুল তথ্যের কারণে কুরিয়ার বুকিং `API Failed` হলে স্টুডেন্ট তথ্য ঠিক করে **Retry** বাটনে চাপলেই আবার কুরিয়ার API হিট হবে। **Refresh / Sync** আইকন দিয়ে লাইভ কুরিয়ার স্ট্যাটাস চেক করা যায়।",
    ].join("\n"),
    keywords: [
      "book",
      "books",
      "pos",
      "scanner",
      "scan",
      "barcode",
      "label",
      "serial",
      "student",
      "students",
      "delivery",
      "deliveries",
      "courier",
      "steadfast",
      "pathao",
      "redx",
      "paperfly",
      "dispatch",
      "csv",
      "picture",
      "cover",
      "বই",
      "স্ক্যান",
      "স্ক্যানার",
      "পজ",
      "লেবেল",
      "সিরিয়াল",
      "স্টুডেন্ট",
      "ছাত্র",
      "ডেলিভারি",
      "কুরিয়ার",
      "স্টিডফাস্ট",
      "পাঠাও",
      "রেডএক্স",
      "পেপারফ্লাই",
      "বইয়ের ছবি",
    ],
    quickLinks: [
      { label: "Open Books & Dispatch", href: "/books-dispatch" },
      { label: "Courier API Settings", href: "/settings" },
    ],
    presets: [
      { id: "bk-pos", label: "POS স্ক্যানার দিয়ে বই স্ক্যান ও অটো ডেলিভারি কীভাবে কাজ করে?", intent: "summary" },
      { id: "bk-form", label: "নতুন বই, ছবি ও স্টুডেন্ট (বা CSV) কীভাবে যোগ করবো?", intent: "form" },
      { id: "bk-courier", label: "Steadfast / Pathao / RedX / Paperfly কুরিয়ার কীভাবে সেট করবো?", intent: "courier_setup" },
      { id: "bk-live", label: "বইয়ের স্টক, পেন্ডিং স্টুডেন্ট ও ডেলিভারি স্ট্যাটাস দেখাও", intent: "live_dispatch" },
    ],
  },
  {
    key: "reports",
    title: "আর্থিক রিপোর্ট ও এক্সপোর্ট (Reports)",
    routePrefixes: ["/reports"],
    summaryBn:
      "**Reports** সেকশন থেকে ১৩ ধরনের অ্যাকাউন্টিং রিপোর্ট (Profit & Loss, Bank/Cash Statement, Teacher/Employee Payment, Category Debit ইত্যাদি) তৈরি এবং Excel/CSV/PDF ডাউনলোড করা যায়।",
    formGuideBn:
      "ফিল্টার বারের **`[1]` Report Type** থেকে ১৩টির মধ্যে পছন্দের রিপোর্ট বেছে নিন (যেমন: `Monthly Profit & Loss Summary`, `Bank Account Statement`, `Category-wise Debit Report`)।",
    tableFilterGuideBn: [
      "**Reports [1]–[4] ফিল্টার ও এক্সপোর্ট গাইড:**",
      "• **`[1]` Report Type**: রিপোর্টের ধরন সিলেক্ট করুন।",
      "• **`[2]` Start Date** ও **`[3]` End Date** অথবা **`[4]` Month / Year / Account**: সময়সীমা দিয়ে **Generate Report** চাপুন।",
      "• **Export বাটন**: উপরে **Print A4**, **Export CSV**, **Export Excel**, এবং **Download PDF** বাটনে ক্লিক করে রিপোর্ট নামিয়ে নিন।",
    ].join("\n"),
    actionsAndRulesBn:
      "সব রিপোর্টে ব্র্যান্ড লোগো, সারাংশ (Opening Balance, Credit, Debit, Net Profit/Loss) এবং সফট-ডিলিট বাদ দিয়ে সঠিক হিসাব দেখানো হয়।",
    keywords: ["report", "reports", "excel", "csv", "pnl", "profit", "statement", "রিপোর্ট", "এক্সেল", "লাভ ক্ষতি"],
    quickLinks: [{ label: "Open Reports", href: "/reports" }],
    presets: [
      { id: "rep-filter", label: "রিপোর্ট ফিল্টার ও জেনারেট কীভাবে করবো?", intent: "filter" },
      { id: "rep-export", label: "Excel, CSV বা PDF রিপোর্ট কীভাবে ডাউনলোড করবো?", intent: "actions" },
      { id: "rep-types", label: "এখানে কী কী ধরনের রিপোর্ট আছে?", intent: "summary" },
    ],
  },
  {
    key: "settings",
    title: "সেটিংস, কুরিয়ার API ও Gmail SMTP (Settings)",
    routePrefixes: ["/settings"],
    summaryBn:
      "**Settings** পেজ থেকে কোম্পানির তথ্য, **Courier APIs (Steadfast, Pathao, RedX, Paperfly)**, **Email & Backups (Gmail SMTP + রাত ১০টার অটো ব্যাকআপ)**, কাস্টম ক্যাটাগরি, টিম ইউজার এবং Audit Trail পরিচালনা করা যায়।",
    formGuideBn: [
      "**Settings-এর প্রতিটি ট্যাবের [1], [2], [3]... গাইড:**",
      "• **Company & Accounting**: `[1]` Company Name, `[2]` Tagline, `[3]` Contact Email, `[4]` Phone, `[5]` Office Address + Currency ও Negative Balance Guard।",
      "• **Courier APIs ট্যাব**: এখান থেকে **Active Courier** (`Steadfast`, `Pathao`, `RedX`, অথবা `Paperfly`) রেডিও কার্ডে সিলেক্ট করুন, **Instant Auto-Dispatch on Scan (Option A)** টিক দিন, নির্বাচিত কুরিয়ারের API Key/Credentials বসিয়ে **Test** ও **Save Courier Configuration** চাপুন। যেই কুরিয়ারটি Active থাকবে, সব স্ক্যান অটো-ডেলিভারি সেই কুরিয়ারেই যাবে।",
      "• **Email & Backups ট্যাব**: Gmail SMTP সেটিংস (`[1]`–`[5]`) + দৈনিক রাত ১০:০০টা (BDT) ডাটাবেস ব্যাকআপ চালু/বন্ধ ও ম্যানুয়াল ব্যাকআপ রান।",
      "• **Categories / Users & Security**: `[1]` Code, `[2]` Name, `[3]` Type দিয়ে ক্যাটাগরি যোগ, পাসওয়ার্ড পরিবর্তন ও নতুন ইউজার তৈরি।",
    ].join("\n"),
    tableFilterGuideBn:
      "**Audit Trail** ট্যাবে কে কখন কোন রেকর্ড (বই, স্টুডেন্ট, ডেলিভারি, লেনদেন, সেটিংস) তৈরি, আপডেট বা ডিলিট করেছে তার সময়সহ রেকর্ড দেখা যায়।",
    actionsAndRulesBn:
      "নিরাপত্তার জন্য সেভ করা Gmail App Password ও কুরিয়ার API Secret কী-গুলো ব্রাউজারে দেখানো হয় না — পরিবর্তন করতে চাইলে শুধু নতুন কী লিখে সেভ করলেই হবে।",
    keywords: ["settings", "smtp", "gmail", "email", "category", "user", "password", "audit", "courier", "api key", "সেটিংস", "ইমেইল", "পাসওয়ার্ড", "ক্যাটাগরি", "কুরিয়ার সেটিংস"],
    quickLinks: [
      { label: "Open Settings", href: "/settings" },
      { label: "Books & Dispatch", href: "/books-dispatch" },
    ],
    presets: [
      { id: "set-courier", label: "Steadfast / Pathao কুরিয়ার API কীভাবে সেট ও টেস্ট করবো?", intent: "courier_setup" },
      { id: "set-smtp", label: "Gmail SMTP কীভাবে সেটআপ ও টেস্ট করবো?", intent: "form" },
      { id: "set-cat", label: "নতুন Category কীভাবে যোগ করবো?", intent: "categories" },
      { id: "set-status", label: "বর্তমান Courier, SMTP ও অ্যাকাউন্ট স্ট্যাটাস দেখাও", intent: "live_settings" },
    ],
  },
];

export const GLOBAL_PRESETS: PresetQuestion[] = [
  { id: "glb-form", label: "এই পেজের ফর্মটা কীভাবে ফিলাপ করবো?", intent: "form" },
  { id: "glb-filter", label: "এই টেবিলে কীভাবে ফিল্টার করবো?", intent: "filter" },
  { id: "glb-books", label: "বই স্ক্যান ও অটো কুরিয়ার কীভাবে কাজ করে?", intent: "jump:books-dispatch" },
  { id: "glb-bal", label: "অ্যাকাউন্ট ব্যালেন্স ও কুরিয়ার স্ট্যাটাস দেখাও", intent: "live_accounts" },
  { id: "glb-email", label: "টিচারকে পেমেন্ট করলে ইনভয়েস ইমেইল যাবে?", intent: "email_invoice" },
];

export function resolveModuleByPath(pathname: string): ModuleKnowledge {
  const clean = pathname || "/dashboard";
  const found = MODULE_KNOWLEDGE.find((m) =>
    m.routePrefixes.some(
      (prefix) => clean === prefix || clean.startsWith(`${prefix}/`)
    )
  );
  return found || MODULE_KNOWLEDGE[0];
}

function buildLiveAccountsReply(live?: LiveFinanceContext): string {
  if (!live) {
    return "লাইভ অ্যাকাউন্ট তথ্য **Bank & Cash (`/accounts`)** পেজে দেখতে পাবেন।";
  }
  const lines = [
    `**${live.companyName} — লাইভ সামারি:**`,
    `• সক্রিয় অ্যাকাউন্ট: **${live.activeAccountCount}টি** (মোট ব্যালেন্স: **${live.currencySymbol}${live.totalCashAndBankBalance}**)`,
    ...live.accounts.map(
      (a) =>
        `  - **${a.name}** (${a.accountType === "bank" ? "Bank" : "Cash"}): ${live.currencySymbol}${a.currentBalance}`
    ),
    `• নিবন্ধিত Teacher & Employee: **${live.employeeCount} জন**`,
    `• Gmail SMTP স্ট্যাটাস: **${live.smtpConfigured ? `চালু (${live.smtpUser})` : "কনফিগার করা প্রয়োজন"}**`,
    `• Negative Balance Guard: **${live.preventNegativeBalance ? "চালু (ব্যালেন্সের বেশি খরচ ব্লক করবে)" : "বন্ধ"}**`,
  ];
  if (live.activeCourierProvider) {
    lines.push(
      `• অ্যাক্টিভ কুরিয়ার: **${live.activeCourierProvider.toUpperCase()}** (${
        live.courierConfigured ? "API কনফিগারড" : "Settings → Courier APIs থেকে কী সেট করুন"
      }) · Auto-Dispatch: **${live.autoDispatchOnScan ? "চালু" : "বন্ধ"}**`
    );
  }
  if (typeof live.bookCount === "number") {
    lines.push(
      `• বই ও ডেলিভারি: **${live.bookCount}টি বই** (মজুদ স্টক: **${live.totalAvailableBookStock ?? 0}**), পেন্ডিং স্টুডেন্ট: **${live.pendingStudentsCount ?? 0}**, মোট ডেলিভারি: **${live.totalDeliveriesCount ?? 0}**`
    );
  }
  return lines.join("\n");
}

function buildLiveDispatchReply(live?: LiveFinanceContext): string {
  if (!live || typeof live.bookCount !== "number") {
    return "বইয়ের স্টক, পেন্ডিং স্টুডেন্ট ও ডেলিভারির লাইভ অবস্থা **Books & Dispatch (`/books-dispatch`)** পেজে দেখতে পাবেন।";
  }
  const providerLabel = (live.activeCourierProvider || "steadfast").toUpperCase();
  return [
    `**বই ও অটো-কুরিয়ার লাইভ স্ট্যাটাস:**`,
    `• নিবন্ধিত বই: **${live.bookCount}টি** (হাতে available stock: **${live.totalAvailableBookStock ?? 0}** কপি)`,
    `• অপেক্ষমাণ (Pending) স্টুডেন্ট: **${live.pendingStudentsCount ?? 0} জন**`,
    `• মোট তৈরি ডেলিভারি: **${live.totalDeliveriesCount ?? 0}টি**${
      (live.failedDeliveriesCount ?? 0) > 0
        ? ` (⚠️ API Failed: **${live.failedDeliveriesCount}টি** — Deliveries ট্যাব থেকে **Retry** করুন)`
        : ""
    }`,
    `• অ্যাক্টিভ কুরিয়ার: **${providerLabel}** (${
      live.courierConfigured ? "API কনফিগারড" : "Credentials সেট করা প্রয়োজন"
    }) · স্ক্যানে অটো ডেলিভারি: **${live.autoDispatchOnScan ? "চালু (Option A)" : "বন্ধ"}**`,
  ].join("\n");
}

function hasKeyword(text: string, keyword: string): boolean {
  const kw = keyword.toLowerCase();
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Require non-letter boundaries around keywords so e.g. "বিল" never matches "টেবিলে"
  const pattern = new RegExp(
    `(?:^|[^a-z0-9\\u0980-\\u09FF])${escaped}(?:$|[^a-z0-9\\u0980-\\u09FF])`,
    "i"
  );
  return pattern.test(text);
}

function detectIntent(
  question: string,
  currentModule: ModuleKnowledge
): { targetModule: ModuleKnowledge; intent: string } {
  const q = question.toLowerCase();

  const refersToCurrentPage =
    q.includes("এই পেজ") ||
    q.includes("এই ফর্ম") ||
    q.includes("এই টেবিল") ||
    q.includes("ai page") ||
    q.includes("ei page") ||
    q.includes("ai form") ||
    q.includes("ei form") ||
    q.includes("ai table") ||
    q.includes("ei table") ||
    q.includes("this page") ||
    q.includes("this form") ||
    q.includes("this table");

  // Match target module cleanly unless the user explicitly asks about "this page/form/table"
  let targetModule = currentModule;
  if (!refersToCurrentPage) {
    let bestScore = 0;

    for (const mod of MODULE_KNOWLEDGE) {
      let score = mod.key === currentModule.key ? 1 : 0;
      for (const kw of mod.keywords) {
        if (hasKeyword(q, kw)) {
          score += kw.length > 4 ? 3 : 2;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        targetModule = mod;
      }
    }
  }

  // Specific topic intents first (checked before generic "kivabe / how" form fallback)
  if (
    q.includes("ব্যালেন্স কত") ||
    q.includes("অ্যাকাউন্ট ব্যালেন্স") ||
    q.includes("balance") ||
    q.includes("live_accounts") ||
    q.includes("স্ট্যাটাস")
  ) {
    if (
      targetModule.key === "books-dispatch" ||
      q.includes("বই") ||
      q.includes("কুরিয়ার") ||
      q.includes("ডেলিভারি") ||
      q.includes("স্টক") ||
      q.includes("স্টুডেন্ট")
    ) {
      return {
        targetModule: MODULE_KNOWLEDGE.find((m) => m.key === "books-dispatch")!,
        intent: "live_dispatch",
      };
    }
    if (q.includes("smtp") || q.includes("সেটিংস")) {
      return { targetModule: MODULE_KNOWLEDGE.find((m) => m.key === "settings")!, intent: "live_accounts" };
    }
    if (q.includes("মাইনাস") || q.includes("নেগেটিভ") || q.includes("negative")) {
      return { targetModule: MODULE_KNOWLEDGE.find((m) => m.key === "expenses")!, intent: "actions" };
    }
    return { targetModule, intent: "live_accounts" };
  }

  if (
    (targetModule.key === "books-dispatch" ||
      q.includes("বই") ||
      q.includes("book") ||
      q.includes("cover")) &&
    (q.includes("ছবি") ||
      q.includes("chobi") ||
      q.includes("picture") ||
      q.includes("pciture") ||
      q.includes("photo") ||
      q.includes("cover") ||
      q.includes("image"))
  ) {
    return {
      targetModule: MODULE_KNOWLEDGE.find((m) => m.key === "books-dispatch")!,
      intent: "book_picture",
    };
  }

  if (
    q.includes("কুরিয়ার") ||
    q.includes("courier") ||
    q.includes("steadfast") ||
    q.includes("pathao") ||
    q.includes("redx") ||
    q.includes("paperfly") ||
    q.includes("স্টিডফাস্ট") ||
    q.includes("পাঠাও") ||
    q.includes("রেডএক্স") ||
    q.includes("পেপারফ্লাই")
  ) {
    if (
      q.includes("সেট") ||
      q.includes("api") ||
      q.includes("key") ||
      q.includes("সিলেক্ট") ||
      q.includes("বদল") ||
      q.includes("change") ||
      q.includes("setup") ||
      q.includes("test") ||
      q.includes("টেস্ট")
    ) {
      return {
        targetModule: MODULE_KNOWLEDGE.find((m) => m.key === "books-dispatch")!,
        intent: "courier_setup",
      };
    }
  }

  if (
    q.includes("রিসিট") ||
    q.includes("ছবি") ||
    q.includes("chobi") ||
    q.includes("imgbb") ||
    q.includes("upload") ||
    q.includes("attach")
  ) {
    return { targetModule, intent: "attachments" };
  }

  if (
    q.includes("ইমেইল") ||
    q.includes("মেইল") ||
    q.includes("mail") ||
    q.includes("email") ||
    q.includes("smtp") ||
    q.includes("স্প্যাম") ||
    q.includes("spam")
  ) {
    if (q.includes("সেট") || q.includes("পাসওয়ার্ড") || q.includes("test") || q.includes("টেস্ট") || q.includes("setup")) {
      return { targetModule: MODULE_KNOWLEDGE.find((m) => m.key === "settings")!, intent: "form" };
    }
    return { targetModule: MODULE_KNOWLEDGE.find((m) => m.key === "ledger")!, intent: "email_invoice" };
  }

  if (
    q.includes("লিংক") ||
    q.includes("enroll") ||
    q.includes("রেজিস্ট্রেশন") ||
    q.includes("link")
  ) {
    return { targetModule: MODULE_KNOWLEDGE.find((m) => m.key === "ledger")!, intent: "enroll_link" };
  }

  if (
    q.includes("ফিল্টার") ||
    q.includes("খুঁজ") ||
    q.includes("সার্চ") ||
    q.includes("filter") ||
    q.includes("search")
  ) {
    return { targetModule, intent: "filter" };
  }

  if (
    q.includes("ডিলিট") ||
    q.includes("মুছ") ||
    q.includes("এডিট") ||
    q.includes("রিভার্স") ||
    q.includes("delete") ||
    q.includes("cascade") ||
    q.includes("pdf") ||
    q.includes("print") ||
    q.includes("প্রিন্ট") ||
    q.includes("excel") ||
    q.includes("এক্সপোর্ট") ||
    q.includes("export")
  ) {
    return { targetModule, intent: "actions" };
  }

  if (
    q.includes("ফিলাপ") ||
    q.includes("পূরণ") ||
    q.includes("ফর্ম") ||
    q.includes("যোগ কর") ||
    q.includes("তৈরি কর") ||
    q.includes("fillup") ||
    q.includes("puron") ||
    q.includes("banabo") ||
    q.includes("add") ||
    q.includes("fill") ||
    q.includes("form") ||
    q.includes("create") ||
    q.includes("transfer") ||
    q.includes("ট্রান্সফার") ||
    q.includes("kivabe")
  ) {
    return { targetModule, intent: "form" };
  }

  return { targetModule, intent: "overview" };
}

export function generateSmartAssistantReply({
  question,
  intentHint,
  pathname,
  liveContext,
}: {
  question: string;
  intentHint?: string;
  pathname: string;
  liveContext?: LiveFinanceContext;
}): AssistantReply {
  const currentModule = resolveModuleByPath(pathname);

  // Handle explicit jump intents from pre-set buttons cleanly
  if (intentHint?.startsWith("jump:")) {
    const key = intentHint.replace("jump:", "");
    const target = MODULE_KNOWLEDGE.find((m) => m.key === key) || currentModule;
    return {
      answer: `${target.summaryBn}\n\n${target.formGuideBn}`,
      moduleTitle: target.title,
      quickLinks: target.quickLinks,
      suggestedPresets: target.presets,
      source: "knowledge-engine",
    };
  }

  const detected = intentHint
    ? {
        targetModule:
          intentHint === "enroll_link" || intentHint === "email_invoice"
            ? MODULE_KNOWLEDGE.find((m) => m.key === "ledger") || currentModule
            : currentModule,
        intent: intentHint,
      }
    : detectIntent(question, currentModule);

  const mod = detected.targetModule;
  let answer = "";

  switch (detected.intent) {
    case "form":
      answer = mod.formGuideBn;
      break;
    case "filter":
      answer = mod.tableFilterGuideBn;
      break;
    case "actions":
    case "voucher":
      answer = `${mod.actionsAndRulesBn}\n\n${mod.tableFilterGuideBn}`;
      break;
    case "attachments":
      answer =
        "**রিসিট বা ইনভয়েস ছবি আপলোডের নিয়ম:**\n• ফর্মের নিচে **Attachment (Receipt / Invoice)** অপশন থেকে `PNG`, `JPG`, `WEBP` (সর্বোচ্চ ৫ মেগাবাইট) অথবা `PDF` ফাইল সিলেক্ট করুন।\n• ছবি আপলোড করলে তা সরাসরি **ImgBB ক্লাউডে** নিরাপদভাবে হোস্ট হবে এবং টেবিল ও ডিটেইল পেজ থেকে যেকোনো সময় ক্লিক করে দেখা যাবে।";
      break;
    case "book_picture":
      answer = [
        "**বইয়ের ছবি (Book Cover Picture) যোগ ও দেখার নিয়ম:**",
        "1. **Books & Dispatch (`/books-dispatch`) → Books & Stock** ট্যাবে গিয়ে **+ Add Book Label** (অথবা কোনো বইয়ের **Edit**) বাটনে ক্লিক করুন।",
        "2. **Book Cover Picture** অংশ থেকে `PNG`, `JPG` বা `WEBP` ছবি (সর্বোচ্চ ৫ MB) আপলোড করুন অথবা সরাসরি ছবির `https://...` URL পেস্ট করে **Save Book** চাপুন।",
        "3. `IMGBB_API_KEY` থাকলে ছবি ImgBB-তে, আর না থাকলে ডাটাবেসে নিরাপদভাবে সংরক্ষণ হবে। স্ক্যান করার সময় **POS Scan Station** ও ইনভেন্টরি টেবিলে সাথে সাথেই বইয়ের ছবি দেখা যাবে।",
      ].join("\n");
      break;
    case "courier_setup":
      answer = [
        "**কুরিয়ার API সেটআপ ও সক্রিয় কুরিয়ার নির্বাচনের নিয়ম (`/settings`):**",
        "1. **Settings → Courier APIs** ট্যাবে যান।",
        "2. **Steadfast**, **Pathao**, **RedX**, এবং **Paperfly**—যেকোনো কুরিয়ারের **API Key / Credentials** সেভ করে **Test** বাটনে কানেকশন যাচাই করুন।",
        "3. উপরের **Default Active Courier Provider** কার্ড থেকে যেকোনো **একটি কুরিয়ার** সিলেক্ট করুন এবং **Instant Auto-Dispatch on Scan (Option A)** চালু রাখুন।",
        "4. এখন **Books & Dispatch → POS Scan Station**-এ বই স্ক্যান করলেই নির্বাচিত কুরিয়ারে অটো ডেলিভারি তৈরি হয়ে যাবে!",
      ].join("\n");
      break;
    case "live_dispatch":
      answer = buildLiveDispatchReply(liveContext);
      break;
    case "enroll_link":
      answer = [
        "**Teacher / Employee সেলফ-রেজিস্ট্রেশন লিংক তৈরির নিয়ম:**",
        "1. **Ledger & Staff (`/ledger`)** পেজে গিয়ে **Registration Link** বাটনে ক্লিক করুন।",
        "2. কাদের জন্য লিংক বানাতে চান তা সিলেক্ট করুন (`Teacher & Staff`, `Only Teachers`, বা `Only Staff`) এবং মেয়াদ (যেমন ৩০ দিন) দিন।",
        "3. **Generate Link** চাপলে একটি নিরাপদ `/enroll?token=...` লিংক তৈরি হবে — **Copy** করে টিচারদের পাঠালে তারা নিজেরাই নাম, পদবি, ইমেইল ও ফোন দিয়ে এনরোল করতে পারবে।",
      ].join("\n");
      break;
    case "email_invoice":
      answer = [
        "**পেমেন্ট করলে ইনভয়েস PDF ইমেইল যাওয়ার নিয়ম:**",
        `• Gmail SMTP স্ট্যাটাস: **${liveContext?.smtpConfigured ? `চালু (${liveContext.smtpUser})` : "Settings থেকে সেট করুন"}**।`,
        "• টিচার বা এমপ্লয়ির প্রোফাইলে **Email** সেট করা থাকলে **Record Payment** ফর্মে *Send Invoice PDF via Email* টিক দেওয়া থাকে।",
        "• পেমেন্ট সেভ করার সাথে সাথেই **Zahidul Islam (Chairman of Mentorship)** স্বাক্ষরিত অফিশিয়াল A4 PDF ইনভয়েস ইমেইলে পৌঁছে যাবে। পরে পাঠাতে চাইলে টেবিলের **Mail** আইকনে ক্লিক করুন।",
      ].join("\n");
      break;
    case "live_accounts":
    case "live_settings":
      answer = buildLiveAccountsReply(liveContext);
      break;
    case "categories":
      answer =
        "**নতুন Category যোগ করার নিয়ম (`/settings`):**\n• Settings পেজের **Transaction Categories** কার্ডে Name লিখুন, Type সিলেক্ট করুন (`Debit`, `Credit`, বা `Purchase`), পছন্দের Color বেছে নিয়ে **Add** চাপুন। সাথে সাথেই ফর্মগুলোতে নতুন ক্যাটাগরি চলে আসবে।";
      break;
    case "users":
      answer =
        "**নতুন ইউজার ও পাসওয়ার্ড পরিবর্তন (`/settings`):**\n• **Change Password** কার্ডে বর্তমান ও নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর) দিয়ে আপডেট করুন।\n• অ্যাডমিন হলে **Team Users** কার্ড থেকে Name, Email, Password ও Role (`Admin`, `Accountant`, `Viewer`) দিয়ে নতুন অ্যাকাউন্ট তৈরি করতে পারবেন।";
      break;
    case "summary":
    case "overview":
    default:
      answer = `${mod.summaryBn}\n\n${mod.formGuideBn}\n\n**টেবিল ও ফিল্টার:**\n${mod.tableFilterGuideBn}`;
      break;
  }

  return {
    answer,
    moduleTitle: mod.title,
    quickLinks: mod.quickLinks,
    suggestedPresets: mod.presets,
    source: "knowledge-engine",
  };
}
