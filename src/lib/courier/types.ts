export type CourierProviderId = "steadfast" | "pathao" | "redx" | "paperfly";

export const COURIER_PROVIDERS: ReadonlyArray<{
  id: CourierProviderId;
  name: string;
  tagline: string;
  requiresZoneIds: boolean;
}> = [
  {
    id: "steadfast",
    name: "Steadfast Courier",
    tagline: "Direct order booking with Api-Key & Secret-Key (address text only)",
    requiresZoneIds: false,
  },
  {
    id: "pathao",
    name: "Pathao Courier",
    tagline: "Merchant Aladdin API with OAuth2 token, store ID, and auto/zone delivery",
    requiresZoneIds: false,
  },
  {
    id: "redx",
    name: "RedX Courier",
    tagline: "OpenAPI parcel booking with JWT access token & pickup store ID",
    requiresZoneIds: true,
  },
  {
    id: "paperfly",
    name: "Paperfly Courier",
    tagline: "WINGS v2 API with Basic Auth, paperflykey header & store name",
    requiresZoneIds: false,
  },
];

export interface SteadfastConfig {
  sandbox?: boolean;
  apiKey?: string;
  secretKey?: string;
  deliveryType?: 0 | 1;
}

export interface PathaoConfig {
  sandbox?: boolean;
  clientId?: string;
  clientSecret?: string;
  username?: string;
  password?: string;
  storeId?: string;
  deliveryType?: number; // 48 = Normal, 12 = On Demand
  itemType?: number; // 2 = Parcel
}

export interface RedxConfig {
  sandbox?: boolean;
  accessToken?: string;
  pickupStoreId?: string;
  defaultAreaId?: string;
  defaultAreaName?: string;
}

export interface PaperflyConfig {
  sandbox?: boolean;
  username?: string;
  password?: string;
  paperflyKey?: string;
  storeName?: string;
  deliveryOption?: "regular" | "express";
  productSizeWeight?: string;
}

export interface CourierConfigsMap {
  steadfast?: SteadfastConfig;
  pathao?: PathaoConfig;
  redx?: RedxConfig;
  paperfly?: PaperflyConfig;
}

export interface SanitizedCourierConfigs {
  steadfast: {
    sandbox: boolean;
    hasApiKey: boolean;
    hasSecretKey: boolean;
    deliveryType: 0 | 1;
  };
  pathao: {
    sandbox: boolean;
    hasClientId: boolean;
    hasClientSecret: boolean;
    username: string;
    hasPassword: boolean;
    storeId: string;
    deliveryType: number;
    itemType: number;
  };
  redx: {
    sandbox: boolean;
    hasAccessToken: boolean;
    pickupStoreId: string;
    defaultAreaId: string;
    defaultAreaName: string;
  };
  paperfly: {
    sandbox: boolean;
    username: string;
    hasPassword: boolean;
    hasPaperflyKey: boolean;
    storeName: string;
    deliveryOption: "regular" | "express";
    productSizeWeight: string;
  };
}

export interface CourierDispatchInput {
  invoiceNo: string;
  recipientName: string;
  recipientPhone: string;
  alternativePhone?: string | null;
  recipientAddress: string;
  district?: string | null;
  thana?: string | null;
  cityId?: number | null;
  zoneId?: number | null;
  areaId?: number | null;
  areaName?: string | null;
  codAmount: number;
  itemDescription: string;
  weightKg: number;
  note?: string | null;
}

export interface CourierDispatchResult {
  success: boolean;
  provider: CourierProviderId;
  consignmentId: string | null;
  trackingCode: string | null;
  courierStatus: string;
  requestPayload: Record<string, unknown>;
  responsePayload: Record<string, unknown> | null;
  errorMessage: string | null;
}

export interface CourierTrackingEvent {
  message: string;
  messageBn?: string;
  timestamp?: string;
}

export interface CourierStatusResult {
  success: boolean;
  provider: CourierProviderId;
  courierStatus: string;
  events: CourierTrackingEvent[];
  checkedAt: string;
  rawPayload: Record<string, unknown> | null;
  errorMessage: string | null;
}
