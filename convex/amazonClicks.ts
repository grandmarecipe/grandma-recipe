import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin } from "./adminAuth";

const productRow = v.object({
  productId: v.string(), title: v.string(), clicks: v.number(), lastClickAt: v.number(),
});
const pageRow = v.object({ path: v.string(), clicks: v.number(), lastClickAt: v.number() });
function validateDay(day: string) {
  const time = Date.parse(day);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(time)
    || new Date(time).toISOString().slice(0, 10) !== day) throw new Error("Invalid day");
}

/** Only the site's validated ingestion route may write counters. */
export const record = mutation({
  args: { secret: v.string(), productId: v.string(), productTitle: v.string(), path: v.string() },
  returns: v.null(),
  handler: async (ctx, { secret, productId, productTitle, path }) => {
    const expected = process.env.CMS_IMPORT_SECRET?.trim();
    if (!expected || secret !== expected) throw new Error("Unauthorized");
    if (!/^amazon-product-[a-f0-9]{8}$/.test(productId)
      || !/^\/(?:[a-z0-9-]+\/){1,2}$/.test(path)
      || !productTitle || productTitle.length > 500) throw new Error("Invalid click");
    const now = Date.now();
    // Casablanca has used GMT year-round since 2026-09-20. All tracker data
    // starts after that transition; explicit UTC avoids stale host tzdata.
    const clickDay = new Date(now).toISOString().slice(0, 10);
    const product = await ctx.db.query("amazonClickStats")
      .withIndex("by_scope_and_key", q => q.eq("scope", "product").eq("key", productId)).unique();
    const keys = [
      { scope: "all" as const, key: "all" },
      { scope: "day" as const, key: clickDay },
      { scope: "product" as const, key: productId },
      { scope: "page" as const, key: `${productId}:${path}` },
    ];
    for (const { scope, key } of keys) {
      const row = scope === "product" ? product : await ctx.db.query("amazonClickStats")
        .withIndex("by_scope_and_key", q => q.eq("scope", scope).eq("key", key)).unique();
      const metadata = scope === "product" || scope === "page" ? { productId, productTitle } : {};
      const extra = {
        ...metadata,
        ...(scope === "page" ? { path } : {}),
        ...(scope === "all" ? { productCount: (row?.productCount ?? 0) + (product ? 0 : 1) } : {}),
      };
      if (row) await ctx.db.patch(row._id, {
        ...extra, clicks: row.clicks + 1,
        firstClickAt: Math.min(row.firstClickAt, now), lastClickAt: Math.max(row.lastClickAt, now),
      });
      else await ctx.db.insert("amazonClickStats", { scope, key, clicks: 1, firstClickAt: now, lastClickAt: now, ...extra });
    }
    await ctx.db.insert("amazonClickEvents", { productId, productTitle, path, day: clickDay, clickedAt: now });
    return null;
  },
});

export const summary = query({
  args: { token: v.string(), day: v.string() },
  returns: v.object({
    total: v.number(), today: v.number(), last7Days: v.number(), products: v.number(),
    firstClickAt: v.union(v.number(), v.null()), lastClickAt: v.union(v.number(), v.null()),
  }),
  handler: async (ctx, { token, day: today }) => {
    await requireAdmin(ctx, token);
    validateDay(today);
    // Anchor at local noon to keep calendar-day bounds correct across DST changes.
    const weekStart = new Date(Date.parse(`${today}T12:00:00Z`) - 6 * 86400000).toISOString().slice(0, 10);
    const [total, days] = await Promise.all([
      ctx.db.query("amazonClickStats").withIndex("by_scope_and_key", q => q.eq("scope", "all").eq("key", "all")).unique(),
      ctx.db.query("amazonClickStats").withIndex("by_scope_and_key", q => q.eq("scope", "day").gte("key", weekStart).lte("key", today)).take(7),
    ]);
    return {
      total: total?.clicks ?? 0, today: days.find(d => d.key === today)?.clicks ?? 0,
      last7Days: days.reduce((sum, d) => sum + d.clicks, 0), products: total?.productCount ?? 0,
      firstClickAt: total?.firstClickAt ?? null, lastClickAt: total?.lastClickAt ?? null,
    };
  },
});

export const products = query({
  args: { token: v.string(), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(productRow),
  handler: async (ctx, { token, paginationOpts }) => {
    await requireAdmin(ctx, token);
    const result = await ctx.db.query("amazonClickStats")
      .withIndex("by_scope_and_clicks", q => q.eq("scope", "product"))
      .order("desc").paginate({ ...paginationOpts, numItems: Math.min(paginationOpts.numItems, 100) });
    return { ...result, page: result.page.map(row => ({
      productId: row.productId!, title: row.productTitle!, clicks: row.clicks, lastClickAt: row.lastClickAt,
    })) };
  },
});

export const pages = query({
  args: { token: v.string(), productId: v.string(), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(pageRow),
  handler: async (ctx, { token, productId, paginationOpts }) => {
    await requireAdmin(ctx, token);
    const result = await ctx.db.query("amazonClickStats")
      .withIndex("by_scope_and_productId_and_clicks", q => q.eq("scope", "page").eq("productId", productId))
      .order("desc").paginate({ ...paginationOpts, numItems: Math.min(paginationOpts.numItems, 100) });
    return { ...result, page: result.page.map(row => ({ path: row.path!, clicks: row.clicks, lastClickAt: row.lastClickAt })) };
  },
});

export const history = query({
  args: {
    token: v.string(), day: v.optional(v.string()),
    order: v.union(v.literal("asc"), v.literal("desc")),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(v.object({
    id: v.id("amazonClickEvents"), productId: v.string(), productTitle: v.string(),
    path: v.string(), day: v.string(), clickedAt: v.number(),
  })),
  handler: async (ctx, { token, day, order, paginationOpts }) => {
    await requireAdmin(ctx, token);
    if (day !== undefined) validateDay(day);
    const source = day === undefined
      ? ctx.db.query("amazonClickEvents").withIndex("by_clickedAt")
      : ctx.db.query("amazonClickEvents").withIndex("by_day_and_clickedAt", q => q.eq("day", day));
    const result = await source.order(order)
      .paginate({ ...paginationOpts, numItems: Math.min(paginationOpts.numItems, 100) });
    return { ...result, page: result.page.map(row => ({
      id: row._id, productId: row.productId, productTitle: row.productTitle,
      path: row.path, day: row.day, clickedAt: row.clickedAt,
    })) };
  },
});
