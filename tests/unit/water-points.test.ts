import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers({ host: "localhost:3000" })),
}));

const mockRedirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT:${path}`);
});
vi.mock("next/navigation", () => ({
  redirect: (path: string) => mockRedirect(path),
}));

const mockRequireActionRole = vi.fn();
const mockRequireApiRole = vi.fn();
vi.mock("@/lib/auth/guards", () => ({
  requireActionRole: (...args: unknown[]) => mockRequireActionRole(...args),
  requireApiRole: (...args: unknown[]) => mockRequireApiRole(...args),
}));

const mockSingle = vi.fn();
const mockMaybeSingle = vi.fn();
const mockInsert = vi.fn(() => ({
  select: vi.fn(() => ({ single: mockSingle })),
}));
const mockUpdate = vi.fn(() => ({
  eq: vi.fn(() => ({
    select: vi.fn(() => ({ maybeSingle: mockMaybeSingle })),
  })),
}));
const mockSelect = vi.fn(() => ({
  eq: vi.fn(() => ({ maybeSingle: mockMaybeSingle })),
}));
const mockFrom = vi.fn(() => ({
  insert: mockInsert,
  update: mockUpdate,
  select: mockSelect,
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: mockFrom,
  })),
}));

import { generateWaterPointCode } from "@/lib/domain/water-point-code";
import {
  buildPublicReportUrl,
  generateQrPngBuffer,
  generateQrSvg,
  getAppBaseUrl,
} from "@/lib/qr";
import {
  createWaterPointAction,
  quickUpdateWaterPointStatusAction,
  updateWaterPointAction,
} from "@/lib/actions/water-points";
import { GET as getQrRoute } from "@/app/api/water-points/[id]/qr/route";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

function makeForm(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

describe("F02 water point management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireActionRole.mockResolvedValue({
      ok: true,
      context: {
        userId: "mgr-1",
        email: "mgr@example.invalid",
        profile: { id: "mgr-1", fullName: "Demo Manager", role: "manager" },
      },
    });
    mockRequireApiRole.mockResolvedValue({
      ok: true,
      context: {
        userId: "mgr-1",
        email: "mgr@example.invalid",
        profile: { id: "mgr-1", fullName: "Demo Manager", role: "manager" },
      },
    });
  });

  it("generates unique valid water point codes without ambiguous chars", () => {
    const codes = new Set(Array.from({ length: 20 }, () => generateWaterPointCode("WP")));
    expect(codes.size).toBe(20);
    for (const c of codes) {
      expect(c).toMatch(/^WP-[A-HJ-NP-Z2-9]{6}$/);
    }
  });

  it("builds specific QR destination URLs and generates PNG + SVG outputs", async () => {
    const url = buildPublicReportUrl("https://paani.example.org/", "WP-TEST99");
    expect(url).toBe("https://paani.example.org/report/WP-TEST99");
    expect(() => buildPublicReportUrl("https://paani.example.org", "  ")).toThrow();

    const svg = await generateQrSvg(url);
    expect(svg).toContain("<svg");

    const png = await generateQrPngBuffer(url);
    expect(png.byteLength).toBeGreaterThan(100);
    expect(png[0]).toBe(0x89); // PNG magic byte
  });

  it("blocks non-managers from creating, updating, or changing status", async () => {
    mockRequireActionRole.mockResolvedValue({
      ok: false,
      code: "FORBIDDEN",
      message: "You do not have permission to perform this action.",
    });

    const createRes = await createWaterPointAction(
      { error: null },
      makeForm({
        name: "Test Site",
        area: "Area",
        address: "Street 1",
        status: "operational",
      })
    );
    expect(createRes.error).toContain("permission");
    expect(mockInsert).not.toHaveBeenCalled();

    const updateRes = await updateWaterPointAction(
      { error: null },
      makeForm({
        id: VALID_UUID,
        code: "WP-001",
        name: "Test Site",
        area: "Area",
        address: "Street 1",
        status: "operational",
      })
    );
    expect(updateRes.error).toContain("permission");
    expect(mockUpdate).not.toHaveBeenCalled();

    const statusRes = await quickUpdateWaterPointStatusAction(
      { error: null },
      makeForm({ id: VALID_UUID, status: "non_operational" })
    );
    expect(statusRes.error).toContain("permission");
  });

  it("auto-generates a code when left blank and redirects to the created water point", async () => {
    mockSingle.mockResolvedValue({ data: { id: VALID_UUID }, error: null });

    await expect(
      createWaterPointAction(
        { error: null },
        makeForm({
          code: "",
          name: "Block 2 Filter Plant",
          area: "Gulshan",
          address: "Main Road",
          latitude: "",
          longitude: "",
          status: "operational",
        })
      )
    ).rejects.toThrow(`NEXT_REDIRECT:/manager/water-points/${VALID_UUID}`);

    expect(mockInsert).toHaveBeenCalledTimes(1);
    const calls = mockInsert.mock.calls as unknown[][];
    const inserted = calls[0]?.[0] as Record<string, unknown>;
    expect(String(inserted.code)).toMatch(/^WP-[A-HJ-NP-Z2-9]{6}$/);
    expect(inserted.created_by).toBe("mgr-1");
  });

  it("handles duplicate code error cleanly on create", async () => {
    mockSingle.mockResolvedValue({ data: null, error: { code: "23505" } });

    const res = await createWaterPointAction(
      { error: null },
      makeForm({
        code: "KHI-WP-001",
        name: "Existing Site",
        area: "Saddar",
        address: "Main Blvd",
        status: "operational",
      })
    );
    expect(res.error).toContain("already exists");
    expect(res.fieldErrors?.code).toBeTruthy();
  });

  it("validates UUID and rejects updates to nonexistent water points", async () => {
    const badIdRes = await updateWaterPointAction(
      { error: null },
      makeForm({
        id: "not-a-uuid",
        code: "WP-001",
        name: "Site",
        area: "Area",
        address: "Addr",
        status: "operational",
      })
    );
    expect(badIdRes.error).toBe("Invalid water point ID.");

    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    const missingRes = await updateWaterPointAction(
      { error: null },
      makeForm({
        id: VALID_UUID,
        code: "WP-001",
        name: "Site",
        area: "Area",
        address: "Addr",
        status: "operational",
      })
    );
    expect(missingRes.error).toBe("Water point not found.");
  });

  it("protects QR download route and validates UUID", async () => {
    mockRequireApiRole.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });
    const forbidden = await getQrRoute(
      new Request("http://localhost:3000/api/water-points/x/qr"),
      { params: Promise.resolve({ id: VALID_UUID }) }
    );
    expect(forbidden.status).toBe(403);

    const badUuid = await getQrRoute(
      new Request("http://localhost:3000/api/water-points/bad/qr"),
      { params: Promise.resolve({ id: "bad-id" }) }
    );
    expect(badUuid.status).toBe(400);

    mockMaybeSingle.mockResolvedValueOnce({
      data: { id: VALID_UUID, code: "WP-ABC234", name: "Demo Point" },
      error: null,
    });
    const svgRes = await getQrRoute(
      new Request(`http://localhost:3000/api/water-points/${VALID_UUID}/qr?format=svg`),
      { params: Promise.resolve({ id: VALID_UUID }) }
    );
    expect(svgRes.status).toBe(200);
    expect(svgRes.headers.get("content-type")).toContain("image/svg+xml");
    expect(svgRes.headers.get("content-disposition")).toContain("WP-ABC234");
    expect(await svgRes.text()).toContain("<svg");
  });

  it("resolves QR base URL from NEXT_PUBLIC_APP_URL and never embeds localhost in production", async () => {
    const prevAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    const prevVercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    const prevNodeEnv = process.env.NODE_ENV;
    const mutableEnv = process.env as Record<string, string | undefined>;

    try {
      // 1. Explicit NEXT_PUBLIC_APP_URL always wins (origin normalized, trailing slash stripped)
      mutableEnv.NEXT_PUBLIC_APP_URL = "https://paani-alert-nu.vercel.app/";
      mutableEnv.NODE_ENV = "development";
      delete mutableEnv.VERCEL_PROJECT_PRODUCTION_URL;
      const explicitBase = await getAppBaseUrl();
      expect(explicitBase).toBe("https://paani-alert-nu.vercel.app");
      expect(buildPublicReportUrl(explicitBase, "WP-ABC234")).toBe(
        "https://paani-alert-nu.vercel.app/report/WP-ABC234"
      );

      // 2. Production without NEXT_PUBLIC_APP_URL uses VERCEL_PROJECT_PRODUCTION_URL if present
      delete mutableEnv.NEXT_PUBLIC_APP_URL;
      mutableEnv.NODE_ENV = "production";
      mutableEnv.VERCEL_PROJECT_PRODUCTION_URL = "paani-alert-nu.vercel.app";
      expect(await getAppBaseUrl()).toBe("https://paani-alert-nu.vercel.app");

      // 3. Production without env vars ignores localhost host header and uses deployed URL
      delete mutableEnv.VERCEL_PROJECT_PRODUCTION_URL;
      expect(await getAppBaseUrl()).toBe("https://paani-alert-nu.vercel.app");

      // 4. Local development without configured URL falls back to localhost
      mutableEnv.NODE_ENV = "development";
      expect(await getAppBaseUrl()).toBe("http://localhost:3000");
    } finally {
      if (prevAppUrl === undefined) delete mutableEnv.NEXT_PUBLIC_APP_URL;
      else mutableEnv.NEXT_PUBLIC_APP_URL = prevAppUrl;
      if (prevVercelProd === undefined)
        delete mutableEnv.VERCEL_PROJECT_PRODUCTION_URL;
      else mutableEnv.VERCEL_PROJECT_PRODUCTION_URL = prevVercelProd;
      mutableEnv.NODE_ENV = prevNodeEnv;
    }
  });
});
