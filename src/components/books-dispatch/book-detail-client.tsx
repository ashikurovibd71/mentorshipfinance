"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Barcode,
  BookOpen,
  Download,
  PackageCheck,
  Printer,
  Truck,
  Users,
} from "lucide-react";
import { downloadTableReportPdf } from "@/lib/pdf/voucher-pdf";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type {
  BookRow,
  BookScanLogRow,
  DeliveryRow,
  StudentRow,
} from "./types";

export function BookDetailClient({
  book,
  scanLogs,
  deliveries,
  students,
  companyName = "Mentorship Finance",
  tagline = "EdTech Accounting & Financial Management",
}: {
  book: BookRow;
  scanLogs: BookScanLogRow[];
  deliveries: Array<DeliveryRow & { student?: StudentRow }>;
  students: StudentRow[];
  companyName?: string;
  tagline?: string;
}) {
  async function handleDownloadBookPdf() {
    await downloadTableReportPdf({
      title: `Book Stock & Dispatch: ${book.labelCode}`,
      subtitle: book.title,
      summaryLines: [
        ["Label Code", book.labelCode],
        ["Book Title", book.title],
        ["Total Received", String(book.totalReceived)],
        ["Available Stock", String(book.availableStock)],
        ["Dispatched Count", String(book.dispatchedCount)],
        ["Pending Students", String(book.pendingStudentsCount)],
      ],
      columns: ["Date", "Scanned Barcode", "Serial", "Action", "Operator"],
      rows: scanLogs.map((l) => [
        new Date(l.createdAt).toLocaleString(),
        l.scannedBarcode,
        l.serialCode || "-",
        l.actionType === "auto_dispatched" ? "Auto-Dispatched" : "Stock In",
        l.scannedByName || "System",
      ]),
      filename: `book-${book.labelCode}`,
      companyName,
      tagline,
      includeSignature: true,
    });
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/books-dispatch">
            <Button type="button" variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Books &amp; Dispatch
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{book.title}</h1>
            <p className="text-xs font-mono text-brand-700 font-semibold">
              {book.labelCode}
              {book.author ? ` · ${book.author}` : ""}
              {book.subject ? ` · ${book.subject}` : ""} · {book.weightKg} kg
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print A4
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleDownloadBookPdf()}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* Printable Branded Header */}
      <div className="hidden print:flex items-start justify-between gap-4 border-b-2 border-brand-700 pb-4">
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
            <h2 className="text-xl font-bold text-brand-800">{companyName}</h2>
            <p className="text-xs text-slate-500">{tagline}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-base font-bold uppercase tracking-wide text-slate-900">
            Book Stock &amp; Dispatch Report
          </p>
          <p className="font-mono text-xs text-slate-600 mt-0.5">
            Label: {book.labelCode}
          </p>
        </div>
      </div>

      {/* Overview Card */}
      <Card>
        <CardContent className="p-5 flex flex-col sm:flex-row gap-5 items-start">
          {book.imageUrl ? (
            <Image
              src={book.imageUrl}
              alt={book.title}
              width={112}
              height={148}
              unoptimized
              className="h-37 w-28 shrink-0 rounded-xl border border-slate-200 bg-white object-cover shadow-xs"
            />
          ) : (
            <div className="flex h-37 w-28 shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-400">
              <BookOpen className="h-8 w-8" aria-hidden="true" />
            </div>
          )}
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs text-slate-500">Total Scanned</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {book.totalReceived}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs text-slate-500">Available Stock</p>
              <p className="mt-1 text-2xl font-bold text-brand-800">
                {book.availableStock}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs text-slate-500">Dispatched</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {book.dispatchedCount}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs text-slate-500">Pending Students</p>
              <p className="mt-1 text-2xl font-bold text-amber-700">
                {book.pendingStudentsCount}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-4 flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <Badge variant={book.isActive ? "income" : "neutral"}>
                {book.isActive ? "Active" : "Inactive"}
              </Badge>
              {book.author ? <span>Author: {book.author}</span> : null}
              <span>Unit Price: ৳{Number(book.unitPrice || 0).toFixed(2)}</span>
              <span>Weight: {book.weightKg} kg</span>
              {book.notes ? <span>Notes: {book.notes}</span> : null}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Deliveries for this book */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Truck className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Deliveries for {book.labelCode} ({deliveries.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {deliveries.length === 0 ? (
            <EmptyState
              icon={PackageCheck}
              title="No deliveries yet"
              description="Deliveries created when scanning this book will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="py-2 pr-4">Invoice</th>
                    <th scope="col" className="py-2 pr-4">Student</th>
                    <th scope="col" className="py-2 pr-4">Scanned Serial</th>
                    <th scope="col" className="py-2 pr-4">Courier</th>
                    <th scope="col" className="py-2 pr-4">Tracking</th>
                    <th scope="col" className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deliveries.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4 font-mono text-xs font-semibold">
                        <Link
                          href={`/books-dispatch/deliveries/${d.id}`}
                          className="text-brand-700 hover:underline"
                        >
                          {d.invoiceNo}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-4">
                        <Link
                          href={`/books-dispatch/students/${d.studentId}`}
                          className="font-medium text-slate-900 hover:text-brand-700 hover:underline"
                        >
                          {d.recipientName}
                        </Link>
                        <span className="block text-xs font-mono text-slate-500">
                          {d.recipientPhone}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs">
                        {d.scannedBarcode || d.bookLabel}
                      </td>
                      <td className="py-2.5 pr-4 uppercase text-xs">
                        {d.courierProvider}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs">
                        {d.trackingCode || d.consignmentId || "—"}
                      </td>
                      <td className="py-2.5">
                        <Badge
                          variant={
                            d.courierStatus === "api_failed"
                              ? "expense"
                              : d.courierStatus === "delivered" ||
                                d.courierStatus === "booked"
                              ? "income"
                              : "info"
                          }
                        >
                          {d.courierStatus.replace("_", " ")}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Assigned Students & Scan Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-brand-700" aria-hidden="true" />
              Assigned Students ({students.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {students.length === 0 ? (
              <p className="text-sm text-slate-500">
                No students assigned to {book.labelCode}.
              </p>
            ) : (
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="py-2 pr-3">Name</th>
                      <th scope="col" className="py-2 pr-3">Phone</th>
                      <th scope="col" className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 pr-3">
                          <Link
                            href={`/books-dispatch/students/${s.id}`}
                            className="font-medium text-brand-700 hover:underline"
                          >
                            {s.name}
                          </Link>
                        </td>
                        <td className="py-2 pr-3 font-mono text-xs">{s.phone}</td>
                        <td className="py-2">
                          <Badge
                            variant={
                              s.dispatchStatus === "pending"
                                ? "warning"
                                : s.dispatchStatus === "failed"
                                ? "expense"
                                : "income"
                            }
                          >
                            {s.dispatchStatus}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Barcode className="h-4 w-4 text-brand-700" aria-hidden="true" />
              Scan Logs ({scanLogs.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {scanLogs.length === 0 ? (
              <p className="text-sm text-slate-500">No scans recorded yet.</p>
            ) : (
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="py-2 pr-3">Barcode</th>
                      <th scope="col" className="py-2 pr-3">Serial</th>
                      <th scope="col" className="py-2 pr-3">Action</th>
                      <th scope="col" className="py-2">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scanLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 pr-3 font-mono text-xs font-semibold">
                          {l.scannedBarcode}
                        </td>
                        <td className="py-2 pr-3 font-mono text-xs">
                          {l.serialCode || "—"}
                        </td>
                        <td className="py-2 pr-3">
                          <Badge
                            variant={
                              l.actionType === "auto_dispatched" ? "income" : "info"
                            }
                          >
                            {l.actionType === "auto_dispatched"
                              ? "Dispatched"
                              : "Stock In"}
                          </Badge>
                        </td>
                        <td className="py-2 text-xs text-slate-500">
                          {new Date(l.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Printable Signature Footer */}
      <div className="hidden print:flex justify-end pt-8 text-center text-xs text-slate-600">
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
            <p className="font-semibold text-slate-800">Authorized Signature</p>
            <p className="text-[11px] font-medium text-slate-600">
              Zahidul Islam
            </p>
            <p className="text-[11px] font-semibold text-brand-700">
              Chairman of Mentorship
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
