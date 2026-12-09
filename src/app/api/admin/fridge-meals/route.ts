import { NextRequest, NextResponse } from "next/server";
import { getConvexClient } from "@/lib/convex";
import { api } from "../../../../../convex/_generated/api";
import { isFridgeMealsEnabled } from "@/lib/fridge-meals";
import {
  analyzeFridgePhoto,
  loadFridgeCatalogForAdmin,
  parseFridgeImageBody,
} from "@/lib/fridge-meals-analyze";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  if (!isFridgeMealsEnabled()) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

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

  const token = body.token?.trim();
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = parseFridgeImageBody(body);
  if ("error" in parsed) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status },
    );
  }

  const convex = getConvexClient();
  const admin = await convex.query(api.adminAuth.me, { token });
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const catalog = await loadFridgeCatalogForAdmin(convex, token);
    const result = await analyzeFridgePhoto({
      imageBase64: parsed.imageBase64,
      mimeType: parsed.mimeType,
      catalog,
    });
    return NextResponse.json({
      ...result,
      prototype: "dev-only",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Fridge analysis failed.",
      },
      { status: 500 },
    );
  }
}
