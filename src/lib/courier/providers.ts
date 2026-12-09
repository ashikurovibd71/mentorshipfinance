import { normalizeBdPhone } from "@/lib/books/label-matcher";
import type {
  CourierConfigsMap,
  CourierDispatchInput,
  CourierDispatchResult,
  CourierProviderId,
  CourierStatusResult,
  CourierTrackingEvent,
  PaperflyConfig,
  PathaoConfig,
  RedxConfig,
  SteadfastConfig,
} from "./types";

const COURIER_TIMEOUT_MS = 15_000;

interface PathaoTokenEntry {
  token: string;
  expiresAtMs: number;
}

const globalCourierCache = globalThis as unknown as {
  __mfPathaoTokens?: Map<string, PathaoTokenEntry>;
};

function getTokenMap() {
  if (!globalCourierCache.__mfPathaoTokens) {
    globalCourierCache.__mfPathaoTokens = new Map<string, PathaoTokenEntry>();
  }
  return globalCourierCache.__mfPathaoTokens;
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

async function safeParseJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return asRecord(parsed) ?? { raw: parsed };
  } catch {
    return { rawText: text.slice(0, 1000) };
  }
}

function resolveSteadfastConfig(configs?: CourierConfigsMap | null): SteadfastConfig {
  const c = configs?.steadfast;
  return {
    sandbox: Boolean(c?.sandbox),
    apiKey: c?.apiKey?.trim() || process.env.STEADFAST_API_KEY?.trim() || "",
    secretKey: c?.secretKey?.trim() || process.env.STEADFAST_SECRET_KEY?.trim() || "",
    deliveryType: c?.deliveryType === 1 ? 1 : 0,
  };
}

function resolvePathaoConfig(configs?: CourierConfigsMap | null): PathaoConfig {
  const c = configs?.pathao;
  return {
    sandbox: Boolean(c?.sandbox),
    clientId: c?.clientId?.trim() || process.env.PATHAO_CLIENT_ID?.trim() || "",
    clientSecret:
      c?.clientSecret?.trim() || process.env.PATHAO_CLIENT_SECRET?.trim() || "",
    username: c?.username?.trim() || process.env.PATHAO_USERNAME?.trim() || "",
    password: c?.password?.trim() || process.env.PATHAO_PASSWORD?.trim() || "",
    storeId: c?.storeId?.trim() || process.env.PATHAO_STORE_ID?.trim() || "",
    deliveryType: c?.deliveryType || 48,
    itemType: c?.itemType || 2,
  };
}

function resolveRedxConfig(configs?: CourierConfigsMap | null): RedxConfig {
  const c = configs?.redx;
  return {
    sandbox: Boolean(c?.sandbox),
    accessToken:
      c?.accessToken?.trim() || process.env.REDX_ACCESS_TOKEN?.trim() || "",
    pickupStoreId:
      c?.pickupStoreId?.trim() || process.env.REDX_PICKUP_STORE_ID?.trim() || "",
    defaultAreaId:
      c?.defaultAreaId?.trim() || process.env.REDX_DEFAULT_AREA_ID?.trim() || "",
    defaultAreaName:
      c?.defaultAreaName?.trim() || process.env.REDX_DEFAULT_AREA_NAME?.trim() || "",
  };
}

function resolvePaperflyConfig(configs?: CourierConfigsMap | null): PaperflyConfig {
  const c = configs?.paperfly;
  return {
    sandbox: Boolean(c?.sandbox),
    username: c?.username?.trim() || process.env.PAPERFLY_USERNAME?.trim() || "",
    password: c?.password?.trim() || process.env.PAPERFLY_PASSWORD?.trim() || "",
    paperflyKey:
      c?.paperflyKey?.trim() || process.env.PAPERFLY_KEY?.trim() || "",
    storeName:
      c?.storeName?.trim() || process.env.PAPERFLY_STORE_NAME?.trim() || "",
    deliveryOption: c?.deliveryOption === "express" ? "express" : "regular",
    productSizeWeight: c?.productSizeWeight?.trim() || "standard",
  };
}

