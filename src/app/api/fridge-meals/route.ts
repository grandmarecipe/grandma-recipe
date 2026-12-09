import { NextRequest, NextResponse } from "next/server";
import { getConvexClient } from "@/lib/convex";
import { api } from "../../../../convex/_generated/api";
import { FRIDGE_MEALS_FREE_FOR_ALL } from "@/lib/fridge-access";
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

  const token = body.token?.trim();
  const parsed = parseFridgeImageBody(body);
  if ("error" in parsed) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status },
    );
  }

  const convex = getConvexClient();

  if (!FRIDGE_MEALS_FREE_FOR_ALL) {
    if (!token) {
      return NextResponse.json(
        { error: "Sign in to use Fridge meals." },
        { status: 401 },
      );
    }
    const member = await convex.query(api.memberAuth.me, { token });
    if (!member) {
      return NextResponse.json(
        { error: "Sign in to use Fridge meals." },
        { status: 401 },
      );
    }
    if (!member.subscribed) {
      return NextResponse.json(
        {
          error:
            "Fridge meals is for subscribed members. Ask Grandma Recipe to activate your account.",
          code: "subscription_required",
        },
        { status: 403 },
      );
    }
  }

  try {
    const catalog = await loadFridgeCatalogForMember(convex);
    const result = await analyzeFridgePhoto({
      imageBase64: parsed.imageBase64,
      mimeType: parsed.mimeType,
      catalog,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Fridge analysis failed.",
      },
      { status: 500 },
    );
  }
}
