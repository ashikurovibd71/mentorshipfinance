import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkCourierStatus,
  dispatchToCourier,
  isCourierConfigured,
} from "@/lib/courier/providers";
import { buildCourierTrackingUrl } from "@/lib/courier/tracking-url";
import type { CourierDispatchInput } from "@/lib/courier/types";

const sampleOrder: CourierDispatchInput = {
  invoiceNo: "DLV-20261209-ABC123",
  recipientName: "Sadia Rahman",
  recipientPhone: "+8801711223344",
  recipientAddress: "House 12, Road 5, Mirpur 10, Dhaka",
  district: "Dhaka",
  thana: "Mirpur",
  codAmount: 0,
  itemDescription: "Physics Mastery Book (PHY-01-0005)",
  weightKg: 0.5,
  note: "Book Label: PHY-01",
};

describe("Courier provider adapters", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports configuration completeness accurately", () => {
    expect(
      isCourierConfigured("steadfast", {
        steadfast: { apiKey: "k", secretKey: "s" },
      })
    ).toBe(true);
    expect(isCourierConfigured("steadfast", { steadfast: { apiKey: "k" } })).toBe(
      false
    );
  });

  it("books a parcel via Steadfast API", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 200,
          message: "Consignment has been created successfully.",
          consignment: {
            consignment_id: 998877,
            tracking_code: "SF-TRK-001",
            status: "in_review",
          },
        }),
        { status: 200 }
      )
    );

    const res = await dispatchToCourier(
      "steadfast",
      { steadfast: { apiKey: "sf_key", secretKey: "sf_sec" } },
      sampleOrder
    );

    expect(res.success).toBe(true);
    expect(res.consignmentId).toBe("998877");
    expect(res.trackingCode).toBe("SF-TRK-001");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://portal.packzy.com/api/v1/create_order",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Api-Key": "sf_key",
          "Secret-Key": "sf_sec",
        }),
      })
    );
  });

  it("authenticates and books a parcel via Pathao Sandbox API", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            token_type: "Bearer",
            expires_in: 3600,
            access_token: "pathao_jwt_123",
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 200,
            type: "success",
            data: {
              consignment_id: "PT-CID-555",
              order_status: "Pending",
            },
          }),
          { status: 200 }
        )
      );

    const res = await dispatchToCourier(
      "pathao",
      {
        pathao: {
          sandbox: true,
          clientId: "cid",
          clientSecret: "csec",
          username: "merchant@example.com",
          password: "pw",
          storeId: "1234",
        },
      },
      sampleOrder
    );

    expect(res.success).toBe(true);
    expect(res.consignmentId).toBe("PT-CID-555");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://courier-api-sandbox.pathao.com/aladdin/api/v1/issue-token"
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      "https://courier-api-sandbox.pathao.com/aladdin/api/v1/orders"
    );
  });

  it("books a parcel via RedX and Paperfly APIs", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ tracking_id: "REDX-777" }), { status: 201 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            response_code: 200,
            success: {
              tracking_number: "PF-Z-111",
              tracking_barcode: "751820115459",
            },
          }),
          { status: 200 }
        )
      );

    const redxRes = await dispatchToCourier(
      "redx",
      {
        redx: {
          sandbox: true,
          accessToken: "jwt_tok",
          pickupStoreId: "45",
        },
      },
      sampleOrder
    );
    expect(redxRes.success).toBe(true);
    expect(redxRes.trackingCode).toBe("REDX-777");

    const pfRes = await dispatchToCourier(
      "paperfly",
      {
        paperfly: {
          sandbox: true,
          username: "u",
          password: "p",
          paperflyKey: "pfkey",
          storeName: "EdTech Store",
        },
      },
      sampleOrder
    );
    expect(pfRes.success).toBe(true);
    expect(pfRes.trackingCode).toBe("PF-Z-111");
    expect(pfRes.consignmentId).toBe("751820115459");
  });

  it("fails cleanly with descriptive message when credentials are missing", async () => {
    const res = await dispatchToCourier("steadfast", {}, sampleOrder);
    expect(res.success).toBe(false);
    expect(res.courierStatus).toBe("api_failed");
    expect(res.errorMessage).toContain("Steadfast API Key");
  });

  it("fetches live tracking status and timeline events across couriers", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ status: 200, delivery_status: "in_review" }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ parcel: { status: "pickup-assigned" } }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            tracking: [
              {
                message_en: "Package is picked up",
                message_bn: "পার্সেল পিকাপ সম্পন্ন হয়েছে",
                time: "2026-12-09T10:30:00Z",
              },
            ],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            response_code: 200,
            success: {
              picktimeeng: "2026-12-09 10:00 AM",
              cashtimeeng: "2026-12-09 04:00 PM",
            },
          }),
          { status: 200 }
        )
      );

    const sfStatus = await checkCourierStatus(
      "steadfast",
      { steadfast: { apiKey: "k", secretKey: "s" } },
      { consignmentId: "998877", invoiceNo: "DLV-1" }
    );
    expect(sfStatus.success).toBe(true);
    expect(sfStatus.courierStatus).toBe("in_review");
    expect(sfStatus.events.length).toBe(1);

    const rxStatus = await checkCourierStatus(
      "redx",
      { redx: { accessToken: "jwt", pickupStoreId: "1" } },
      { trackingCode: "REDX-777", invoiceNo: "DLV-2" }
    );
    expect(rxStatus.success).toBe(true);
    expect(rxStatus.courierStatus).toBe("pickup-assigned");
    expect(rxStatus.events[0]?.messageBn).toContain("পার্সেল");

    const pfStatus = await checkCourierStatus(
      "paperfly",
      {
        paperfly: {
          username: "u",
          password: "p",
          paperflyKey: "k",
          storeName: "S",
        },
      },
      { invoiceNo: "DLV-3" }
    );
    expect(pfStatus.success).toBe(true);
    expect(pfStatus.courierStatus).toBe("delivered");
    expect(pfStatus.events.length).toBe(2);
  });

  it("builds courier public tracking URLs cleanly for student emails", () => {
    expect(buildCourierTrackingUrl("steadfast", "SF-123")).toBe(
      "https://steadfast.com.bd/t/SF-123"
    );
    expect(buildCourierTrackingUrl("redx", "REDX-777")).toBe(
      "https://redx.com.bd/track-global-parcel/?trackingId=REDX-777"
    );
    expect(buildCourierTrackingUrl("pathao", null, "PT-999")).toBe(
      "https://merchant.pathao.com/tracking?consignment_id=PT-999"
    );
    expect(buildCourierTrackingUrl("paperfly", "PF-Z-111")).toBe(
      "https://go.paperfly.com.bd/track?tracking=PF-Z-111"
    );
  });
});
