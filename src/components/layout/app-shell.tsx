"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  TrendingUp,
  TrendingDown,
  Landmark,
  Users,
  Receipt,
  ShoppingBag,
  Package,
  Truck,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Plus,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { SessionPayload } from "@/lib/auth/session";
import { AiCopilot } from "@/components/ai/ai-copilot";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/income", label: "Credit", icon: TrendingUp },
  { href: "/expenses", label: "Debit", icon: TrendingDown },
  { href: "/accounts", label: "Bank & Cash", icon: Landmark },
  { href: "/ledger", label: "Ledger & Staff", icon: Users },
  { href: "/payments", label: "Payment History", icon: Receipt },
  { href: "/purchases", label: "Purchases", icon: ShoppingBag },
  { href: "/assets", label: "Assets", icon: Package },
  { href: "/books-dispatch", label: "Books & Dispatch", icon: Truck },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  user,
  companyName,
  children,
}: {
  user: SessionPayload;
  companyName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [aiOpen, setAiOpen] = React.useState(false);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("Signed out");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Failed to sign out");
    } finally {
      setLoggingOut(false);
    }
  }

  const activeItem = NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-lg bg-brand-700 px-3 py-2 text-sm font-medium text-white shadow-md"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center gap-2.5 px-5 border-b border-slate-200">
          <Image
            src="/logo.png"
            alt={companyName}
            width={36}
            height={36}
            unoptimized
            className="h-9 w-9 shrink-0 rounded-lg object-contain bg-white border border-brand-200/80 p-0.5 shadow-xs"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              {companyName}
            </p>
            <p className="text-[11px] font-medium text-brand-700">
              EdTech Accounting
            </p>
          </div>
        </div>

        <nav
          aria-label="Primary"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-brand-50 text-brand-800 border border-brand-200/80"
                    : "text-slate-600 hover:bg-brand-50/70 hover:text-brand-800"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive ? "text-brand-700" : "text-slate-400"
                  )}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">
                {user.name}
              </p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label="Sign out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <Image
                  src="/logo.png"
                  alt={companyName}
                  width={32}
                  height={32}
                  unoptimized
                  className="h-8 w-8 shrink-0 rounded-lg object-contain bg-white border border-brand-200/80 p-0.5"
                />
                <span className="text-sm font-bold text-slate-900">
                  {companyName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav
              aria-label="Mobile"
              className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                      isActive
                        ? "bg-brand-50 text-brand-800"
                        : "text-slate-700 hover:bg-brand-50/70 hover:text-brand-800"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4 flex items-center justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-slate-500">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 print:pl-0">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 backdrop-blur px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <Image
                src="/logo.png"
                alt={companyName}
                width={28}
                height={28}
                unoptimized
                className="h-7 w-7 shrink-0 rounded-md object-contain bg-white border border-brand-200/80 p-0.5 lg:hidden"
              />
              <p className="truncate text-sm font-semibold text-slate-900">
                {activeItem?.label || "Mentorship Finance"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-xs sm:text-sm font-semibold text-brand-800 hover:bg-brand-100 transition-colors cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-brand-700" aria-hidden="true" />
              <span className="hidden sm:inline">AI গাইড</span>
            </button>
            <Link
              href="/income/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs sm:text-sm font-medium text-white hover:bg-emerald-700 transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Credit</span>
            </Link>
            <Link
              href="/expenses/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs sm:text-sm font-medium text-white hover:bg-rose-700 transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Debit</span>
            </Link>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto"
        >
          {children}
        </main>
      </div>

      <AiCopilot open={aiOpen} onOpenChange={setAiOpen} />
    </div>
  );
}
