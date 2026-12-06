import { AppError } from "@/services/errors";

export interface ImgbbUploadResult {
  url: string;
  displayUrl: string;
  deleteUrl: string | null;
}

export async function uploadImageToImgbb(params: {
  fileName: string;
  contentBase64: string;
}): Promise<ImgbbUploadResult> {
  const apiKey = process.env.IMGBB_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError("IMGBB_API_KEY is not configured", 500, "CONFIG_ERROR");
  }

  const body = new URLSearchParams();
  body.set("image", params.contentBase64);
  if (params.fileName) {
    body.set("name", params.fileName.replace(/\.[^.]+$/, ""));
  }

  const res = await fetch(
    `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    }
  );

  const json = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: {
      url?: string;
      display_url?: string;
      delete_url?: string;
    };
    error?: { message?: string };
  } | null;

  if (!res.ok || !json?.success || !json.data?.url) {
    const msg =
      json?.error?.message || `ImgBB upload failed with status ${res.status}`;
    throw new AppError(msg, 502, "IMGBB_UPLOAD_FAILED");
  }

  return {
    url: json.data.url,
    displayUrl: json.data.display_url || json.data.url,
    deleteUrl: json.data.delete_url || null,
  };
}
