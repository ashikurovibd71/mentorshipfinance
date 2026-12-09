"use client";

import * as React from "react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Package,
  RefreshCw,
  Truck,
  XCircle,
} from "lucide-react";
import { buildCourierTrackingUrl } from "@/lib/courier/tracking-url";
import type { CourierProviderId, CourierTrackingEvent } from "@/lib/courier/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function getPublicTrackingUrl(
  provider: CourierProviderId,
  trackingCode?: string | null,
  consignmentId?: string | null
): string | null {
  return buildCourierTrackingUrl(provider, trackingCode, consignmentId);
}

function getStageIndex(status: string): number {
  const s = status.toLowerCase();
  if (s === "delivered") return 3;
  if (s === "in_transit") return 2;
  if (s === "in_review" || s === "booked") return 1;
  return 0;
}

const STAGES = [
  { label: "Booked / Created", icon: Package },
  { label: "In Review / Picked", icon: Clock },
  { label: "In Transit", icon: Truck },
  { label: "Delivered", icon: CheckCircle2 },
];

export function CourierTrackingPanel({
  provider,
  courierStatus,
  trackingCode,
  consignmentId,
  rawCourierStatus,
  events,
  checkedAt,
  errorMessage,
  trackingBusy,
  onTrackLive,
}: {
  provider: CourierProviderId;
  courierStatus: string;
  trackingCode?: string | null;
  consignmentId?: string | null;
  rawCourierStatus?: string | null;
  events?: CourierTrackingEvent[];
  checkedAt?: string | null;
  errorMessage?: string | null;
  trackingBusy?: boolean;
  onTrackLive?: () => void;
}) {
  const isCancelled = courierStatus === "cancelled";
  const isFailed = courierStatus === "api_failed" || courierStatus === "pending_api";
  const activeStage = getStageIndex(courierStatus);
  const publicUrl = getPublicTrackingUrl(provider, trackingCode, consignmentId);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">{provider.toUpperCase()}</Badge>
          <Badge
            variant={
              isFailed || isCancelled
                ? "expense"
                : courierStatus === "delivered"
                ? "income"
                : "info"
            }
          >
            {rawCourierStatus || courierStatus.replace(/_/g, " ").toUpperCase()}
          </Badge>
          {trackingCode ? (
            <span className="font-mono text-xs text-slate-700">
              Tracking: <strong>{trackingCode}</strong>
            </span>
          ) : null}
          {consignmentId && consignmentId !== trackingCode ? (
            <span className="font-mono text-xs text-slate-500">
              CID: {consignmentId}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {publicUrl ? (
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Courier Portal
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : null}
          {onTrackLive ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={trackingBusy}
              onClick={onTrackLive}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${trackingBusy ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {trackingBusy ? "Tracking..." : "Track Live (Courier API)"}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Stage Stepper */}
      {isCancelled || isFailed ? (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {isCancelled
              ? "Courier marked this parcel as cancelled / returned."
              : errorMessage ||
                "Order is not yet booked on courier API. Retry from Deliveries."}
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const reached = idx <= activeStage;
            return (
              <div
                key={stage.label}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                  reached
                    ? "border-emerald-300 bg-emerald-50 text-emerald-900 font-medium"
                    : "border-slate-200 bg-white text-slate-400"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{stage.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Timeline Events */}
      {events && events.length > 0 ? (
        <div className="space-y-2 border-t border-slate-200 pt-3">
          <p className="text-xs font-semibold text-slate-600">
            Live Courier Timeline
            {checkedAt
              ? ` · Last checked ${new Date(checkedAt).toLocaleTimeString()}`
              : ""}
          </p>
          <ul className="space-y-1.5 text-xs">
            {events.map((ev, i) => (
              <li
                key={i}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-md bg-white px-3 py-2 border border-slate-200/80"
              >
                <div>
                  <span className="font-medium text-slate-800">{ev.message}</span>
                  {ev.messageBn ? (
                    <span className="block text-slate-600 mt-0.5">
                      {ev.messageBn}
                    </span>
                  ) : null}
                </div>
                {ev.timestamp ? (
                  <span className="font-mono text-[11px] text-slate-500">
                    {ev.timestamp}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {errorMessage && !isFailed ? (
        <p className="text-xs text-rose-600">{errorMessage}</p>
      ) : null}
    </div>
  );
}
