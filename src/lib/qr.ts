import QRCode from "qrcode";
import { headers } from "next/headers";

const SAFE_HOST_REGEX = /^[a-zA-Z0-9.-]+(?::[0-9]{1,5})?$/;
const DEFAULT_PRODUCTION_APP_URL = "https://paani-alert-nu.vercel.app";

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

function isLocalHost(host: string): boolean {
  const lower = host.toLowerCase();
  return (
    lower === "localhost" ||
    lower.startsWith("localhost:") ||
    lower === "127.0.0.1" ||
    lower.startsWith("127.0.0.1:")
  );
}

export async function getAppBaseUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    const safe = sanitizeBaseUrl(configured);
    if (safe) return safe;
  }

  const vercelProdHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProdHost && SAFE_HOST_REGEX.test(vercelProdHost)) {
    const safe = sanitizeBaseUrl(`https://${vercelProdHost}`);
    if (safe) return safe;
  }

  const isProduction = process.env.NODE_ENV === "production";

  try {
    const hdrs = await headers();
    const rawHost =
      (hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "")
        .split(",")[0]
        ?.trim() ?? "";
    if (rawHost && SAFE_HOST_REGEX.test(rawHost)) {
      const local = isLocalHost(rawHost);
      // Never embed localhost URLs when running in production.
      if (!isProduction || !local) {
        const rawProto = (hdrs.get("x-forwarded-proto") ?? "")
          .split(",")[0]
          ?.trim();
        const proto =
          rawProto === "https" || rawProto === "http"
            ? rawProto
            : local
              ? "http"
              : "https";
        const safe = sanitizeBaseUrl(`${proto}://${rawHost}`);
        if (safe) return safe;
      }
    }
  } catch {
    // Fallback below when invoked outside request context.
  }

  return isProduction ? DEFAULT_PRODUCTION_APP_URL : "http://localhost:3000";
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
