import QRCode from "qrcode";
import { headers } from "next/headers";

const SAFE_HOST_REGEX = /^[a-zA-Z0-9.-]+(?::[0-9]{1,5})?$/;

function sanitizeBaseUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export async function getAppBaseUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    const safe = sanitizeBaseUrl(configured);
    if (safe) return safe;
  }

  try {
    const hdrs = await headers();
    const rawHost = (hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "").split(",")[0]?.trim() ?? "";
    if (rawHost && SAFE_HOST_REGEX.test(rawHost)) {
      const isLocal =
        rawHost.startsWith("localhost") || rawHost.startsWith("127.0.0.1");
      const rawProto = (hdrs.get("x-forwarded-proto") ?? "").split(",")[0]?.trim();
      const proto =
        rawProto === "https" || rawProto === "http"
          ? rawProto
          : isLocal
            ? "http"
            : "https";
      const safe = sanitizeBaseUrl(`${proto}://${rawHost}`);
      if (safe) return safe;
    }
  } catch {
    // Fallback below when invoked outside request context.
  }

  return "http://localhost:3000";
}

export function buildPublicReportUrl(
  baseUrl: string,
  waterPointCode: string
): string {
  const cleanCode = waterPointCode.trim();
  if (!cleanCode) {
    throw new Error("Water point code is required to build a QR report URL.");
  }
  return `${baseUrl.replace(/\/+$/, "")}/report/${encodeURIComponent(cleanCode)}`;
}

export async function generateQrDataUrl(targetUrl: string): Promise<string> {
  return QRCode.toDataURL(targetUrl, {
    width: 512,
    margin: 2,
    color: {
      dark: "#0e2233",
      light: "#ffffff",
    },
    errorCorrectionLevel: "M",
  });
}

export async function generateQrSvg(targetUrl: string): Promise<string> {
  return QRCode.toString(targetUrl, {
    type: "svg",
    margin: 2,
    color: {
      dark: "#0e2233",
      light: "#ffffff",
    },
    errorCorrectionLevel: "M",
  });
}

export async function generateQrPngBuffer(targetUrl: string): Promise<Buffer> {
  return QRCode.toBuffer(targetUrl, {
    type: "png",
    width: 1024,
    margin: 2,
    color: {
      dark: "#0e2233",
      light: "#ffffff",
    },
    errorCorrectionLevel: "M",
  });
}
