import type { CourierProviderId } from "@/lib/courier/types";

export interface BookRow {
  id: string;
  labelCode: string;
  title: string;
  author: string | null;
  subject: string | null;
  totalReceived: number;
  availableStock: number;
  dispatchedCount: number;
  pendingStudentsCount: number;
  weightKg: string;
  unitPrice: string;
  imageUrl: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface BookScanLogRow {
  id: string;
  bookId: string;
  matchedLabel: string;
  scannedBarcode: string;
  serialCode: string | null;
  actionType: "stock_in" | "auto_dispatched";
  deliveryId: string | null;
  studentId: string | null;
  scannedByName: string | null;
  createdAt: string;
  book?: {
    id: string;
    title: string;
    labelCode: string;
    imageUrl?: string | null;
  };
}

export interface StudentRow {
  id: string;
  studentCode: string | null;
  name: string;
  phone: string;
  altPhone: string | null;
  email: string | null;
  address: string;
  district: string | null;
  thana: string | null;
  cityId: number | null;
  zoneId: number | null;
  areaId: number | null;
  bookLabel: string;
  codAmount: string;
  dispatchStatus: "pending" | "booked" | "delivered" | "failed" | "cancelled";
  notes: string | null;
  createdAt: string;
}

export interface DeliveryRow {
  id: string;
  invoiceNo: string;
  studentId: string;
  bookId: string;
  bookLabel: string;
  scannedBarcode: string | null;
  courierProvider: CourierProviderId;
  consignmentId: string | null;
  trackingCode: string | null;
  courierStatus:
    | "pending_api"
    | "booked"
    | "in_review"
    | "in_transit"
    | "delivered"
    | "cancelled"
    | "api_failed";
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  codAmount: string;
  apiRequestPayload: Record<string, unknown> | null;
  apiResponsePayload: Record<string, unknown> | null;
  errorMessage: string | null;
  dispatchedAt: string | null;
  incomePostedAt?: string | null;
  incomeTransactionId?: string | null;
  createdAt: string;
  book?: {
    id: string;
    title: string;
    labelCode: string;
    imageUrl?: string | null;
  } | null;
  student?: {
    id: string;
    email?: string | null;
  } | null;
}
