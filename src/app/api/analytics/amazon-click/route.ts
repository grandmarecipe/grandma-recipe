import { NextResponse } from "next/server";
import { AMAZON_AFFILIATE_PRODUCTS } from "@/lib/amazon-affiliates";
import { getAmazonProductAnchorId } from "@/lib/amazon-product-links.mjs";
import { getConvexClient } from "@/lib/convex";
import { api } from "../../../../../convex/_generated/api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response(null, { status: 403 });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return new Response(null, { status: 415 });
  }
  const raw = await request.text();
  if (raw.length > 2048) return new Response(null, { status: 413 });
  let body: { productId?: unknown; path?: unknown; analyticsConsent?: unknown };
  try { body = JSON.parse(raw); } catch { return new Response(null, { status: 400 }); }
  if (!body || body.analyticsConsent !== true || typeof body.path !== "string" || typeof body.productId !== "string") {
    return new Response(null, { status: 400 });
  }
  const path = body.path;
  const match = path.match(/^\/(?:(category)\/)?([a-z0-9-]+)\/$/);
  if (!match) return new Response(null, { status: 400 });
  const product = AMAZON_AFFILIATE_PRODUCTS.find(product =>
    getAmazonProductAnchorId(product) === body.productId && (match[1]
      ? product.categorySlugs?.some(slug => slug === match[2])
      : product.recipeSlugs?.includes(match[2])));
  if (!product) return new Response(null, { status: 400 });
  const secret = process.env.CMS_IMPORT_SECRET?.trim();
  if (!secret) return new Response(null, { status: 503 });
  try {
    await getConvexClient().mutation(api.amazonClicks.record, {
      secret, productId: body.productId, productTitle: product.title, path,
    });
    return new Response(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "Unable to record click." }, { status: 503 });
  }
}