export function isCourierConfigured(
  provider: CourierProviderId,
  configs?: CourierConfigsMap | null
): boolean {
  switch (provider) {
    case "steadfast": {
      const cfg = resolveSteadfastConfig(configs);
      return Boolean(cfg.apiKey && cfg.secretKey);
    }
    case "pathao": {
      const cfg = resolvePathaoConfig(configs);
      return Boolean(
        cfg.clientId && cfg.clientSecret && cfg.username && cfg.password && cfg.storeId
      );
    }
    case "redx": {
      const cfg = resolveRedxConfig(configs);
      return Boolean(cfg.accessToken && cfg.pickupStoreId);
    }
    case "paperfly": {
      const cfg = resolvePaperflyConfig(configs);
      return Boolean(cfg.username && cfg.password && cfg.paperflyKey && cfg.storeName);
    }
  }
}

async function dispatchSteadfast(
  cfg: SteadfastConfig,
  input: CourierDispatchInput
): Promise<CourierDispatchResult> {
  const phone = normalizeBdPhone(input.recipientPhone);
  const requestPayload: Record<string, unknown> = {
    invoice: input.invoiceNo,
    recipient_name: input.recipientName.slice(0, 100),
    recipient_phone: phone || input.recipientPhone,
    recipient_address: input.recipientAddress.slice(0, 250),
    cod_amount: Math.max(0, Math.round(input.codAmount)),
    item_description: input.itemDescription.slice(0, 250),
    total_lot: 1,
    delivery_type: cfg.deliveryType ?? 0,
  };
  if (input.alternativePhone) {
    const alt = normalizeBdPhone(input.alternativePhone);
    if (alt) requestPayload.alternative_phone = alt;
  }
  if (input.note) {
    requestPayload.note = input.note.slice(0, 250);
  }

  if (!cfg.apiKey || !cfg.secretKey) {
    return {
      success: false,
      provider: "steadfast",
      consignmentId: null,
      trackingCode: null,
      courierStatus: "api_failed",
      requestPayload,
      responsePayload: null,
      errorMessage:
        "Steadfast API Key and Secret Key are not configured in Settings -> Courier APIs.",
    };
  }

  if (!phone) {
    return {
      success: false,
      provider: "steadfast",
      consignmentId: null,
      trackingCode: null,
      courierStatus: "api_failed",
      requestPayload,
      responsePayload: null,
      errorMessage: `Invalid 11-digit BD phone number for Steadfast: "${input.recipientPhone}"`,
    };
  }

  const res = await fetch("https://portal.packzy.com/api/v1/create_order", {
    method: "POST",
    headers: {
      "Api-Key": cfg.apiKey,
      "Secret-Key": cfg.secretKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(requestPayload),
    signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
  });

  const data = await safeParseJson(res);
  const consignment = asRecord(data.consignment);

  if (res.ok && (data.status === 200 || consignment)) {
    const consignmentId =
      consignment?.consignment_id != null
        ? String(consignment.consignment_id)
        : null;
    const trackingCode =
      consignment?.tracking_code != null
        ? String(consignment.tracking_code)
        : null;
    return {
      success: true,
      provider: "steadfast",
      consignmentId,
      trackingCode,
      courierStatus: String(consignment?.status || "in_review"),
      requestPayload,
      responsePayload: data,
      errorMessage: null,
    };
  }

  const errMsg =
    (typeof data.message === "string" && data.message) ||
    (data.errors ? JSON.stringify(data.errors) : null) ||
    `Steadfast API failed (HTTP ${res.status})`;

  return {
    success: false,
    provider: "steadfast",
    consignmentId: null,
    trackingCode: null,
    courierStatus: "api_failed",
    requestPayload,
    responsePayload: data,
    errorMessage: errMsg,
  };
}

async function getPathaoAccessToken(cfg: PathaoConfig): Promise<string> {
  const baseUrl = cfg.sandbox
    ? "https://courier-api-sandbox.pathao.com"
    : "https://api-hermes.pathao.com";
  const cacheKey = `${baseUrl}|${cfg.clientId}|${cfg.username}`;
  const cached = getTokenMap().get(cacheKey);
  if (cached && cached.expiresAtMs > Date.now() + 60_000) {
    return cached.token;
  }

  const res = await fetch(`${baseUrl}/aladdin/api/v1/issue-token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      username: cfg.username,
      password: cfg.password,
      grant_type: "password",
    }),
    signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
  });

  const data = await safeParseJson(res);
  const token = typeof data.access_token === "string" ? data.access_token : "";
  if (!res.ok || !token) {
    throw new Error(
      typeof data.message === "string"
        ? `Pathao auth failed: ${data.message}`
        : `Pathao auth failed (HTTP ${res.status})`
    );
  }

  const expiresInSec =
    typeof data.expires_in === "number" ? data.expires_in : 3600;
  getTokenMap().set(cacheKey, {
    token,
    expiresAtMs: Date.now() + expiresInSec * 1000,
  });
  return token;
}

async function dispatchPathao(
  cfg: PathaoConfig,
  input: CourierDispatchInput
): Promise<CourierDispatchResult> {
  const phone = normalizeBdPhone(input.recipientPhone);
  const baseUrl = cfg.sandbox
    ? "https://courier-api-sandbox.pathao.com"
    : "https://api-hermes.pathao.com";

  const fullAddress = [input.recipientAddress, input.thana, input.district]
    .filter(Boolean)
    .join(", ");

  const requestPayload: Record<string, unknown> = {
    store_id: Number(cfg.storeId || 0),
    merchant_order_id: input.invoiceNo,
    recipient_name: input.recipientName.slice(0, 100),
    recipient_phone: phone || input.recipientPhone,
    recipient_address: fullAddress.slice(0, 220),
    delivery_type: cfg.deliveryType ?? 48,
    item_type: cfg.itemType ?? 2,
    special_instruction: input.note || "Book parcel - handle with care",
    item_quantity: 1,
    item_weight: String(Math.max(0.1, input.weightKg || 0.5)),
    item_description: input.itemDescription.slice(0, 220),
    amount_to_collect: Math.max(0, Math.round(input.codAmount)),
  };
  if (input.cityId) requestPayload.recipient_city = input.cityId;
  if (input.zoneId) requestPayload.recipient_zone = input.zoneId;
  if (input.areaId) requestPayload.recipient_area = input.areaId;

  if (
    !cfg.clientId ||
    !cfg.clientSecret ||
    !cfg.username ||
    !cfg.password ||
    !cfg.storeId
  ) {
    return {
      success: false,
      provider: "pathao",
      consignmentId: null,
      trackingCode: null,
      courierStatus: "api_failed",
      requestPayload,
      responsePayload: null,
      errorMessage:
        "Pathao credentials (Client ID, Secret, Username, Password, Store ID) are incomplete in Settings -> Courier APIs.",
    };
  }

  if (!phone) {
    return {
      success: false,
      provider: "pathao",
      consignmentId: null,
      trackingCode: null,
      courierStatus: "api_failed",
      requestPayload,
      responsePayload: null,
      errorMessage: `Invalid 11-digit BD phone number for Pathao: "${input.recipientPhone}"`,
    };
  }

  const token = await getPathaoAccessToken(cfg);
  const res = await fetch(`${baseUrl}/aladdin/api/v1/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(requestPayload),
    signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
  });

  const data = await safeParseJson(res);
  const payloadData = asRecord(data.data);

  if (res.ok && (data.code === 200 || data.type === "success" || payloadData?.consignment_id)) {
    const cid =
      payloadData?.consignment_id != null
        ? String(payloadData.consignment_id)
        : null;
    return {
      success: true,
      provider: "pathao",
      consignmentId: cid,
      trackingCode: cid,
      courierStatus: String(payloadData?.order_status || "booked"),
      requestPayload,
      responsePayload: data,
      errorMessage: null,
    };
  }

  return {
    success: false,
    provider: "pathao",
    consignmentId: null,
    trackingCode: null,
    courierStatus: "api_failed",
    requestPayload,
    responsePayload: data,
    errorMessage:
      (typeof data.message === "string" && data.message) ||
      `Pathao API failed (HTTP ${res.status})`,
  };
}

