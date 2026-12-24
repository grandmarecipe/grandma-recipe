import { NextRequest, NextResponse } from "next/server";
import { getConvexClient } from "@/lib/convex";
import { api } from "../../../../convex/_generated/api";
import { reserveMemberAi } from "@/lib/member-ai-limit";
import {
  analyzeFridgePhoto,
  loadFridgeCatalogForMember,
  parseFridgeImageBody,
} from "@/lib/fridge-meals-analyze";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  let body: {
    token?: string;
    imageBase64?: string;
    mimeType?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Free membership bypasses payment, never authentication. Verify the session
  // before parsing a photo, loading the catalog or making any paid AI call.
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!token) {
    return NextResponse.json(
      { error: "Sign in to use Fridge meals." },
      { status: 401 },
    );
  }

  const convex = getConvexClient();
  let member;
  try {
    member = await convex.query(api.memberAuth.me, { token });
  } catch {
    return NextResponse.json(
      { error: "Unable to verify your session. Please try again." },
      { status: 503 },
    );
  }
  if (!member) {
    return NextResponse.json(
      { error: "Sign in to use Fridge meals." },
      { status: 401 },
    );
  }
  if (!member.subscribed) {
    return NextResponse.json(
      {
        error: "An active membership is required to use Fridge meals.",
        code: "subscription_required",
      },
      { status: 403 },
    );
  }
  if ((body.imageBase64 !== undefined && typeof body.imageBase64 !== "string")
    || (body.mimeType !== undefined && typeof body.mimeType !== "string")) {
    return NextResponse.json({ error: "Invalid image data." }, { status: 400 });
  }
  const parsed = parseFridgeImageBody(body);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  try {
    const catalog = await loadFridgeCatalogForMember(convex);
    const limited = await reserveMemberAi(convex, token, "photo");
    if (limited) return limited;
    const result = await analyzeFridgePhoto({
      imageBase64: parsed.imageBase64,
      mimeType: parsed.mimeType,
      catalog,
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Unable to analyze this photo. Please try again later." },
      { status: 500 },
    );
  }
}
