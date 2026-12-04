import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getConvexClient } from "@/lib/convex";
import { UGC_COMMENT_SLUGS_TAG } from "@/lib/ugc-active";
import { api } from "../../../../../../convex/_generated/api";
import type { Id } from "../../../../../../convex/_generated/dataModel";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
  let body: { token?: unknown; id?: unknown; status?: unknown };
  try { body = await request.json(); } catch { return new Response(null, { status: 400 }); }
  if (!body || typeof body.token !== "string" || typeof body.id !== "string"
    || !["approved", "pending", "hidden"].includes(String(body.status))) return new Response(null, { status: 400 });
  try {
    const result = await getConvexClient().mutation(api.reviews.moderate, {
      token: body.token, id: body.id as Id<"recipeComments">, status: body.status as "approved" | "pending" | "hidden",
    });
    revalidateTag(UGC_COMMENT_SLUGS_TAG);
    revalidateTag(`comments-${result.slug}`);
    revalidatePath(`/${result.slug}`);
    revalidatePath(`/${result.slug}/`);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Unable to update this comment. Check your admin session and try again." }, { status: 400 });
  }
}
