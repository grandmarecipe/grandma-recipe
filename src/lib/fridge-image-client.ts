/** Client-side helpers for Fridge meals photo upload. */

/** Original phone photos can be large; we compress before POST. */
export const FRIDGE_PICK_MAX_BYTES = 20 * 1024 * 1024;

/** Keep JSON body comfortably under common 4–5MB proxy limits. */
const UPLOAD_TARGET_BYTES = 900 * 1024;
const MAX_EDGE = 1600;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read the photo."));
    reader.readAsDataURL(blob);
  });
}

function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Could not compress the photo."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality,
    );
  });
}

/**
 * Downscale + JPEG-compress a fridge photo so the base64 JSON body fits
 * typical Next/proxy body limits (phone camera JPEGs often trip 413).
 */
export async function compressFridgeImageForUpload(file: File): Promise<{
  base64: string;
  mimeType: "image/jpeg";
  byteLength: number;
}> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(
      "Could not read that photo. Try JPEG or PNG, or take the shot again.",
    );
  }

  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not prepare the photo for upload.");
    }
    ctx.drawImage(bitmap, 0, 0, width, height);

    let quality = 0.82;
    let blob = await canvasToJpegBlob(canvas, quality);
    while (blob.size > UPLOAD_TARGET_BYTES && quality > 0.45) {
      quality = Math.max(0.45, quality - 0.12);
      blob = await canvasToJpegBlob(canvas, quality);
    }

    if (blob.size > UPLOAD_TARGET_BYTES * 1.35) {
      throw new Error(
        "That photo is still too large after compressing. Try a closer shelf shot.",
      );
    }

    const base64 = await blobToBase64(blob);
    return {
      base64,
      mimeType: "image/jpeg",
      byteLength: blob.size,
    };
  } finally {
    bitmap.close();
  }
}

export async function readFridgeApiJson<T extends { error?: string }>(
  res: Response,
): Promise<T> {
  const text = await res.text();
  let json: T | null = null;
  try {
    json = JSON.parse(text) as T;
  } catch {
    if (res.status === 413 || /request entity too large/i.test(text)) {
      throw new Error(
        "That photo is too large to upload. Take it again or use a smaller image.",
      );
    }
    throw new Error(
      res.ok
        ? "Unexpected response from Fridge meals."
        : `Fridge meals failed (${res.status}). Try again with a clearer photo.`,
    );
  }

  if (!res.ok) {
    throw new Error(json.error || "Analysis failed.");
  }
  return json;
}
