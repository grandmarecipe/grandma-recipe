import { NextResponse } from "next/server";
import type { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api";

/** Fail closed if the backend or its server credential is unavailable. */
export async function reserveMemberAi(
  convex: ConvexHttpClient,
  token: string,
  kind: "photo" | "recipe",
): Promise<NextResponse | null> {
  const secret = process.env.CMS_IMPORT_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: "This feature is temporarily unavailable. Please try again later." },
      { status: 503 },
    );
  }
  try {
    const result = await convex.mutation(api.memberAi.reserve, { secret, token, kind });
    if (result.ok) return null;
    if (result.code === "unauthorized") {
      return NextResponse.json({ error: "Sign in to use Fridge meals." }, { status: 401 });
    }
    if (result.code === "subscription_required") {
      return NextResponse.json({ error: "An active membership is required." }, { status: 403 });
    }
    const retryAfter = Math.max(1, Math.ceil(result.retryAfter / 1000));
    return NextResponse.json({
      error: kind === "photo"
        ? "You have used your 10 photo analyses for today. Please try again tomorrow."
        : "You have used your 5 new recipes for today. Please try again tomorrow.",
      code: "rate_limited",
      retryAfter,
    }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
  } catch {
    return NextResponse.json(
      { error: "Unable to check your daily allowance. Please try again later." },
      { status: 503 },
    );
  }
}
