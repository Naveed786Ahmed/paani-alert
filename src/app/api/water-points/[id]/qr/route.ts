import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { waterPointIdSchema } from "@/lib/domain/validation";
import {
  buildPublicReportUrl,
  generateQrPngBuffer,
  generateQrSvg,
  getAppBaseUrl,
} from "@/lib/qr";

function safeFilenameSegment(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || "water-point";
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApiRole("manager");
  if (!guard.ok) {
    return guard.response;
  }

  const { id } = await context.params;
  const parsedId = waterPointIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Invalid water point ID." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: wp, error } = await supabase
    .from("water_points")
    .select("id, code, name")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (error || !wp) {
    return NextResponse.json(
      { error: "Water point not found." },
      { status: 404 }
    );
  }

  const baseUrl = await getAppBaseUrl();
  const reportUrl = buildPublicReportUrl(baseUrl, wp.code);
  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "svg" ? "svg" : "png";
  const fileCode = safeFilenameSegment(wp.code);

  if (format === "svg") {
    const svg = await generateQrSvg(reportUrl);
    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="paani-alert-${fileCode}-qr.svg"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const png = await generateQrPngBuffer(reportUrl);
  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="paani-alert-${fileCode}-qr.png"`,
      "Cache-Control": "no-store",
    },
  });
}
