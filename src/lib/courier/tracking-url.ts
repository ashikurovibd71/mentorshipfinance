import type { CourierProviderId } from "./types";

export function buildCourierTrackingUrl(
  provider: CourierProviderId,
  trackingCode?: string | null,
  consignmentId?: string | null
): string | null {
  if (provider === "steadfast" && trackingCode) {
    return `https://steadfast.com.bd/t/${encodeURIComponent(trackingCode)}`;
  }
  if (provider === "redx" && trackingCode) {
    return `https://redx.com.bd/track-global-parcel/?trackingId=${encodeURIComponent(
      trackingCode
    )}`;
  }
  if (provider === "pathao" && consignmentId) {
    return `https://merchant.pathao.com/tracking?consignment_id=${encodeURIComponent(
      consignmentId
    )}`;
  }
  if (provider === "paperfly" && trackingCode) {
    return `https://go.paperfly.com.bd/track?tracking=${encodeURIComponent(
      trackingCode
    )}`;
  }
  return null;
}

export function getCourierDisplayName(provider: CourierProviderId): string {
  switch (provider) {
    case "steadfast":
      return "Steadfast Courier";
    case "pathao":
      return "Pathao Courier";
    case "redx":
      return "RedX Courier";
    case "paperfly":
      return "Paperfly Courier";
  }
}
