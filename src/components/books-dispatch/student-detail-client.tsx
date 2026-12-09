"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Truck,
  User,
} from "lucide-react";
import { toast } from "sonner";
import type { CourierTrackingEvent } from "@/lib/courier/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CourierTrackingPanel } from "./courier-tracking-card";
import type { BookRow, DeliveryRow, StudentRow } from "./types";

interface LiveTrackInfo {
  rawCourierStatus?: string | null;
  events?: CourierTrackingEvent[];
  checkedAt?: string | null;
  errorMessage?: string | null;
}

export function StudentDetailClient({
  student: initialStudent,
  book,
  deliveries: initialDeliveries,
}: {
  student: StudentRow;
  book: BookRow | null;
  deliveries: DeliveryRow[];
}) {
  const router = useRouter();
  const [student, setStudent] = React.useState<StudentRow>(initialStudent);
  const [deliveries, setDeliveries] =
    React.useState<DeliveryRow[]>(initialDeliveries);
  const [trackingAll, setTrackingAll] = React.useState(false);
  const [trackingId, setTrackingId] = React.useState<string | null>(null);
  const [liveTrackMap, setLiveTrackMap] = React.useState<
    Record<string, LiveTrackInfo>
  >({});

  async function handleTrackAllStudentOrders() {
    setTrackingAll(true);
    try {
      const res = await fetch(`/api/students/${student.id}/track`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to track student orders");
        return;
      }
      if (json.student) setStudent(json.student);
      if (Array.isArray(json.deliveries)) setDeliveries(json.deliveries);
      if (Array.isArray(json.tracks)) {
        const nextMap: Record<string, LiveTrackInfo> = {};
        let okCount = 0;
        for (const t of json.tracks) {
          nextMap[t.deliveryId] = {
            rawCourierStatus: t.rawCourierStatus,
            events: t.events || [],
            checkedAt: t.checkedAt,
            errorMessage: t.errorMessage,
          };
          if (t.success) okCount += 1;
        }
        setLiveTrackMap((prev) => ({ ...prev, ...nextMap }));
        if (okCount > 0) {
          toast.success(`Live courier status synced for ${okCount} order(s).`);
        } else if (json.tracks.length > 0) {
          toast.warning(
            json.tracks[0]?.errorMessage || "Could not fetch live courier status."
          );
        }
      }
      router.refresh();
    } finally {
      setTrackingAll(false);
    }
  }

  async function handleTrackSingleDelivery(d: DeliveryRow) {
    setTrackingId(d.id);
    try {
      const res = await fetch(`/api/deliveries/${d.id}/sync-status`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to track from courier API");
        setLiveTrackMap((prev) => ({
          ...prev,
          [d.id]: {
            ...prev[d.id],
            errorMessage: json.error || "Tracking request failed",
          },
        }));
        return;
      }
      if (json.delivery) {
        setDeliveries((prev) =>
          prev.map((item) =>
            item.id === d.id ? { ...item, ...json.delivery } : item
          )
        );
      }
      setLiveTrackMap((prev) => ({
        ...prev,
        [d.id]: {
          rawCourierStatus: json.rawCourierStatus,
          events: json.events || [],
          checkedAt: json.checkedAt,
          errorMessage: null,
        },
      }));
      toast.success(`Live courier status: ${json.rawCourierStatus}`);
      router.refresh();
    } finally {
      setTrackingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/books-dispatch">
            <Button type="button" variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Books &amp; Dispatch
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{student.name}</h1>
            <p className="text-xs font-mono text-slate-500">
              {student.studentCode || "Student"} · Book Label: {student.bookLabel}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={
              student.dispatchStatus === "pending"
                ? "warning"
                : student.dispatchStatus === "failed"
                ? "expense"
                : "income"
            }
          >
            {student.dispatchStatus.toUpperCase()}
          </Badge>
          {deliveries.length > 0 ? (
            <Button
              type="button"
              size="sm"
              disabled={trackingAll}
              onClick={() => void handleTrackAllStudentOrders()}
            >
              <RefreshCw
                className={`h-4 w-4 ${trackingAll ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {trackingAll ? "Tracking Courier..." : "Track Order Live (Courier API)"}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-brand-700" aria-hidden="true" />
              Student &amp; Delivery Address
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center gap-2 text-slate-700">
              <Phone className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span className="font-mono font-medium">{student.phone}</span>
              {student.altPhone ? (
                <span className="text-xs text-slate-500 font-mono">
                  (Alt: {student.altPhone})
                </span>
              ) : null}
            </div>
            {student.email ? (
              <div className="flex items-center gap-2 text-slate-700">
                <Mail className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span className="text-xs font-mono">{student.email}</span>
              </div>
            ) : null}
            <div className="flex items-start gap-2 text-slate-700">
              <MapPin className="h-4 w-4 text-slate-400 mt-0.5" aria-hidden="true" />
              <div>
                <p>{student.address}</p>
                {student.thana || student.district ? (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {[student.thana, student.district].filter(Boolean).join(", ")}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-4 text-xs text-slate-600">
              <span>
                Book Label:{" "}
                <strong className="font-mono text-brand-800">
                  {student.bookLabel}
                </strong>
              </span>
              <span>
                COD Amount:{" "}
                <strong className="font-mono">
                  ৳{Number(student.codAmount || 0).toFixed(2)}
                </strong>
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4 text-brand-700" aria-hidden="true" />
              Assigned Book
            </CardTitle>
          </CardHeader>
          <CardContent>
            {book ? (
              <div className="flex items-center gap-4">
                {book.imageUrl ? (
                  <Image
                    src={book.imageUrl}
                    alt={book.title}
                    width={64}
                    height={84}
                    unoptimized
                    className="h-21 w-16 rounded-lg border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-21 w-16 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-400">
                    <BookOpen className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}
                <div>
                  <Link
                    href={`/books-dispatch/books/${book.id}`}
                    className="font-semibold text-brand-700 hover:underline"
                  >
                    {book.title}
                  </Link>
                  <p className="text-xs font-mono text-slate-500 mt-0.5">
                    {book.labelCode} · Available Stock: {book.availableStock}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-amber-700">
                No registered book matches label{" "}
                <code className="font-mono">{student.bookLabel}</code> yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Live Courier Order Tracking Cards */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Truck className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Live Courier Order Tracking &amp; Invoices ({deliveries.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {deliveries.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="No deliveries created yet"
              description="When a book with this label is scanned, a courier delivery and live tracking will appear here."
            />
          ) : (
            deliveries.map((d) => {
              const live = liveTrackMap[d.id];
              return (
                <div
                  key={d.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Link
                        href={`/books-dispatch/deliveries/${d.id}`}
                        className="font-mono text-sm font-bold text-brand-700 hover:underline"
                      >
                        {d.invoiceNo}
                      </Link>
                      <span className="ml-2 text-xs text-slate-500">
                        Scanned: <code className="font-mono">{d.scannedBarcode || d.bookLabel}</code> ·{" "}
                        {new Date(d.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <Link href={`/books-dispatch/deliveries/${d.id}`}>
                      <Button type="button" size="sm" variant="outline">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        View / Print Invoice
                      </Button>
                    </Link>
                  </div>

                  <CourierTrackingPanel
                    provider={d.courierProvider}
                    courierStatus={d.courierStatus}
                    trackingCode={d.trackingCode}
                    consignmentId={d.consignmentId}
                    rawCourierStatus={live?.rawCourierStatus}
                    events={live?.events}
                    checkedAt={live?.checkedAt}
                    errorMessage={live?.errorMessage ?? d.errorMessage}
                    trackingBusy={trackingId === d.id || trackingAll}
                    onTrackLive={() => void handleTrackSingleDelivery(d)}
                  />
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
