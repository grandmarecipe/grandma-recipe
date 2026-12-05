import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getConvexClient } from "@/lib/convex";
import { UGC_COMMENT_SLUGS_TAG } from "@/lib/ugc-active";
import { api } from "../../../../../../convex/_generated/api";
import type { Id } from "../../../../../../convex/_generated/dataModel";

async function updateReply(request: Request, remove: boolean) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return new Response(null, { status: 403 });
  }
  let body: { token?: unknown; id?: unknown; body?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (!body || typeof body.token !== "string" || typeof body.id !== "string") {
    return NextResponse.json({ error: "An admin session and comment are required." }, { status: 400 });
  }
  const text = typeof body.body === "string" ? body.body.replace(/\r\n?/g, "\n").trim() : "";
  if (!remove && (text.length < 5 || text.length > 2000)) {
    return NextResponse.json({ error: "Reply must be 5–2000 characters." }, { status: 400 });
  }
  try {
    const args = { token: body.token, id: body.id as Id<"recipeComments"> };
    const convex = getConvexClient();
    const result = remove
      ? await convex.mutation(api.reviews.removeReply, args)
      : await convex.mutation(api.reviews.reply, { ...args, body: text });
    revalidateTag(UGC_COMMENT_SLUGS_TAG);
    revalidateTag(`comments-${result.slug}`);
    revalidatePath(`/${result.slug}`);
    revalidatePath(`/${result.slug}/`);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({
      error: "Unable to update your reply. Check that the comment is public and your admin session is active, then try again.",
    }, { status: 400 });
  }
}

export async function POST(request: Request) { return updateReply(request, false); }
export async function DELETE(request: Request) { return updateReply(request, true); }
