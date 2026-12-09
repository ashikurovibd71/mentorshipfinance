"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Mail,
  Printer,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import type { CourierTrackingEvent } from "@/lib/courier/types";
import { downloadDeliveryInvoicePdf } from "@/lib/pdf/voucher-pdf";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CourierTrackingPanel } from "./courier-tracking-card";
import type { BookRow, DeliveryRow, StudentRow } from "./types";

export interface DeliveryDetailData extends Omit<DeliveryRow, "book"> {
  book?: BookRow | null;
  student?: StudentRow | null;
}

export function DeliveryDetailClient({
  initialDelivery,
  companyName,
  tagline,
}: {
  initialDelivery: DeliveryDetailData;
  companyName: string;
  tagline: string;
}) {
  const router = useRouter();
  const [delivery, setDelivery] =
    React.useState<DeliveryDetailData>(initialDelivery);
  const [busy, setBusy] = React.useState(false);
  const [rawCourierStatus, setRawCourierStatus] = React.useState<string | null>(
    null
  );
  const [trackEvents, setTrackEvents] = React.useState<CourierTrackingEvent[]>(
    []
  );
  const [checkedAt, setCheckedAt] = React.useState<string | null>(null);

  async function handleRetry() {
    setBusy(true);
    try {
      const res = await fetch(`/api/deliveries/${delivery.id}/retry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Retry failed");
        return;
      }
      if (json.delivery) {
        setDelivery((prev) => ({ ...prev, ...json.delivery }));
      }
      if (json.result?.success) {
        toast.success("Courier booking succeeded!");
      } else {
        toast.error(json.result?.errorMessage || "Courier API failed");
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSync() {
    setBusy(true);
    try {
      const res = await fetch(`/api/deliveries/${delivery.id}/sync-status`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Status sync failed");
        return;
      }
      if (json.delivery) {
        setDelivery((prev) => ({ ...prev, ...json.delivery }));
      }
      setRawCourierStatus(json.rawCourierStatus || null);
      setTrackEvents(Array.isArray(json.events) ? json.events : []);
      setCheckedAt(json.checkedAt || null);
      toast.success(`Live courier status: ${json.rawCourierStatus}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSendEmail() {
    setBusy(true);
    try {
      const res = await fetch(`/api/deliveries/${delivery.id}/email`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to send tracking email");
        return;
      }
      if (json.sent) {
        toast.success(`Tracking email & PDF sent to ${json.recipient}`);
      } else {
        toast.warning(json.reason || "Email was skipped");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadPdf() {
    await downloadDeliveryInvoicePdf({
      invoiceNo: delivery.invoiceNo,
      createdAt: delivery.createdAt,
      courierProvider: delivery.courierProvider,
      courierStatus: delivery.courierStatus,
      consignmentId: delivery.consignmentId,
      trackingCode: delivery.trackingCode,
      recipientName: delivery.recipientName,
      recipientPhone: delivery.recipientPhone,
      recipientAddress: delivery.recipientAddress,
      bookTitle: delivery.book?.title || delivery.bookLabel,
      bookLabel: delivery.bookLabel,
      scannedBarcode: delivery.scannedBarcode,
      codAmount: delivery.codAmount,
      companyName,
      tagline,
    });
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/books-dispatch">
            <Button type="button" variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Books &amp; Dispatch
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900 font-mono">
              {delivery.invoiceNo}
            </h1>
            <p className="text-xs text-slate-500">
              Dispatch Invoice &amp; Courier Tracking Detail
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {delivery.courierStatus === "api_failed" ||
          delivery.courierStatus === "pending_api" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void handleRetry()}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retry Courier API
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void handleSync()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Sync Status
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => void handleSendEmail()}
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            Email Tracking Link
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print A4 Invoice
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleDownloadPdf()}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PDF Invoice
          </Button>
        </div>
      </div>

      {/* Printable A4 Invoice Card */}
      <Card className="print-container overflow-hidden border-slate-200 print:border-0 print:shadow-none">
        <CardContent className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-brand-700 pb-4">
            <div className="flex items-center gap-3">
              <Image
                src="/logo.png"
                alt={companyName}
                width={48}
                height={48}
                unoptimized
                className="h-12 w-12 shrink-0 rounded-lg border border-brand-200 bg-white p-1 object-contain"
              />
              <div>
                <h2 className="text-xl font-bold text-brand-800">
                  {companyName}
                </h2>
                <p className="text-xs text-slate-500">{tagline}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-base font-bold uppercase tracking-wide text-slate-900">
                Book Dispatch Invoice
              </p>
              <p className="font-mono text-xs text-slate-600 mt-0.5">
                Doc No: {delivery.invoiceNo}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Date: {new Date(delivery.createdAt).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Recipient / Student
              </p>
              <p className="text-base font-bold text-slate-900">
                <Link
                  href={`/books-dispatch/students/${delivery.studentId}`}
                  className="hover:text-brand-700 hover:underline print:no-underline"
                >
                  {delivery.recipientName}
                </Link>
              </p>
              <p className="font-mono text-sm text-slate-700">
                {delivery.recipientPhone}
              </p>
              <p className="text-sm text-slate-600">
                {delivery.recipientAddress}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Courier &amp; Tracking
              </p>
              <div className="flex items-center gap-2">
                <Badge variant="neutral">
                  {delivery.courierProvider.toUpperCase()}
                </Badge>
                <Badge
                  variant={
                    delivery.courierStatus === "api_failed"
                      ? "expense"
                      : "income"
                  }
                >
                  {delivery.courierStatus.replace(/_/g, " ").toUpperCase()}
                </Badge>
              </div>
              <p className="text-sm text-slate-700 pt-1">
                Tracking Code:{" "}
                <strong className="font-mono">
                  {delivery.trackingCode || "Pending"}
                </strong>
              </p>
              <p className="text-xs text-slate-600">
                Consignment ID:{" "}
                <span className="font-mono">
                  {delivery.consignmentId || "—"}
                </span>
              </p>
              <p className="text-sm text-slate-700">
                COD Amount:{" "}
                <strong className="font-mono">
                  {Number(delivery.codAmount || 0) > 0
                    ? `৳${Number(delivery.codAmount).toFixed(2)}`
                    : "৳0.00 (Prepaid / Free)"}
                </strong>
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Book Title</th>
                  <th scope="col" className="px-4 py-2.5">Label (SKU)</th>
                  <th scope="col" className="px-4 py-2.5">Scanned Serial Barcode</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Qty</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-200">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <div className="flex items-center gap-3">
                      {delivery.book?.imageUrl ? (
                        <Image
                          src={delivery.book.imageUrl}
                          alt={delivery.book.title}
                          width={32}
                          height={42}
                          unoptimized
                          className="h-10.5 w-8 rounded border border-slate-200 object-cover"
                        />
                      ) : null}
                      <Link
                        href={`/books-dispatch/books/${delivery.bookId}`}
                        className="hover:text-brand-700 hover:underline print:no-underline"
                      >
                        {delivery.book?.title || delivery.bookLabel}
                      </Link>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-bold text-brand-800">
                    {delivery.bookLabel}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-800">
                    {delivery.scannedBarcode || delivery.bookLabel}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold">1</td>
                </tr>
              </tbody>
            </table>
          </div>

          {delivery.errorMessage ? (
            <div className="no-print rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <strong>Last Courier Error:</strong> {delivery.errorMessage}
            </div>
          ) : null}

          <div className="flex justify-end pt-8 text-center text-xs text-slate-600">
            <div className="w-60">
              <Image
                src="/signature.png"
                alt="Zahidul Islam signature"
                width={180}
                height={45}
                unoptimized
                className="mx-auto h-11 w-auto object-contain"
              />
              <div className="border-t border-slate-400 pt-1.5 space-y-0.5">
                <p className="font-semibold text-slate-800">
                  Authorized Signature
                </p>
                <p className="text-[11px] font-medium text-slate-600">
                  Zahidul Islam
                </p>
                <p className="text-[11px] font-semibold text-brand-700">
                  Chairman of Mentorship
                </p>
              </div>
            </div>
          </div>
          <p className="text-center text-[11px] text-slate-400 pt-2">
            {companyName} - Official System-Generated Book Dispatch Invoice
          </p>
        </CardContent>
      </Card>

      {/* Live Courier Order Tracking (non-print) */}
      <div className="no-print">
        <CourierTrackingPanel
          provider={delivery.courierProvider}
          courierStatus={delivery.courierStatus}
          trackingCode={delivery.trackingCode}
          consignmentId={delivery.consignmentId}
          rawCourierStatus={rawCourierStatus}
          events={trackEvents}
          checkedAt={checkedAt}
          errorMessage={delivery.errorMessage}
          trackingBusy={busy}
          onTrackLive={() => void handleSync()}
        />
      </div>

      {/* API Diagnostics (non-print) */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Courier API Request Payload</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="rounded-lg bg-slate-900 p-3 text-xs text-slate-100 overflow-x-auto">
              {JSON.stringify(delivery.apiRequestPayload, null, 2)}
            </pre>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Courier API Response Payload</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="rounded-lg bg-slate-900 p-3 text-xs text-slate-100 overflow-x-auto">
              {JSON.stringify(delivery.apiResponsePayload, null, 2)}
            </pre>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
