
import { ApiError } from "@/lib/api";

const MAX_BYTES = 5 * 1024 * 1024;

const TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function cloudinaryCredentials() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary is not configured");
  }

  return { cloudName, apiKey, apiSecret };
}

async function signParameters(
  parameters: Record<string, string>,
  apiSecret: string,
) {
  const toSign = Object.entries(parameters)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const data = new TextEncoder().encode(`${toSign}${apiSecret}`);
  const digest = await globalThis.crypto.subtle.digest("SHA-1", data);

  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

async function cloudinaryPost(
  endpoint: "upload" | "destroy",
  parameters: Record<string, string>,
  file?: Blob,
) {
  const { cloudName, apiKey, apiSecret } = cloudinaryCredentials();
  const signature = await signParameters(parameters, apiSecret);
  const form = new FormData();

  for (const [key, value] of Object.entries(parameters)) {
    form.set(key, value);
  }
  form.set("api_key", apiKey);
  form.set("signature", signature);
  if (file) form.set("file", file);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/${endpoint}`,
    { method: "POST", body: form },
  );
  const result = (await response.json()) as {
    secure_url?: string;
    public_id?: string;
    result?: string;
    error?: { message?: string };
  };

  if (!response.ok || result.error) {
    throw new Error(
      `Cloudinary ${endpoint} failed (${response.status}): ${result.error?.message ?? "unknown error"}`,
    );
  }

  return result;
}

export async function uploadAttendanceImage(
  file: File,
  folder: string,
) {
  if (
    !TYPES.has(file.type) ||
    file.size === 0 ||
    file.size > MAX_BYTES
  ) {
    throw new ApiError(
      400,
      "Image must be JPEG, PNG, or WebP and at most 5 MB",
      "INVALID_IMAGE",
    );
  }

  cloudinaryCredentials();

  const bytes = Buffer.from(await file.arrayBuffer());

  const jpeg =
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;

  const png =
    bytes.length >= 8 &&
    bytes
      .subarray(0, 8)
      .equals(
        Buffer.from([
          137, 80, 78, 71, 13, 10, 26, 10,
        ]),
      );

  const webp =
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";

  if (!jpeg && !png && !webp) {
    throw new ApiError(
      400,
      "Uploaded content is not a supported image",
      "INVALID_IMAGE",
    );
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const uploaded = await cloudinaryPost(
    "upload",
    { folder, timestamp },
    file,
  );

  if (!uploaded.secure_url || !uploaded.public_id) {
    throw new Error("Cloudinary upload returned an incomplete response");
  }

  return {
    url: uploaded.secure_url,
    publicId: uploaded.public_id,
  };
}

export async function deleteAttendanceImage(
  publicId: string,
) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const result = await cloudinaryPost("destroy", {
    invalidate: "true",
    public_id: publicId,
    timestamp,
  });

  return result.result === "ok" || result.result === "not found";
}