async function dispatchRedx(
  cfg: RedxConfig,
  input: CourierDispatchInput
): Promise<CourierDispatchResult> {
  const phone = normalizeBdPhone(input.recipientPhone);
  const baseUrl = cfg.sandbox
    ? "https://sandbox.redx.com.bd/v1.0.0-beta"
    : "https://openapi.redx.com.bd/v1.0.0-beta";

  const areaId = input.areaId || (cfg.defaultAreaId ? Number(cfg.defaultAreaId) : undefined);
  const areaName =
    input.areaName || input.thana || input.district || cfg.defaultAreaName || undefined;

  const requestPayload: Record<string, unknown> = {
    pickup_store_id: Number(cfg.pickupStoreId || 0),
    customer_name: input.recipientName.slice(0, 100),
    customer_phone: phone || input.recipientPhone,
    customer_address: input.recipientAddress.slice(0, 250),
    delivery_area: areaName || "Dhaka",
    ...(areaId ? { delivery_area_id: areaId } : {}),
    merchant_invoice_id: input.invoiceNo,
    cash_collection_amount: Math.max(0, Math.round(input.codAmount)),
    parcel_weight: Math.max(100, Math.round((input.weightKg || 0.5) * 1000)),
    value: Math.max(0, Math.round(input.codAmount)),
    instruction: input.note || input.itemDescription,
  };

  if (!cfg.accessToken || !cfg.pickupStoreId) {
    return {
      success: false,
      provider: "redx",
      consignmentId: null,
      trackingCode: null,
      courierStatus: "api_failed",
      requestPayload,
      responsePayload: null,
      errorMessage:
        "RedX Access Token and Pickup Store ID are required in Settings -> Courier APIs.",
    };
  }

  if (!phone) {
    return {
      success: false,
      provider: "redx",
      consignmentId: null,
      trackingCode: null,
      courierStatus: "api_failed",
      requestPayload,
      responsePayload: null,
      errorMessage: `Invalid 11-digit BD phone number for RedX: "${input.recipientPhone}"`,
    };
  }

  const res = await fetch(`${baseUrl}/parcel`, {
    method: "POST",
    headers: {
      "API-ACCESS-TOKEN": `Bearer ${cfg.accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(requestPayload),
    signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
  });

  const data = await safeParseJson(res);
  const trackingId =
    typeof data.tracking_id === "string"
      ? data.tracking_id
      : asRecord(data.parcel)?.tracking_id
      ? String(asRecord(data.parcel)?.tracking_id)
      : null;

  if (res.ok && trackingId) {
    return {
      success: true,
      provider: "redx",
      consignmentId: trackingId,
      trackingCode: trackingId,
      courierStatus: "booked",
      requestPayload,
      responsePayload: data,
      errorMessage: null,
    };
  }

  return {
    success: false,
    provider: "redx",
    consignmentId: null,
    trackingCode: null,
    courierStatus: "api_failed",
    requestPayload,
    responsePayload: data,
    errorMessage:
      (typeof data.message === "string" && data.message) ||
      `RedX API failed (HTTP ${res.status})`,
  };
}

async function dispatchPaperfly(
  cfg: PaperflyConfig,
  input: CourierDispatchInput
): Promise<CourierDispatchResult> {
  const phone = normalizeBdPhone(input.recipientPhone);
  const endpoint = cfg.sandbox
    ? "https://api-sandbox.paperflybd.com/merchant/api/service/new_order_v2.php"
    : "https://wings.paperfly.com.bd/merchant/api/service/new_order_v2.php";

  const requestPayload: Record<string, unknown> = {
    merchantOrderReference: input.invoiceNo,
    storeName: cfg.storeName || "",
    productBrief: input.itemDescription.slice(0, 200),
    packagePrice: String(Math.max(0, Math.round(input.codAmount))),
    max_weight: String(Math.max(0.1, input.weightKg || 0.5)),
    productSizeWeight: cfg.productSizeWeight || "standard",
    deliveryOption: cfg.deliveryOption || "regular",
    customerName: input.recipientName.slice(0, 100),
    customerAddress: input.recipientAddress.slice(0, 250),
    customerPhone: phone || input.recipientPhone,
    ...(input.thana ? { customerThana: input.thana } : {}),
    ...(input.district ? { customerDistrict: input.district } : {}),
  };

  if (!cfg.username || !cfg.password || !cfg.paperflyKey || !cfg.storeName) {
    return {
      success: false,
      provider: "paperfly",
      consignmentId: null,
      trackingCode: null,
      courierStatus: "api_failed",
      requestPayload,
      responsePayload: null,
      errorMessage:
        "Paperfly credentials (Username, Password, Paperfly Key, Store Name) are incomplete in Settings -> Courier APIs.",
    };
  }

  if (!phone) {
    return {
      success: false,
      provider: "paperfly",
      consignmentId: null,
      trackingCode: null,
      courierStatus: "api_failed",
      requestPayload,
      responsePayload: null,
      errorMessage: `Invalid 11-digit BD phone number for Paperfly: "${input.recipientPhone}"`,
    };
  }

  const basicAuth = Buffer.from(`${cfg.username}:${cfg.password}`).toString("base64");
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      paperflykey: cfg.paperflyKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(requestPayload),
    signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
  });

  const data = await safeParseJson(res);
  const successObj = asRecord(data.success);

  if (res.ok && (data.response_code === 200 || successObj?.tracking_number)) {
    const tracking =
      successObj?.tracking_number != null
        ? String(successObj.tracking_number)
        : null;
    const barcode =
      successObj?.tracking_barcode != null
        ? String(successObj.tracking_barcode)
        : tracking;
    return {
      success: true,
      provider: "paperfly",
      consignmentId: barcode,
      trackingCode: tracking,
      courierStatus: "booked",
      requestPayload,
      responsePayload: data,
      errorMessage: null,
    };
  }

  return {
    success: false,
    provider: "paperfly",
    consignmentId: null,
    trackingCode: null,
    courierStatus: "api_failed",
    requestPayload,
    responsePayload: data,
    errorMessage:
      (typeof data.message === "string" && data.message) ||
      (typeof asRecord(data.error)?.message === "string" &&
        String(asRecord(data.error)?.message)) ||
      `Paperfly API failed (HTTP ${res.status})`,
  };
}

export async function dispatchToCourier(
  provider: CourierProviderId,
  configs: CourierConfigsMap | null | undefined,
  input: CourierDispatchInput
): Promise<CourierDispatchResult> {
  try {
    switch (provider) {
      case "steadfast":
        return await dispatchSteadfast(resolveSteadfastConfig(configs), input);
      case "pathao":
        return await dispatchPathao(resolvePathaoConfig(configs), input);
      case "redx":
        return await dispatchRedx(resolveRedxConfig(configs), input);
      case "paperfly":
        return await dispatchPaperfly(resolvePaperflyConfig(configs), input);
    }
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Unexpected courier network error";
    return {
      success: false,
      provider,
      consignmentId: null,
      trackingCode: null,
      courierStatus: "api_failed",
      requestPayload: {
        invoiceNo: input.invoiceNo,
        recipientName: input.recipientName,
        recipientPhone: input.recipientPhone,
      },
      responsePayload: null,
      errorMessage: msg,
    };
  }
}

export async function checkCourierStatus(
  provider: CourierProviderId,
  configs: CourierConfigsMap | null | undefined,
  ref: { consignmentId?: string | null; trackingCode?: string | null; invoiceNo: string }
): Promise<CourierStatusResult> {
  const checkedAt = new Date().toISOString();
  try {
    if (provider === "steadfast") {
      const cfg = resolveSteadfastConfig(configs);
      if (!cfg.apiKey || !cfg.secretKey) {
        return {
          success: false,
          provider,
          courierStatus: "unknown",
          events: [],
          checkedAt,
          rawPayload: null,
          errorMessage: "Steadfast API credentials missing",
        };
      }
      const path = ref.consignmentId
        ? `/status_by_cid/${encodeURIComponent(ref.consignmentId)}`
        : ref.trackingCode
        ? `/status_by_trackingcode/${encodeURIComponent(ref.trackingCode)}`
        : `/status_by_invoice/${encodeURIComponent(ref.invoiceNo)}`;
      const res = await fetch(`https://portal.packzy.com/api/v1${path}`, {
        headers: {
          "Api-Key": cfg.apiKey,
          "Secret-Key": cfg.secretKey,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
      });
      const data = await safeParseJson(res);
      if (res.ok && data.delivery_status) {
        const statusText = String(data.delivery_status);
        return {
          success: true,
          provider,
          courierStatus: statusText,
          events: [
            {
              message: `Steadfast live status: ${statusText}`,
              timestamp: checkedAt,
            },
          ],
          checkedAt,
          rawPayload: data,
          errorMessage: null,
        };
      }
      return {
        success: false,
        provider,
        courierStatus: "unknown",
        events: [],
        checkedAt,
        rawPayload: data,
        errorMessage:
          (typeof data.message === "string" && data.message) ||
          `Steadfast status check failed (HTTP ${res.status})`,
      };
    }

    if (provider === "redx" && ref.trackingCode) {
      const cfg = resolveRedxConfig(configs);
      if (!cfg.accessToken) {
        return {
          success: false,
          provider,
          courierStatus: "unknown",
          events: [],
          checkedAt,
          rawPayload: null,
          errorMessage: "RedX Access Token missing",
        };
      }
      const baseUrl = cfg.sandbox
        ? "https://sandbox.redx.com.bd/v1.0.0-beta"
        : "https://openapi.redx.com.bd/v1.0.0-beta";
      const headers = {
        "API-ACCESS-TOKEN": `Bearer ${cfg.accessToken}`,
        Accept: "application/json",
      };

      const [infoRes, trackRes] = await Promise.all([
        fetch(`${baseUrl}/parcel/info/${encodeURIComponent(ref.trackingCode)}`, {
          headers,
          signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
        }),
        fetch(`${baseUrl}/parcel/track/${encodeURIComponent(ref.trackingCode)}`, {
          headers,
          signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
        }).catch(() => null),
      ]);

      const infoData = await safeParseJson(infoRes);
      const trackData = trackRes ? await safeParseJson(trackRes) : {};
      const parcel = asRecord(infoData.parcel);
      const rawEvents = Array.isArray(trackData.tracking)
        ? (trackData.tracking as Array<Record<string, unknown>>)
        : [];
      const events: CourierTrackingEvent[] = rawEvents.map((ev) => ({
        message: String(ev.message_en || ev.message || "Status updated"),
        messageBn: ev.message_bn ? String(ev.message_bn) : undefined,
        timestamp: ev.time ? String(ev.time) : undefined,
      }));

      if (infoRes.ok && parcel?.status) {
        return {
          success: true,
          provider,
          courierStatus: String(parcel.status),
          events:
            events.length > 0
              ? events
              : [{ message: `RedX status: ${parcel.status}`, timestamp: checkedAt }],
          checkedAt,
          rawPayload: { info: infoData, track: trackData },
          errorMessage: null,
        };
      }
      return {
        success: false,
        provider,
        courierStatus: "unknown",
        events,
        checkedAt,
        rawPayload: { info: infoData, track: trackData },
        errorMessage: `RedX status check failed (HTTP ${infoRes.status})`,
      };
    }

    if (provider === "pathao" && ref.consignmentId) {
      const cfg = resolvePathaoConfig(configs);
      const token = await getPathaoAccessToken(cfg);
      const baseUrl = cfg.sandbox
        ? "https://courier-api-sandbox.pathao.com"
        : "https://api-hermes.pathao.com";
      const res = await fetch(
        `${baseUrl}/aladdin/api/v1/orders/${encodeURIComponent(ref.consignmentId)}/info`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
        }
      );
      const data = await safeParseJson(res);
      const info = asRecord(data.data);
      if (res.ok && info?.order_status) {
        const statusText = String(info.order_status);
        return {
          success: true,
          provider,
          courierStatus: statusText,
          events: [
            {
              message: `Pathao live status: ${statusText}`,
              timestamp: info.updated_at ? String(info.updated_at) : checkedAt,
            },
          ],
          checkedAt,
          rawPayload: data,
          errorMessage: null,
        };
      }
      return {
        success: false,
        provider,
        courierStatus: "unknown",
        events: [],
        checkedAt,
        rawPayload: data,
        errorMessage: `Pathao status check failed (HTTP ${res.status})`,
      };
    }

    if (provider === "paperfly") {
      const cfg = resolvePaperflyConfig(configs);
      if (!cfg.username || !cfg.password || !cfg.paperflyKey) {
        return {
          success: false,
          provider,
          courierStatus: "unknown",
          events: [],
          checkedAt,
          rawPayload: null,
          errorMessage: "Paperfly API credentials missing",
        };
      }
      const endpoint = cfg.sandbox
        ? "https://api-sandbox.paperflybd.com/API-Order-Tracking"
        : "https://api.paperfly.com.bd/API-Order-Tracking";
      const basicAuth = Buffer.from(`${cfg.username}:${cfg.password}`).toString("base64");
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicAuth}`,
          paperflykey: cfg.paperflyKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ ReferenceNumber: ref.invoiceNo }),
        signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
      });
      const data = await safeParseJson(res);
      const payload = asRecord(data.success) || data;
      const events: CourierTrackingEvent[] = [];
      const milestones: Array<[string, string]> = [
        ["picktimeeng", "Picked up by Paperfly"],
        ["shuttletimeeng", "In transit / Shuttle"],
        ["dp2timeeng", "Arrived at delivery hub"],
        ["pickdroptimeeng", "Out for delivery"],
        ["cashtimeeng", "Delivered / Cash collected"],
      ];
      for (const [key, label] of milestones) {
        if (payload[key]) {
          events.push({ message: label, timestamp: String(payload[key]) });
        }
      }
      if (res.ok && (events.length > 0 || payload.orderStatus || data.response_code === 200)) {
        const derivedStatus = payload.cashtimeeng
          ? "delivered"
          : payload.shuttletimeeng || payload.dp2timeeng || payload.pickdroptimeeng
          ? "in_transit"
          : payload.picktimeeng
          ? "picked"
          : String(payload.orderStatus || "booked");
        return {
          success: true,
          provider,
          courierStatus: derivedStatus,
          events,
          checkedAt,
          rawPayload: data,
          errorMessage: null,
        };
      }
      return {
        success: false,
        provider,
        courierStatus: "unknown",
        events: [],
        checkedAt,
        rawPayload: data,
        errorMessage:
          (typeof data.message === "string" && data.message) ||
          `Paperfly tracking failed (HTTP ${res.status})`,
      };
    }

    return {
      success: false,
      provider,
      courierStatus: "unknown",
      events: [],
      checkedAt,
      rawPayload: null,
      errorMessage: `Live status sync is not available for ${provider} without a consignment/tracking ID.`,
    };
  } catch (err) {
    return {
      success: false,
      provider,
      courierStatus: "unknown",
      events: [],
      checkedAt,
      rawPayload: null,
      errorMessage: err instanceof Error ? err.message : "Status check failed",
    };
  }
}

export async function testCourierConnection(
  provider: CourierProviderId,
  configs: CourierConfigsMap | null | undefined
): Promise<{ ok: boolean; message: string }> {
  if (!isCourierConfigured(provider, configs)) {
    return {
      ok: false,
      message: `Required credentials for ${provider} are missing.`,
    };
  }

  try {
    if (provider === "steadfast") {
      const cfg = resolveSteadfastConfig(configs);
      const res = await fetch("https://portal.packzy.com/api/v1/get_balance", {
        headers: {
          "Api-Key": cfg.apiKey!,
          "Secret-Key": cfg.secretKey!,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
      });
      const data = await safeParseJson(res);
      if (res.ok && (data.status === 200 || data.current_balance !== undefined)) {
        return {
          ok: true,
          message: `Steadfast connected! Current balance: ${data.current_balance ?? "verified"} BDT.`,
        };
      }
      return {
        ok: false,
        message:
          (typeof data.message === "string" && data.message) ||
          `Steadfast returned HTTP ${res.status}`,
      };
    }

    if (provider === "pathao") {
      const cfg = resolvePathaoConfig(configs);
      await getPathaoAccessToken(cfg);
      return {
        ok: true,
        message: `Pathao ${cfg.sandbox ? "Sandbox" : "Production"} OAuth token verified successfully.`,
      };
    }

    if (provider === "redx") {
      const cfg = resolveRedxConfig(configs);
      const baseUrl = cfg.sandbox
        ? "https://sandbox.redx.com.bd/v1.0.0-beta"
        : "https://openapi.redx.com.bd/v1.0.0-beta";
      const res = await fetch(`${baseUrl}/pickup/stores`, {
        headers: {
          "API-ACCESS-TOKEN": `Bearer ${cfg.accessToken}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(COURIER_TIMEOUT_MS),
      });
      if (res.ok) {
        return {
          ok: true,
          message: `RedX ${cfg.sandbox ? "Sandbox" : "Production"} token verified successfully.`,
        };
      }
      const data = await safeParseJson(res);
      return {
        ok: false,
        message:
          (typeof data.message === "string" && data.message) ||
          `RedX returned HTTP ${res.status}`,
      };
    }

    return {
      ok: true,
      message:
        "Paperfly credentials saved. Paperfly API validates credentials during order creation.",
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Courier connection test failed",
    };
  }
}
